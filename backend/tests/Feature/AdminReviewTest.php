<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminReviewTest extends TestCase
{
    use RefreshDatabase;

    private function review(Book $book, User $user, int $rating, ?string $comment = null): Review
    {
        return Review::create(['book_id' => $book->id, 'user_id' => $user->id, 'rating' => $rating, 'comment' => $comment]);
    }

    public function test_review_endpoints_are_admin_only(): void
    {
        $paths = ['reviews', 'reviews/summary', 'reviews/books'];

        foreach ($paths as $p) {
            $this->getJson("/api/admin/{$p}")->assertStatus(401);
        }
        $this->actingAs(User::factory()->create(), 'sanctum');
        foreach ($paths as $p) {
            $this->getJson("/api/admin/{$p}")->assertStatus(403);
        }
        $review = $this->review(Book::factory()->create(), User::factory()->create(), 3);
        $this->deleteJson("/api/admin/reviews/{$review->id}")->assertStatus(403);
    }

    public function test_customer_review_shows_up_for_admin_with_book_and_customer(): void
    {
        $book = Book::factory()->create(['title' => 'Kürk Mantolu Madonna']);
        $customer = User::factory()->create(['name' => 'Ayşe Demir', 'email' => 'ayse@example.com']);

        // Müşteri kendi uç noktasından yorum yapar.
        $this->actingAs($customer, 'sanctum')
            ->postJson("/api/books/{$book->id}/reviews", ['rating' => 5, 'comment' => 'Harika bir kitap'])->assertCreated();

        $this->actingAs(User::factory()->admin()->create(), 'sanctum')
            ->getJson('/api/admin/reviews')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.rating', 5)
            ->assertJsonPath('data.0.comment', 'Harika bir kitap')
            ->assertJsonPath('data.0.book.title', 'Kürk Mantolu Madonna')
            ->assertJsonPath('data.0.user.name', 'Ayşe Demir')
            ->assertJsonPath('data.0.user.email', 'ayse@example.com');
    }

    public function test_filters_by_rating_book_and_search(): void
    {
        $a = Book::factory()->create(['title' => 'Simyacı']);
        $b = Book::factory()->create(['title' => 'Dönüşüm']);
        $u1 = User::factory()->create(['name' => 'Mehmet Kaya']);
        $u2 = User::factory()->create(['name' => 'Zeynep Aras']);
        $this->review($a, $u1, 5, 'Çok güzel');
        $this->review($a, $u2, 2, 'Beğenmedim');
        $this->review($b, $u1, 4, 'İdare eder');

        $this->actingAs(User::factory()->admin()->create(), 'sanctum');

        $this->getJson('/api/admin/reviews?rating=2')->assertJsonCount(1, 'data')->assertJsonPath('data.0.user.name', 'Zeynep Aras');
        $this->getJson("/api/admin/reviews?book_id={$b->id}")->assertJsonCount(1, 'data')->assertJsonPath('data.0.book.title', 'Dönüşüm');
        $this->getJson('/api/admin/reviews?search=Mehmet')->assertJsonCount(2, 'data');
        $this->getJson('/api/admin/reviews?search=' . urlencode('Simyacı'))->assertJsonCount(2, 'data');
        $this->getJson('/api/admin/reviews?search=' . urlencode('Beğenmedim'))->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/reviews?rating=9')->assertStatus(422)->assertJsonValidationErrors('rating');
    }

    public function test_summary_and_reviewed_books(): void
    {
        $a = Book::factory()->create(['title' => 'Birinci']);
        $b = Book::factory()->create(['title' => 'İkinci']);
        Book::factory()->create(['title' => 'Yorumsuz']);
        $this->review($a, User::factory()->create(), 5);
        $this->review($a, User::factory()->create(), 3);
        $this->review($b, User::factory()->create(), 4);

        $this->actingAs(User::factory()->admin()->create(), 'sanctum');

        $this->getJson('/api/admin/reviews/summary')->assertOk()
            ->assertJsonPath('data.total', 3)
            ->assertJsonPath('data.average_rating', 4)
            ->assertJsonPath('data.books_reviewed', 2)
            ->assertJsonPath('data.distribution.5', 1)
            ->assertJsonPath('data.distribution.3', 1)
            ->assertJsonPath('data.distribution.1', 0);

        $res = $this->getJson('/api/admin/reviews/books')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('meta.total', 2);
        $first = collect($res->json('data'))->firstWhere('title', 'Birinci');
        $this->assertSame(2, $first['reviews_count']);
        $this->assertEquals(4.0, $first['average_rating']);

        $this->getJson('/api/admin/reviews/books?search=' . urlencode('İkinci'))->assertJsonCount(1, 'data');
    }

    public function test_empty_state_summary(): void
    {
        $this->actingAs(User::factory()->admin()->create(), 'sanctum')
            ->getJson('/api/admin/reviews/summary')->assertOk()
            ->assertJsonPath('data.total', 0)->assertJsonPath('data.average_rating', null);
    }

    public function test_admin_can_delete_review_and_it_is_logged(): void
    {
        $book = Book::factory()->create(['title' => 'Uygunsuz Yorumlu']);
        $review = $this->review($book, User::factory()->create(), 1, 'Uygunsuz içerik');
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin, 'sanctum')->deleteJson("/api/admin/reviews/{$review->id}")->assertNoContent();

        $this->assertDatabaseMissing('reviews', ['id' => $review->id]);
        $this->assertDatabaseHas('activity_logs', ['action' => 'deleted', 'subject_type' => 'Review', 'user_id' => $admin->id]);
        $this->deleteJson("/api/admin/reviews/{$review->id}")->assertStatus(404);
    }

    public function test_new_customer_reviews_are_logged_and_deleted_books_stay_visible(): void
    {
        $book = Book::factory()->create(['title' => 'Silinecek Kitap']);
        $customer = User::factory()->create();

        $this->actingAs($customer, 'sanctum')->postJson("/api/books/{$book->id}/reviews", ['rating' => 4])->assertCreated();
        $this->assertDatabaseHas('activity_logs', ['action' => 'created', 'subject_type' => 'Review', 'user_id' => $customer->id]);

        $book->delete();

        $this->actingAs(User::factory()->admin()->create(), 'sanctum')
            ->getJson('/api/admin/reviews')->assertJsonPath('data.0.book.title', 'Silinecek Kitap')
            ->assertJsonPath('data.0.book.is_deleted', true);
        $this->getJson('/api/admin/reviews/books')->assertJsonCount(1, 'data')->assertJsonPath('data.0.is_deleted', true);
    }
}
