import test from 'node:test';
import assert from 'node:assert/strict';
import { CITY_HUBS } from './cities';
import { evaluateJourneyMatch, rankJourneyMatches } from './matching';
import type { Journey } from './types';

function makeHyderabadJourney(overrides: Partial<Journey> = {}): Journey {
  const uppal = CITY_HUBS.Hyderabad.find((h) => h.name === 'Uppal Ring Road')!;
  const tarnaka = CITY_HUBS.Hyderabad.find((h) => h.name === 'Tarnaka')!;
  const begumpet = CITY_HUBS.Hyderabad.find((h) => h.name === 'Begumpet')!;
  const jubilee = CITY_HUBS.Hyderabad.find((h) => h.name === 'Jubilee Hills Check Post')!;
  const gachibowli = CITY_HUBS.Hyderabad.find((h) => h.name === 'Gachibowli Circle')!;

  return {
    id: 'j-hyd-1',
    riderId: 'rider-1',
    riderName: 'Karthik Rao',
    riderVerified: true,
    city: 'Hyderabad',
    originName: uppal.name,
    destinationName: gachibowli.name,
    originLat: uppal.lat,
    originLng: uppal.lng,
    destinationLat: gachibowli.lat,
    destinationLng: gachibowli.lng,
    waypoints: [uppal, tarnaka, begumpet, jubilee, gachibowli],
    vehicleType: 'TWO_WHEELER',
    vehicleLabel: 'Honda CB350',
    vehicleMileageKmPerLitre: 40,
    departureDate: '2026-11-27',
    departureTime: '09:00',
    totalDistanceKm: 24,
    petrolPricePerLitre: 107.41,
    estimatedTotalFuelInr: 64.45,
    totalSeats: 1,
    availableSeats: 1,
    status: 'PUBLISHED',
    isDemo: true,
    createdAt: '2026-11-26T10:00:00.000Z',
    updatedAt: '2026-11-26T10:00:00.000Z',
    ...overrides,
  };
}

test('matches Habsiguda -> Madhapur along Uppal -> Gachibowli corridor', () => {
  const habsiguda = CITY_HUBS.Hyderabad.find((h) => h.name === 'Habsiguda Metro')!;
  const madhapur = CITY_HUBS.Hyderabad.find((h) => h.name === 'Madhapur HITEC City')!;
  const journey = makeHyderabadJourney();

  const match = evaluateJourneyMatch(journey, {
    city: 'Hyderabad',
    pickup: habsiguda,
    dropoff: madhapur,
    departureDate: '2026-11-27',
    departureTime: '09:10',
  });

  assert.equal(match.compatible, true);
  assert.ok(match.overlapPercentage >= 50, `Expected high overlap, got ${match.overlapPercentage}`);
  assert.ok(match.detourKm < 4, `Expected low detour, got ${match.detourKm}`);
  assert.ok(match.matchScore >= 60);
  assert.ok(match.recommendationReasons.length >= 2);
});

test('rejects reverse-direction passenger route (Madhapur -> Habsiguda)', () => {
  const habsiguda = CITY_HUBS.Hyderabad.find((h) => h.name === 'Habsiguda Metro')!;
  const madhapur = CITY_HUBS.Hyderabad.find((h) => h.name === 'Madhapur HITEC City')!;
  const journey = makeHyderabadJourney();

  const match = evaluateJourneyMatch(journey, {
    city: 'Hyderabad',
    pickup: madhapur,
    dropoff: habsiguda,
    departureDate: '2026-11-27',
    departureTime: '09:00',
  });

  assert.equal(match.compatible, false);
  assert.match(match.incompatibilityReason ?? '', /opposite direction/i);
});

test('rejects full journey with 0 available seats', () => {
  const habsiguda = CITY_HUBS.Hyderabad.find((h) => h.name === 'Habsiguda Metro')!;
  const madhapur = CITY_HUBS.Hyderabad.find((h) => h.name === 'Madhapur HITEC City')!;
  const journey = makeHyderabadJourney({ availableSeats: 0 });

  const match = evaluateJourneyMatch(journey, {
    city: 'Hyderabad',
    pickup: habsiguda,
    dropoff: madhapur,
    departureDate: '2026-11-27',
    departureTime: '09:00',
  });

  assert.equal(match.compatible, false);
  assert.match(match.incompatibilityReason ?? '', /no passenger seats/i);
});

test('ranks closer-time, lower-detour journey higher', () => {
  const habsiguda = CITY_HUBS.Hyderabad.find((h) => h.name === 'Habsiguda Metro')!;
  const madhapur = CITY_HUBS.Hyderabad.find((h) => h.name === 'Madhapur HITEC City')!;

  const closeMatch = makeHyderabadJourney({ id: 'j-close', departureTime: '09:05' });
  const distantTimeMatch = makeHyderabadJourney({ id: 'j-later', departureTime: '10:45' });

  const { compatible } = rankJourneyMatches([distantTimeMatch, closeMatch], {
    city: 'Hyderabad',
    pickup: habsiguda,
    dropoff: madhapur,
    departureDate: '2026-11-27',
    departureTime: '09:00',
  });

  assert.equal(compatible.length, 2);
  assert.equal(compatible[0].journey.id, 'j-close');
});
