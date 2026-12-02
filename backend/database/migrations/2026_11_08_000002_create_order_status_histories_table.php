<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);
            $table->string('note', 255)->nullable();
            $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['order_id', 'created_at']);
        });

        $this->backfillExistingOrders();
    }

    public function down(): void
    {
        Schema::dropIfExists('order_status_histories');
    }

    /** Bu özellikten önce açılmış siparişler de çizelgede boş görünmesin. */
    private function backfillExistingOrders(): void
    {
        DB::table('orders')->orderBy('id')->each(function ($order) {
            DB::table('order_status_histories')->insert([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => 'pending',
                'note' => 'Sipariş oluşturuldu.',
                'changed_by' => $order->user_id,
                'created_at' => $order->created_at,
            ]);

            if ($order->status !== 'pending') {
                DB::table('order_status_histories')->insert([
                    'order_id' => $order->id,
                    'from_status' => 'pending',
                    'to_status' => $order->status,
                    'note' => null,
                    'changed_by' => null,
                    'created_at' => $order->updated_at ?? $order->created_at,
                ]);
            }
        });
    }
};

