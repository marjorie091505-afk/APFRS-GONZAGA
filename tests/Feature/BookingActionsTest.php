<?php

namespace Tests\Feature;

use App\Models\Airport;
use App\Models\Booking;
use App\Models\Flight;
use App\Models\Passenger;
use App\Models\PassengerSeat;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BookingActionsTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_archive_and_restore_booking_without_deleting_it(): void
    {
        $booking = $this->createBooking();
        $booking->update(['confirmed_at' => now()]);
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get('/bookings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('bookings/index')
                ->where('auth.user.is_admin', true)
                ->where('archived', false)
                ->where('bookings.data.0.booking_reference', $booking->booking_reference)
            );

        $this->patch(route('bookings.archive', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Booking archived. You can restore it from Archived bookings.');

        $this->assertNotNull($booking->fresh()->archived_at);
        $this->assertDatabaseHas('bookings', ['id' => $booking->id]);
        $this->assertDatabaseHas('passenger_seats', ['id' => $booking->passenger_seat_id, 'is_available' => false]);

        $this->actingAs($admin)
            ->get('/bookings')
            ->assertInertia(fn (Assert $page) => $page
                ->where('archived', false)
                ->has('bookings.data', 0)
            );

        $this->get(route('bookings.index', ['archived' => 1]))
            ->assertInertia(fn (Assert $page) => $page
                ->where('archived', true)
                ->has('bookings.data', 1)
                ->where('bookings.data.0.booking_reference', $booking->booking_reference)
            );

        $this->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.bookings', 0)
                ->where('stats.revenue', 2500)
                ->has('recentBookings', 0)
            );

        $this->patch(route('bookings.restore', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Booking restored to active bookings.');

        $this->assertNull($booking->fresh()->archived_at);
        $this->get('/bookings')
            ->assertInertia(fn (Assert $page) => $page
                ->where('archived', false)
                ->has('bookings.data', 1)
            );
    }

    public function test_passengers_only_see_their_own_bookings_while_admins_see_all(): void
    {
        $passenger = User::factory()->create();
        $otherPassenger = User::factory()->create();
        $ownBooking = $this->createBooking($passenger, 'BK-OWNER001', 'GA201', 'P120001');
        $ownBooking->update([
            'baggage_fee' => 1250,
            'total_paid' => 3750,
        ]);
        $this->createBooking($otherPassenger, 'BK-OWNER002', 'GA202', 'P120002');

        $this->actingAs($passenger)
            ->get('/bookings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('bookings/index')
                ->has('bookings.data', 1)
                ->where('bookings.data.0.booking_reference', 'BK-OWNER001')
                ->where('bookings.data.0.baggage_fee', '1250.00')
                ->where('bookings.data.0.total_paid', '3750.00')
            );

        $this->actingAs(User::factory()->create(['is_admin' => true]))
            ->get('/bookings')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('bookings/index')
                ->has('bookings.data', 2)
            );
    }

    public function test_passenger_cancellation_request_requires_admin_approval_to_release_its_seat(): void
    {
        $passenger = User::factory()->create();
        $booking = $this->createBooking($passenger, 'BK-CANCEL01', 'GA301', 'P130001');
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($passenger)
            ->patch(route('bookings.cancel', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Cancellation request sent to the admin for approval.');

        $this->assertNotNull($booking->fresh()->cancellation_requested_at);
        $this->assertNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => false,
        ]);
        $this->assertSame(0, Flight::findOrFail($booking->flight_id)->availableSeats()->count());

        $this->actingAs($passenger)
            ->get('/bookings')
            ->assertInertia(fn (Assert $page) => $page
                ->where('bookings.data.0.booking_reference', 'BK-CANCEL01')
                ->has('bookings.data.0.cancellation_requested_at')
            );

        $this->actingAs($admin)
            ->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('stats.revenue', 0));

        $this->actingAs($admin)
            ->patch(route('bookings.cancellation.approve', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Cancellation approved. The reservation was cancelled and its seat released.');

        $this->assertNotNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => true,
        ]);
        $this->assertSame(1, Flight::findOrFail($booking->flight_id)->availableSeats()->count());

        $this->actingAs($admin)
            ->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('stats.revenue', 0));

        $this->actingAs($passenger)->get('/bookings')
            ->assertInertia(fn (Assert $page) => $page
                ->has('bookings.data', 1)
                ->has('bookings.data.0.cancelled_at')
                ->where('bookings.data.0.total_paid', '2500.00')
            );
    }

    public function test_passenger_cannot_request_cancellation_after_admin_confirms_booking(): void
    {
        $passenger = User::factory()->create();
        $booking = $this->createBooking($passenger, 'BK-CONFIRM1', 'GA306', 'P130006');
        $booking->update(['confirmed_at' => now()]);

        $this->actingAs($passenger)
            ->patch(route('bookings.cancel', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('error', 'Confirmed reservations cannot be cancelled by passengers.');

        $this->assertNull($booking->fresh()->cancellation_requested_at);
        $this->assertNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => false,
        ]);

        $this->actingAs(User::factory()->create(['is_admin' => true]))
            ->patch(route('bookings.cancel', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Reservation cancelled. Its transaction remains in your booking history.');

        $this->assertNotNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => true,
        ]);
    }

    public function test_admin_can_reject_a_cancellation_request_and_keep_booking_active(): void
    {
        $passenger = User::factory()->create();
        $booking = $this->createBooking($passenger, 'BK-REJECT01', 'GA304', 'P130004');

        $this->actingAs($passenger)
            ->patch(route('bookings.cancel', $booking))
            ->assertSessionHas('success');

        $this->actingAs(User::factory()->create(['is_admin' => true]))
            ->patch(route('bookings.cancellation.reject', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Cancellation request rejected. The reservation remains active.');

        $this->assertNull($booking->fresh()->cancellation_requested_at);
        $this->assertNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => false,
        ]);
    }

    public function test_only_admins_can_approve_or_reject_cancellation_requests(): void
    {
        $passenger = User::factory()->create();
        $booking = $this->createBooking($passenger, 'BK-DECIDE01', 'GA305', 'P130005');

        $this->actingAs($passenger)
            ->patch(route('bookings.cancel', $booking))
            ->assertSessionHas('success');

        $this->actingAs($passenger)
            ->patch(route('bookings.cancellation.approve', $booking))
            ->assertForbidden();

        $this->actingAs($passenger)
            ->patch(route('bookings.cancellation.reject', $booking))
            ->assertForbidden();

        $this->assertNotNull($booking->fresh()->cancellation_requested_at);
        $this->assertNull($booking->fresh()->cancelled_at);
    }

    public function test_passenger_cannot_cancel_another_passengers_booking(): void
    {
        $booking = $this->createBooking(User::factory()->create(), 'BK-CANCEL02', 'GA302', 'P130002');

        $this->actingAs(User::factory()->create())
            ->patch(route('bookings.cancel', $booking))
            ->assertForbidden();

        $this->assertNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => false,
        ]);
    }

    public function test_admin_can_confirm_a_pending_booking_once_and_it_counts_as_revenue(): void
    {
        $booking = $this->createBooking();
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->patch(route('bookings.confirm', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('success', 'Reservation confirmed and added to revenue.');

        $confirmedAt = $booking->fresh()->confirmed_at;
        $this->assertNotNull($confirmedAt);

        $this->actingAs($admin)
            ->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('stats.revenue', 2500));

        $this->actingAs($admin)
            ->patch(route('bookings.confirm', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('error', 'This reservation has already been confirmed.');

        $this->assertEquals($confirmedAt, $booking->fresh()->confirmed_at);
    }

    public function test_only_admins_can_confirm_a_booking(): void
    {
        $booking = $this->createBooking();

        $this->actingAs(User::factory()->create())
            ->patch(route('bookings.confirm', $booking))
            ->assertForbidden();

        $this->assertNull($booking->fresh()->confirmed_at);
    }

    public function test_passenger_cannot_cancel_a_flight_after_departure(): void
    {
        $passenger = User::factory()->create();
        $booking = $this->createBooking($passenger, 'BK-CANCEL03', 'GA303', 'P130003');
        Flight::findOrFail($booking->flight_id)->update(['departure_time' => now()->subMinute()]);

        $this->actingAs($passenger)
            ->patch(route('bookings.cancel', $booking))
            ->assertRedirect('/bookings')
            ->assertSessionHas('error');

        $this->assertNull($booking->fresh()->cancelled_at);
        $this->assertDatabaseHas('passenger_seats', [
            'id' => $booking->passenger_seat_id,
            'is_available' => false,
        ]);
    }

    public function test_admin_cannot_edit_booking_or_passenger_information(): void
    {
        $booking = $this->createBooking();
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)
            ->get("/bookings/{$booking->id}/edit")
            ->assertNotFound();

        $this->put("/bookings/{$booking->id}", [
            'passport_number' => 'P7654321',
            'full_name' => 'Updated Passenger',
        ])->assertNotFound();

        $this->assertDatabaseHas('passengers', [
            'id' => $booking->passenger_id,
            'passport_number' => 'P123456',
            'full_name' => 'Test Passenger',
        ]);
    }

    public function test_non_admin_cannot_archive_or_restore_booking(): void
    {
        $booking = $this->createBooking();

        $this->actingAs(User::factory()->create(['is_admin' => false]))
            ->get("/bookings/{$booking->id}/edit")
            ->assertNotFound();

        $passenger = User::factory()->create(['is_admin' => false]);
        $this->actingAs($passenger)
            ->put("/bookings/{$booking->id}", [])
            ->assertNotFound();

        $this->actingAs($passenger)
            ->patch(route('bookings.archive', $booking))
            ->assertForbidden();

        $this->actingAs($passenger)
            ->patch(route('bookings.restore', $booking))
            ->assertForbidden();

        $this->assertDatabaseHas('bookings', ['id' => $booking->id]);
    }

    private function createBooking(
        ?User $owner = null,
        string $reference = 'BK-TEST001',
        string $flightNumber = 'GA101',
        string $passportNumber = 'P123456'
    ): Booking {
        $origin = Airport::firstOrCreate(
            ['code' => 'MNL'],
            ['name' => 'Manila Airport', 'city' => 'Manila', 'country' => 'Philippines']
        );
        $destination = Airport::firstOrCreate(
            ['code' => 'CEB'],
            ['name' => 'Cebu Airport', 'city' => 'Cebu', 'country' => 'Philippines']
        );
        $flight = Flight::create([
            'flight_number' => $flightNumber,
            'origin_airport_id' => $origin->code,
            'destination_airport_id' => $destination->code,
            'departure_time' => now()->addDay(),
            'base_fare' => 2500,
        ]);
        $seat = PassengerSeat::create([
            'flight_id' => $flight->id,
            'seat_number' => '1A',
            'seat_class' => 'economy',
            'is_available' => false,
        ]);
        $passenger = Passenger::create([
            'passport_number' => $passportNumber,
            'full_name' => 'Test Passenger',
        ]);

        return Booking::create([
            'booking_reference' => $reference,
            'passenger_id' => $passenger->id,
            'user_id' => $owner?->id,
            'flight_id' => $flight->id,
            'passenger_seat_id' => $seat->id,
            'baggage_fee' => 0,
            'total_paid' => 2500,
        ]);
    }
}
