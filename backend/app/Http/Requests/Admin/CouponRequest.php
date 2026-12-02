<?php

namespace App\Http\Requests\Admin;

use App\Enums\CouponType;
use App\Models\Coupon;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class CouponRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->code)) {
            $this->merge(['code' => Coupon::normalize($this->code)]);
        }
    }

    public function rules(): array
    {
        $ignore = $this->route('coupon')?->id;

        return [
            'code' => ['required', 'string', 'min:3', 'max:30', 'regex:/^[A-Z0-9ÇĞİÖŞÜ_-]+$/u', Rule::unique('coupons', 'code')->ignore($ignore)],
            'description' => ['nullable', 'string', 'max:255'],
            'type' => ['required', Rule::enum(CouponType::class)],
            'value' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'max_discount' => ['nullable', 'numeric', 'gt:0', 'max:1000000'],
            'usage_limit' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'per_user_limit' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'first_order_only' => ['nullable', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', 'after:starts_at'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $v) {
            if ($this->type === CouponType::Percent->value && (float) $this->value > 100) {
                $v->errors()->add('value', 'Yüzde indirim 100\'den büyük olamaz.');
            }
            if ($this->type === CouponType::Fixed->value && $this->filled('max_discount')) {
                $v->errors()->add('max_discount', 'Azami indirim yalnızca yüzde kuponlarında kullanılır.');
            }
        }];
    }

    /** Boş bırakılan isteğe bağlı alanlara varsayılan değerler uygulanmış veri. */
    public function couponData(): array
    {
        $d = $this->validated();
        $d['min_order_amount'] ??= 0;
        $d['per_user_limit'] ??= 1;
        $d['is_active'] ??= true;
        $d['first_order_only'] ??= false;

        return $d;
    }

    public function messages(): array
    {
        return [
            'code.required' => 'Kupon kodu zorunludur.',
            'code.min' => 'Kupon kodu en az 3 karakter olmalıdır.',
            'code.regex' => 'Kupon kodu yalnızca harf, rakam, tire ve alt çizgi içerebilir.',
            'code.unique' => 'Bu kupon kodu zaten kullanılıyor.',
            'type.required' => 'İndirim türü zorunludur.',
            'value.required' => 'İndirim değeri zorunludur.',
            'value.gt' => 'İndirim değeri 0\'dan büyük olmalıdır.',
            'expires_at.after' => 'Bitiş tarihi başlangıç tarihinden sonra olmalıdır.',
        ];
    }
}
