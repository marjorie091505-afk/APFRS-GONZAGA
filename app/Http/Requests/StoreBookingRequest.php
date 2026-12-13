<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBookingRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $firstName = $this->input('first_name');
        $lastName = $this->input('last_name');

        if (is_string($firstName) && is_string($lastName)) {
            $this->merge(['full_name' => trim($firstName.' '.$lastName)]);
        }
    }

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'passport_number' => ['required', 'string', 'max:20'],
            'first_name' => ['required', 'string', 'max:75', 'regex:/^[\p{L} ]+$/u'],
            'last_name' => ['required', 'string', 'max:75', 'regex:/^[\p{L} ]+$/u'],
            'full_name' => ['required', 'string', 'max:150', 'regex:/^[\p{L} ]+$/u'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:20'],
            'flight_id' => ['required', 'integer', 'exists:flights,id'],
            'passenger_seat_id' => ['required', 'integer', 'exists:passenger_seats,id'],
            'payment_method' => ['required', 'in:online'],
            'baggage_kg' => ['nullable', 'numeric', 'decimal:0,2', 'min:0', 'max:99'],
        ];
    }
}
