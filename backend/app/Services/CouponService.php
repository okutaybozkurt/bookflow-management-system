<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/**
 * Kupon doğrulama ve indirim hesabı. Hem sepet önizlemesi hem de sipariş
 * oluşturma aynı kuralları kullanır; istemcinin gönderdiği tutara güvenilmez.
 */
class CouponService
{
    /**
     * @return array{coupon: Coupon, discount: float}
     *
     * @throws ValidationException kupon geçersizse (alan: coupon_code)
     */
    public function evaluate(string $code, User $user, float $subtotal, bool $lock = false): array
    {
        $query = Coupon::where('code', Coupon::normalize($code));
        $coupon = ($lock ? $query->lockForUpdate() : $query)->first();

        if (! $coupon) {
            $this->fail('Geçersiz kupon kodu.');
        }

        $this->assertUsable($coupon, $user, $subtotal);

        return [
            'coupon' => $coupon,
            'discount' => $coupon->type->discountFor(
                $subtotal,
                (float) $coupon->value,
                $coupon->max_discount === null ? null : (float) $coupon->max_discount,
            ),
        ];
    }

    private function assertUsable(Coupon $coupon, User $user, float $subtotal): void
    {
        if (! $coupon->is_active) {
            $this->fail('Bu kupon şu anda kullanılamıyor.');
        }
        if ($coupon->starts_at?->isFuture()) {
            $this->fail('Bu kuponun geçerlilik süresi henüz başlamadı.');
        }
        if ($coupon->expires_at?->isPast()) {
            $this->fail('Bu kuponun süresi dolmuş.');
        }
        if ($subtotal < (float) $coupon->min_order_amount) {
            $min = number_format((float) $coupon->min_order_amount, 2, ',', '.');
            $this->fail("Bu kupon için minimum sepet tutarı {$min} TL.");
        }
        if ($coupon->usage_limit !== null && $coupon->usedCount() >= $coupon->usage_limit) {
            $this->fail('Bu kuponun kullanım limiti dolmuş.');
        }
        if ($coupon->first_order_only && $user->orders()->where('status', '!=', 'cancelled')->exists()) {
            $this->fail('Bu kupon yalnızca ilk siparişinizde geçerlidir.');
        }
        if ($coupon->usedByUser($user->id) >= $coupon->per_user_limit) {
            $this->fail('Bu kuponu daha önce kullandınız.');
        }
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['coupon_code' => [$message]]);
    }
}
