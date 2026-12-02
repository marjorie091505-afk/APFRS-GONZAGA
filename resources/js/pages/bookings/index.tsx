import { Head, Link, router } from '@inertiajs/react';
import { Trash2, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AirlineLayout from '@/layouts/airline-layout';
import { getSeatFees } from '@/lib/seat-fees';
import type { SharedData } from '@/types';
import type { BookingData, Paginator } from '@/types/airline';
import { usePage } from '@inertiajs/react';

interface BookingsPageProps {
    bookings: Paginator<BookingData>;
}

const currency = (amount: number | string) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(amount) || 0);

const canCancelBooking = (booking: BookingData) => {
    const departureTime = booking.flight?.departure_time;
    return !booking.cancelled_at && departureTime !== undefined && new Date(departureTime).getTime() > Date.now();
};

export default function BookingsIndex({ bookings }: BookingsPageProps) {
    const { auth } = usePage<SharedData>().props;
    const [selectedBooking, setSelectedBooking] = useState<BookingData | null>(null);
    const [viewingTransaction, setViewingTransaction] = useState<BookingData | null>(null);
    const [bookingToCancel, setBookingToCancel] = useState<BookingData | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [cancelling, setCancelling] = useState(false);

    const deleteBooking = () => {
        if (!selectedBooking) return;
        setDeleting(true);
        router.delete(route('bookings.destroy', selectedBooking.id), {
            onFinish: () => {
                setDeleting(false);
                setSelectedBooking(null);
            },
        });
    };

    const cancelBooking = () => {
        if (!bookingToCancel) return;
        setCancelling(true);
        router.patch(route('bookings.cancel', bookingToCancel.id), {}, {
            onFinish: () => {
                setCancelling(false);
                setBookingToCancel(null);
            },
        });
    };

    return (
        <AirlineLayout>
            <Head title="Bookings" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-primary text-sm font-semibold">Reservations</p>
                        <h1 className="mt-1 text-3xl font-semibold tracking-tight">{auth.user.is_admin ? 'All bookings' : 'My bookings'}</h1>
                        <p className="text-muted-foreground mt-2">
                            {auth.user.is_admin
                                ? 'Review passenger reservations and payment totals.'
                                : 'Review your reservation details and flight schedule.'}
                        </p>
                    </div>
                    <Button asChild>
                        <Link href={route('bookings.create')}>New booking</Link>
                    </Button>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Reservations</CardTitle>
                        <CardDescription>
                            {bookings.total} {bookings.total === 1 ? 'booking' : 'bookings'} found.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Reference</TableHead>
                                    <TableHead>Passenger</TableHead>
                                    <TableHead>Flight</TableHead>
                                    <TableHead>Seat</TableHead>
                                    <TableHead className="text-right">Total paid</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {bookings.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-32 text-center">
                                            <p className="font-medium">No bookings yet</p>
                                            <p className="text-muted-foreground mt-1 text-sm">Your reservations will appear here.</p>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    bookings.data.map((booking) => (
                                        <TableRow key={booking.id}>
                                            <TableCell>
                                                <Button
                                                    type="button"
                                                    variant="link"
                                                    size="sm"
                                                    className="h-auto p-0 font-mono text-xs"
                                                    onClick={() => setViewingTransaction(booking)}
                                                    aria-label={`View transaction for booking ${booking.booking_reference}`}
                                                >
                                                    {booking.booking_reference}
                                                </Button>
                                                {booking.cancelled_at && (
                                                    <div className="text-muted-foreground mt-1 text-xs">Cancelled</div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">{booking.passenger?.full_name ?? 'Unknown passenger'}</div>
                                                <div className="text-muted-foreground text-xs">
                                                    {booking.passenger?.passport_number ?? 'No passport'}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">{booking.flight?.flight_number ?? 'Unknown flight'}</div>
                                                <div className="text-muted-foreground text-xs">
                                                    {booking.flight?.origin_airport?.code ?? 'N/A'} →{' '}
                                                    {booking.flight?.destination_airport?.code ?? 'N/A'}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {booking.seat?.seat_number ?? 'N/A'} · {booking.seat?.seat_class ?? 'N/A'}
                                            </TableCell>
                                            <TableCell className="text-right font-medium">{currency(booking.total_paid)}</TableCell>
                                            <TableCell className="text-right">
                                                {auth.user.is_admin ? (
                                                    <div className="flex justify-end gap-2">
                                                        {!booking.cancelled_at && (
                                                            <Button asChild variant="outline" size="sm">
                                                                <Link href={route('bookings.edit', booking.id)}>Edit</Link>
                                                            </Button>
                                                        )}
                                                        <Button
                                                            type="button"
                                                            variant="destructive"
                                                            size="sm"
                                                            onClick={() => setSelectedBooking(booking)}
                                                            aria-label={`Delete booking ${booking.booking_reference}`}
                                                        >
                                                            <Trash2 className="size-4" aria-hidden="true" />
                                                            Delete
                                                        </Button>
                                                    </div>
                                                ) : booking.cancelled_at ? (
                                                    null
                                                ) : canCancelBooking(booking) ? (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => setBookingToCancel(booking)}
                                                        aria-label={`Cancel reservation ${booking.booking_reference}`}
                                                        title="Cancel reservation"
                                                    >
                                                        <XCircle className="size-4" aria-hidden="true" />
                                                    </Button>
                                                ) : (
                                                    <span className="text-muted-foreground text-sm">—</span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>

                        {bookings.last_page > 1 && (
                            <nav aria-label="Booking pages" className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                                <p className="text-muted-foreground text-sm">
                                    Showing {bookings.from ?? 0}–{bookings.to ?? 0} of {bookings.total}
                                </p>
                                <div className="flex flex-wrap gap-1">
                                    {bookings.links.map((link, index) => (
                                        <Button
                                            key={`${link.label}-${index}`}
                                            asChild={link.url !== null}
                                            variant={link.active ? 'default' : 'outline'}
                                            size="sm"
                                            disabled={link.url === null}
                                        >
                                            {link.url ? (
                                                <Link href={link.url} preserveScroll>
                                                    {link.label.replace('&laquo;', '‹').replace('&raquo;', '›')}
                                                </Link>
                                            ) : (
                                                <span>{link.label.replace('&laquo;', '‹').replace('&raquo;', '›')}</span>
                                            )}
                                        </Button>
                                    ))}
                                </div>
                            </nav>
                        )}
                    </CardContent>
                </Card>
            </div>

            <Dialog open={viewingTransaction !== null} onOpenChange={(open) => !open && setViewingTransaction(null)}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Transaction details</DialogTitle>
                        <DialogDescription>
                            Booking {viewingTransaction?.booking_reference} · Flight {viewingTransaction?.flight?.flight_number ?? 'N/A'}
                        </DialogDescription>
                    </DialogHeader>
                    {viewingTransaction && (
                        <div className="space-y-5">
                            <div className="rounded-lg border p-4">
                                <p className="font-semibold">
                                    {viewingTransaction.flight?.origin_airport?.code ?? 'N/A'} →{' '}
                                    {viewingTransaction.flight?.destination_airport?.code ?? 'N/A'}
                                </p>
                                {viewingTransaction.flight?.departure_time && (
                                    <p className="text-muted-foreground mt-1 text-sm">
                                        {new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' }).format(
                                            new Date(viewingTransaction.flight.departure_time),
                                        )}
                                    </p>
                                )}
                                <p className="text-muted-foreground mt-1 text-sm">
                                    Seat {viewingTransaction.seat?.seat_number ?? 'N/A'} · {viewingTransaction.seat?.seat_class ?? 'N/A'}
                                </p>
                            </div>
                            <dl className="divide-y rounded-lg border px-4">
                                <div className="flex items-center justify-between gap-4 py-3">
                                    <dt className="text-muted-foreground">Base fare</dt>
                                    <dd className="font-medium">
                                        {currency(viewingTransaction.flight?.base_fare ?? 0)}
                                    </dd>
                                </div>
                                {(() => {
                                    const { classFee, windowFee } = getSeatFees(
                                        viewingTransaction.seat?.seat_class,
                                        viewingTransaction.seat?.seat_number,
                                    );

                                    return (
                                        <>
                                            {classFee > 0 && (
                                                <div className="flex items-center justify-between gap-4 py-3">
                                                    <dt className="text-muted-foreground">
                                                        {viewingTransaction.seat?.seat_class} class fee
                                                    </dt>
                                                    <dd className="font-medium">{currency(classFee)}</dd>
                                                </div>
                                            )}
                                            {windowFee > 0 && (
                                                <div className="flex items-center justify-between gap-4 py-3">
                                                    <dt className="text-muted-foreground">Window seat fee</dt>
                                                    <dd className="font-medium">{currency(windowFee)}</dd>
                                                </div>
                                            )}
                                        </>
                                    );
                                })()}
                                <div className="flex items-center justify-between gap-4 py-3">
                                    <dt className="text-muted-foreground">Baggage fee</dt>
                                    <dd className="font-medium">{currency(viewingTransaction.baggage_fee)}</dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 py-3 text-base">
                                    <dt className="font-semibold">Total paid</dt>
                                    <dd className="font-bold">{currency(viewingTransaction.total_paid)}</dd>
                                </div>
                            </dl>
                        </div>
                    )}
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline">Close</Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={bookingToCancel !== null} onOpenChange={(open) => !open && setBookingToCancel(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Cancel reservation?</DialogTitle>
                        <DialogDescription>
                            Reservation {bookingToCancel?.booking_reference} will be cancelled and its seat released. The transaction will
                            remain in your booking history. Refunds are not processed automatically.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={cancelling}>
                                Keep reservation
                            </Button>
                        </DialogClose>
                        <Button variant="destructive" onClick={cancelBooking} disabled={cancelling}>
                            {cancelling ? 'Cancelling…' : 'Cancel reservation'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={selectedBooking !== null} onOpenChange={(open) => !open && setSelectedBooking(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete booking?</DialogTitle>
                        <DialogDescription>
                            This will permanently delete reservation {selectedBooking?.booking_reference} and its transaction history.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={deleting}>
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button variant="destructive" onClick={deleteBooking} disabled={deleting}>
                            {deleting ? 'Deleting…' : 'Delete booking'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AirlineLayout>
    );
}
