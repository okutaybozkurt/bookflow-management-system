<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateSettingsRequest;
use App\Services\ActivityLogger;
use App\Services\SettingService;
use Illuminate\Http\JsonResponse;

class SettingController extends Controller
{
    public function __construct(
        private readonly SettingService $settings,
        private readonly ActivityLogger $logger,
    ) {}

    public function show(): JsonResponse
    {
        return response()->json(['data' => $this->settings->all()]);
    }

    public function update(UpdateSettingsRequest $request): JsonResponse
    {
        $old = $this->settings->lowStockThreshold();
        $new = (int) $request->validated('low_stock_threshold');

        $this->settings->setLowStockThreshold($new);

        if ($old !== $new) {
            $this->logger->log('updated', "Düşük stok eşiği değişti: {$old} → {$new}", null, [
                'old' => ['low_stock_threshold' => $old], 'new' => ['low_stock_threshold' => $new],
            ]);
        }

        return response()->json(['data' => $this->settings->all()]);
    }
}
