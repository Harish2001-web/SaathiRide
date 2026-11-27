import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRatingLabel,
  MAX_FEEDBACK_COMMENT_LENGTH,
  resolveFeedbackTarget,
  validateFeedbackSubmission,
} from './feedback';
import type { Journey, Review, RideRequest } from './types';

const completedJourney: Journey = {
  id: 'j-1',
  riderId: 'rider-1',
  riderName: 'Karthik Rao',
  riderVerified: true,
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
  vehicleLabel: 'Honda Hness CB350',
  vehicleMileageKmPerLitre: 40,
  petrolPricePerLitre: 107.41,
  totalDistanceKm: 24.5,
  totalSeats: 1,
  availableSeats: 0,
  estimatedTotalFuelInr: 65.79,
  status: 'COMPLETED',
  isDemo: false,
  createdAt: '2026-11-26T00:00:00Z',
  updatedAt: '2026-11-27T10:00:00Z',
};

const acceptedRequest: RideRequest = {
  id: 'req-1',
  journeyId: 'j-1',
  riderId: 'rider-1',
  passengerId: 'pass-1',
  passengerName: 'Meera Nair',
  pickupName: 'Habsiguda',
  dropoffName: 'Madhapur',
  pickupLat: 17.4,
  pickupLng: 78.54,
  dropoffLat: 17.44,
  dropoffLng: 78.38,
  overlapPercentage: 85,
  detourKm: 0.5,
  sharedDistanceKm: 18,
  estimatedContributionInr: 25,
  seatsRequested: 1,
  status: 'ACCEPTED',
  isDemo: false,
  createdAt: '2026-11-26T01:00:00Z',
  updatedAt: '2026-11-26T01:10:00Z',
};

test('validates feedback star rating and comment length', () => {
  assert.equal(validateFeedbackSubmission({ rating: 5, comment: 'Smooth ride!' }).valid, true);
  assert.equal(validateFeedbackSubmission({ rating: 0, comment: 'Bad' }).valid, false);
  assert.equal(
    validateFeedbackSubmission({
      rating: 4,
      comment: 'a'.repeat(MAX_FEEDBACK_COMMENT_LENGTH + 1),
    }).valid,
    false
  );
  assert.equal(getRatingLabel(5), 'Great ride!');
  assert.equal(getRatingLabel(4), 'Good ride');
});

test('resolves rider feedback target from accepted passenger request and tracks duplicate reviews', () => {
  const riderResolution = resolveFeedbackTarget({
    journey: completedJourney,
    currentUserId: 'rider-1',
    requests: [acceptedRequest],
    reviews: [],
  });
  assert.equal(riderResolution.canReview, true);
  assert.equal(riderResolution.target?.targetUserId, 'pass-1');
  assert.equal(riderResolution.target?.targetName, 'Meera Nair');
  assert.equal(riderResolution.target?.role, 'RIDER');

  const passengerResolution = resolveFeedbackTarget({
    journey: completedJourney,
    currentUserId: 'pass-1',
    requests: [acceptedRequest],
    reviews: [],
  });
  assert.equal(passengerResolution.canReview, true);
  assert.equal(passengerResolution.target?.targetUserId, 'rider-1');
  assert.equal(passengerResolution.target?.targetName, 'Karthik Rao');
  assert.equal(passengerResolution.target?.role, 'PASSENGER');

  const existingReview: Review = {
    id: 'rev-1',
    journeyId: 'j-1',
    reviewerId: 'rider-1',
    reviewerName: 'Karthik Rao',
    targetUserId: 'pass-1',
    rating: 5,
    comment: 'On time',
    role: 'RIDER',
    createdAt: '2026-11-27T10:05:00Z',
  };

  const reviewedResolution = resolveFeedbackTarget({
    journey: completedJourney,
    currentUserId: 'rider-1',
    requests: [acceptedRequest],
    reviews: [existingReview],
  });
  assert.equal(reviewedResolution.canReview, false);
  assert.equal(reviewedResolution.alreadyReviewed, true);
});
