<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Order */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'status' => $this->status->value,
            'subtotal' => (float) $this->subtotal,
            'shipping_fee' => (float) $this->shipping_fee,
            'coupon_code' => $this->coupon_code,
            'discount_amount' => (float) $this->discount_amount,
            'total' => (float) $this->total,
            'shipping_address' => $this->shipping_address,
            'created_at' => $this->created_at?->toIso8601String(),
            'customer' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
            ]),
            'timeline' => $this->whenLoaded('statusHistories', fn () => $this->statusHistories->map(
                fn ($h) => $this->timelineEntry($h, (bool) $request->user()?->isAdmin())
            )->values()),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($i) => [
                'book_id' => $i->book_id,
                'title' => $i->book?->title,
                'author' => $i->book?->author?->name,
                'cover_image' => $i->book ? (new BookResource($i->book))->toArray(request())['cover_image'] : null,
                'quantity' => $i->quantity,
                'unit_price' => (float) $i->unit_price,
                'line_total' => (float) $i->line_total,
            ])),
        ];
    }

    /** Müşteri yalnızca işlemi kimin (müşteri/yönetici) yaptığını görür; yönetici adı yalnızca panelde görünür. */
    private function timelineEntry($history, bool $forAdmin): array
    {
        return [
            'id' => $history->id,
            'from_status' => $history->from_status?->value,
            'status' => $history->to_status->value,
            'note' => $history->note,
            'actor_role' => $history->actor?->role?->value,
            'actor_name' => $forAdmin ? $history->actor?->name : null,
            'created_at' => $history->created_at?->toIso8601String(),
        ];
    }
}
