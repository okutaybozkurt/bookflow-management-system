<?php

namespace Tests\Feature;

use App\Enums\OrderStatus;
use App\Models\Book;
use App\Models\Coupon;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CouponTest extends TestCase
{
    use RefreshDatabase;

    private const ADDRESS = 'Atatürk Cad. No:1 Kadıköy İstanbul';

    private function coupon(array $attrs = []): Coupon
    {
        return Coupon::create($attrs + [
            'code' => 'TEST10', 'type' => 'percent', 'value' => 10, 'min_order_amount' => 0,
            'per_user_limit' => 1, 'is_active' => true,
        ]);
    }

    private function cart(Book $book, int $qty = 1): array
    {
        return [['book_id' => $book->id, 'quantity' => $qty]];
    }

    private function place(User $user, array $items, ?string $code)
    {
        return $this->actingAs($user, 'sanctum')->postJson('/api/orders', [
            'items' => $items, 'shipping_address' => self::ADDRESS, 'coupon_code' => $code,
        ]);
    }

    private function preview(User $user, array $items, string $code)
    {
        return $this->actingAs($user, 'sanctum')
            ->postJson('/api/coupons/validate', ['items' => $items, 'coupon_code' => $code]);
    }

    public function test_percent_coupon_is_applied_on_server_and_saved_with_order(): void
    {
        $book = Book::factory()->create(['price' => 200, 'stock' => 10]);
        $this->coupon(['code' => 'YUZDE10']);

        // Küçük harf ve boşluk fark etmez; istemci sahte indirim göndermeye çalışsa da yok sayılır.
        $this->actingAs($user = User::factory()->create(), 'sanctum')
            ->postJson('/api/orders', [
                'items' => $this->cart($book, 2), 'shipping_address' => self::ADDRESS,
                'coupon_code' => ' yuzde10 ', 'discount_amount' => 9999,
            ])
            ->assertCreated()
            ->assertJsonPath('data.subtotal', 400)
            ->assertJsonPath('data.discount_amount', 40)
            ->assertJsonPath('data.coupon_code', 'YUZDE10')
            ->assertJsonPath('data.shipping_fee', 29.9)   // indirimli 360 TL < 500 TL
            ->assertJsonPath('data.total', 389.9);

        $this->assertDatabaseHas('orders', ['user_id' => $user->id, 'coupon_code' => 'YUZDE10']);
    }

    public function test_fixed_coupon_and_max_discount_cap(): void
    {
        $book = Book::factory()->create(['price' => 1000, 'stock' => 10]);
        $this->coupon(['code' => 'SABIT', 'type' => 'fixed', 'value' => 50]);
        $this->coupon(['code' => 'TAVAN', 'type' => 'percent', 'value' => 50, 'max_discount' => 100]);

        $this->preview(User::factory()->create(), $this->cart($book), 'SABIT')
            ->assertOk()->assertJsonPath('data.discount', 50)->assertJsonPath('data.total', 950);

        $this->preview(User::factory()->create(), $this->cart($book), 'TAVAN')
            ->assertOk()->assertJsonPath('data.discount', 100)->assertJsonPath('data.total', 900);
    }

    public function test_discount_never_exceeds_subtotal(): void
    {
        $book = Book::factory()->create(['price' => 30, 'stock' => 10]);
        $this->coupon(['code' => 'DEV', 'type' => 'fixed', 'value' => 500]);

        $this->place(User::factory()->create(), $this->cart($book), 'DEV')
            ->assertCreated()->assertJsonPath('data.discount_amount', 30)
            ->assertJsonPath('data.total', 29.9); // yalnızca kargo kalır
    }

    public function test_free_shipping_is_evaluated_after_discount(): void
    {
        $book = Book::factory()->create(['price' => 520, 'stock' => 10]);
        $this->coupon(['code' => 'INDIRIM', 'type' => 'fixed', 'value' => 50]);

        // 520 → 470 TL: kargo ücretsiz eşiğinin altına düşer.
        $this->preview(User::factory()->create(), $this->cart($book), 'INDIRIM')
            ->assertJsonPath('data.shipping_fee', 29.9)->assertJsonPath('data.total', 499.9);
    }

    public function test_invalid_unknown_expired_scheduled_and_inactive_codes_are_rejected(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);
        $user = User::factory()->create();
        $this->coupon(['code' => 'DOLDU', 'expires_at' => now()->subDay()]);
        $this->coupon(['code' => 'YAKINDA', 'starts_at' => now()->addDay()]);
        $this->coupon(['code' => 'KAPALI', 'is_active' => false]);

        foreach (['YOKBOYLE', 'DOLDU', 'YAKINDA', 'KAPALI'] as $code) {
            $this->preview($user, $this->cart($book), $code)
                ->assertStatus(422)->assertJsonValidationErrors('coupon_code');
        }

        // Geçersiz kuponla sipariş oluşmaz, stok değişmez.
        $this->place($user, $this->cart($book), 'DOLDU')->assertStatus(422);
        $this->assertSame(0, Order::count());
        $this->assertSame(10, $book->fresh()->stock);
    }

    public function test_minimum_order_amount_is_enforced(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);
        $this->coupon(['code' => 'MIN300', 'min_order_amount' => 300]);

        $this->preview(User::factory()->create(), $this->cart($book, 2), 'MIN300')
            ->assertStatus(422)->assertJsonValidationErrors('coupon_code');
        $this->preview(User::factory()->create(), $this->cart($book, 3), 'MIN300')->assertOk();
    }

    public function test_per_user_limit_and_cancelled_orders_free_the_usage(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);
        $this->coupon(['code' => 'BIRKEZ']);
        $user = User::factory()->create();

        $order = $this->place($user, $this->cart($book), 'BIRKEZ')->assertCreated()->json('data');
        $this->place($user, $this->cart($book), 'BIRKEZ')->assertStatus(422);

        // Başka kullanıcı yine kullanabilir.
        $this->place(User::factory()->create(), $this->cart($book), 'BIRKEZ')->assertCreated();

        // İptal edilen siparişin kupon hakkı geri döner.
        $this->actingAs($user, 'sanctum')->postJson("/api/orders/{$order['id']}/cancel")->assertOk();
        $this->place($user, $this->cart($book), 'BIRKEZ')->assertCreated();
    }

    public function test_total_usage_limit_is_enforced(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);
        $this->coupon(['code' => 'ILK2', 'usage_limit' => 2]);

        $this->place(User::factory()->create(), $this->cart($book), 'ILK2')->assertCreated();
        $this->place(User::factory()->create(), $this->cart($book), 'ILK2')->assertCreated();
        $this->place(User::factory()->create(), $this->cart($book), 'ILK2')
            ->assertStatus(422)->assertJsonValidationErrors('coupon_code');
    }

    public function test_order_without_coupon_is_unchanged(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);

        $this->place(User::factory()->create(), $this->cart($book), null)
            ->assertCreated()->assertJsonPath('data.discount_amount', 0)
            ->assertJsonPath('data.coupon_code', null)->assertJsonPath('data.total', 129.9);
    }

    public function test_coupon_endpoints_require_authentication(): void
    {
        $this->postJson('/api/coupons/validate', [])->assertStatus(401);
        $this->getJson('/api/admin/coupons')->assertStatus(401);

        $this->actingAs(User::factory()->create(), 'sanctum')->getJson('/api/admin/coupons')->assertStatus(403);
    }

    public function test_admin_coupon_crud_with_validation_and_logging(): void
    {
        $this->actingAs(User::factory()->admin()->create(), 'sanctum');

        $id = $this->postJson('/api/admin/coupons', [
            'code' => 'yeni20', 'type' => 'percent', 'value' => 20, 'min_order_amount' => 150,
            'max_discount' => 80, 'usage_limit' => 10,
        ])->assertCreated()
            ->assertJsonPath('data.code', 'YENI20')
            ->assertJsonPath('data.status', 'active')
            ->assertJsonPath('data.per_user_limit', 1)
            ->json('data.id');

        $this->assertDatabaseHas('activity_logs', ['action' => 'created', 'subject_type' => 'Coupon', 'subject_id' => $id]);

        // Aynı kod, yüzde > 100, sabit kuponda azami indirim ve tarih sırası reddedilir.
        $this->postJson('/api/admin/coupons', ['code' => 'YENI20', 'type' => 'fixed', 'value' => 5])
            ->assertStatus(422)->assertJsonValidationErrors('code');
        $this->postJson('/api/admin/coupons', ['code' => 'BUYUK', 'type' => 'percent', 'value' => 150])
            ->assertStatus(422)->assertJsonValidationErrors('value');
        $this->postJson('/api/admin/coupons', ['code' => 'SBT', 'type' => 'fixed', 'value' => 5, 'max_discount' => 5])
            ->assertStatus(422)->assertJsonValidationErrors('max_discount');
        $this->postJson('/api/admin/coupons', [
            'code' => 'TARIH', 'type' => 'fixed', 'value' => 5,
            'starts_at' => now()->addDays(5)->toDateString(), 'expires_at' => now()->toDateString(),
        ])->assertStatus(422)->assertJsonValidationErrors('expires_at');

        $this->putJson("/api/admin/coupons/{$id}", ['code' => 'YENI20', 'type' => 'percent', 'value' => 25, 'is_active' => false])
            ->assertOk()->assertJsonPath('data.value', 25)->assertJsonPath('data.status', 'inactive');

        $this->getJson('/api/admin/coupons?search=yeni')->assertOk()->assertJsonCount(1, 'data');
        $this->deleteJson("/api/admin/coupons/{$id}")->assertNoContent();
        $this->assertDatabaseMissing('coupons', ['id' => $id]);
    }

    public function test_used_coupon_cannot_be_deleted_and_usage_is_reported(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);
        $coupon = $this->coupon(['code' => 'KULLANILDI', 'usage_limit' => 1]);
        $this->place(User::factory()->create(), $this->cart($book), 'KULLANILDI')->assertCreated();

        $this->actingAs(User::factory()->admin()->create(), 'sanctum');

        $this->getJson('/api/admin/coupons')
            ->assertJsonPath('data.0.used_count', 1)->assertJsonPath('data.0.status', 'exhausted');
        $this->deleteJson("/api/admin/coupons/{$coupon->id}")->assertStatus(409);
    }

    public function test_cancelled_order_does_not_count_as_used_in_admin_list(): void
    {
        $coupon = $this->coupon(['code' => 'IPTAL']);
        Order::factory()->create(['coupon_id' => $coupon->id, 'coupon_code' => 'IPTAL', 'status' => OrderStatus::Cancelled]);

        $this->actingAs(User::factory()->admin()->create(), 'sanctum')
            ->getJson('/api/admin/coupons')->assertJsonPath('data.0.used_count', 0);
    }

    public function test_first_order_only_coupon_is_for_customers_without_orders(): void
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 20]);
        $this->coupon(['code' => 'ILKSIPARIS', 'first_order_only' => true, 'per_user_limit' => 5]);

        $newbie = User::factory()->create();
        $veteran = User::factory()->create();
        $this->place($veteran, $this->cart($book), null)->assertCreated();

        // Siparişi olan müşteri kullanamaz; hiç siparişi olmayan kullanabilir.
        $this->preview($veteran, $this->cart($book), 'ILKSIPARIS')
            ->assertStatus(422)->assertJsonValidationErrors('coupon_code');
        $this->place($veteran, $this->cart($book), 'ILKSIPARIS')->assertStatus(422);
        $this->preview($newbie, $this->cart($book), 'ILKSIPARIS')->assertOk();
        $order = $this->place($newbie, $this->cart($book), 'ILKSIPARIS')->assertCreated()->json('data');

        // İlk sipariş iptal edilirse müşteri yeniden "ilk sipariş" durumuna döner.
        $this->actingAs($newbie, 'sanctum')->postJson("/api/orders/{$order['id']}/cancel")->assertOk();
        $this->preview($newbie, $this->cart($book), 'ILKSIPARIS')->assertOk();
    }

    public function test_admin_can_set_first_order_only(): void
    {
        $this->actingAs(User::factory()->admin()->create(), 'sanctum');

        $id = $this->postJson('/api/admin/coupons', ['code' => 'ILK15', 'type' => 'percent', 'value' => 15, 'first_order_only' => true])
            ->assertCreated()->assertJsonPath('data.first_order_only', true)->json('data.id');

        $this->putJson("/api/admin/coupons/{$id}", ['code' => 'ILK15', 'type' => 'percent', 'value' => 15, 'first_order_only' => false])
            ->assertOk()->assertJsonPath('data.first_order_only', false);

        $this->postJson('/api/admin/coupons', ['code' => 'NORMAL', 'type' => 'fixed', 'value' => 5])
            ->assertCreated()->assertJsonPath('data.first_order_only', false);
    }

    public function test_customer_can_list_available_coupons_dynamically(): void
    {
        $this->coupon(['code' => 'GENEL10', 'is_active' => true]);
        $this->coupon(['code' => 'PASIF', 'is_active' => false]);
        $this->coupon(['code' => 'ILK', 'is_active' => true, 'first_order_only' => true]);

        $newbie = User::factory()->create();
        $res = $this->actingAs($newbie, 'sanctum')->getJson('/api/coupons')
            ->assertOk()
            ->json('data');

        $codes = array_column($res, 'code');
        $this->assertContains('GENEL10', $codes);
        $this->assertContains('ILK', $codes);
        $this->assertNotContains('PASIF', $codes);

        // Siparişi olan müşteri için ILK listelenmez
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);
        $this->place($newbie, $this->cart($book), null)->assertCreated();

        $resAfter = $this->actingAs($newbie, 'sanctum')->getJson('/api/coupons')
            ->assertOk()
            ->json('data');
        $codesAfter = array_column($resAfter, 'code');
        $this->assertContains('GENEL10', $codesAfter);
        $this->assertNotContains('ILK', $codesAfter);
    }
}
