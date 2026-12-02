<?php

namespace App\Services;

use App\Models\Setting;

/** Yönetici panelinden değiştirilebilen uygulama ayarları (anahtar/değer). */
class SettingService
{
    public const LOW_STOCK_THRESHOLD = 'low_stock_threshold';

    public const DEFAULT_LOW_STOCK_THRESHOLD = 5;

    public function lowStockThreshold(): int
    {
        $value = Setting::find(self::LOW_STOCK_THRESHOLD)?->value;

        return $value === null ? self::DEFAULT_LOW_STOCK_THRESHOLD : (int) $value;
    }

    public function setLowStockThreshold(int $threshold): void
    {
        Setting::updateOrCreate(['key' => self::LOW_STOCK_THRESHOLD], ['value' => (string) $threshold]);
    }

    public function all(): array
    {
        return ['low_stock_threshold' => $this->lowStockThreshold()];
    }
}
