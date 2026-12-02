<?php

namespace App\Services;

use App\Models\Book;
use App\Models\Review;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

/** Yönetici yorum raporları: özet, yorum yapılan kitaplar. */
class ReviewService
{
    /** @return array{total:int, average_rating:float|null, books_reviewed:int, distribution:array<int,int>} */
    public function summary(): array
    {
        $counts = Review::query()->selectRaw('rating, COUNT(*) as total')->groupBy('rating')->pluck('total', 'rating');
        $total = (int) $counts->sum();

        return [
            'total' => $total,
            'average_rating' => $total ? round((float) Review::avg('rating'), 2) : null,
            'books_reviewed' => Review::distinct('book_id')->count('book_id'),
            // 5 → 1 yıldız; yorumu olmayan puanlar 0 ile listelenir (grafikte kopukluk olmasın).
            'distribution' => collect(range(5, 1))->mapWithKeys(fn ($r) => [$r => (int) ($counts[$r] ?? 0)])->all(),
        ];
    }

    /** Yorum yapılmış kitaplar: yorum sayısı, ortalama puan, son yorum tarihi. */
    public function reviewedBooks(?string $search, int $perPage): LengthAwarePaginator
    {
        return Book::withTrashed()
            ->whereHas('reviews')
            ->with(['author:id,name'])
            ->withCount('reviews')
            ->withAvg('reviews', 'rating')
            ->withMax('reviews', 'created_at')
            ->when($search, fn ($q, $t) => $q->where(fn ($w) => $w
                ->where('title', 'like', "%{$t}%")
                ->orWhereHas('author', fn ($a) => $a->where('name', 'like', "%{$t}%"))))
            ->orderByDesc('reviews_max_created_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }
}
