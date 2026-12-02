<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return ['low_stock_threshold' => ['required', 'integer', 'min:0', 'max:1000']];
    }

    public function messages(): array
    {
        return [
            'low_stock_threshold.required' => 'Düşük stok eşiği zorunludur.',
            'low_stock_threshold.integer' => 'Düşük stok eşiği tam sayı olmalıdır.',
            'low_stock_threshold.min' => 'Düşük stok eşiği 0\'dan küçük olamaz.',
            'low_stock_threshold.max' => 'Düşük stok eşiği en fazla 1000 olabilir.',
        ];
    }
}
