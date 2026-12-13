<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreBookingRequest;
use App\Models\Airport;
use App\Models\Booking;
use App\Models\Flight;
use App\Services\BookingService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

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
                'bookings.payment_method',
                'bookings.cancelled_at',
                'bookings.confirmed_at',
                'bookings.cancellation_requested_at',
                'bookings.archived_at',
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
        $archived = $user->is_admin && request()->boolean('archived');

        if ($archived) {
            $query->whereNotNull('bookings.archived_at');
        } else {
            $query->whereNull('bookings.archived_at');
        }

        if (! $user->is_admin) {
            $query->where('bookings.user_id', $user->getKey());
        }

        $bookings = $query->paginate(10)->withQueryString();

        return Inertia::render('bookings/index', compact('bookings', 'archived'));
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
            ->whereNull('cancelled_at')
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
                ->with('success', 'Reservation submitted and is awaiting admin confirmation.');
        } catch (InvalidArgumentException $e) {
            return back()->withInput()->withErrors(['passenger_seat_id' => $e->getMessage()]);
        }
    }

    public function cancel(Booking $booking): RedirectResponse
    {
        $user = $this->authenticatedUser();
        abort_unless($user->is_admin || (int) $booking->user_id === (int) $user->getKey(), 403);

        try {
            if ($user->is_admin) {
                $this->service->cancelBooking($booking);
            } else {
                $this->service->requestCancellation($booking);
            }
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index')->with('error', $e->getMessage());
        }

        if (! $user->is_admin) {
            return redirect()->route('bookings.index')
                ->with('success', 'Cancellation request sent to the admin for approval.');
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Reservation cancelled. Its transaction remains in your booking history.');
    }

    public function approveCancellation(Booking $booking): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        try {
            $this->service->approveCancellationRequest($booking);
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index')->with('error', $e->getMessage());
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Cancellation approved. The reservation was cancelled and its seat released.');
    }

    public function rejectCancellation(Booking $booking): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        try {
            $this->service->rejectCancellationRequest($booking);
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index')->with('error', $e->getMessage());
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Cancellation request rejected. The reservation remains active.');
    }

    public function confirm(Booking $booking): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        try {
            $this->service->confirmBooking($booking);
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index')->with('error', $e->getMessage());
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Reservation confirmed and added to revenue.');
    }

    public function archive(Booking $booking): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        try {
            $this->service->archiveBooking($booking);
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index')->with('error', $e->getMessage());
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Booking archived. You can restore it from Archived bookings.');
    }

    public function restore(Booking $booking): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        try {
            $this->service->restoreBooking($booking);
        } catch (InvalidArgumentException $e) {
            return redirect()->route('bookings.index', ['archived' => 1])->with('error', $e->getMessage());
        }

        return redirect()->route('bookings.index')
            ->with('success', 'Booking restored to active bookings.');
    }
}
