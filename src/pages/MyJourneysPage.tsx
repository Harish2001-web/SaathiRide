import React, { useState } from 'react';
import { CheckCircle2, Navigation, Play, ShieldAlert, Star, XCircle } from 'lucide-react';
import { ActiveJourneyMap } from '../components/maps/ActiveJourneyMap';
import { PostRideFeedbackModal } from '../components/rides/PostRideFeedbackModal';
import { DEFAULT_MAPPING_CONFIG, type MappingClientConfig } from '../config/maps';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { resolveFeedbackTarget, type FeedbackTarget } from '../shared/feedback';
import { formatJourneyStatus } from '../shared/labels';
import type { Journey, JourneyStatus, PlacePoint } from '../shared/types';
import type { AppPage } from '../components/layout/Navbar';

interface MyJourneysPageProps {
  mapConfig?: MappingClientConfig;
  onNavigate: (page: AppPage, journeyId?: string) => void;
  onOpenSos: (routeLabel?: string) => void;
}

export function MyJourneysPage({
  mapConfig = DEFAULT_MAPPING_CONFIG,
  onNavigate,
  onOpenSos,
}: MyJourneysPageProps) {
  const { currentUser } = useAuth();
  const { journeys, requests, reviews, updateJourneyStatus, submitReview } = useData();

  const [filter, setFilter] = useState<'UPCOMING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'>(
    'UPCOMING'
  );
  const [selectedActiveId, setSelectedActiveId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<FeedbackTarget | null>(null);
  const [feedbackSavedMsg, setFeedbackSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!currentUser) return null;

  const statusMap: Record<typeof filter, JourneyStatus[]> = {
    UPCOMING: ['PUBLISHED', 'DRAFT'],
    ACTIVE: ['IN_PROGRESS'],
    COMPLETED: ['COMPLETED'],
    CANCELLED: ['CANCELLED'],
  };

  const acceptedRequestsByJourney = new Map(
    requests
      .filter((r) => r.passengerId === currentUser.uid && r.status === 'ACCEPTED')
      .map((r) => [r.journeyId, r])
  );

  const userJourneys = journeys.filter(
    (j) => j.riderId === currentUser.uid || acceptedRequestsByJourney.has(j.id)
  );

  const upcomingJourneys = userJourneys.filter((j) =>
    statusMap.UPCOMING.includes(j.status)
  );
  const inProgressJourneys = userJourneys.filter((j) => j.status === 'IN_PROGRESS');

  const visibleJourneys = userJourneys.filter((j) => statusMap[filter].includes(j.status));

  const activeJourneyToShow: Journey | null =
    inProgressJourneys.length > 0
      ? inProgressJourneys.find((j) => j.id === selectedActiveId) ?? inProgressJourneys[0]
      : upcomingJourneys.find((j) => j.id === selectedActiveId) ?? null;

  const handleStatusChange = async (journey: Journey, next: JourneyStatus) => {
    setErrorMsg(null);
    setFeedbackSavedMsg(null);
    try {
      await updateJourneyStatus(journey.id, next);
      if (next === 'IN_PROGRESS') {
        setSelectedActiveId(journey.id);
        setFilter('ACTIVE');
      } else if (next === 'COMPLETED') {
        if (selectedActiveId === journey.id) {
          setSelectedActiveId(null);
        }
        setFilter('COMPLETED');
        const completedJourney: Journey = { ...journey, status: 'COMPLETED' };
        const resolution = resolveFeedbackTarget({
          journey: completedJourney,
          currentUserId: currentUser.uid,
          requests,
          reviews,
        });
        if (resolution.canReview && resolution.target) {
          setReviewTarget(resolution.target);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update status.');
    }
  };

  const handleSubmitReview = async (data: { rating: number; comment: string }) => {
    if (!reviewTarget) return;
    await submitReview({
      journeyId: reviewTarget.journeyId,
      targetUserId: reviewTarget.targetUserId,
      rating: data.rating,
      comment: data.comment,
      role: reviewTarget.role,
    });
    const reviewedName = reviewTarget.targetName;
    setReviewTarget(null);
    setFeedbackSavedMsg(`Thank you! Your post-ride feedback for ${reviewedName} has been saved.`);
  };

  const renderActiveJourneyView = () => {
    if (activeJourneyToShow) {
      const isRider = activeJourneyToShow.riderId === currentUser.uid;
      const acceptedReq = !isRider
        ? acceptedRequestsByJourney.get(activeJourneyToShow.id) ?? null
        : null;
      const passengerPickup: PlacePoint | null = acceptedReq
        ? {
            name: acceptedReq.pickupName,
            lat: acceptedReq.pickupLat,
            lng: acceptedReq.pickupLng,
          }
        : null;
      const passengerDropoff: PlacePoint | null = acceptedReq
        ? {
            name: acceptedReq.dropoffName,
            lat: acceptedReq.dropoffLat,
            lng: acceptedReq.dropoffLng,
          }
        : null;
      const isPreviewOnly = activeJourneyToShow.status !== 'IN_PROGRESS';

      return (
        <div className="space-y-4">
          {inProgressJourneys.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Switch active ride:</span>
              {inProgressJourneys.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedActiveId(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    item.id === activeJourneyToShow.id
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.originName} → {item.destinationName}
                </button>
              ))}
            </div>
          )}

          {isPreviewOnly && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <span>
                Previewing simulated GPS progress for an upcoming ride ({activeJourneyToShow.departureDate} at {activeJourneyToShow.departureTime}).
              </span>
              <div className="flex items-center gap-2">
                {isRider && activeJourneyToShow.status === 'PUBLISHED' && (
                  <button
                    type="button"
                    onClick={() => void handleStatusChange(activeJourneyToShow, 'IN_PROGRESS')}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Start Ride Now
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedActiveId(null)}
                  className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  Close Preview
                </button>
              </div>
            </div>
          )}

          <ActiveJourneyMap
            journey={activeJourneyToShow}
            roleLabel={isRider ? 'Rider View' : 'Passenger View'}
            pickup={passengerPickup}
            dropoff={passengerDropoff}
            mapConfig={mapConfig}
            canFinishRide={isRider && activeJourneyToShow.status === 'IN_PROGRESS'}
            onFinishRide={() => void handleStatusChange(activeJourneyToShow, 'COMPLETED')}
            onOpenSos={() =>
              onOpenSos(`${activeJourneyToShow.originName} -> ${activeJourneyToShow.destinationName}`)
            }
          />

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">{activeJourneyToShow.vehicleLabel}</span>{' '}
              · {activeJourneyToShow.departureDate} at {activeJourneyToShow.departureTime} · Total fuel cost{' '}
              <span className="font-semibold text-slate-900 tabular-nums">
                ₹{activeJourneyToShow.estimatedTotalFuelInr.toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ride-details', activeJourneyToShow.id)}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Open Full Ride Details →
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <Navigation className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-display text-base font-bold text-slate-900">
            No ride is currently in progress
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Start one of your upcoming rides below or preview a confirmed route to open the live GPS tracker.
          </p>
        </div>

        {upcomingJourneys.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Ready to Track ({upcomingJourneys.length})
            </p>
            {upcomingJourneys.map((j) => {
              const isRider = j.riderId === currentUser.uid;
              return (
                <div
                  key={j.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                      {isRider ? 'As Rider' : 'As Confirmed Passenger'} · {formatJourneyStatus(j.status)}
                    </p>
                    <p className="mt-0.5 font-display text-base font-bold text-slate-900">
                      {j.originName} → {j.destinationName}
                    </p>
                    <p className="text-xs text-slate-600">
                      {j.city} · {j.departureDate} at {j.departureTime} ·{' '}
                      <span className="tabular-nums">{j.totalDistanceKm} km</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isRider && j.status === 'PUBLISHED' ? (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(j, 'IN_PROGRESS')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start Ride & Open Live Map
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelectedActiveId(j.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Preview Live Route Progress
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
          {(
            [
              { key: 'UPCOMING', label: 'Upcoming' },
              {
                key: 'ACTIVE',
                label:
                  inProgressJourneys.length > 0
                    ? `Active Journey (${inProgressJourneys.length})`
                    : 'Active Journey',
              },
              { key: 'COMPLETED', label: 'Completed' },
              { key: 'CANCELLED', label: 'Cancelled' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors ${
                filter === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedbackSavedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedbackSavedMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {filter === 'ACTIVE' ? (
        renderActiveJourneyView()
      ) : visibleJourneys.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No {filter.toLowerCase()} rides right now.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleJourneys.map((j) => {
            const isRider = j.riderId === currentUser.uid;
            const feedbackResolution = resolveFeedbackTarget({
              journey: j,
              currentUserId: currentUser.uid,
              requests,
              reviews,
            });
            return (
              <article
                key={j.id}
                className="rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      {isRider ? 'As Rider' : 'As Confirmed Passenger'} ·{' '}
                      {formatJourneyStatus(j.status)}
                      {j.isDemo ? ' · Sample Ride' : ''}
                    </p>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                      {j.originName} → {j.destinationName}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      {j.city} · {j.departureDate} at {j.departureTime} ·{' '}
                      <span className="tabular-nums">{j.totalDistanceKm} km</span> ·{' '}
                      {j.vehicleLabel}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">
                      Total Fuel Cost
                    </p>
                    <p className="tabular-nums font-display text-xl font-bold text-slate-900">
                      ₹{j.estimatedTotalFuelInr.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {j.availableSeats}/{j.totalSeats} seats open
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('ride-details', j.id)}
                      className="text-xs font-semibold text-slate-700 hover:underline"
                    >
                      View Ride Details
                    </button>
                    {!isRider && j.status === 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedActiveId(j.id);
                          setFilter('ACTIVE');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Preview Live Map
                      </button>
                    )}
                    {(j.status === 'PUBLISHED' || j.status === 'IN_PROGRESS') && (
                      <button
                        type="button"
                        onClick={() => onOpenSos(`${j.originName} -> ${j.destinationName}`)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Emergency SOS
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isRider && j.status === 'PUBLISHED' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(j, 'IN_PROGRESS')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start Ride
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStatusChange(j, 'CANCELLED')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel Ride
                        </button>
                      </>
                    )}

                    {isRider && j.status === 'IN_PROGRESS' && (
                      <button
                        type="button"
                        onClick={() => void handleStatusChange(j, 'COMPLETED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Finish Ride
                      </button>
                    )}

                    {j.status === 'COMPLETED' &&
                      feedbackResolution.canReview &&
                      feedbackResolution.target && (
                        <button
                          type="button"
                          onClick={() => setReviewTarget(feedbackResolution.target)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 px-3.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                        >
                          <Star className="h-3.5 w-3.5" />
                          Rate & Review
                        </button>
                      )}
                    {j.status === 'COMPLETED' && feedbackResolution.alreadyReviewed && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        Feedback submitted ({feedbackResolution.existingReview?.rating ?? 5}/5)
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PostRideFeedbackModal
        open={Boolean(reviewTarget)}
        target={reviewTarget}
        onClose={() => setReviewTarget(null)}
        onSubmit={handleSubmitReview}
      />
    </div>
  );
}
