import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAcceptRideRequest,
  canTransitionJourneyStatus,
  validatePublishEligibility,
  validateRideRequestCreation,
} from './workflow';
import type { AppSettings, Journey, RideRequest, UserPublic } from './types';

const baseUser: UserPublic = {
  uid: 'user-1',
  displayName: 'Aarav',
  preferredCity: 'Hyderabad',
  rolePreference: 'BOTH',
  verificationStatus: 'UNVERIFIED',
  phoneVerified: false,
  licenceVerified: false,
  vehicleVerified: false,
  insuranceVerified: false,
  ratingAvg: 4.8,
  ratingCount: 5,
  completedJourneys: 3,
  createdAt: '2026-11-26T00:00:00Z',
  updatedAt: '2026-11-26T00:00:00Z',
};

const baseSettings: AppSettings = {
  demoModeEnabled: true,
  liveRidesGloballyEnabled: false,
  maxDetourKm: 6,
  minOverlapPercent: 25,
  maxTimeWindowMinutes: 120,
  costSharePolicy: 'PROPORTIONAL_EQUAL_SPLIT',
};

const baseJourney: Journey = {
  id: 'j-1',
  riderId: 'rider-1',
  riderName: 'Karthik',
  riderVerified: true,
  city: 'Hyderabad',
  originName: 'Uppal',
  destinationName: 'Gachibowli',
  originLat: 17.4018,
  originLng: 78.5602,
  destinationLat: 17.4401,
  destinationLng: 78.3489,
  vehicleType: 'TWO_WHEELER',
  vehicleLabel: 'Honda Shine',
  vehicleMileageKmPerLitre: 45,
  departureDate: '2026-11-27',
  departureTime: '09:00',
  totalDistanceKm: 20,
  petrolPricePerLitre: 100,
  estimatedTotalFuelInr: 44.44,
  totalSeats: 1,
  availableSeats: 1,
  status: 'PUBLISHED',
  isDemo: true,
  createdAt: '2026-11-26T00:00:00Z',
  updatedAt: '2026-11-26T00:00:00Z',
};

const baseRequest: RideRequest = {
  id: 'req-1',
  journeyId: 'j-1',
  riderId: 'rider-1',
  passengerId: 'pass-1',
  passengerName: 'Meera',
  pickupName: 'Habsiguda',
  dropoffName: 'Madhapur',
  pickupLat: 17.4178,
  pickupLng: 78.5405,
  dropoffLat: 17.4486,
  dropoffLng: 78.3908,
  overlapPercentage: 82,
  detourKm: 1.2,
  sharedDistanceKm: 14,
  estimatedContributionInr: 18,
  seatsRequested: 1,
  status: 'REQUESTED',
  isDemo: true,
  createdAt: '2026-11-26T00:00:00Z',
  updatedAt: '2026-11-26T00:00:00Z',
};

test('blocks unverified rider from publishing real-world journey', () => {
  const res = validatePublishEligibility({
    user: baseUser,
    vehicleType: 'CAR',
    isDemo: false,
    settings: { ...baseSettings, liveRidesGloballyEnabled: true },
    city: 'Hyderabad',
  });
  assert.equal(res.valid, false);
  assert.match(res.reason ?? '', /verified/i);
});

test('blocks real-world two-wheeler sharing when state regulatory flag is false', () => {
  const verifiedUser: UserPublic = {
    ...baseUser,
    verificationStatus: 'VERIFIED',
    phoneVerified: true,
    licenceVerified: true,
    vehicleVerified: true,
    insuranceVerified: true,
  };
  const res = validatePublishEligibility({
    user: verifiedUser,
    vehicleType: 'TWO_WHEELER',
    isDemo: false,
    settings: { ...baseSettings, liveRidesGloballyEnabled: true },
    city: 'Bengaluru',
  });
  assert.equal(res.valid, false);
  assert.match(res.reason ?? '', /regulatory clearance/i);
});

test('prevents duplicate requests and self-requests', () => {
  const selfReq = validateRideRequestCreation({
    journey: baseJourney,
    passengerId: 'rider-1',
    existingRequests: [],
  });
  assert.equal(selfReq.valid, false);

  const dupReq = validateRideRequestCreation({
    journey: baseJourney,
    passengerId: 'pass-1',
    existingRequests: [baseRequest],
  });
  assert.equal(dupReq.valid, false);
});

test('accepting final seat decrements seats to 0 and rejects second concurrent request', () => {
  const firstAccept = applyAcceptRideRequest({
    journey: baseJourney,
    request: baseRequest,
    actingUserId: 'rider-1',
  });
  assert.equal(firstAccept.journey.availableSeats, 0);
  assert.equal(firstAccept.request.status, 'ACCEPTED');

  const secondRequest: RideRequest = {
    ...baseRequest,
    id: 'req-2',
    passengerId: 'pass-2',
  };
  assert.throws(
    () =>
      applyAcceptRideRequest({
        journey: firstAccept.journey,
        request: secondRequest,
        actingUserId: 'rider-1',
      }),
    /no available seats/i
  );
});

test('enforces terminal journey state transitions', () => {
  assert.equal(canTransitionJourneyStatus('PUBLISHED', 'CANCELLED'), true);
  assert.equal(canTransitionJourneyStatus('CANCELLED', 'PUBLISHED'), false);
  assert.equal(canTransitionJourneyStatus('COMPLETED', 'IN_PROGRESS'), false);
});
