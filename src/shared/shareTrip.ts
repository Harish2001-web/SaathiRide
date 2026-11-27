import type { Journey, PlacePoint, VehicleType } from './types.ts';

export interface ShareTripPayload {
  journeyId: string;
  routeLabel: string;
  city: string;
  departureDate: string;
  departureTime: string;
  estimatedArrivalTime: string;
  estimatedDurationMinutes: number;
  riderName: string;
  vehicleLabel: string;
  expiresAtMs: number;
  expiresInHours: number;
  deepLink: string;
  snippet: string;
}

export interface ParsedShareTripLink {
  isShareLink: boolean;
  journeyId: string | null;
  routeLabel: string | null;
  city: string | null;
  departureLabel: string | null;
  etaLabel: string | null;
  riderName: string | null;
  vehicleLabel: string | null;
  expiresAtMs: number | null;
  isExpired: boolean;
}

const DEFAULT_CITY_SPEED_KMH: Record<VehicleType, number> = {
  TWO_WHEELER: 28,
  CAR: 24,
};

export function estimateTripDurationMinutes(
  distanceKm: number,
  vehicleType: VehicleType = 'CAR'
): number {
  const safeDistance = Number.isFinite(distanceKm) && distanceKm > 0 ? distanceKm : 10;
  const speed = DEFAULT_CITY_SPEED_KMH[vehicleType] ?? 25;
  const rawMinutes = Math.round((safeDistance / speed) * 60);
  return Math.max(10, Math.min(360, rawMinutes));
}

export function formatClock12h(hours24: number, minutes: number): string {
  const normalizedHours = ((hours24 % 24) + 24) % 24;
  const normalizedMinutes = ((minutes % 60) + 60) % 60;
  const period = normalizedHours >= 12 ? 'PM' : 'AM';
  const hour12 = normalizedHours % 12 === 0 ? 12 : normalizedHours % 12;
  return `${hour12}:${String(normalizedMinutes).padStart(2, '0')} ${period}`;
}

export function computeEstimatedArrivalTime(
  departureTime: string,
  durationMinutes: number
): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(departureTime.trim());
  if (!match) {
    return `${durationMinutes} mins after departure`;
  }
  const depH = Number(match[1]);
  const depM = Number(match[2]);
  if (depH > 23 || depM > 59) {
    return `${durationMinutes} mins after departure`;
  }
  const totalMinutes = depH * 60 + depM + Math.max(0, Math.round(durationMinutes));
  const arrH = Math.floor(totalMinutes / 60) % 24;
  const arrM = totalMinutes % 60;
  const nextDaySuffix = totalMinutes >= 24 * 60 ? ' (+1 day)' : '';
  return `${formatClock12h(arrH, arrM)}${nextDaySuffix}`;
}

export function formatDepartureDisplay(departureTime: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(departureTime.trim());
  if (!match) return departureTime;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return departureTime;
  return formatClock12h(h, m);
}

export function buildShareTripPayload(params: {
  journey: Journey;
  baseUrl: string;
  pickup?: PlacePoint | null;
  dropoff?: PlacePoint | null;
  nowMs?: number;
  ttlHours?: number;
}): ShareTripPayload {
  const { journey, baseUrl, pickup, dropoff, nowMs = Date.now(), ttlHours = 24 } = params;
  const safeTtlHours = Math.max(1, Math.min(72, Math.round(ttlHours)));
  const expiresAtMs = nowMs + safeTtlHours * 60 * 60 * 1000;

  const startName = pickup?.name?.trim() || journey.originName;
  const endName = dropoff?.name?.trim() || journey.destinationName;
  const routeLabel = `${startName} → ${endName}`;

  const estimatedDurationMinutes = estimateTripDurationMinutes(
    journey.totalDistanceKm,
    journey.vehicleType
  );
  const departureDisplay = formatDepartureDisplay(journey.departureTime);
  const estimatedArrivalTime = computeEstimatedArrivalTime(
    journey.departureTime,
    estimatedDurationMinutes
  );

  const url = new URL(baseUrl);
  url.search = '';
  url.searchParams.set('page', 'ride-details');
  url.searchParams.set('journeyId', journey.id);
  url.searchParams.set('share', '1');
  url.searchParams.set('route', routeLabel);
  url.searchParams.set('city', journey.city);
  url.searchParams.set('dep', `${journey.departureDate} · ${departureDisplay}`);
  url.searchParams.set('eta', estimatedArrivalTime);
  url.searchParams.set('rider', journey.riderName);
  url.searchParams.set('veh', journey.vehicleLabel);
  url.searchParams.set('exp', String(expiresAtMs));

  const deepLink = url.toString();

  const snippet = [
    `SaathiRide Trip Details (${journey.city})`,
    `Route: ${routeLabel}`,
    `Departure: ${journey.departureDate} at ${departureDisplay}`,
    `Estimated Arrival: ~${estimatedArrivalTime}`,
    `Rider & Vehicle: ${journey.riderName} (${journey.vehicleLabel})`,
    `Temporary link (valid ${safeTtlHours}h): ${deepLink}`,
  ].join('\n');

  return {
    journeyId: journey.id,
    routeLabel,
    city: journey.city,
    departureDate: journey.departureDate,
    departureTime: departureDisplay,
    estimatedArrivalTime,
    estimatedDurationMinutes,
    riderName: journey.riderName,
    vehicleLabel: journey.vehicleLabel,
    expiresAtMs,
    expiresInHours: safeTtlHours,
    deepLink,
    snippet,
  };
}

export function parseShareTripFromSearch(
  search: string,
  nowMs: number = Date.now()
): ParsedShareTripLink {
  const params = new URLSearchParams(search);
  const journeyId = params.get('journeyId');
  const isShareLink = params.get('share') === '1' && Boolean(journeyId);
  const expRaw = params.get('exp');
  const expiresAtMs = expRaw && /^\d+$/.test(expRaw) ? Number(expRaw) : null;
  const isExpired = expiresAtMs !== null ? nowMs > expiresAtMs : false;

  return {
    isShareLink,
    journeyId,
    routeLabel: params.get('route'),
    city: params.get('city'),
    departureLabel: params.get('dep'),
    etaLabel: params.get('eta'),
    riderName: params.get('rider'),
    vehicleLabel: params.get('veh'),
    expiresAtMs,
    isExpired,
  };
}
