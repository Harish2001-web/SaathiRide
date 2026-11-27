import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Fuel,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { JourneyMap } from '../components/maps/JourneyMap';
import { ReportModal } from '../components/safety/ReportModal';
import { ShareTripModal } from '../components/safety/ShareTripModal';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { CITY_COMPLIANCE_RULES } from '../shared/cities';
import { calculateFuelExpense } from '../shared/pricing';
import {
  formatFuelContribution,
  formatRequestStatus,
  formatRoundedRupees,
} from '../shared/labels';
import { buildShareTripPayload } from '../shared/shareTrip';
import type { MappingClientConfig } from '../config/maps';
import type { PlacePoint, RouteMatchResult } from '../shared/types';
import type { AppPage } from '../components/layout/Navbar';

interface RideDetailsPageProps {
  journeyId: string | null;
  selectedMatch: RouteMatchResult | null;
  searchPickup?: PlacePoint | null;
  searchDropoff?: PlacePoint | null;
  mapConfig: MappingClientConfig;
  onNavigate: (page: AppPage, journeyId?: string) => void;
  onOpenSos: (routeLabel?: string) => void;
}

export function RideDetailsPage({
  journeyId,
  selectedMatch,
  searchPickup,
  searchDropoff,
  mapConfig,
  onNavigate,
  onOpenSos,
}: RideDetailsPageProps) {
  const { currentUser } = useAuth();
  const { journeys, requests, reviews, createRideRequest } = useData();

  const journey =
    journeys.find((j) => j.id === journeyId) ?? selectedMatch?.journey ?? journeys[0];

  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const computedMatch: RouteMatchResult | null = useMemo(() => {
    if (!journey) return null;
    if (selectedMatch && selectedMatch.journey.id === journey.id) {
      return selectedMatch;
    }
    const breakdown = calculateFuelExpense({
      totalJourneyDistanceKm: journey.totalDistanceKm,
      sharedDistanceKm: journey.totalDistanceKm,
      detourDistanceKm: 0,
      mileageKmPerLitre: journey.vehicleMileageKmPerLitre,
      petrolPricePerLitre: journey.petrolPricePerLitre,
      participantCount: 2,
    });
    return {
      journey,
      compatible: journey.status === 'PUBLISHED' && journey.availableSeats > 0,
      matchScore: 95,
      pickupDistanceToRouteKm: 0,
      dropoffDistanceToRouteKm: 0,
      overlapPercentage: 100,
      detourKm: 0,
      sharedDistanceKm: journey.totalDistanceKm,
      timeDifferenceMinutes: 0,
      costBreakdown: breakdown,
      recommendationReasons: ['Full corridor match along rider route'],
    };
  }, [journey, selectedMatch]);

  if (!journey || !computedMatch) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Journey details unavailable.</p>
        <button
          type="button"
          onClick={() => onNavigate('find')}
          className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
        >
          Back to Find Journey
        </button>
      </div>
    );
  }

  const existingReq = requests.find(
    (r) =>
      r.journeyId === journey.id &&
      r.passengerId === currentUser?.uid &&
      (r.status === 'REQUESTED' || r.status === 'ACCEPTED')
  );
  const isOwner = journey.riderId === currentUser?.uid;
  const riderReviews = reviews.filter((r) => r.targetUserId === journey.riderId);
  const cityRule = CITY_COMPLIANCE_RULES[journey.city];
  const cb = computedMatch.costBreakdown;

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await createRideRequest(computedMatch, message, searchPickup, searchDropoff);
      setSuccessMsg('Ride request submitted! You can track approval in Ride Requests.');
      setMessage('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('find')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Search Results
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share Trip
          </button>
          <button
            type="button"
            onClick={() => onOpenSos(`${journey.originName} -> ${journey.destinationName}`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Emergency SOS
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Flag className="h-3.5 w-3.5" />
            Report Issue
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Route Map + Rider Profile + Fuel Breakdown */}
        <div className="space-y-6 lg:col-span-7">
          <JourneyMap
            city={journey.city}
            origin={{ name: journey.originName, lat: journey.originLat, lng: journey.originLng }}
            destination={{
              name: journey.destinationName,
              lat: journey.destinationLat,
              lng: journey.destinationLng,
            }}
            waypoints={journey.waypoints}
            pickup={searchPickup}
            dropoff={searchDropoff}
            vehicleType={journey.vehicleType}
            isDemoRoute={journey.isDemo}
            mapConfig={mapConfig}
            heightClass="h-80"
          />

          {/* Rider & Vehicle Info */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <img
                  src={journey.riderPhotoUrl || BRAND_CONFIG.demoImages.riderAvatar}
                  alt={journey.riderName}
                  className="h-12 w-12 rounded-full object-cover ring-1 ring-slate-200"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {journey.riderName}
                    </h2>
                    {journey.riderVerified && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Verified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {journey.vehicleLabel} · {journey.city} ·{' '}
                    <span className="tabular-nums">
                      {journey.riderRatingAvg ? `${journey.riderRatingAvg.toFixed(1)} ★` : '4.8 ★'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="text-right text-xs">
                <p className="font-semibold uppercase tracking-wider text-slate-400">
                  Schedule
                </p>
                <p className="tabular-nums mt-0.5 font-semibold text-slate-900">
                  {journey.departureDate} at {journey.departureTime}
                </p>
                <p className="text-slate-500">
                  {journey.availableSeats} of {journey.totalSeats} seats open ·{' '}
                  {journey.isDemo ? 'Sample Ride' : 'Real Ride'}
                </p>
              </div>
            </div>

            {riderReviews.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Recent Commuter Feedback
                </p>
                <div className="mt-2 space-y-2">
                  {riderReviews.slice(0, 2).map((rev) => (
                    <div key={rev.id} className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{rev.reviewerName}</span>
                        <span className="inline-flex items-center gap-1 text-amber-600">
                          <Star className="h-3 w-3 fill-amber-500" /> {rev.rating}.0
                        </span>
                      </div>
                      {rev.comment && <p className="mt-1 text-slate-600">{rev.comment}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right: Simple Fuel Contribution Estimate + Join Request */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <Fuel className="h-4 w-4" />
              Fuel Sharing Estimate
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
              {journey.originName} → {journey.destinationName}
            </h3>

            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="text-base font-bold text-slate-900">
                {formatFuelContribution(cb.passengerContributionInr)}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                You only split the rider&apos;s actual petrol expense for the part of the ride you share together.
              </p>
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between text-slate-600">
                <span>Booking or app fee</span>
                <span className="font-semibold text-emerald-700">₹0 (Free)</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>How you pay</span>
                <span className="font-semibold text-slate-900">Directly to rider</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Pricing type</span>
                <span className="font-semibold text-slate-900">Shared fuel only</span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="font-display text-base font-bold text-slate-900">
              Ask to Join This Ride
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              {cityRule.regulatoryNote} No online payment is needed—settle your shared fuel amount directly with the rider once confirmed.
            </p>

            {isOwner ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                You posted this ride. View and respond to passenger requests in{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('requests')}
                  className="font-bold text-emerald-700 underline"
                >
                  Ride Requests
                </button>
                .
              </div>
            ) : existingReq ? (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <p className="font-bold">Request Status: {formatRequestStatus(existingReq.status)}</p>
                <p className="mt-1">
                  You already have a request ({formatRequestStatus(existingReq.status).toLowerCase()}) for this ride.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('requests')}
                  className="mt-2 font-bold underline"
                >
                  Manage in Ride Requests →
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleJoin(e)} className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="join-msg"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Message for {journey.riderName} (Optional)
                  </label>
                  <textarea
                    id="join-msg"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your exact pickup landmark or confirm you bring your own helmet..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                {successMsg && (
                  <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {successMsg}
                  </p>
                )}
                {errorMsg && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || journey.availableSeats < 1 || journey.status !== 'PUBLISHED'}
                  className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting
                    ? 'Sending Request...'
                    : journey.availableSeats < 1
                    ? 'No Seats Remaining'
                    : `Send Join Request (${formatRoundedRupees(cb.passengerContributionInr)} est.)`}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetUserId={journey.riderId}
        targetJourneyId={journey.id}
        targetLabel={`${journey.riderName} · ${journey.originName} -> ${journey.destinationName}`}
      />

      <ShareTripModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        payload={buildShareTripPayload({
          journey,
          baseUrl: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
          pickup: searchPickup,
          dropoff: searchDropoff,
        })}
      />
    </div>
  );
}
