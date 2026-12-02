<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Exceptions\ConflictException;
use App\Models\Book;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Sipariş iş kuralları. Fiyat, kargo ve stok hesabı istemciye güvenilmeden
 * burada, tek bir veritabanı transaction'ı içinde yapılır.
 */
class OrderService
{
    /** Bu tutarın (TL) üzerindeki siparişlerde kargo ücretsizdir. */
    public const FREE_SHIPPING_THRESHOLD = 500;

    public const SHIPPING_FEE = 29.90;

    public function __construct(
        private readonly ActivityLogger $logger,
        private readonly CouponService $coupons,
    ) {}

    /** Kargo ücreti, indirim sonrası ara toplama göre belirlenir. */
    public static function shippingFor(float $discountedSubtotal): float
    {
        return $discountedSubtotal >= self::FREE_SHIPPING_THRESHOLD ? 0.0 : self::SHIPPING_FEE;
    }

    /**
     * Sepet için kupon önizlemesi (sipariş oluşturmaz). Fiyatlar veritabanından okunur.
     *
     * @param  array<int, array{book_id:int, quantity:int}>  $items
     * @return array{coupon: Coupon, subtotal: float, discount: float, shipping_fee: float, total: float}
     */
    public function previewCoupon(User $user, array $items, string $code): array
    {
        $subtotal = $this->priceItems($items)['subtotal'];
        $result = $this->coupons->evaluate($code, $user, $subtotal);

        $discounted = round($subtotal - $result['discount'], 2);
        $shipping = self::shippingFor($discounted);

        return [
            'coupon' => $result['coupon'],
            'subtotal' => $subtotal,
            'discount' => $result['discount'],
            'shipping_fee' => $shipping,
            'total' => round($discounted + $shipping, 2),
        ];
    }

    /** @param array<int, array{book_id:int, quantity:int}> $items */
    public function place(User $user, array $items, string $address, ?string $couponCode = null): Order
    {
        return DB::transaction(function () use ($user, $items, $address, $couponCode) {
            $books = $this->lockBooks(collect($items)->pluck('book_id'));

            $lines = [];
            $subtotalCents = 0;

            foreach ($items as $item) {
                $book = $books->get($item['book_id']);
                $qty = (int) $item['quantity'];

                if (! $book || ! $book->is_active) {
                    throw new ConflictException('Sepetteki bir kitap artık satışta değil.');
                }
                if ($book->stock < $qty) {
                    throw new ConflictException(
                        "\"{$book->title}\" için yeterli stok yok (kalan: {$book->stock})."
                    );
                }

                $unitCents = (int) round($book->price * 100);
                $subtotalCents += $unitCents * $qty;
                $lines[] = [$book, $qty, $unitCents];
            }

            $subtotal = $subtotalCents / 100;

            $coupon = null;
            $discount = 0.0;
            if ($couponCode !== null && trim($couponCode) !== '') {
                // Kupon satırı kilitlenir: eşzamanlı siparişler kullanım limitini aşamaz.
                ['coupon' => $coupon, 'discount' => $discount] =
                    $this->coupons->evaluate($couponCode, $user, $subtotal, lock: true);
            }

            $discounted = round($subtotal - $discount, 2);
            $shipping = self::shippingFor($discounted);

            $order = Order::create([
                'order_number' => $this->generateOrderNumber(),
                'user_id' => $user->id,
                'status' => OrderStatus::Pending,
                'subtotal' => $subtotal,
                'shipping_fee' => $shipping,
                'coupon_id' => $coupon?->id,
                'coupon_code' => $coupon?->code,
                'discount_amount' => $discount,
                'total' => round($discounted + $shipping, 2),
                'shipping_address' => $address,
            ]);

            foreach ($lines as [$book, $qty, $unitCents]) {
                $order->items()->create([
                    'book_id' => $book->id,
                    'quantity' => $qty,
                    'unit_price' => $unitCents / 100,
                    'line_total' => $unitCents * $qty / 100,
                ]);
                $book->decrement('stock', $qty);
            }

            $this->recordHistory($order, null, OrderStatus::Pending, 'Sipariş oluşturuldu.', $user);

            $this->logger->log('order_created', "Sipariş oluşturuldu: {$order->order_number}", $order, array_filter([
                'total' => $order->total,
                'coupon' => $coupon?->code,
                'discount' => $coupon ? $discount : null,
            ], fn ($v) => $v !== null), $user->id);

            return $order->load('items.book.author', 'statusHistories.actor');
        });
    }

    public function changeStatus(Order $order, OrderStatus $next, ?User $actor = null, ?string $note = null): Order
    {
        return DB::transaction(function () use ($order, $next, $actor, $note) {
            $order = Order::whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (! $order->status->canTransitionTo($next)) {
                throw new ConflictException(
                    "Sipariş durumu \"{$order->status->label()}\" iken \"{$next->label()}\" durumuna geçirilemez."
                );
            }

            if ($next === OrderStatus::Cancelled) {
                $this->restoreStock($order);
            }

            $from = $order->status;
            $order->update(['status' => $next]);

            $this->recordHistory($order, $from, $next, $note, $actor);

            $this->logger->log('status_changed', "Sipariş durumu değişti: {$order->order_number}", $order, array_filter([
                'from' => $from->value, 'to' => $next->value, 'note' => $note,
            ], fn ($v) => $v !== null), $actor?->id);

            return $order->load('items.book.author', 'user', 'statusHistories.actor');
        });
    }

    private function recordHistory(Order $order, ?OrderStatus $from, OrderStatus $to, ?string $note, ?User $actor): void
    {
        $order->statusHistories()->create([
            'from_status' => $from,
            'to_status' => $to,
            'note' => $note !== null && trim($note) !== '' ? trim($note) : null,
            'changed_by' => $actor?->id,
        ]);
    }

    /**
     * Kupon önizlemesi için ara toplam: fiyatlar daima veritabanından okunur.
     *
     * @param  array<int, array{book_id:int, quantity:int}>  $items
     * @return array{subtotal: float}
     */
    private function priceItems(array $items): array
    {
        $books = Book::whereIn('id', collect($items)->pluck('book_id'))->where('is_active', true)->get()->keyBy('id');

        $cents = collect($items)->sum(function ($item) use ($books) {
            $book = $books->get($item['book_id']);

            return $book ? (int) round($book->price * 100) * (int) $item['quantity'] : 0;
        });

        return ['subtotal' => $cents / 100];
    }

    private function lockBooks($ids)
    {
        // Kilit sırası sabit (id'ye göre) → eşzamanlı siparişlerde deadlock riski azalır.
        return Book::whereIn('id', $ids->unique()->sort()->values())
            ->orderBy('id')->lockForUpdate()->get()->keyBy('id');
    }

    private function restoreStock(Order $order): void
    {
        foreach ($order->items as $item) {
            Book::withTrashed()->whereKey($item->book_id)->increment('stock', $item->quantity);
        }
    }

    private function generateOrderNumber(): string
    {
        do {
            $number = 'BF-'.now()->format('ymd').'-'.Str::upper(Str::random(5));
        } while (Order::where('order_number', $number)->exists());

        return $number;
    }
}
