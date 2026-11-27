import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { JourneyMap } from '../components/maps/JourneyMap';
import { PlaceSelector } from '../components/maps/PlaceSelector';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { CITY_HUBS, findCityHub, SUPPORTED_CITIES } from '../shared/cities';
import { rankJourneyMatches } from '../shared/matching';
import {
  formatFuelContribution,
  formatMatchHighlights,
  formatMatchQuality,
  formatMismatchReason,
  formatRoundedRupees,
} from '../shared/labels';
import type { MappingClientConfig } from '../config/maps';
import type { CityName, PlacePoint, RouteMatchResult, VehicleType } from '../shared/types';
import type { AppPage } from '../components/layout/Navbar';

interface FindJourneyPageProps {
  mapConfig: MappingClientConfig;
  onNavigate: (page: AppPage, journeyId?: string) => void;
  onSelectMatch: (
    match: RouteMatchResult,
    pickup?: PlacePoint | null,
    dropoff?: PlacePoint | null
  ) => void;
}

export function FindJourneyPage({
  mapConfig,
  onNavigate,
  onSelectMatch,
}: FindJourneyPageProps) {
  const { currentUser } = useAuth();
  const { journeys, settings, createRideRequest } = useData();

  const initialCity: CityName = currentUser?.preferredCity ?? 'Hyderabad';
  const [city, setCity] = useState<CityName>(initialCity);
  const [pickup, setPickup] = useState<PlacePoint | null>(
    findCityHub(initialCity, 'Habsiguda Metro') ?? CITY_HUBS[initialCity][1] ?? CITY_HUBS[initialCity][0]
  );
  const [dropoff, setDropoff] = useState<PlacePoint | null>(
    findCityHub(initialCity, 'Madhapur HITEC City') ??
      CITY_HUBS[initialCity][CITY_HUBS[initialCity].length - 1]
  );
  const [departureDate, setDepartureDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [departureTime, setDepartureTime] = useState<string>('09:05');
  const [vehicleFilter, setVehicleFilter] = useState<VehicleType | 'ALL'>('ALL');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [requestMsg, setRequestMsg] = useState<string>('');
  const [requestStatusNote, setRequestStatusNote] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const handleCitySwitch = (nextCity: CityName) => {
    setCity(nextCity);
    const hubs = CITY_HUBS[nextCity];
    setPickup(hubs[1] ?? hubs[0] ?? null);
    setDropoff(hubs[hubs.length - 1] ?? null);
    setSelectedMatchId(null);
  };

  const results = useMemo(() => {
    if (!pickup || !dropoff) return { compatible: [], incompatible: [] };
    return rankJourneyMatches(
      journeys,
      {
        city,
        pickup,
        dropoff,
        departureDate,
        departureTime,
        vehicleTypeFilter: vehicleFilter,
      },
      {
        maxPickupDistanceToRouteKm: 4.5,
        maxDropoffDistanceToRouteKm: 4.5,
        maxDetourKm: settings.maxDetourKm,
        minOverlapPercent: settings.minOverlapPercent,
        maxTimeDiffMinutes: settings.maxTimeWindowMinutes,
      }
    );
  }, [journeys, city, pickup, dropoff, departureDate, departureTime, vehicleFilter, settings]);

  const activeMatch =
    results.compatible.find((m) => m.journey.id === selectedMatchId) ??
    results.compatible[0] ??
    null;

  const handleQuickJoin = async (match: RouteMatchResult) => {
    setRequestError(null);
    setRequestStatusNote(null);
    try {
      await createRideRequest(match, requestMsg, pickup, dropoff);
      setRequestStatusNote(
        `Join request sent to ${match.journey.riderName} (${pickup?.name ?? match.journey.originName} to ${dropoff?.name ?? match.journey.destinationName} · ${formatFuelContribution(match.costBreakdown.passengerContributionInr)}).`
      );
      setRequestMsg('');
    } catch (err) {
      setRequestError(err instanceof Error ? err.message : 'Unable to send request.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Search Controls */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="grid gap-4 md:grid-cols-6">
          <div>
            <label
              htmlFor="find-city"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              City
            </label>
            <select
              id="find-city"
              value={city}
              onChange={(e) => handleCitySwitch(e.target.value as CityName)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <PlaceSelector
              id="find-pickup"
              label="Pickup Location"
              city={city}
              value={pickup}
              onChange={setPickup}
            />
          </div>

          <div className="md:col-span-2">
            <PlaceSelector
              id="find-dropoff"
              label="Destination"
              city={city}
              value={dropoff}
              onChange={setDropoff}
            />
          </div>

          <div>
            <label
              htmlFor="find-vehicle"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Vehicle
            </label>
            <select
              id="find-vehicle"
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value as VehicleType | 'ALL')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
            >
              <option value="ALL">All Vehicles</option>
              <option value="TWO_WHEELER">Two-Wheeler</option>
              <option value="CAR">Car</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <label htmlFor="find-date" className="text-xs font-semibold text-slate-600">
              Date
            </label>
            <input
              id="find-date"
              type="date"
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="tabular-nums rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="find-time" className="text-xs font-semibold text-slate-600">
              Preferred Departure
            </label>
            <input
              id="find-time"
              type="time"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="tabular-nums rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <p className="ml-auto text-xs text-slate-500">
            Showing <strong className="tabular-nums text-slate-900">{results.compatible.length}</strong> matching ride{results.compatible.length === 1 ? '' : 's'} for your route
          </p>
        </div>
      </section>

      {requestStatusNote && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {requestStatusNote}
          </span>
          <button
            type="button"
            onClick={() => onNavigate('requests')}
            className="text-xs font-bold underline"
          >
            View Sent Requests
          </button>
        </div>
      )}

      {requestError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {requestError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Ranked Matching Journeys */}
        <div className="space-y-4 lg:col-span-7">
          {results.compatible.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
              <p className="font-display text-base font-bold text-slate-900">
                No matching rides found for this route and time
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try picking a different time or date, or see below why other nearby rides did not match.
              </p>
            </div>
          ) : (
            results.compatible.map((match) => {
              const isSelected = activeMatch?.journey.id === match.journey.id;
              const highlights = formatMatchHighlights(match);
              return (
                <article
                  key={match.journey.id}
                  onClick={() => setSelectedMatchId(match.journey.id)}
                  className={`cursor-pointer rounded-2xl border bg-white p-5 transition-colors ${
                    isSelected
                      ? 'border-emerald-600 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="font-bold uppercase tracking-wider text-emerald-700">
                          {formatMatchQuality(match.matchScore)}
                        </span>
                        {match.journey.isDemo && (
                          <>
                            <span className="text-slate-300">·</span>
                            <span className="font-semibold text-amber-700">Sample Ride</span>
                          </>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold text-slate-900">
                        {match.journey.originName} → {match.journey.destinationName}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {match.journey.riderName}
                        {match.journey.riderVerified && ' (Verified)'} ·{' '}
                        {match.journey.vehicleLabel} · Departs{' '}
                        <span className="tabular-nums font-semibold">
                          {match.journey.departureTime}
                        </span>{' '}
                        · {match.journey.availableSeats} seat
                        {match.journey.availableSeats === 1 ? '' : 's'} left
                      </p>
                    </div>

                    <div className="shrink-0 sm:text-right">
                      <p className="text-xs font-medium text-slate-500">
                        Estimated fuel contribution
                      </p>
                      <p className="tabular-nums font-display text-2xl font-bold text-emerald-700">
                        {formatRoundedRupees(match.costBreakdown.passengerContributionInr)}
                      </p>
                      <p className="text-[11px] text-slate-500">Shared fuel only · No app fee</p>
                    </div>
                  </div>

                  {/* Recommendation Explanations */}
                  <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                      Why This Ride Fits
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                      {highlights.map((reason) => (
                        <li key={reason} className="flex items-center gap-1.5">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectMatch(match, pickup, dropoff);
                        onNavigate('ride-details', match.journey.id);
                      }}
                      className="text-xs font-semibold text-slate-700 underline-offset-4 hover:underline"
                    >
                      View Ride Details
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleQuickJoin(match);
                      }}
                      className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Request to Join ({formatRoundedRupees(match.costBreakdown.passengerContributionInr)} est.)
                    </button>
                  </div>
                </article>
              );
            })
          )}

          {/* Incompatibility Transparency */}
          {results.incompatible.filter((m) => m.journey.city === city).length > 0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <AlertCircle className="h-4 w-4 text-slate-400" />
                Other {city} Rides That Didn&apos;t Match
              </h3>
              <div className="mt-3 divide-y divide-slate-100">
                {results.incompatible
                  .filter((m) => m.journey.city === city)
                  .slice(0, 4)
                  .map((m) => (
                    <div key={m.journey.id} className="py-2.5 text-xs">
                      <p className="font-semibold text-slate-800">
                        {m.journey.originName} → {m.journey.destinationName} ({m.journey.departureDate} · {m.journey.departureTime})
                      </p>
                      <p className="mt-0.5 text-slate-500">
                        {formatMismatchReason(m.incompatibilityReason)}
                      </p>
                    </div>
                  ))}
              </div>
            </section>
          )}
        </div>

        {/* Interactive Route Map & Note */}
        <div className="space-y-4 lg:col-span-5">
          <div className="sticky top-24 space-y-4">
            <JourneyMap
              city={city}
              origin={
                activeMatch
                  ? {
                      name: activeMatch.journey.originName,
                      lat: activeMatch.journey.originLat,
                      lng: activeMatch.journey.originLng,
                    }
                  : pickup
              }
              destination={
                activeMatch
                  ? {
                      name: activeMatch.journey.destinationName,
                      lat: activeMatch.journey.destinationLat,
                      lng: activeMatch.journey.destinationLng,
                    }
                  : dropoff
              }
              waypoints={activeMatch?.journey.waypoints}
              pickup={pickup}
              dropoff={dropoff}
              vehicleType={activeMatch?.journey.vehicleType}
              isDemoRoute={activeMatch?.journey.isDemo ?? false}
              mapConfig={mapConfig}
              heightClass="h-80"
            />

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <label
                htmlFor="find-note"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                Optional Note for Rider (Included on Quick Request)
              </label>
              <input
                id="find-note"
                type="text"
                value={requestMsg}
                onChange={(e) => setRequestMsg(e.target.value)}
                placeholder="e.g. Waiting near Habsiguda Metro exit, carrying own helmet."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
