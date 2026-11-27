import React from 'react';
import { ArrowRight, Clock, MapPin, ShieldCheck } from 'lucide-react';
import type { ParsedShareTripLink } from '../shared/shareTrip';

interface SharedTripViewPageProps {
  sharedTrip: ParsedShareTripLink;
  onOpenApp: () => void;
}

export function SharedTripViewPage({ sharedTrip, onOpenApp }: SharedTripViewPageProps) {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
          <ShieldCheck className="h-4 w-4" />
          SaathiRide Shared Trip Status
        </div>

        {sharedTrip.isExpired ? (
          <div className="mt-4 space-y-4">
            <h1 className="font-display text-xl font-bold text-slate-900">
              This temporary trip link has expired
            </h1>
            <p className="text-sm text-slate-600">
              Shared trip links stay active temporarily for safety. Ask your friend or family member to send a fresh link if they are still on the way.
            </p>
            <button
              type="button"
              onClick={onOpenApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Go to SaathiRide
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {sharedTrip.routeLabel || 'Shared Commute Trip'}
              </h1>
              {sharedTrip.city && (
                <p className="mt-1 text-xs font-medium text-slate-500">
                  {sharedTrip.city} · Temporary shared view
                </p>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
              {sharedTrip.departureLabel && (
                <div className="flex items-center gap-2.5 text-slate-800">
                  <MapPin className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    <strong>Departure:</strong> {sharedTrip.departureLabel}
                  </span>
                </div>
              )}
              {sharedTrip.etaLabel && (
                <div className="flex items-center gap-2.5 text-slate-800">
                  <Clock className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>
                    <strong>Estimated Arrival:</strong> ~{sharedTrip.etaLabel}
                  </span>
                </div>
              )}
              {(sharedTrip.riderName || sharedTrip.vehicleLabel) && (
                <p className="text-xs text-slate-600">
                  Rider: <strong>{sharedTrip.riderName || 'SaathiRide Commuter'}</strong>
                  {sharedTrip.vehicleLabel ? ` · ${sharedTrip.vehicleLabel}` : ''}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                Shared via SaathiRide non-commercial commute sharing.
              </p>
              <button
                type="button"
                onClick={onOpenApp}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Open SaathiRide
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
