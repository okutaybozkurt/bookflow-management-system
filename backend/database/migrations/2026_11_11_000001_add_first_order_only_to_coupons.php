<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('coupons', function (Blueprint $table) {
            // true ise yalnızca hiç (iptal edilmemiş) siparişi olmayan müşteriler kullanabilir.
            $table->boolean('first_order_only')->default(false)->after('per_user_limit');
        });
    }

    public function down(): void
    {
        Schema::table('coupons', function (Blueprint $table) {
            $table->dropColumn('first_order_only');
        });
    }
};
