<?php

namespace App\Http\Controllers;

use App\Models\Flight;
use App\Models\Airport;
use App\Http\Requests\IndexFlightRequest;
use App\Http\Requests\StoreFlightRequest;
use App\Services\DomainService;
use Database\Seeders\AirportSeeder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class FlightController extends Controller
{
    public function __construct(private DomainService $service) {}

    /**
     * Display a listing of the flights.
     */
    public function index(IndexFlightRequest $request): Response
    {
        $validated = $request->validated();
        $search = trim($validated['search'] ?? '');

        $flights = Flight::with([
            'originAirport',
            'destinationAirport',
            'availableSeats:id,flight_id,seat_number,seat_class,is_available',
        ])
            ->withCount('availableSeats')
            ->when($search !== '', function (Builder $query) use ($search) {
                $term = '%'.$search.'%';

                $query->where(function (Builder $query) use ($term) {
                    $query->where('flight_number', 'like', $term)
                        ->orWhereHas('originAirport', function (Builder $airportQuery) use ($term) {
                            $airportQuery->where('code', 'like', $term)
                                ->orWhere('name', 'like', $term)
                                ->orWhere('city', 'like', $term);
                        })
                        ->orWhereHas('destinationAirport', function (Builder $airportQuery) use ($term) {
                            $airportQuery->where('code', 'like', $term)
                                ->orWhere('name', 'like', $term)
                                ->orWhere('city', 'like', $term);
                        });
                });
            })
            ->orderBy('departure_time')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('flights/index', compact('flights', 'search'));
    }

    /**
     * Show the form for creating a new flight.
     */
    public function create()
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        if (Airport::count() === 0) {
            app(AirportSeeder::class)->run();
        }

        $airports = Airport::orderBy('code')->get();

        return Inertia::render('flights/create', compact('airports'));
    }

    /**
     * Store a newly created flight in storage.
     */
    public function store(StoreFlightRequest $request)
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        $validated = $request->validated();

        $this->service->createFlight($validated);

        return redirect()->route('flights.index')->with('success', 'Flight created successfully!');
    }

    public function destroy(Flight $flight): RedirectResponse
    {
        abort_unless($this->authenticatedUser()->is_admin, 403);

        if ($flight->bookings()->exists()) {
            return redirect()->route('flights.index')
                ->with('error', 'This flight cannot be deleted because it has existing bookings.');
        }

        $flight->delete();

        return redirect()->route('flights.index')
            ->with('success', 'Flight deleted successfully!');
    }
}
