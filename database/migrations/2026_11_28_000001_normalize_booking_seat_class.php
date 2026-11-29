<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::table('bookings')->whereNotNull('seat_class')->whereNull('passenger_seat_id')->exists()) {
            throw new \RuntimeException(
                'Cannot normalize bookings.seat_class while bookings without a passenger_seat_id still have a seat class. Assign seats before migrating.'
            );
        }

        Schema::table('bookings', function (Blueprint $table) {
            $table->dropForeign(['flight_id']);
            $table->dropIndex(['flight_id', 'seat_class']);
            $table->dropColumn('seat_class');
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->foreign('flight_id')
                ->references('id')
                ->on('flights')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->string('seat_class', 20)->nullable();
        });

        DB::table('bookings')
            ->join('passenger_seats', 'passenger_seats.id', '=', 'bookings.passenger_seat_id')
            ->update(['bookings.seat_class' => DB::raw('passenger_seats.seat_class')]);

        Schema::table('bookings', function (Blueprint $table) {
            $table->index(['flight_id', 'seat_class']);
        });
    }
};
