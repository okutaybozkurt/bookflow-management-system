<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Review extends Model
{
    protected $fillable = ['user_id', 'book_id', 'rating', 'comment'];

    protected function casts(): array
    {
        return ['rating' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    public function book(): BelongsTo
    {
        /** Kitap sonradan silinse (soft delete) bile yorum geçmişi yönetici panelinde görünür kalır. */
        return $this->belongsTo(Book::class)->withTrashed();
    }

    /** İşlem kayıtlarında gösterilecek ad: "Kitap adı (4/5)". */
    public function activityLabel(): string
    {
        return ($this->book?->title ?? 'Kitap #'.$this->book_id)." ({$this->rating}/5)";
    }
}
