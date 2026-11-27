import React, { useState } from 'react';
import { Check, MessageSquareText, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { formatRequestStatus } from '../shared/labels';
import type { AppPage } from '../components/layout/Navbar';

interface RideRequestsPageProps {
  onNavigate: (page: AppPage, journeyId?: string) => void;
}

export function RideRequestsPage({ onNavigate }: RideRequestsPageProps) {
  const { currentUser } = useAuth();
  const {
    journeys,
    requests,
    acceptRideRequest,
    rejectRideRequest,
    cancelRideRequest,
  } = useData();
  const incoming = requests.filter((r) => r.riderId === currentUser?.uid);
  const sent = requests.filter((r) => r.passengerId === currentUser?.uid);
  const [tab, setTab] = useState<'incoming' | 'sent'>(
    incoming.length === 0 && sent.length > 0 ? 'sent' : 'incoming'
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!currentUser) return null;

  const runAction = async (id: string, fn: () => Promise<void>) => {
    setActionError(null);
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'incoming'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Incoming Requests ({incoming.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('sent')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'sent'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sent Requests ({sent.length})
          </button>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {actionError}
        </div>
      )}

      {tab === 'incoming' ? (
        <div className="space-y-4">
          {incoming.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No ride requests yet. Offer a ride to match with people going your way.
            </div>
          ) : (
            incoming.map((reqItem) => {
              const j = journeys.find((item) => item.id === reqItem.journeyId);
              return (
                <article
                  key={reqItem.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        {formatRequestStatus(reqItem.status)} · {reqItem.overlapPercentage}% Same Route · +
                        {reqItem.detourKm} km Extra
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                        {reqItem.passengerName}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {reqItem.pickupName} → {reqItem.dropoffName}
                        {j ? ` · ${j.departureDate} at ${j.departureTime}` : ''}
                      </p>
                      {reqItem.message && (
                        <p className="mt-2 inline-flex items-start gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                          <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          “{reqItem.message}”
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        Fuel Share
                      </p>
                      <p className="tabular-nums font-display text-xl font-bold text-emerald-700">
                        ₹{reqItem.estimatedContributionInr.toFixed(2)}
                      </p>
                      {j && (
                        <p className="text-[11px] text-slate-500">
                          {j.availableSeats} seat{j.availableSeats === 1 ? '' : 's'} available
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={() => onNavigate('ride-details', reqItem.journeyId)}
                      className="text-xs font-semibold text-slate-700 hover:underline"
                    >
                      Inspect Journey
                    </button>

                    {reqItem.status === 'REQUESTED' && (
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          disabled={busyId === reqItem.id}
                          onClick={() =>
                            void runAction(reqItem.id, () => rejectRideRequest(reqItem.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Decline
                        </button>
                        <button
                          type="button"
                          disabled={busyId === reqItem.id}
                          onClick={() =>
                            void runAction(reqItem.id, () => acceptRideRequest(reqItem.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Accept Request
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {sent.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              You have not sent any ride requests yet.{' '}
              <button
                type="button"
                onClick={() => onNavigate('find')}
                className="font-semibold text-emerald-700 underline"
              >
                Find a ride going your way
              </button>
              .
            </div>
          ) : (
            sent.map((reqItem) => {
              const j = journeys.find((item) => item.id === reqItem.journeyId);
              return (
                <article
                  key={reqItem.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Status: {formatRequestStatus(reqItem.status)}
                      </p>
                      <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                        {reqItem.pickupName} → {reqItem.dropoffName}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        Rider: {j?.riderName ?? 'Commuter'} · {j?.vehicleLabel ?? ''} ·{' '}
                        {j?.departureDate} at {j?.departureTime}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-slate-400">
                        Estimated Share
                      </p>
                      <p className="tabular-nums font-display text-xl font-bold text-emerald-700">
                        ₹{reqItem.estimatedContributionInr.toFixed(2)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={() => onNavigate('ride-details', reqItem.journeyId)}
                      className="text-xs font-semibold text-slate-700 hover:underline"
                    >
                      View Journey Details
                    </button>

                    {reqItem.status === 'REQUESTED' && (
                      <button
                        type="button"
                        disabled={busyId === reqItem.id}
                        onClick={() =>
                          void runAction(reqItem.id, () => cancelRideRequest(reqItem.id))
                        }
                        className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
