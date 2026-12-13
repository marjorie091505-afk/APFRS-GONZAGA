import { Head, Link, useForm } from '@inertiajs/react';
import { FormEvent } from 'react';

import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AirlineLayout from '@/layouts/airline-layout';
import { isNameValid, normalizeNameInput } from '@/lib/name-input';
import { getSeatFees } from '@/lib/seat-fees';
import type { FlightData } from '@/types/airline';

interface BookingFormProps {
    flights: FlightData[];
    destinationCode?: string | null;
    destinationCity?: string | null;
}

const currency = (amount: number) =>
    new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number.isFinite(amount) ? amount : 0);

export default function BookingCreate({ flights, destinationCode, destinationCity }: BookingFormProps) {
    const { data, setData, post, processing, errors } = useForm({
        passport_number: '',
        first_name: '',
        last_name: '',
        flight_id: destinationCode && flights[0] ? String(flights[0].id) : '',
        passenger_seat_id: '',
        payment_method: 'online',
        baggage_kg: '0',
    });
    const selectedFlight = flights.find((flight) => String(flight.id) === data.flight_id);
    const seats = selectedFlight?.available_seats ?? [];
    const selectedSeat = seats.find((seat) => String(seat.id) === data.passenger_seat_id);
    const baggageFee = Math.max(0, Number(data.baggage_kg || 0) - 20) * 500;
    const { classFee, windowFee } = getSeatFees(selectedSeat?.seat_class, selectedSeat?.seat_number);
    const total = Number(selectedFlight?.base_fare ?? 0) + baggageFee + classFee + windowFee;

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post(route('bookings.store'));
    };

    return (
        <AirlineLayout>
            <Head title="New booking" />
            <div className="mx-auto max-w-3xl space-y-6">
                <div>
                    <p className="text-primary text-sm font-semibold">Reservations</p>
                    <h1 className="mt-1 text-3xl font-semibold tracking-tight">Book a flight</h1>
                    <p className="text-muted-foreground mt-2">
                        Enter passenger details, then choose a scheduled flight{destinationCity ? ` to ${destinationCity}` : ''} and available seat.
                    </p>
                </div>

                {flights.length === 0 ? (
                    <Card>
                        <CardContent className="p-8 text-center">
                            <p className="font-medium">
                                {destinationCity
                                    ? `No upcoming flights to ${destinationCity} are available.`
                                    : 'No upcoming flights are available.'}
                            </p>
                            <p className="text-muted-foreground mt-1 text-sm">Please check back when new schedules are published.</p>
                            <Button asChild variant="outline" className="mt-4">
                                <Link href={route('flights.index')}>View flight schedule</Link>
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    <form onSubmit={submit} className="space-y-5">
                        <Card>
                            <CardHeader>
                                <CardTitle>Passenger information</CardTitle>
                                <CardDescription>Names and passport numbers are saved in uppercase. Use letters and spaces only.</CardDescription>
                            </CardHeader>
                            <CardContent className="grid gap-5 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="passport_number">Passport number</Label>
                                    <Input
                                        id="passport_number"
                                        value={data.passport_number}
                                        onChange={(event) => setData('passport_number', event.target.value.toUpperCase())}
                                        maxLength={20}
                                        required
                                    />
                                    <InputError message={errors.passport_number} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="first_name">First name</Label>
                                    <Input
                                        id="first_name"
                                        value={data.first_name}
                                        onChange={(event) => setData('first_name', normalizeNameInput(event.target.value))}
                                        aria-invalid={!isNameValid(data.first_name)}
                                        autoCapitalize="characters"
                                        maxLength={75}
                                        required
                                    />
                                    <InputError message={errors.first_name ?? (!isNameValid(data.first_name) ? 'Use letters and spaces only.' : undefined)} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="last_name">Last name</Label>
                                    <Input
                                        id="last_name"
                                        value={data.last_name}
                                        onChange={(event) => setData('last_name', normalizeNameInput(event.target.value))}
                                        aria-invalid={!isNameValid(data.last_name)}
                                        autoCapitalize="characters"
                                        maxLength={75}
                                        required
                                    />
                                    <InputError message={errors.last_name ?? (!isNameValid(data.last_name) ? 'Use letters and spaces only.' : undefined)} />
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Flight and seat</CardTitle>
                                <CardDescription>Only seats assigned to the selected flight are offered.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <p className="text-muted-foreground text-sm" aria-live="polite">
                                    {selectedFlight
                                        ? `${seats.length} ${seats.length === 1 ? 'seat' : 'seats'} available on this flight.`
                                        : 'Select a flight to see its available seat count.'}
                                </p>
                                <div className="grid gap-2">
                                    <Label htmlFor="flight_id">Flight</Label>
                                    <Select
                                        value={data.flight_id || undefined}
                                        onValueChange={(value) => {
                                            setData('flight_id', value);
                                            setData('passenger_seat_id', '');
                                        }}
                                    >
                                        <SelectTrigger id="flight_id">
                                            <SelectValue placeholder="Choose a flight" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {flights.map((flight) => (
                                                <SelectItem key={flight.id} value={String(flight.id)}>
                                                    {flight.flight_number} · {flight.origin_airport?.code ?? flight.origin_airport_id} →{' '}
                                                    {flight.destination_airport?.code ?? flight.destination_airport_id} ·{' '}
                                                    {new Date(flight.departure_time).toLocaleString()}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.flight_id} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="passenger_seat_id">Available seat</Label>
                                    <Select
                                        value={data.passenger_seat_id || undefined}
                                        onValueChange={(value) => setData('passenger_seat_id', value)}
                                        disabled={!selectedFlight || seats.length === 0}
                                    >
                                        <SelectTrigger id="passenger_seat_id">
                                            <SelectValue placeholder={selectedFlight ? 'Choose a seat' : 'Select a flight first'} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {seats.map((seat) => (
                                                <SelectItem key={seat.id} value={String(seat.id)}>
                                                    Seat {seat.seat_number} · {seat.seat_class}
                                                    {getSeatFees(seat.seat_class, seat.seat_number).windowSeat ? ' · Window (+₱300)' : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.passenger_seat_id} />
                                    {selectedFlight && seats.length === 0 && (
                                        <p className="text-muted-foreground text-sm">No seats are available on this flight.</p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Payment summary</CardTitle>
                                <CardDescription>
                                    Online payment only. Payment processing is not connected yet.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid gap-2 sm:max-w-xs">
                                    <Label htmlFor="payment_method">Payment method</Label>
                                    <div id="payment_method" className="rounded-md border bg-muted/40 px-3 py-2 text-sm font-medium">
                                        Online payment
                                    </div>
                                    <InputError message={errors.payment_method} />
                                </div>
                                <div className="grid gap-2 sm:max-w-xs">
                                    <Label htmlFor="baggage_kg">Baggage weight (kg)</Label>
                                    <Input
                                        id="baggage_kg"
                                        type="number"
                                        min="0"
                                        max="99"
                                        step="0.01"
                                        inputMode="decimal"
                                        placeholder="e.g. 1.25"
                                        value={data.baggage_kg}
                                        onChange={(event) => {
                                            const value = event.target.value;
                                            setData('baggage_kg', Number(value) > 99 ? '99' : value);
                                        }}
                                    />
                                    <p className="text-muted-foreground text-sm">
                                        First 20 kg included · ₱500 per additional kg · Maximum 99 kg
                                    </p>
                                    <InputError message={errors.baggage_kg} />
                                </div>
                                <div className="flex items-center justify-between text-sm">
                                    <span>Base fare</span>
                                    <span>{currency(selectedFlight?.base_fare ?? 0)}</span>
                                </div>
                                <div className="flex items-center justify-between text-sm">
                                    <span>Baggage fee</span>
                                    <span>{currency(baggageFee)}</span>
                                </div>
                                {classFee > 0 && (
                                    <div className="flex items-center justify-between text-sm">
                                        <span>{selectedSeat?.seat_class} class fee</span>
                                        <span>{currency(classFee)}</span>
                                    </div>
                                )}
                                {windowFee > 0 && (
                                    <div className="flex items-center justify-between text-sm">
                                        <span>Window seat fee</span>
                                        <span>{currency(windowFee)}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between border-t pt-4 text-lg font-semibold">
                                    <span>Total due</span>
                                    <span>{currency(total)}</span>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                            <Button asChild variant="outline">
                                <Link href={route('bookings.index')}>Cancel</Link>
                            </Button>
                            <Button type="submit" disabled={processing || !data.flight_id || !data.passenger_seat_id}>
                                {processing ? 'Confirming…' : 'Confirm reservation'}
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </AirlineLayout>
    );
}
