<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdminReviewResource;
use App\Models\Review;
use App\Services\ReviewService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

/** Yönetici: müşteri yorumlarını izleme ve uygunsuz yorumu kaldırma. */
class AdminReviewController extends Controller
{
    public function __construct(private readonly ReviewService $reviews) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'rating' => ['nullable', 'integer', 'between:1,5'],
            'book_id' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $reviews = Review::query()
            ->with(['book.author', 'user'])
            ->when($request->rating, fn ($q, $r) => $q->where('rating', $r))
            ->when($request->book_id, fn ($q, $id) => $q->where('book_id', $id))
            ->when($request->search, fn ($q, $t) => $q->where(fn ($w) => $w
                ->where('comment', 'like', "%{$t}%")
                ->orWhereHas('book', fn ($b) => $b->withTrashed()->where('title', 'like', "%{$t}%"))
                ->orWhereHas('user', fn ($u) => $u->withTrashed()
                    ->where('name', 'like', "%{$t}%")->orWhere('email', 'like', "%{$t}%"))))
            ->latest('id')
            ->paginate($request->integer('per_page', 15))
            ->withQueryString();

        return AdminReviewResource::collection($reviews);
    }

    public function summary(): JsonResponse
    {
        return response()->json(['data' => $this->reviews->summary()]);
    }

    /** Yorum yapılmış kitaplar (kitap bazlı özet). */
    public function books(Request $request): JsonResponse
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $page = $this->reviews->reviewedBooks($request->search, $request->integer('per_page', 15));

        return response()->json([
            'data' => $page->getCollection()->map(fn ($b) => [
                'id' => $b->id,
                'title' => $b->title,
                'author' => $b->author?->name,
                'is_deleted' => $b->trashed(),
                'reviews_count' => (int) $b->reviews_count,
                'average_rating' => round((float) $b->reviews_avg_rating, 2),
                'last_review_at' => $b->reviews_max_created_at
                    ? \Illuminate\Support\Carbon::parse($b->reviews_max_created_at)->toIso8601String() : null,
            ])->values(),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function destroy(Review $review): Response
    {
        $this->authorize('delete', $review); // yönetici her yorumu silebilir
        $review->delete();

        return response()->noContent();
    }
}
