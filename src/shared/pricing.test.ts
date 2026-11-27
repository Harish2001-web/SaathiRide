import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFuelExpense } from './pricing';

test('calculates prompt example: 20 km at 40 km/L and ₹100/L = ₹50 total fuel', () => {
  const result = calculateFuelExpense({
    totalJourneyDistanceKm: 20,
    sharedDistanceKm: 20,
    detourDistanceKm: 0,
    mileageKmPerLitre: 40,
    petrolPricePerLitre: 100,
    participantCount: 2,
  });

  assert.equal(result.totalJourneyFuelLitres, 0.5);
  assert.equal(result.totalJourneyFuelInr, 50);
  assert.equal(result.passengerContributionInr, 25);
  assert.equal(result.riderNetCostInr, 25);
  assert.equal(result.riderSavingsInr, 25);
  assert.equal(result.commercialMarkupInr, 0);
});

test('calculates partial shared corridor + detour overhead accurately', () => {
  // 20 km total @ 40 km/L @ ₹100/L => ₹2.50/km, total ₹50
  // Shared 12 km => ₹30 / 2 = ₹15, plus 2 km detour => ₹5 = ₹20 passenger contribution
  const result = calculateFuelExpense({
    totalJourneyDistanceKm: 20,
    sharedDistanceKm: 12,
    detourDistanceKm: 2,
    mileageKmPerLitre: 40,
    petrolPricePerLitre: 100,
    participantCount: 2,
  });

  assert.equal(result.perKmRateInr, 2.5);
  assert.equal(result.sharedSectionFuelInr, 30);
  assert.equal(result.detourFuelInr, 5);
  assert.equal(result.passengerContributionInr, 20);
  assert.equal(result.riderNetCostInr, 35); // (50 + 5) - 20 = 35
  assert.equal(result.riderSavingsInr, 15);
});

test('handles solo rider (participantCount = 1) with zero passenger contribution', () => {
  const result = calculateFuelExpense({
    totalJourneyDistanceKm: 18,
    sharedDistanceKm: 0,
    detourDistanceKm: 0,
    mileageKmPerLitre: 45,
    petrolPricePerLitre: 108,
    participantCount: 1,
  });

  assert.equal(result.passengerContributionInr, 0);
  assert.equal(result.riderSavingsInr, 0);
  assert.equal(result.riderNetCostInr, result.totalJourneyFuelInr);
});

test('rejects invalid zero or negative inputs', () => {
  assert.throws(() =>
    calculateFuelExpense({
      totalJourneyDistanceKm: 0,
      sharedDistanceKm: 10,
      detourDistanceKm: 0,
      mileageKmPerLitre: 40,
      petrolPricePerLitre: 100,
      participantCount: 2,
    })
  );
  assert.throws(() =>
    calculateFuelExpense({
      totalJourneyDistanceKm: 20,
      sharedDistanceKm: 10,
      detourDistanceKm: 0,
      mileageKmPerLitre: -5,
      petrolPricePerLitre: 100,
      participantCount: 2,
    })
  );
});
