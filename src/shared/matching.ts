import { calculateFuelExpense } from './pricing.ts';
import type {
  Journey,
  LatLngPoint,
  MatchingSearchInput,
  RouteMatchResult,
} from './types.ts';

export interface MatchingConfig {
  maxPickupDistanceToRouteKm: number;
  maxDropoffDistanceToRouteKm: number;
  maxDetourKm: number;
  minOverlapPercent: number;
  maxTimeDiffMinutes: number;
}

export const DEFAULT_MATCHING_CONFIG: MatchingConfig = {
  maxPickupDistanceToRouteKm: 4.5,
  maxDropoffDistanceToRouteKm: 4.5,
  maxDetourKm: 6.0,
  minOverlapPercent: 25,
  maxTimeDiffMinutes: 120,
};

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers.
 */
export function haversineDistanceKm(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Projects point P onto segment AB in local equirectangular km space.
 * Returns perpendicular distance (km) and normalized progress t in [0, 1].
 */
export function projectPointOntoSegment(
  p: LatLngPoint,
  a: LatLngPoint,
  b: LatLngPoint
): { distanceKm: number; t: number } {
  const midLatRad = toRad((a.lat + b.lat) / 2);
  const kmPerDegLat = 110.574;
  const kmPerDegLng = 111.32 * Math.cos(midLatRad);

  const ax = 0;
  const ay = 0;
  const bx = (b.lng - a.lng) * kmPerDegLng;
  const by = (b.lat - a.lat) * kmPerDegLat;
  const px = (p.lng - a.lng) * kmPerDegLng;
  const py = (p.lat - a.lat) * kmPerDegLat;

  const abLenSq = bx * bx + by * by;
  if (abLenSq < 1e-9) {
    return { distanceKm: Math.hypot(px - ax, py - ay), t: 0 };
  }

  const rawT = (px * bx + py * by) / abLenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const projX = ax + t * bx;
  const projY = ay + t * by;
  return {
    distanceKm: Math.hypot(px - projX, py - projY),
    t,
  };
}

/**
 * Projects a point onto a polyline (ordered list of route points) and returns
 * the closest perpendicular distance (km) and normalized progress [0..1] along the full polyline.
 */
export function projectPointOntoPolyline(
  point: LatLngPoint,
  polyline: LatLngPoint[]
): { distanceKm: number; progress: number } {
  if (polyline.length < 2) {
    return {
      distanceKm: polyline.length === 1 ? haversineDistanceKm(point, polyline[0]) : 999,
      progress: 0,
    };
  }

  const segmentLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    const len = haversineDistanceKm(polyline[i], polyline[i + 1]);
    segmentLengths.push(len);
    totalLength += len;
  }

  let bestDistance = Infinity;
  let bestProgress = 0;
  let cumulative = 0;

  for (let i = 0; i < polyline.length - 1; i++) {
    const { distanceKm, t } = projectPointOntoSegment(
      point,
      polyline[i],
      polyline[i + 1]
    );
    if (distanceKm < bestDistance) {
      bestDistance = distanceKm;
      const distAlong = cumulative + t * segmentLengths[i];
      bestProgress = totalLength > 0 ? distAlong / totalLength : 0;
    }
    cumulative += segmentLengths[i];
  }

  return { distanceKm: bestDistance, progress: bestProgress };
}

function parseTimeMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Deterministically evaluates how well a passenger's pickup/dropoff aligns
 * with a rider's published journey route.
 */
export function evaluateJourneyMatch(
  journey: Journey,
  search: MatchingSearchInput,
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG
): RouteMatchResult {
  const polyline: LatLngPoint[] =
    journey.waypoints && journey.waypoints.length >= 2
      ? journey.waypoints
      : [
          { lat: journey.originLat, lng: journey.originLng },
          { lat: journey.destinationLat, lng: journey.destinationLng },
        ];

  const pickupProj = projectPointOntoPolyline(search.pickup, polyline);
  const dropoffProj = projectPointOntoPolyline(search.dropoff, polyline);

  // Estimate road detour multiplier (~1.25x straight-line perpendicular offset for urban roads)
  const ROAD_FACTOR = 1.25;
  const pickupDistKm = round2(pickupProj.distanceKm);
  const dropoffDistKm = round2(dropoffProj.distanceKm);
  const detourKm = round2((pickupDistKm + dropoffDistKm) * ROAD_FACTOR);

  const forwardAlignment = dropoffProj.progress > pickupProj.progress + 0.05;
  const progressSpan = forwardAlignment
    ? dropoffProj.progress - pickupProj.progress
    : 0;

  const passengerDirectKm = Math.max(
    0.5,
    haversineDistanceKm(search.pickup, search.dropoff) * ROAD_FACTOR
  );
  const sharedDistanceKm = round2(
    Math.min(journey.totalDistanceKm, Math.max(0, journey.totalDistanceKm * progressSpan))
  );
  const overlapPercentage = forwardAlignment
    ? Math.min(100, Math.round((sharedDistanceKm / passengerDirectKm) * 100))
    : 0;

  const timeDifferenceMinutes = Math.abs(
    parseTimeMinutes(journey.departureTime) - parseTimeMinutes(search.departureTime)
  );

  // Fuel contribution calculation assuming 2 participants (rider + 1 passenger)
  const costBreakdown = calculateFuelExpense({
    totalJourneyDistanceKm: journey.totalDistanceKm,
    sharedDistanceKm: Math.max(0.5, sharedDistanceKm),
    detourDistanceKm: detourKm,
    mileageKmPerLitre: journey.vehicleMileageKmPerLitre,
    petrolPricePerLitre: journey.petrolPricePerLitre,
    participantCount: 2,
  });

  // Compatibility checks
  let incompatibilityReason: string | undefined;

  if (journey.city !== search.city) {
    incompatibilityReason = `Journey operates in ${journey.city}, outside your search city (${search.city}).`;
  } else if (journey.status !== 'PUBLISHED') {
    incompatibilityReason = `Journey status is ${journey.status} and is not open for requests.`;
  } else if (journey.availableSeats < 1) {
    incompatibilityReason = 'No passenger seats are currently available on this journey.';
  } else if (
    search.vehicleTypeFilter &&
    search.vehicleTypeFilter !== 'ALL' &&
    journey.vehicleType !== search.vehicleTypeFilter
  ) {
    incompatibilityReason = `Vehicle type (${journey.vehicleType}) does not match selected filter.`;
  } else if (journey.departureDate !== search.departureDate) {
    incompatibilityReason = `Journey departs on ${journey.departureDate}, not ${search.departureDate}.`;
  } else if (!forwardAlignment) {
    incompatibilityReason =
      'Passenger route travels in the opposite direction or insufficient forward overlap along rider corridor.';
  } else if (pickupDistKm > config.maxPickupDistanceToRouteKm) {
    incompatibilityReason = `Pickup is ${pickupDistKm} km from the rider's route (max ${config.maxPickupDistanceToRouteKm} km).`;
  } else if (dropoffDistKm > config.maxDropoffDistanceToRouteKm) {
    incompatibilityReason = `Destination is ${dropoffDistKm} km from the rider's route (max ${config.maxDropoffDistanceToRouteKm} km).`;
  } else if (detourKm > config.maxDetourKm) {
    incompatibilityReason = `Combined pickup/drop detour (${detourKm} km) exceeds ${config.maxDetourKm} km limit.`;
  } else if (overlapPercentage < config.minOverlapPercent) {
    incompatibilityReason = `Route overlap (${overlapPercentage}%) is below the ${config.minOverlapPercent}% compatibility threshold.`;
  } else if (timeDifferenceMinutes > config.maxTimeDiffMinutes) {
    incompatibilityReason = `Departure time differs by ${timeDifferenceMinutes} mins (max ${config.maxTimeDiffMinutes} mins).`;
  }

  const compatible = !incompatibilityReason;

  // Deterministic ranking score (0-100):
  // Lower detour, higher overlap, closer pickup/drop, closer departure time, verified rider
  const detourScore = Math.max(0, 35 - detourKm * 5);
  const overlapScore = (overlapPercentage / 100) * 35;
  const proximityScore = Math.max(0, 15 - (pickupDistKm + dropoffDistKm) * 2);
  const timeScore = Math.max(0, 10 - timeDifferenceMinutes / 12);
  const trustBonus = journey.riderVerified ? 5 : 0;

  const matchScore = compatible
    ? Math.min(100, Math.round(detourScore + overlapScore + proximityScore + timeScore + trustBonus))
    : 0;

  const recommendationReasons: string[] = [];
  if (compatible) {
    recommendationReasons.push(
      `${overlapPercentage}% route overlap along ${journey.originName} -> ${journey.destinationName}`
    );
    recommendationReasons.push(
      detourKm <= 1.5
        ? `Minimal detour (+${detourKm} km total)`
        : `Low detour (+${detourKm} km total)`
    );
    recommendationReasons.push(
      `Pickup ${pickupDistKm} km from corridor · Drop ${dropoffDistKm} km from corridor`
    );
    if (timeDifferenceMinutes <= 20) {
      recommendationReasons.push(`Departs within ${timeDifferenceMinutes} mins of your preference`);
    }
    if (journey.riderVerified) {
      recommendationReasons.push('Verified rider profile & documents');
    }
  }

  return {
    journey,
    compatible,
    matchScore,
    pickupDistanceToRouteKm: pickupDistKm,
    dropoffDistanceToRouteKm: dropoffDistKm,
    overlapPercentage,
    detourKm,
    sharedDistanceKm,
    timeDifferenceMinutes,
    costBreakdown,
    recommendationReasons,
    incompatibilityReason,
  };
}

/**
 * Evaluates and ranks compatible journeys first (by highest matchScore, lowest detour,
 * highest overlap, lowest time difference).
 */
export function rankJourneyMatches(
  journeys: Journey[],
  search: MatchingSearchInput,
  config: MatchingConfig = DEFAULT_MATCHING_CONFIG
): { compatible: RouteMatchResult[]; incompatible: RouteMatchResult[] } {
  const evaluated = journeys.map((j) => evaluateJourneyMatch(j, search, config));
  const compatible = evaluated
    .filter((r) => r.compatible)
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      if (a.detourKm !== b.detourKm) return a.detourKm - b.detourKm;
      if (b.overlapPercentage !== a.overlapPercentage) {
        return b.overlapPercentage - a.overlapPercentage;
      }
      return a.timeDifferenceMinutes - b.timeDifferenceMinutes;
    });

  const incompatible = evaluated.filter((r) => !r.compatible);
  return { compatible, incompatible };
}
