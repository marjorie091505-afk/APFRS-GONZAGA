<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Flight;
use App\Models\Passenger;
use App\Models\PassengerSeat;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class BookingService
{
    private const BAGGAGE_RATE_PER_KG = 500;
    private const BUSINESS_CLASS_FEE = 500;
    private const FIRST_CLASS_FEE = 600;
    private const WINDOW_SEAT_FEE = 300;

    private function seatClassFee(PassengerSeat $seat): float
    {
        return match (strtolower(trim($seat->seat_class))) {
            'business' => self::BUSINESS_CLASS_FEE,
            'first' => self::FIRST_CLASS_FEE,
            default => 0,
        };
    }

    private function windowSeatFee(PassengerSeat $seat): float
    {
        $seatLetter = strtoupper(substr(trim($seat->seat_number), -1));
        $windowLetters = match (strtolower(trim($seat->seat_class))) {
            'economy' => ['A', 'F'],
            'business' => ['A', 'D'],
            'first' => ['A', 'B'],
            default => [],
        };

        return in_array($seatLetter, $windowLetters, true) ? self::WINDOW_SEAT_FEE : 0;
    }

    private function baggageFee(array $data): float
    {
        if (array_key_exists('baggage_kg', $data)) {
            $weight = (float) $data['baggage_kg'];
            return round($weight * self::BAGGAGE_RATE_PER_KG, 2);
        }

        return round((float) ($data['baggage_fee'] ?? 0), 2);
    }

    public function createBooking(array $data, ?int $userId = null): Booking
    {
        return DB::transaction(function () use ($data, $userId) {
            $flight = Flight::query()
                ->lockForUpdate()
                ->findOrFail($data['flight_id']);

            if ($flight->departure_time->isPast()) {
                throw new InvalidArgumentException('Cannot book a flight that has already departed.');
            }

            $seat = PassengerSeat::query()
                ->lockForUpdate()
                ->findOrFail($data['passenger_seat_id']);

            if ((int) $seat->flight_id !== (int) $flight->id) {
                throw new InvalidArgumentException('Selected seat does not belong to this flight.');
            }

            if (! $seat->is_available || $this->seatNumberIsOccupied((int) $flight->id, $seat->seat_number)) {
                throw new InvalidArgumentException('Selected seat is already taken. Please choose another.');
            }

            $passenger = Passenger::firstOrCreate(
                ['passport_number' => strtoupper(trim($data['passport_number']))],
                ['full_name' => strip_tags(trim($data['full_name']))]
            );

            if (! $passenger->wasRecentlyCreated) {
                $passenger->update(['full_name' => strip_tags(trim($data['full_name']))]);
            }

            $baseFare = round((float) $flight->base_fare, 2);
            $baggageFee = $this->baggageFee($data);
            $seatClassFee = $this->seatClassFee($seat);
            $windowSeatFee = $this->windowSeatFee($seat);

            $seat->update(['is_available' => false]);

            $booking = Booking::create([
                'booking_reference' => $this->generateBookingReference(),
                'passenger_id' => $passenger->id,
                'user_id' => $userId,
                'flight_id' => $flight->id,
                'passenger_seat_id' => $seat->id,
                'baggage_fee' => $baggageFee,
                'total_paid' => round($baseFare + $baggageFee + $seatClassFee + $windowSeatFee, 2),
            ]);

            return $booking;
        });
    }

    public function updateBooking(Booking $booking, array $data): Booking
    {
        return DB::transaction(function () use ($booking, $data) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->cancelled_at !== null) {
                throw new InvalidArgumentException('Cancelled reservations cannot be edited.');
            }

            $flightIds = array_values(array_unique([(int) $booking->flight_id, (int) $data['flight_id']]));
            sort($flightIds);

            $flights = Flight::query()
                ->whereIn('id', $flightIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');
            $flight = $flights->get((int) $data['flight_id']);

            if (! $flight) {
                throw new InvalidArgumentException('Selected flight is no longer available.');
            }

            $newSeat = PassengerSeat::query()
                ->lockForUpdate()
                ->findOrFail($data['passenger_seat_id']);

            if ((int) $newSeat->flight_id !== (int) $flight->id) {
                throw new InvalidArgumentException('Selected seat does not belong to this flight.');
            }

            $isCurrentSeat = (int) $booking->passenger_seat_id === (int) $newSeat->id;
            $seatNumberIsOccupied = $this->seatNumberIsOccupied(
                (int) $flight->id,
                $newSeat->seat_number,
                (int) $booking->id
            );

            if ($seatNumberIsOccupied || (! $isCurrentSeat && ! $newSeat->is_available)) {
                throw new InvalidArgumentException('Selected seat is already taken.');
            }

            $currentSeat = null;
            if ($booking->passenger_seat_id !== null) {
                $currentSeat = $isCurrentSeat
                    ? $newSeat
                    : PassengerSeat::query()->lockForUpdate()->findOrFail($booking->passenger_seat_id);
            }

            if ($currentSeat && ! $isCurrentSeat) {
                $currentSeat->update([
                    'is_available' => ! $this->seatNumberIsOccupied(
                        (int) $currentSeat->flight_id,
                        $currentSeat->seat_number,
                        (int) $booking->id
                    ),
                ]);
            }

            $newSeat->update(['is_available' => false]);

            $passenger = Passenger::query()
                ->lockForUpdate()
                ->findOrFail($booking->passenger_id);
            $passenger->update([
                'passport_number' => strtoupper(trim($data['passport_number'])),
                'full_name' => strip_tags(trim($data['full_name'])),
            ]);

            $baggageFee = $this->baggageFee($data);
            $seatClassFee = $this->seatClassFee($newSeat);
            $windowSeatFee = $this->windowSeatFee($newSeat);
            $booking->update([
                'flight_id' => $flight->id,
                'passenger_seat_id' => $newSeat->id,
                'baggage_fee' => $baggageFee,
                'total_paid' => round((float) $flight->base_fare + $baggageFee + $seatClassFee + $windowSeatFee, 2),
            ]);

            return $booking->refresh();
        });
    }

    public function cancelBooking(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->cancelled_at !== null) {
                throw new InvalidArgumentException('This reservation has already been cancelled.');
            }

            $flight = Flight::query()
                ->lockForUpdate()
                ->findOrFail($booking->flight_id);

            if ($flight->departure_time->isPast()) {
                throw new InvalidArgumentException('Reservations cannot be cancelled after the flight has departed.');
            }

            $seat = $booking->passenger_seat_id !== null
                ? PassengerSeat::query()->lockForUpdate()->findOrFail($booking->passenger_seat_id)
                : null;

            $booking->update(['cancelled_at' => now()]);

            if ($seat) {
                $seat->update([
                    'is_available' => ! $this->seatNumberIsOccupied(
                        (int) $flight->id,
                        $seat->seat_number
                    ),
                ]);
            }
        });
    }

    public function deleteBooking(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            Flight::query()
                ->lockForUpdate()
                ->findOrFail($booking->flight_id);

            if ($booking->passenger_seat_id !== null) {
                $seat = PassengerSeat::query()
                    ->lockForUpdate()
                    ->findOrFail($booking->passenger_seat_id);

                $seat->update([
                    'is_available' => ! $this->seatNumberIsOccupied(
                        (int) $booking->flight_id,
                        $seat->seat_number,
                        (int) $booking->id
                    ),
                ]);
            }

            $booking->delete();
        });
    }

    private function seatNumberIsOccupied(int $flightId, string $seatNumber, ?int $exceptBookingId = null): bool
    {
        return Booking::query()
            ->where('flight_id', $flightId)
            ->whereNull('cancelled_at')
            ->when($exceptBookingId !== null, fn ($query) => $query->where('id', '!=', $exceptBookingId))
            ->whereHas('seat', fn ($query) => $query->where('seat_number', $seatNumber))
            ->exists();
    }

    private function generateBookingReference(): string
    {
        do {
            $reference = 'BK-'.Str::upper(Str::random(8));
        } while (Booking::query()->where('booking_reference', $reference)->exists());

        return $reference;
    }
}
