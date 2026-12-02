<?php

namespace App\Enums;

enum CouponType: string
{
    case Percent = 'percent';
    case Fixed = 'fixed';

    /** Ara toplama uygulanacak indirim tutarı (kuruş hassasiyetinde). */
    public function discountFor(float $subtotal, float $value, ?float $maxDiscount): float
    {
        $discount = match ($this) {
            self::Percent => $subtotal * $value / 100,
            self::Fixed => $value,
        };

        if ($this === self::Percent && $maxDiscount !== null) {
            $discount = min($discount, $maxDiscount);
        }

        // İndirim hiçbir zaman ara toplamı aşamaz (sipariş negatif olmaz).
        return round(min($discount, $subtotal), 2);
    }
}
