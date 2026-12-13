import { Head, Link } from '@inertiajs/react';
import { Armchair, ArrowRight, MapPin, Plane, Search, TicketCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';

const destinations = [
    { name: 'Cebu', description: 'Island days and city nights', image: '/images/cebu.jpg' },
    { name: 'Manila', description: 'The vibrant heart of the Philippines', image: '/images/manila.jpg' },
    { name: 'Panglao', description: 'Clear waters and quiet shores', image: '/images/panglao.jpg' },
    { name: 'Puerto Princesa', description: 'Discover Palawan’s natural wonders', image: '/images/puerto-princesa.jpg' },
];

const steps = [
    { title: 'Find your flight', description: 'Browse upcoming routes and choose the trip that works for you.', icon: Search },
    { title: 'Pick your seat', description: 'See available seats and choose the one you want.', icon: Armchair },
    { title: 'Manage your booking', description: 'Keep your reservation details together in one place.', icon: TicketCheck },
];

interface ScheduledRoute {
    origin: string;
    destination: string;
    frequency: number;
}

interface LandingProps {
    scheduledRoutes: ScheduledRoute[];
}

export default function Landing({ scheduledRoutes }: LandingProps) {
    return (
        <div className="min-h-screen bg-white text-slate-950">
            <Head title="Discover the Philippines" />

            <header className="absolute inset-x-0 top-0 z-20">
                <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
                    <Link href="/" className="flex items-center gap-3 text-white">
                        <span className="flex size-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                            <Plane className="size-5" aria-hidden="true" />
                        </span>
                        <span className="text-lg font-bold tracking-tight">Gonzaga Air</span>
                    </Link>

                    <div className="hidden items-center gap-8 text-sm font-medium text-white/85 md:flex">
                        <a href="#destinations" className="transition-colors hover:text-white">Destinations</a>
                        <a href="#routes" className="transition-colors hover:text-white">Routes</a>
                        <a href="#how-it-works" className="transition-colors hover:text-white">How it works</a>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                        <Button asChild variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
                            <Link href={route('login')}>Log in</Link>
                        </Button>
                        <Button asChild className="bg-white text-slate-950 hover:bg-slate-100">
                            <Link href={route('register')}>Get started</Link>
                        </Button>
                    </div>
                </nav>
            </header>

            <main>
                <section className="relative isolate flex min-h-[680px] items-center overflow-hidden bg-[#071a3d] text-white">
                    <img
                        src="/images/cebu.jpg"
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 -z-20 size-full object-cover"
                    />
                    <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071a3d] via-[#071a3d]/90 to-[#071a3d]/35" />

                    <div className="mx-auto w-full max-w-7xl px-5 pt-24 pb-16 sm:px-8 lg:pt-28">
                        <div className="max-w-3xl">
                            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-blue-50 backdrop-blur">
                                <MapPin className="size-4" aria-hidden="true" />
                                Explore the Philippines
                            </div>
                            <h1 className="text-5xl leading-[1.05] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
                                Your next island escape starts here.
                            </h1>
                            <p className="mt-6 max-w-xl text-lg leading-8 text-blue-50/85">
                                Find a flight, choose your seat, and get ready to discover somewhere new with Gonzaga Air.
                            </p>
                            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                                <Button asChild size="lg" className="h-12 bg-white px-6 text-slate-950 hover:bg-slate-100">
                                    <Link href={route('register')}>
                                        Create your account
                                        <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                                    </Link>
                                </Button>
                                <Button
                                    asChild
                                    size="lg"
                                    variant="outline"
                                    className="h-12 border-white/35 bg-white/5 px-6 text-white hover:bg-white/15 hover:text-white"
                                >
                                    <Link href={route('login')}>Already have an account?</Link>
                                </Button>
                            </div>
                            <p className="mt-4 text-sm text-blue-100/75">Sign in or create an account to view schedules and reserve a seat.</p>
                        </div>
                    </div>

                    <div className="absolute right-8 bottom-8 hidden items-center gap-3 rounded-2xl border border-white/20 bg-[#071a3d]/60 px-5 py-4 text-sm text-white shadow-xl backdrop-blur sm:flex">
                        <Plane className="size-5 text-sky-200" aria-hidden="true" />
                        <span>Make your next journey yours</span>
                    </div>
                </section>

                <section id="destinations" className="scroll-mt-8 px-5 py-20 sm:px-8 lg:py-24">
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <p className="text-sm font-semibold tracking-[0.18em] text-blue-700 uppercase">Go somewhere memorable</p>
                                <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Discover the islands</h2>
                            </div>
                            <p className="max-w-lg text-slate-600">
                                From quick city escapes to tropical coastlines, find inspiration for your next trip.
                            </p>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                            {destinations.map((destination) => (
                                <Link
                                    key={destination.name}
                                    href={route('register')}
                                    className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:outline-none"
                                >
                                    <div className="relative h-56 overflow-hidden">
                                        <img
                                            src={destination.image}
                                            alt={destination.name}
                                            loading="lazy"
                                            className="size-full object-cover transition duration-300 group-hover:scale-105"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                                        <h3 className="absolute bottom-4 left-5 text-2xl font-semibold text-white">{destination.name}</h3>
                                    </div>
                                    <p className="px-5 py-4 text-sm text-slate-600">{destination.description}</p>
                                </Link>
                            ))}
                        </div>
                    </div>
                </section>

                <section id="routes" className="scroll-mt-8 bg-white px-5 py-16 sm:px-8 lg:py-20">
                    <div className="mx-auto max-w-7xl">
                        <div className="mb-8">
                            <p className="text-sm font-semibold tracking-[0.18em] text-blue-700 uppercase">Current schedules</p>
                            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Routes and flight frequency</h2>
                            <p className="mt-3 max-w-2xl text-slate-600">
                                Frequency shows the number of non-cancelled future flights currently scheduled for each route.
                            </p>
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="grid grid-cols-[1fr_auto] gap-4 bg-slate-50 px-5 py-4 text-sm font-semibold text-slate-600 sm:px-7">
                                <span>Route</span>
                                <span>Flight frequency</span>
                            </div>
                            {scheduledRoutes.length > 0 ? (
                                <ul className="divide-y divide-slate-200">
                                    {scheduledRoutes.map((scheduledRoute) => (
                                        <li
                                            key={`${scheduledRoute.origin}-${scheduledRoute.destination}`}
                                            className="grid grid-cols-[1fr_auto] items-center gap-4 px-5 py-4 sm:px-7"
                                        >
                                            <span className="font-medium">
                                                {scheduledRoute.origin} <span className="text-slate-400">→</span> {scheduledRoute.destination}
                                            </span>
                                            <span className="text-right text-sm font-semibold text-blue-800">
                                                {scheduledRoute.frequency} {scheduledRoute.frequency === 1 ? 'scheduled flight' : 'scheduled flights'}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="px-5 py-8 text-center text-sm text-slate-600 sm:px-7">
                                    No upcoming routes are scheduled right now. Please check back soon.
                                </p>
                            )}
                        </div>
                    </div>
                </section>

                <section id="how-it-works" className="scroll-mt-8 bg-slate-50 px-5 py-20 sm:px-8 lg:py-24">
                    <div className="mx-auto max-w-7xl">
                        <div className="mx-auto mb-12 max-w-2xl text-center">
                            <p className="text-sm font-semibold tracking-[0.18em] text-blue-700 uppercase">Simple from start to takeoff</p>
                            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Your trip, in a few easy steps</h2>
                        </div>
                        <div className="grid gap-5 md:grid-cols-3">
                            {steps.map(({ title, description, icon: Icon }, index) => (
                                <div key={title} className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
                                    <div className="mb-6 flex size-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                                        <Icon className="size-6" aria-hidden="true" />
                                    </div>
                                    <p className="text-sm font-semibold text-blue-700">0{index + 1}</p>
                                    <h3 className="mt-2 text-xl font-semibold">{title}</h3>
                                    <p className="mt-2 leading-6 text-slate-600">{description}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section className="px-5 py-20 sm:px-8 lg:py-24">
                    <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 rounded-3xl bg-[#071a3d] px-7 py-10 text-white sm:px-12 sm:py-12 md:flex-row md:items-center">
                        <div>
                            <h2 className="text-3xl font-semibold tracking-tight">Ready to plan your next trip?</h2>
                            <p className="mt-3 text-blue-100/80">Create an account to explore available flights and reserve your seat.</p>
                        </div>
                        <Button asChild size="lg" className="shrink-0 bg-white text-slate-950 hover:bg-slate-100">
                            <Link href={route('register')}>
                                Get started
                                <ArrowRight className="ml-2 size-4" aria-hidden="true" />
                            </Link>
                        </Button>
                    </div>
                </section>
            </main>

            <footer className="border-t border-slate-200 px-5 py-7 sm:px-8">
                <div className="mx-auto flex max-w-7xl flex-col gap-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-semibold text-slate-800">Gonzaga Air</span>
                    <span>Explore more of the Philippines.</span>
                </div>
            </footer>
        </div>
    );
}
