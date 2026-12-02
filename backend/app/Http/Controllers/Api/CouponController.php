<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\ApplyCouponRequest;
use App\Http\Resources\CouponResource;
use App\Models\Coupon;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Müşteri tarafı: aktif ve kullanılabilir kuponları listeler ve sepetteki kuponu önizler. */
class CouponController extends Controller
{
    public function __construct(private readonly OrderService $orders) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $hasPlacedOrder = $user->orders()->where('status', '!=', 'cancelled')->exists();

        $coupons = Coupon::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>=', now()))
            ->when($hasPlacedOrder, fn ($q) => $q->where('first_order_only', false))
            ->latest('id')
            ->get()
            ->filter(function (Coupon $coupon) use ($user) {
                if ($coupon->usage_limit !== null && $coupon->usedCount() >= $coupon->usage_limit) {
                    return false;
                }
                if ($coupon->per_user_limit !== null && $coupon->usedByUser($user->id) >= $coupon->per_user_limit) {
                    return false;
                }

                return true;
            })
            ->values();

        return CouponResource::collection($coupons);
    }

    public function validateCode(ApplyCouponRequest $request): JsonResponse
    {
        $preview = $this->orders->previewCoupon(
            $request->user(), $request->validated('items'), $request->validated('coupon_code')
        );

        return response()->json(['data' => [
            'coupon' => (new CouponResource($preview['coupon']))->toArray($request),
            'subtotal' => $preview['subtotal'],
            'discount' => $preview['discount'],
            'shipping_fee' => $preview['shipping_fee'],
            'total' => $preview['total'],
        ]]);
    }
}
