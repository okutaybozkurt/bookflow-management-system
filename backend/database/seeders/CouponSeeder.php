<?php

namespace Database\Seeders;

use App\Enums\CouponType;
use App\Models\Coupon;
use Illuminate\Database\Seeder;

/** Demo ve sunum için örnek kuponlar (farklı türler ve durumlar). */
class CouponSeeder extends Seeder
{
    public function run(): void
    {
        $coupons = [
            ['code' => 'HOSGELDIN10', 'description' => 'İlk siparişe özel %10 indirim', 'type' => CouponType::Percent,
                'value' => 10, 'min_order_amount' => 0, 'max_discount' => 75, 'per_user_limit' => 1, 'first_order_only' => true],
            ['code' => 'KITAP50', 'description' => '300 TL ve üzeri alışverişte 50 TL indirim', 'type' => CouponType::Fixed,
                'value' => 50, 'min_order_amount' => 300, 'per_user_limit' => 3, 'usage_limit' => 100],
            ['code' => 'YAZ25', 'description' => 'Sınırlı süreli %25 indirim', 'type' => CouponType::Percent,
                'value' => 25, 'min_order_amount' => 200, 'max_discount' => 150, 'per_user_limit' => 1,
                'usage_limit' => 50, 'expires_at' => now()->addMonths(2)],
            ['code' => 'ESKIKAMPANYA', 'description' => 'Süresi dolmuş örnek kampanya', 'type' => CouponType::Percent,
                'value' => 15, 'min_order_amount' => 0, 'per_user_limit' => 1,
                'starts_at' => now()->subMonths(3), 'expires_at' => now()->subMonth()],
        ];

        foreach ($coupons as $data) {
            Coupon::updateOrCreate(['code' => $data['code']], $data + ['is_active' => true]);
        }
    }
}
