<?php

namespace App\Models;

use App\Enums\CouponType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    public const STATUS_SCHEDULED = 'scheduled';

    public const STATUS_EXPIRED = 'expired';

    public const STATUS_EXHAUSTED = 'exhausted';

    protected $fillable = [
        'code', 'description', 'type', 'value', 'min_order_amount', 'max_discount',
        'usage_limit', 'per_user_limit', 'first_order_only', 'starts_at', 'expires_at', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'type' => CouponType::class,
            'value' => 'decimal:2',
            'min_order_amount' => 'decimal:2',
            'max_discount' => 'decimal:2',
            'usage_limit' => 'integer',
            'per_user_limit' => 'integer',
            'first_order_only' => 'boolean',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    /** Kodlar her zaman büyük harfle saklanır; arama büyük/küçük harfe duyarsızdır. */
    public static function normalize(string $code): string
    {
        return mb_strtoupper(trim($code), 'UTF-8');
    }

    public function setCodeAttribute(string $value): void
    {
        $this->attributes['code'] = self::normalize($value);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /** İptal edilen siparişler kullanım hakkını harcamaz. */
    public function countedOrders(): HasMany
    {
        return $this->orders()->where('status', '!=', 'cancelled');
    }

    public function usedCount(): int
    {
        return $this->countedOrders()->count();
    }

    public function usedByUser(int $userId): int
    {
        return $this->countedOrders()->where('user_id', $userId)->count();
    }

    public function status(?int $used = null): string
    {
        if (! $this->is_active) {
            return self::STATUS_INACTIVE;
        }
        if ($this->starts_at?->isFuture()) {
            return self::STATUS_SCHEDULED;
        }
        if ($this->expires_at?->isPast()) {
            return self::STATUS_EXPIRED;
        }
        if ($this->usage_limit !== null && ($used ?? $this->usedCount()) >= $this->usage_limit) {
            return self::STATUS_EXHAUSTED;
        }

        return self::STATUS_ACTIVE;
    }
}
