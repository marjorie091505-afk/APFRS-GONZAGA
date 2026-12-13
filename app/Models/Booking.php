<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Booking extends Model
{
    use HasFactory;

    protected $fillable = [
        'booking_reference',
        'passenger_id',
        'user_id',
        'flight_id',
        'passenger_seat_id',
        'baggage_fee',
        'total_paid',
        'payment_method',
        'cancelled_at',
        'confirmed_at',
        'cancellation_requested_at',
        'archived_at',
    ];

    protected function casts(): array
    {
        return [
            'baggage_fee' => 'decimal:2',
            'total_paid' => 'decimal:2',
            'cancelled_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'cancellation_requested_at' => 'datetime',
            'archived_at' => 'datetime',
        ];
    }

    // Add these two relationships:
    public function passenger(): BelongsTo
    {
        return $this->belongsTo(Passenger::class, 'passenger_id', 'id');
    }

    public function flight(): BelongsTo
    {
        return $this->belongsTo(Flight::class, 'flight_id', 'id');
    }

    public function seat(): BelongsTo
    {
        return $this->belongsTo(PassengerSeat::class, 'passenger_seat_id');
    }
}
