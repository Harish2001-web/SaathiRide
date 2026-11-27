import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePolylineMetrics,
  estimateRemainingMinutes,
  formatGpsCoords,
  interpolatePositionAlongRoute,
} from './liveTracking';

const route = [
  { lat: 17.4, lng: 78.56 },
  { lat: 17.42, lng: 78.45 },
  { lat: 17.44, lng: 78.34 },
];

test('computes cumulative route distances and interpolates simulated GPS progress', () => {
  const metrics = computePolylineMetrics(route);
  assert.equal(metrics.cumulativeKm.length, 3);
  assert.equal(metrics.totalKm > 20, true);

  const start = interpolatePositionAlongRoute(route, 0);
  assert.equal(start.progressPercent, 0);
  assert.deepEqual(start.position, route[0]);
  assert.equal(start.remainingPath.length, 3);

  const mid = interpolatePositionAlongRoute(route, 0.5);
  assert.equal(mid.progressPercent, 50);
  assert.equal(mid.completedKm > 0 && mid.remainingKm > 0, true);
  assert.equal(mid.travelledPath.length >= 2, true);
  assert.equal(mid.remainingPath.length >= 2, true);

  const end = interpolatePositionAlongRoute(route, 1);
  assert.equal(end.progressPercent, 100);
  assert.equal(end.remainingKm, 0);
  assert.deepEqual(end.position, route[2]);
});

test('formats simulated GPS coordinates and estimates remaining travel time', () => {
  assert.equal(formatGpsCoords({ lat: 17.41234, lng: 78.45678 }), '17.4123° N, 78.4568° E');
  assert.equal(estimateRemainingMinutes(0, 'TWO_WHEELER'), 0);
  assert.equal(estimateRemainingMinutes(14, 'TWO_WHEELER'), 30);
});
