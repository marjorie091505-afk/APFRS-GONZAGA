<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropForeign(['passenger_seat_id']);
            $table->dropUnique('bookings_passenger_seat_id_unique');
            $table->index('passenger_seat_id');
            $table->foreign('passenger_seat_id')
                ->references('id')
                ->on('passenger_seats')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('bookings', function (Blueprint $table) {
            $table->dropForeign(['passenger_seat_id']);
            $table->dropIndex('bookings_passenger_seat_id_index');
            $table->unique('passenger_seat_id');
            $table->foreign('passenger_seat_id')
                ->references('id')
                ->on('passenger_seats')
                ->restrictOnDelete();
        });
    }
};
