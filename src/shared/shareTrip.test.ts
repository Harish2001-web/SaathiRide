import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareTripPayload,
  computeEstimatedArrivalTime,
  estimateTripDurationMinutes,
  parseShareTripFromSearch,
} from './shareTrip';
import type { Journey } from './types';

const sampleJourney: Journey = {
  id: 'demo-j-1',
  riderId: 'demo-rider-1',
  riderName: 'Karthik Rao',
  riderVerified: true,
  riderRatingAvg: 4.9,
  city: 'Hyderabad',
  originName: 'Uppal Ring Road',
  originLat: 17.4,
  originLng: 78.56,
  destinationName: 'Gachibowli Circle',
  destinationLat: 17.44,
  destinationLng: 78.34,
  waypoints: [],
  departureDate: '2026-11-27',
  departureTime: '09:00',
  vehicleType: 'TWO_WHEELER',
  vehicleLabel: 'Honda Hness CB350 (40 km/L)',
  vehicleMileageKmPerLitre: 40,
  petrolPricePerLitre: 107.41,
  totalDistanceKm: 24.5,
  totalSeats: 1,
  availableSeats: 1,
  estimatedTotalFuelInr: 65.79,
  status: 'PUBLISHED',
  isDemo: true,
  createdAt: '2026-11-26T00:00:00Z',
  updatedAt: '2026-11-26T00:00:00Z',
};

test('estimates trip duration and arrival time accurately', () => {
  const mins = estimateTripDurationMinutes(24.5, 'TWO_WHEELER');
  assert.equal(mins, 53);
  assert.equal(computeEstimatedArrivalTime('09:00', mins), '9:53 AM');
  assert.equal(computeEstimatedArrivalTime('23:40', 40), '12:20 AM (+1 day)');
});

test('builds temporary deep link and shareable snippet with route and arrival time', () => {
  const now = 1_700_000_000_000;
  const payload = buildShareTripPayload({
    journey: sampleJourney,
    baseUrl: 'https://saathiride.example.com/',
    pickup: { name: 'Habsiguda Metro', lat: 17.4, lng: 78.54 },
    dropoff: { name: 'Madhapur HITEC City', lat: 17.44, lng: 78.38 },
    nowMs: now,
    ttlHours: 24,
  });

  assert.equal(payload.routeLabel, 'Habsiguda Metro → Madhapur HITEC City');
  assert.equal(payload.departureTime, '9:00 AM');
  assert.equal(payload.estimatedArrivalTime, '9:53 AM');
  assert.match(payload.deepLink, /page=ride-details/);
  assert.match(payload.deepLink, /journeyId=demo-j-1/);
  assert.match(payload.deepLink, /share=1/);
  assert.match(payload.snippet, /Habsiguda Metro → Madhapur HITEC City/);
  assert.match(payload.snippet, /Estimated Arrival: ~9:53 AM/);
  assert.match(payload.snippet, /Karthik Rao/);

  const parsedActive = parseShareTripFromSearch(new URL(payload.deepLink).search, now + 60_000);
  assert.equal(parsedActive.isShareLink, true);
  assert.equal(parsedActive.isExpired, false);
  assert.equal(parsedActive.journeyId, 'demo-j-1');
  assert.equal(parsedActive.etaLabel, '9:53 AM');

  const parsedExpired = parseShareTripFromSearch(
    new URL(payload.deepLink).search,
    payload.expiresAtMs + 1000
  );
  assert.equal(parsedExpired.isShareLink, true);
  assert.equal(parsedExpired.isExpired, true);
});
