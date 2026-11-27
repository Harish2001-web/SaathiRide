import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDocumentType,
  formatFuelContribution,
  formatJourneyStatus,
  formatMatchHighlights,
  formatMatchQuality,
  formatMismatchReason,
  formatNotificationType,
  formatReportCategory,
  formatReportStatus,
  formatRequestStatus,
  formatRoundedRupees,
  formatVehicleType,
  formatVerificationRecordStatus,
  formatVerificationStatus,
} from './labels';

test('formats user verification and journey statuses into plain language', () => {
  assert.equal(formatVerificationStatus('UNVERIFIED'), 'Not Verified');
  assert.equal(formatVerificationStatus('VERIFIED'), 'Verified');
  assert.equal(formatJourneyStatus('PUBLISHED'), 'Open for Requests');
  assert.equal(formatJourneyStatus('IN_PROGRESS'), 'On the Way');
  assert.equal(formatRequestStatus('REQUESTED'), 'Waiting for Rider');
  assert.equal(formatRequestStatus('ACCEPTED'), 'Confirmed');
});

test('formats documents, vehicles, notifications, and reports clearly', () => {
  assert.equal(formatDocumentType('VEHICLE_RC'), 'Vehicle Registration (RC)');
  assert.equal(formatVerificationRecordStatus('PENDING'), 'Pending Review');
  assert.equal(formatVehicleType('TWO_WHEELER'), 'Two-Wheeler');
  assert.equal(formatNotificationType('NEW_REQUEST'), 'New Ride Request');
  assert.equal(formatReportCategory('COMMERCIAL_SOLICITATION'), 'Extra Fare Requested');
  assert.equal(formatReportStatus('UNDER_REVIEW'), 'Under Review');
});

test('formats fuel contribution and route match summaries without raw jargon', () => {
  assert.equal(formatRoundedRupees(23.39), '₹23');
  assert.equal(formatFuelContribution(23.39), 'Estimated fuel contribution: ₹23');
  assert.equal(formatFuelContribution(50), 'Estimated fuel contribution: ₹50');
  assert.equal(formatMatchQuality(95), 'Great route match');
  assert.equal(formatMatchQuality(70), 'Good route match');

  const highlights = formatMatchHighlights({
    overlapPercentage: 86,
    detourKm: 0,
    timeDifferenceMinutes: 5,
    journey: { riderVerified: true } as Parameters<typeof formatMatchHighlights>[0]['journey'],
  });
  assert.equal(highlights.includes('Follows most of your route'), true);
  assert.equal(highlights.includes('Pickup and drop are right along the way'), true);
  assert.equal(highlights.some((h) => h.includes('km') || h.includes('corridor')), false);

  assert.equal(
    formatMismatchReason('Journey status is COMPLETED and is not open for requests.'),
    'This ride has already finished.'
  );
  assert.equal(
    formatMismatchReason("Pickup is 4.55 km from the rider's route (max 4.5 km)."),
    'Pickup point is a little too far from this rider’s route.'
  );
});
