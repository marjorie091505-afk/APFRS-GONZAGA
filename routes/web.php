<?php

use App\Http\Controllers\BookingController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FlightController;
use App\Models\Flight;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

// 1. Send signed-in users to the dashboard and show the landing page to guests
Route::get('/', function () {
    if (Auth::check()) {
        return redirect()->route('dashboard');
    }

    $scheduledRoutes = Flight::query()
        ->select(['origin_airport_id', 'destination_airport_id'])
        ->selectRaw('COUNT(*) as flight_count')
        ->with([
            'originAirport:code,city',
            'destinationAirport:code,city',
        ])
        ->whereNull('cancelled_at')
        ->where('departure_time', '>=', now())
        ->groupBy('origin_airport_id', 'destination_airport_id')
        ->orderBy('origin_airport_id')
        ->orderBy('destination_airport_id')
        ->get()
        ->map(fn (Flight $flight) => [
            'origin' => $flight->originAirport?->city ?? $flight->origin_airport_id,
            'destination' => $flight->destinationAirport?->city ?? $flight->destination_airport_id,
            'frequency' => (int) $flight->flight_count,
        ])
        ->values();

    return Inertia::render('landing', compact('scheduledRoutes'));
});

// 2. Dashboard
Route::get('/dashboard', [DashboardController::class, 'index'])
    ->middleware(['auth', 'verified'])
    ->name('dashboard');

// 3. Protect your system (Only logged-in users can see these)
Route::middleware('auth')->group(function () {
    Route::get('/flights', [FlightController::class, 'index'])->name('flights.index');

    Route::get('/bookings', [BookingController::class, 'index'])->name('bookings.index');
    Route::get('/bookings/create', [BookingController::class, 'create'])->name('bookings.create');
    Route::post('/bookings', [BookingController::class, 'store'])->name('bookings.store');
    Route::patch('/bookings/{booking}/cancel', [BookingController::class, 'cancel'])->name('bookings.cancel');

    Route::middleware('admin')->group(function () {
        Route::patch('/bookings/{booking}/confirm', [BookingController::class, 'confirm'])->name('bookings.confirm');
        Route::patch('/bookings/{booking}/cancellation/approve', [BookingController::class, 'approveCancellation'])->name('bookings.cancellation.approve');
        Route::patch('/bookings/{booking}/cancellation/reject', [BookingController::class, 'rejectCancellation'])->name('bookings.cancellation.reject');
        Route::patch('/bookings/{booking}/archive', [BookingController::class, 'archive'])->name('bookings.archive');
        Route::patch('/bookings/{booking}/restore', [BookingController::class, 'restore'])->name('bookings.restore');
        Route::get('/flights/create', [FlightController::class, 'create'])->name('flights.create');
        Route::post('/flights', [FlightController::class, 'store'])->name('flights.store');
        Route::patch('/flights/{flight}/cancel', [FlightController::class, 'cancel'])->name('flights.cancel');
        Route::delete('/flights/{flight}', [FlightController::class, 'destroy'])->name('flights.destroy');

    });
});

// 4. This loads the login and register forms
require __DIR__.'/auth.php';
require __DIR__.'/settings.php';
