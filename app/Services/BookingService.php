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
    private const FREE_BAGGAGE_ALLOWANCE_KG = 20;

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
        $weight = (float) ($data['baggage_kg'] ?? 0);

        return round(max(0, $weight - self::FREE_BAGGAGE_ALLOWANCE_KG) * self::BAGGAGE_RATE_PER_KG, 2);
    }

    public function createBooking(array $data, ?int $userId = null): Booking
    {
        return DB::transaction(function () use ($data, $userId) {
            $flight = Flight::query()
                ->lockForUpdate()
                ->findOrFail($data['flight_id']);

            if ($flight->cancelled_at !== null) {
                throw new InvalidArgumentException('Cannot book a cancelled flight.');
            }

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
                ['full_name' => mb_strtoupper(strip_tags(trim($data['full_name'])), 'UTF-8')]
            );

            if (! $passenger->wasRecentlyCreated) {
                $passenger->update(['full_name' => mb_strtoupper(strip_tags(trim($data['full_name'])), 'UTF-8')]);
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
                'payment_method' => 'online',
            ]);

            return $booking;
        });
    }

    public function cancelBooking(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            $this->cancelLockedBooking($booking);
        });
    }

    public function requestCancellation(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->cancelled_at !== null) {
                throw new InvalidArgumentException('This reservation has already been cancelled.');
            }

            $this->ensureBookingIsActive($booking);

            if ($booking->confirmed_at !== null) {
                throw new InvalidArgumentException('Confirmed reservations cannot be cancelled by passengers.');
            }

            if ($booking->cancellation_requested_at !== null) {
                throw new InvalidArgumentException('A cancellation request is already pending for this reservation.');
            }

            $flight = Flight::query()
                ->lockForUpdate()
                ->findOrFail($booking->flight_id);

            if ($flight->departure_time->isPast()) {
                throw new InvalidArgumentException('Reservations cannot be cancelled after the flight has departed.');
            }

            $booking->update(['cancellation_requested_at' => now()]);
        });
    }

    public function approveCancellationRequest(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->cancelled_at !== null) {
                throw new InvalidArgumentException('This reservation has already been cancelled.');
            }

            $this->ensureBookingIsActive($booking);

            if ($booking->cancellation_requested_at === null) {
                throw new InvalidArgumentException('This reservation has no pending cancellation request.');
            }

            $this->cancelLockedBooking($booking);
        });
    }

    public function rejectCancellationRequest(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->cancelled_at !== null) {
                throw new InvalidArgumentException('This reservation has already been cancelled.');
            }

            $this->ensureBookingIsActive($booking);

            if ($booking->cancellation_requested_at === null) {
                throw new InvalidArgumentException('This reservation has no pending cancellation request.');
            }

            $booking->update(['cancellation_requested_at' => null]);
        });
    }

    private function cancelLockedBooking(Booking $booking): void
    {
        if ($booking->cancelled_at !== null) {
            throw new InvalidArgumentException('This reservation has already been cancelled.');
        }

        $this->ensureBookingIsActive($booking);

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
    }

    public function confirmBooking(Booking $booking): Booking
    {
        return DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->cancelled_at !== null) {
                throw new InvalidArgumentException('Cancelled reservations cannot be confirmed.');
            }

            $this->ensureBookingIsActive($booking);

            if ($booking->confirmed_at !== null) {
                throw new InvalidArgumentException('This reservation has already been confirmed.');
            }

            if ($booking->cancellation_requested_at !== null) {
                throw new InvalidArgumentException('Reservations with a pending cancellation request cannot be confirmed.');
            }

            $flight = Flight::query()
                ->lockForUpdate()
                ->findOrFail($booking->flight_id);

            if ($flight->departure_time->isPast()) {
                throw new InvalidArgumentException('Reservations cannot be confirmed after the flight has departed.');
            }

            $booking->update(['confirmed_at' => now()]);

            return $booking->refresh();
        });
    }

    public function archiveBooking(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->archived_at !== null) {
                throw new InvalidArgumentException('This booking is already archived.');
            }

            if ($booking->cancellation_requested_at !== null) {
                throw new InvalidArgumentException('Resolve the pending cancellation request before archiving this booking.');
            }

            $booking->update(['archived_at' => now()]);
        });
    }

    public function restoreBooking(Booking $booking): void
    {
        DB::transaction(function () use ($booking) {
            $booking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->getKey());

            if ($booking->archived_at === null) {
                throw new InvalidArgumentException('This booking is not archived.');
            }

            $booking->update(['archived_at' => null]);
        });
    }

    private function ensureBookingIsActive(Booking $booking): void
    {
        if ($booking->archived_at !== null) {
            throw new InvalidArgumentException('Archived bookings must be restored before they can be changed.');
        }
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
