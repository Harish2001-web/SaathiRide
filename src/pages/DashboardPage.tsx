import React from 'react';
import {
  ArrowRight,
  Bell,
  Compass,
  PlusCircle,
  Route as RouteIcon,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatVerificationStatus } from '../shared/labels';
import type { AppPage } from '../components/layout/Navbar';

interface DashboardPageProps {
  onNavigate: (page: AppPage, journeyId?: string) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { currentUser } = useAuth();
  const { journeys, requests, notifications } = useData();

  if (!currentUser) return null;

  const myPublished = journeys.filter(
    (j) => j.riderId === currentUser.uid && (j.status === 'PUBLISHED' || j.status === 'IN_PROGRESS')
  );
  const myCompleted = journeys.filter(
    (j) => j.riderId === currentUser.uid && j.status === 'COMPLETED'
  );
  const myIncomingRequests = requests.filter(
    (r) => r.riderId === currentUser.uid && r.status === 'REQUESTED'
  );
  const myPassengerTrips = requests.filter(
    (r) => r.passengerId === currentUser.uid && (r.status === 'ACCEPTED' || r.status === 'REQUESTED')
  );
  const myNotifications = notifications
    .filter((n) => n.userId === currentUser.uid)
    .slice(0, 4);

  const estimatedFuelSavedInr = requests
    .filter(
      (r) =>
        r.riderId === currentUser.uid &&
        (r.status === 'ACCEPTED' || r.status === 'COMPLETED')
    )
    .reduce((sum, r) => sum + r.estimatedContributionInr, 0);

  return (
    <div className="space-y-8">
      {/* Welcome Banner + Quick Actions */}
      <section className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {currentUser.preferredCity} Daily Rides · {formatVerificationStatus(currentUser.verificationStatus)}
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
            Welcome back, {currentUser.displayName.split(' ')[0]}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Share a ride you are already taking, or join a verified rider heading your way.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('find')}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Compass className="h-4 w-4" />
            Find a Ride
          </button>
          <button
            type="button"
            onClick={() => onNavigate('publish')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <PlusCircle className="h-4 w-4 text-emerald-600" />
            Offer a Ride
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Upcoming & Active Rides</span>
            <RouteIcon className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900">
            {myPublished.length + myPassengerTrips.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {myPublished.length} as rider · {myPassengerTrips.length} as passenger
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Requests</span>
            <Bell className="h-4 w-4 text-amber-600" />
          </div>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900">
            {myIncomingRequests.length}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="mt-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            Review requests →
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Completed Shared Trips</span>
            <RouteIcon className="h-4 w-4 text-slate-400" />
          </div>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900">
            {currentUser.completedJourneys + myCompleted.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Rating: {currentUser.ratingAvg > 0 ? `${currentUser.ratingAvg.toFixed(1)} ★` : 'New'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Estimated Fuel Savings</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-emerald-700">
            ₹{(estimatedFuelSavedInr + myCompleted.length * 32).toFixed(0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Shared fuel savings (₹0 app fee)</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Available Rides Nearby */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              Rides Going Your Way in {currentUser.preferredCity}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('find')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              See all rides <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {journeys
              .filter((j) => j.status === 'PUBLISHED' && j.city === currentUser.preferredCity)
              .slice(0, 4)
              .map((j) => (
                <div
                  key={j.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {j.originName} → {j.destinationName}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {j.riderName} · {j.departureDate} at {j.departureTime} ·{' '}
                      <span className="tabular-nums">{j.totalDistanceKm} km</span> ·{' '}
                      {j.availableSeats} seat{j.availableSeats === 1 ? '' : 's'} left
                      {j.isDemo ? ' · Sample' : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('ride-details', j.id)}
                    className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    See Route & Cost
                  </button>
                </div>
              ))}
          </div>
        </section>

        {/* Recent Alerts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">Recent Notifications</h3>
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              View all
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {myNotifications.length === 0 ? (
              <p className="text-sm text-slate-500">No recent alerts right now.</p>
            ) : (
              myNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 ${
                    n.read
                      ? 'border-slate-100 bg-white'
                      : 'border-emerald-200 bg-emerald-50/40'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900">{n.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
