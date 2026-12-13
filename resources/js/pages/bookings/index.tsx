import { Head, Link, router } from '@inertiajs/react';
import { Archive, ArchiveRestore, CheckCircle2, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
    archived: boolean;
}

const currency = (amount: number | string) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(Number(amount) || 0);

const canCancelBooking = (booking: BookingData) => {
    const departureTime = booking.flight?.departure_time;
    return !booking.cancelled_at
        && !booking.cancellation_requested_at
        && departureTime !== undefined
        && new Date(departureTime).getTime() > Date.now();
};

const canRequestCancellation = (booking: BookingData) => canCancelBooking(booking) && !booking.confirmed_at;

const canConfirmBooking = (booking: BookingData) => {
    const departureTime = booking.flight?.departure_time;
    return !booking.cancelled_at
        && !booking.cancellation_requested_at
        && !booking.confirmed_at
        && departureTime !== undefined
        && new Date(departureTime).getTime() > Date.now();
};

export default function BookingsIndex({ bookings, archived }: BookingsPageProps) {
    const { auth } = usePage<SharedData>().props;
    const [viewingTransaction, setViewingTransaction] = useState<BookingData | null>(null);
    const [bookingToCancel, setBookingToCancel] = useState<BookingData | null>(null);
    const [bookingToArchive, setBookingToArchive] = useState<BookingData | null>(null);
    const [archiving, setArchiving] = useState(false);
    const [restoringBookingId, setRestoringBookingId] = useState<number | null>(null);
    const [cancelling, setCancelling] = useState(false);
    const [confirmingBookingId, setConfirmingBookingId] = useState<number | null>(null);
    const [resolvingCancellationId, setResolvingCancellationId] = useState<number | null>(null);

    const archiveBooking = () => {
        if (!bookingToArchive) return;
        setArchiving(true);
        router.patch(route('bookings.archive', bookingToArchive.id), {}, {
            onFinish: () => {
                setArchiving(false);
                setBookingToArchive(null);
            },
        });
    };

    const restoreBooking = (booking: BookingData) => {
        setRestoringBookingId(booking.id);
        router.patch(route('bookings.restore', booking.id), {}, {
            onFinish: () => setRestoringBookingId(null),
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

    const confirmBooking = (booking: BookingData) => {
        setConfirmingBookingId(booking.id);
        router.patch(route('bookings.confirm', booking.id), {}, {
            onFinish: () => setConfirmingBookingId(null),
        });
    };

    const resolveCancellation = (booking: BookingData, decision: 'approve' | 'reject') => {
        setResolvingCancellationId(booking.id);
        router.patch(route(`bookings.cancellation.${decision}`, booking.id), {}, {
            onFinish: () => setResolvingCancellationId(null),
        });
    };

    return (
        <AirlineLayout>
            <Head title="Bookings" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-primary text-sm font-semibold">Reservations</p>
                        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
                            {auth.user.is_admin ? (archived ? 'Archived bookings' : 'All bookings') : 'My bookings'}
                        </h1>
                        <p className="text-muted-foreground mt-2">
                            {archived
                                ? 'Archived bookings are kept here and can be restored at any time.'
                                : auth.user.is_admin
                                ? 'Review reservations, confirm transactions, and track recognized revenue.'
                                : 'Review your reservation status, details, and flight schedule.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {auth.user.is_admin && (
                            <Button asChild variant="outline">
                                <Link href={route('bookings.index', archived ? {} : { archived: 1 })}>
                                    {archived ? 'Active bookings' : 'View archive'}
                                </Link>
                            </Button>
                        )}
                        {!archived && (
                            <Button asChild>
                                <Link href={route('bookings.create')}>New booking</Link>
                            </Button>
                        )}
                    </div>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>{archived ? 'Archived bookings' : 'Reservations'}</CardTitle>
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
                                    <TableHead>Status</TableHead>
                                    <TableHead>Payment method</TableHead>
                                    <TableHead className="text-right">Amount</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {bookings.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="h-32 text-center">
                                            <p className="font-medium">{archived ? 'No archived bookings' : 'No bookings yet'}</p>
                                            <p className="text-muted-foreground mt-1 text-sm">
                                                {archived ? 'Bookings you archive will appear here.' : 'Your reservations will appear here.'}
                                            </p>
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
                                                    <div className="mt-1">
                                                        <Badge variant="destructive">Cancelled</Badge>
                                                    </div>
                                                )}
                                                {archived && (
                                                    <div className="mt-1">
                                                        <Badge variant="outline">Archived</Badge>
                                                    </div>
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
                                            <TableCell>
                                                {booking.cancelled_at ? (
                                                    <Badge variant="destructive">Cancelled</Badge>
                                                ) : booking.cancellation_requested_at ? (
                                                    <Badge variant="outline">Cancellation requested</Badge>
                                                ) : booking.confirmed_at ? (
                                                    <Badge>Confirmed</Badge>
                                                ) : (
                                                    <Badge variant="outline">Pending</Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {booking.payment_method === 'online'
                                                    ? 'Online payment'
                                                    : booking.payment_method === 'cash'
                                                      ? 'Cash'
                                                      : 'Not recorded'}
                                            </TableCell>
                                            <TableCell className="text-right font-medium">{currency(booking.total_paid)}</TableCell>
                                            <TableCell className="text-right">
                                                {auth.user.is_admin ? (
                                                    <div className="flex justify-end gap-2">
                                                        {archived ? (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() => restoreBooking(booking)}
                                                                disabled={restoringBookingId === booking.id}
                                                            >
                                                                <ArchiveRestore className="size-4" aria-hidden="true" />
                                                                {restoringBookingId === booking.id ? 'Restoring…' : 'Restore'}
                                                            </Button>
                                                        ) : (
                                                            <>
                                                                {canConfirmBooking(booking) && (
                                                                    <Button
                                                                        type="button"
                                                                        size="sm"
                                                                        onClick={() => confirmBooking(booking)}
                                                                        disabled={confirmingBookingId === booking.id}
                                                                    >
                                                                        <CheckCircle2 className="size-4" aria-hidden="true" />
                                                                        {confirmingBookingId === booking.id ? 'Confirming…' : 'Confirm'}
                                                                    </Button>
                                                                )}
                                                                {booking.cancellation_requested_at ? (
                                                                    <>
                                                                        <Button
                                                                            type="button"
                                                                            size="sm"
                                                                            onClick={() => resolveCancellation(booking, 'approve')}
                                                                            disabled={resolvingCancellationId === booking.id}
                                                                        >
                                                                            Approve cancel
                                                                        </Button>
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            size="sm"
                                                                            onClick={() => resolveCancellation(booking, 'reject')}
                                                                            disabled={resolvingCancellationId === booking.id}
                                                                        >
                                                                            Reject
                                                                        </Button>
                                                                    </>
                                                                ) : (
                                                                    canCancelBooking(booking) && (
                                                                        <Button
                                                                            type="button"
                                                                            variant="destructive"
                                                                            size="sm"
                                                                            onClick={() => setBookingToCancel(booking)}
                                                                        >
                                                                            Cancel
                                                                        </Button>
                                                                    )
                                                                )}
                                                                {!booking.cancellation_requested_at && (
                                                                    <Button
                                                                        type="button"
                                                                        variant="outline"
                                                                        size="sm"
                                                                        onClick={() => setBookingToArchive(booking)}
                                                                        aria-label={`Archive booking ${booking.booking_reference}`}
                                                                    >
                                                                        <Archive className="size-4" aria-hidden="true" />
                                                                        Archive
                                                                    </Button>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>
                                                ) : booking.cancelled_at ? (
                                                    null
                                                ) : booking.confirmed_at ? (
                                                    <span className="text-muted-foreground text-sm">Transaction can't be undone</span>
                                                ) : canRequestCancellation(booking) ? (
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
                                <div className="flex items-center justify-between gap-4 py-3">
                                    <dt className="text-muted-foreground">Payment method</dt>
                                    <dd className="font-medium">
                                        {viewingTransaction.payment_method === 'online'
                                            ? 'Online payment'
                                            : viewingTransaction.payment_method === 'cash'
                                              ? 'Cash'
                                              : 'Not recorded'}
                                    </dd>
                                </div>
                                <div className="flex items-center justify-between gap-4 py-3 text-base">
                                    <dt className="font-semibold">
                                        {viewingTransaction.confirmed_at && !viewingTransaction.cancelled_at ? 'Recognized revenue' : 'Amount'}
                                    </dt>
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
                        <DialogTitle>{auth.user.is_admin ? 'Cancel reservation?' : 'Request cancellation?'}</DialogTitle>
                        <DialogDescription>
                            {auth.user.is_admin
                                ? `Reservation ${bookingToCancel?.booking_reference} will be cancelled immediately and its seat released.`
                                : `A cancellation request for reservation ${bookingToCancel?.booking_reference} will be sent to the admin. The reservation remains active until approved.`}
                            {auth.user.is_admin && bookingToCancel?.confirmed_at && ' Refunds are not processed automatically.'}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={cancelling}>
                                Keep reservation
                            </Button>
                        </DialogClose>
                        <Button variant="destructive" onClick={cancelBooking} disabled={cancelling}>
                            {cancelling
                                ? auth.user.is_admin ? 'Cancelling…' : 'Sending request…'
                                : auth.user.is_admin ? 'Cancel reservation' : 'Request cancellation'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={bookingToArchive !== null} onOpenChange={(open) => !open && setBookingToArchive(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Archive booking?</DialogTitle>
                        <DialogDescription>
                            Booking {bookingToArchive?.booking_reference} will be hidden from active bookings. Its transaction history will be kept, and you can restore it later.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={archiving}>
                                Keep booking
                            </Button>
                        </DialogClose>
                        <Button onClick={archiveBooking} disabled={archiving}>
                            {archiving ? 'Archiving…' : 'Archive booking'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AirlineLayout>
    );
}
