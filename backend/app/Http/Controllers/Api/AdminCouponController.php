<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\ConflictException;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CouponRequest;
use App\Http\Resources\CouponResource;
use App\Models\Coupon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class AdminCouponController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'search' => ['nullable', 'string', 'max:50'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $coupons = Coupon::query()
            ->withCount(['orders as used_count' => fn ($q) => $q->where('status', '!=', 'cancelled')])
            ->when($request->search, fn ($q, $t) => $q->where(fn ($w) => $w
                ->where('code', 'like', '%'.Coupon::normalize($t).'%')
                ->orWhere('description', 'like', "%{$t}%")))
            ->latest('id')
            ->paginate($request->integer('per_page', 50))
            ->withQueryString();

        return CouponResource::collection($coupons);
    }

    public function store(CouponRequest $request): JsonResponse
    {
        $coupon = Coupon::create($request->couponData());

        return (new CouponResource($coupon))->response()->setStatusCode(201);
    }

    public function update(CouponRequest $request, Coupon $coupon): CouponResource
    {
        $coupon->update($request->couponData());

        return new CouponResource($coupon->fresh());
    }

    public function destroy(Coupon $coupon): JsonResponse
    {
        // Kullanılmış kuponun geçmişi raporlarda anlam taşır; silmek yerine pasife alınır.
        if ($coupon->orders()->exists()) {
            throw new ConflictException('Siparişlerde kullanılmış kupon silinemez; pasife alabilirsiniz.');
        }

        $coupon->delete();

        return response()->json(null, 204);
    }
}
