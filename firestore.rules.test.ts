import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');

test('firestore.rules enforces default-deny safety net', () => {
  assert.match(rules, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules enforces PII isolation and email verification for admin', () => {
  assert.match(rules, /match \/private\/\{docId\}/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /hellohell15959@gmail\.com/);
});

test('firestore.rules enforces transactional seat reservation with getAfter', () => {
  assert.match(rules, /getAfter\(\/databases\/\$\(database\)\/documents\/journeys\/\$\(existing\(\)\.journeyId\)\)\.data\.availableSeats/);
});

test('firestore.rules validates all 10 domain collections with isValidId and blueprints', () => {
  const expectedMatches = [
    'match /users/{userId}',
    'match /vehicles/{vehicleId}',
    'match /journeys/{journeyId}',
    'match /rideRequests/{requestId}',
    'match /notifications/{notificationId}',
    'match /reviews/{reviewId}',
    'match /reports/{reportId}',
    'match /verificationRecords/{recordId}',
    'match /admins/{userId}',
    'match /appSettings/{settingId}',
  ];
  for (const m of expectedMatches) {
    assert.ok(rules.includes(m), `Missing match block: ${m}`);
  }
});

test('firestore.rules locks terminal states and prevents self-requesting', () => {
  assert.match(rules, /data\.passengerId != data\.riderId/);
  assert.match(rules, /!\(existing\(\)\.status in \['COMPLETED', 'CANCELLED'\]\)/);
  assert.match(rules, /!\(existing\(\)\.status in \['REJECTED', 'CANCELLED', 'COMPLETED'\]\)/);
});
