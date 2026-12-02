<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderTimelineTest extends TestCase
{
    use RefreshDatabase;

    private function placeOrder(User $user): array
    {
        $book = Book::factory()->create(['price' => 100, 'stock' => 10]);

        return $this->actingAs($user, 'sanctum')->postJson('/api/orders', [
            'items' => [['book_id' => $book->id, 'quantity' => 1]],
            'shipping_address' => 'Atatürk Cad. No:1 Kadıköy İstanbul',
        ])->assertCreated()->json('data');
    }

    public function test_new_order_starts_a_timeline(): void
    {
        $order = $this->placeOrder(User::factory()->create());

        $this->assertCount(1, $order['timeline']);
        $this->assertSame('pending', $order['timeline'][0]['status']);
        $this->assertNull($order['timeline'][0]['from_status']);
        $this->assertSame('customer', $order['timeline'][0]['actor_role']);
        $this->assertDatabaseHas('order_status_histories', ['order_id' => $order['id'], 'to_status' => 'pending']);
    }

    public function test_admin_status_changes_are_recorded_with_note_and_actor(): void
    {
        $order = $this->placeOrder(User::factory()->create());
        $admin = User::factory()->admin()->create(['name' => 'Yönetici Ayşe']);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/orders/{$order['id']}/status", ['status' => 'shipped', 'note' => 'Takip no: 12345'])
            ->assertOk()
            ->assertJsonPath('data.timeline.1.status', 'shipped')
            ->assertJsonPath('data.timeline.1.from_status', 'pending')
            ->assertJsonPath('data.timeline.1.note', 'Takip no: 12345')
            ->assertJsonPath('data.timeline.1.actor_name', 'Yönetici Ayşe');

        $this->patchJson("/api/admin/orders/{$order['id']}/status", ['status' => 'delivered'])
            ->assertOk()->assertJsonCount(3, 'data.timeline')->assertJsonPath('data.timeline.2.note', null);
    }

    public function test_invalid_transition_leaves_timeline_untouched(): void
    {
        $order = $this->placeOrder(User::factory()->create());

        $this->actingAs(User::factory()->admin()->create(), 'sanctum')
            ->patchJson("/api/admin/orders/{$order['id']}/status", ['status' => 'delivered'])
            ->assertStatus(409);

        $this->assertDatabaseCount('order_status_histories', 1);
    }

    public function test_too_long_note_is_rejected(): void
    {
        $order = $this->placeOrder(User::factory()->create());

        $this->actingAs(User::factory()->admin()->create(), 'sanctum')
            ->patchJson("/api/admin/orders/{$order['id']}/status", ['status' => 'shipped', 'note' => str_repeat('a', 256)])
            ->assertStatus(422)->assertJsonValidationErrors('note');
    }

    public function test_customer_sees_own_timeline_without_staff_names(): void
    {
        $customer = User::factory()->create();
        $order = $this->placeOrder($customer);

        $this->actingAs(User::factory()->admin()->create(['name' => 'Gizli Admin']), 'sanctum')
            ->patchJson("/api/admin/orders/{$order['id']}/status", ['status' => 'shipped', 'note' => 'Kargoya verildi']);

        $res = $this->actingAs($customer, 'sanctum')->getJson('/api/orders')->assertOk();
        $res->assertJsonPath('data.0.timeline.1.status', 'shipped')
            ->assertJsonPath('data.0.timeline.1.note', 'Kargoya verildi')
            ->assertJsonPath('data.0.timeline.1.actor_role', 'admin')
            ->assertJsonPath('data.0.timeline.1.actor_name', null);
        $this->assertStringNotContainsString('Gizli Admin', $res->getContent());

        $this->getJson("/api/orders/{$order['id']}")->assertJsonCount(2, 'data.timeline');
    }

    public function test_customer_cancel_is_recorded_and_other_users_cannot_view(): void
    {
        $customer = User::factory()->create();
        $order = $this->placeOrder($customer);

        $this->actingAs($customer, 'sanctum')->postJson("/api/orders/{$order['id']}/cancel")
            ->assertOk()->assertJsonPath('data.timeline.1.status', 'cancelled')
            ->assertJsonPath('data.timeline.1.actor_role', 'customer');

        $this->actingAs(User::factory()->create(), 'sanctum')->getJson("/api/orders/{$order['id']}")->assertStatus(403);
    }

    public function test_orders_created_before_the_feature_get_a_backfilled_timeline(): void
    {
        // Çizelge tablosu doldurulmadan oluşturulmuş sipariş: arayüz boş çizelgeyle çökmemeli.
        $order = Order::factory()->create();

        $this->actingAs($order->user, 'sanctum')->getJson("/api/orders/{$order->id}")
            ->assertOk()->assertJsonCount(0, 'data.timeline');
    }
}
