<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreBookingRequest;
use App\Http\Requests\UpdateBookingRequest;
use App\Models\Airport;
use App\Models\Booking;
use App\Models\Flight;
use App\Services\BookingService;
use Illuminate\Http\RedirectResponse;
use InvalidArgumentException;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    public function __construct(private BookingService $service) {}

    public function index(): Response
    {
        $query = Booking::query()
            ->select([
                'bookings.id',
                'bookings.booking_reference',
                'bookings.passenger_id',
                'bookings.flight_id',
                'bookings.passenger_seat_id',
                'bookings.baggage_fee',
                'bookings.total_paid',
                'bookings.cancelled_at',
                'bookings.created_at',
            ])
            ->with([
                'passenger:id,passport_number,full_name',
                'flight:id,flight_number,origin_airport_id,destination_airport_id,departure_time,base_fare',
                'flight.originAirport:code,name,city,country',
                'flight.destinationAirport:code,name,city,country',
                'seat:id,flight_id,seat_number,seat_class,is_available',
            ])
            ->latest('bookings.created_at');

        $user = $this->authenticatedUser();
        if (! $user->is_admin) {
            $query->where('bookings.user_id', $user->getKey());
        }

        $bookings = $query->paginate(10);

        return Inertia::render('bookings/index', compact('bookings'));
    }

    public function create(): Response
    {
        $destinationCode = request()->query('destination');
        $destinationCode = is_string($destinationCode) && $destinationCode !== ''
            ? strtoupper($destinationCode)
            : null;
        $destinationCity = $destinationCode
            ? Airport::query()->where('code', $destinationCode)->value('city')
            : null;

        $query = Flight::query()
            ->select(['id', 'flight_number', 'origin_airport_id', 'destination_airport_id', 'departure_time', 'base_fare'])
            ->with([
                'originAirport:code,name,city,country',
                'destinationAirport:code,name,city,country',
                'availableSeats:id,flight_id,seat_number,seat_class,is_available',
            ])
            ->where('departure_time', '>=', now())
            ->orderBy('departure_time');

        if ($destinationCode !== null) {
            $query->where('destination_airport_id', $destinationCode);
        }

        return Inertia::render('bookings/create', [
            'flights' => $query->get(),
            'destinationCode' => $destinationCode,
            'destinationCity' => $destinationCity,
        ]);
    }

    public function store(StoreBookingRequest $request): RedirectResponse
    {
        try {
            $this->service->createBooking($request->validated(), (int) $this->authenticatedUser()->getKey());

            return redirect()->route('bookings.index')
                ->with('success', 'Reservation confirmed successfully.');
        } catch (InvalidArgumentException $e) {
            return back()->withInput()->withErrors(['passenger_seat_id' => $e->getMessage()]);
        }
    }

    public function update(UpdateBookingRequest $request, Booking $booking): RedirectResponse
    {
        try {
            abort_unless($this->authenticatedUser()->is_admin, 403);
            abort_if($booking->cancelled_at !== null, 409, 'Cancelled reservations cannot be edited.');
            $this->service->updateBooking($booking, $request->validated());

            return redirect()->route('bookings.index')
                ->with('success', 'Booking updated successfully.');
        } catch (InvalidArgumentException $e) {
            return back()->withInput()->withErrors(['passenger_seat_id' => $e->getMessage()]);
        }
    }

    public function cancel(Booking $booking): RedirectResponse
    {
        $user = $this->authenticatedUser();
        abort_unless($user->is_admin || (int) $booking->user_id === (int) $user->getKey(), 403);

        try {
            $this->service->cancelBooking($booking);
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index')->with('error', $e->getMessage());
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Reservation cancelled. Its transaction remains in your booking history.');
    }

    public function edit(Booking $booking): Response
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);
        abort_if($booking->cancelled_at !== null, 409, 'Cancelled reservations cannot be edited.');

        $booking->load([
            'passenger:id,passport_number,full_name',
            'seat:id,flight_id,seat_number,seat_class,is_available',
            'flight:id,flight_number,origin_airport_id,destination_airport_id,departure_time,base_fare',
            'flight.originAirport:code,name,city,country',
            'flight.destinationAirport:code,name,city,country',
        ]);
        $flights = Flight::query()
            ->select(['id', 'flight_number', 'origin_airport_id', 'destination_airport_id', 'departure_time', 'base_fare'])
            ->with([
                'originAirport:code,name,city,country',
                'destinationAirport:code,name,city,country',
                'passengerSeats:id,flight_id,seat_number,seat_class,is_available',
            ])
            ->orderBy('departure_time')
            ->get();

        return Inertia::render('bookings/edit', compact('booking', 'flights'));
    }

    public function destroy(Booking $booking): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        $this->service->deleteBooking($booking);

        return redirect()->route('bookings.index')
            ->with('success', 'Booking deleted successfully.');
    }
}
