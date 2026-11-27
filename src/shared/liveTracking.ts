import { haversineDistanceKm } from './matching.ts';
import type { LatLngPoint, VehicleType } from './types.ts';

export interface PolylineMetrics {
  cumulativeKm: number[];
  totalKm: number;
}

export interface SimulatedGpsProgress {
  position: LatLngPoint;
  travelledPath: LatLngPoint[];
  remainingPath: LatLngPoint[];
  completedKm: number;
  remainingKm: number;
  totalKm: number;
  progressPercent: number;
  bearingDeg: number;
}

const TRACKING_SPEED_KMH: Record<VehicleType, number> = {
  TWO_WHEELER: 28,
  CAR: 24,
};

export function computePolylineMetrics(points: LatLngPoint[]): PolylineMetrics {
  if (points.length === 0) {
    return { cumulativeKm: [], totalKm: 0 };
  }
  const cumulativeKm: number[] = [0];
  let totalKm = 0;
  for (let i = 1; i < points.length; i += 1) {
    totalKm += haversineDistanceKm(points[i - 1], points[i]);
    cumulativeKm.push(totalKm);
  }
  return { cumulativeKm, totalKm };
}

export function computeBearingDegrees(from: LatLngPoint, to: LatLngPoint): number {
  const lat1 = (from.lat * Math.PI) / 180;
  const lat2 = (to.lat * Math.PI) / 180;
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((deg + 360) % 360);
}

export function interpolatePositionAlongRoute(
  points: LatLngPoint[],
  progressRatio: number
): SimulatedGpsProgress {
  if (points.length === 0) {
    const fallback = { lat: 17.385, lng: 78.4867 };
    return {
      position: fallback,
      travelledPath: [fallback],
      remainingPath: [fallback],
      completedKm: 0,
      remainingKm: 0,
      totalKm: 0,
      progressPercent: 0,
      bearingDeg: 0,
    };
  }

  if (points.length === 1) {
    return {
      position: points[0],
      travelledPath: [points[0]],
      remainingPath: [points[0]],
      completedKm: 0,
      remainingKm: 0,
      totalKm: 0,
      progressPercent: 100,
      bearingDeg: 0,
    };
  }

  const clampedRatio = Number.isFinite(progressRatio)
    ? Math.max(0, Math.min(1, progressRatio))
    : 0;
  const { cumulativeKm, totalKm } = computePolylineMetrics(points);

  if (totalKm <= 0 || clampedRatio <= 0) {
    return {
      position: points[0],
      travelledPath: [points[0]],
      remainingPath: [...points],
      completedKm: 0,
      remainingKm: Number(totalKm.toFixed(2)),
      totalKm: Number(totalKm.toFixed(2)),
      progressPercent: 0,
      bearingDeg: computeBearingDegrees(points[0], points[1]),
    };
  }

  if (clampedRatio >= 1) {
    const last = points[points.length - 1];
    const prev = points[points.length - 2];
    return {
      position: last,
      travelledPath: [...points],
      remainingPath: [last],
      completedKm: Number(totalKm.toFixed(2)),
      remainingKm: 0,
      totalKm: Number(totalKm.toFixed(2)),
      progressPercent: 100,
      bearingDeg: computeBearingDegrees(prev, last),
    };
  }

  const targetKm = clampedRatio * totalKm;
  let segIndex = 0;
  for (let i = 1; i < cumulativeKm.length; i += 1) {
    if (cumulativeKm[i] >= targetKm) {
      segIndex = i - 1;
      break;
    }
  }

  const segStart = points[segIndex];
  const segEnd = points[segIndex + 1];
  const segStartKm = cumulativeKm[segIndex];
  const segEndKm = cumulativeKm[segIndex + 1];
  const segLen = segEndKm - segStartKm;
  const t = segLen > 0 ? Math.max(0, Math.min(1, (targetKm - segStartKm) / segLen)) : 0;

  const position: LatLngPoint = {
    lat: Number((segStart.lat + (segEnd.lat - segStart.lat) * t).toFixed(6)),
    lng: Number((segStart.lng + (segEnd.lng - segStart.lng) * t).toFixed(6)),
  };

  const travelledPath = [...points.slice(0, segIndex + 1), position];
  const remainingPath = [position, ...points.slice(segIndex + 1)];

  return {
    position,
    travelledPath,
    remainingPath,
    completedKm: Number(targetKm.toFixed(2)),
    remainingKm: Number(Math.max(0, totalKm - targetKm).toFixed(2)),
    totalKm: Number(totalKm.toFixed(2)),
    progressPercent: Math.round(clampedRatio * 100),
    bearingDeg: computeBearingDegrees(segStart, segEnd),
  };
}

export function estimateRemainingMinutes(
  remainingKm: number,
  vehicleType: VehicleType = 'CAR'
): number {
  if (!Number.isFinite(remainingKm) || remainingKm <= 0.05) return 0;
  const speed = TRACKING_SPEED_KMH[vehicleType] ?? 25;
  return Math.max(1, Math.round((remainingKm / speed) * 60));
}

export function formatGpsCoords(point: LatLngPoint): string {
  const latDir = point.lat >= 0 ? 'N' : 'S';
  const lngDir = point.lng >= 0 ? 'E' : 'W';
  return `${Math.abs(point.lat).toFixed(4)}° ${latDir}, ${Math.abs(point.lng).toFixed(4)}° ${lngDir}`;
}
