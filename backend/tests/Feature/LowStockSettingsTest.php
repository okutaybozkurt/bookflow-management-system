<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LowStockSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs(User::factory()->admin()->create(), 'sanctum');
    }

    public function test_default_threshold_is_five(): void
    {
        $this->getJson('/api/admin/settings')->assertOk()->assertJsonPath('data.low_stock_threshold', 5);
    }

    public function test_threshold_is_configurable_and_drives_the_low_stock_report(): void
    {
        Book::factory()->create(['title' => 'Bitti', 'stock' => 0]);
        Book::factory()->create(['title' => 'Az', 'stock' => 4]);
        Book::factory()->create(['title' => 'Orta', 'stock' => 8]);
        Book::factory()->create(['title' => 'Bol', 'stock' => 50]);

        $this->getJson('/api/admin/reports/low-stock')
            ->assertOk()->assertJsonPath('meta.threshold', 5)->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'Bitti')->assertJsonPath('data.1.title', 'Az');

        $this->putJson('/api/admin/settings', ['low_stock_threshold' => 10])
            ->assertOk()->assertJsonPath('data.low_stock_threshold', 10);

        $this->getJson('/api/admin/reports/low-stock')->assertJsonPath('meta.threshold', 10)->assertJsonCount(3, 'data');
        $this->getJson('/api/admin/reports/summary')
            ->assertJsonPath('data.low_stock_count', 3)
            ->assertJsonPath('data.out_of_stock_count', 1)
            ->assertJsonPath('data.low_stock_threshold', 10);

        $this->assertDatabaseHas('activity_logs', ['action' => 'updated']);
    }

    public function test_inactive_books_are_not_reported(): void
    {
        Book::factory()->create(['title' => 'Pasif', 'stock' => 0, 'is_active' => false]);

        $this->getJson('/api/admin/reports/low-stock')->assertJsonCount(0, 'data');
        $this->getJson('/api/admin/reports/summary')
            ->assertJsonPath('data.low_stock_count', 0)->assertJsonPath('data.out_of_stock_count', 0);
    }

    public function test_threshold_validation(): void
    {
        foreach ([-1, 'abc', 1001, null] as $bad) {
            $this->putJson('/api/admin/settings', ['low_stock_threshold' => $bad])
                ->assertStatus(422)->assertJsonValidationErrors('low_stock_threshold');
        }

        $this->putJson('/api/admin/settings', ['low_stock_threshold' => 0])->assertOk();
    }

    public function test_settings_are_admin_only(): void
    {
        $this->app['auth']->forgetGuards();
        $this->actingAs(User::factory()->create(), 'sanctum');

        $this->getJson('/api/admin/settings')->assertStatus(403);
        $this->putJson('/api/admin/settings', ['low_stock_threshold' => 1])->assertStatus(403);
    }
}
