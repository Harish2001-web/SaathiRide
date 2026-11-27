import type { FuelCalculationInput, FuelCostBreakdown } from './types.ts';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Transparent Fuel Expense-Sharing Calculator.
 * Computes exact fuel cost recovery with zero commercial fare markup or platform commission.
 */
export function calculateFuelExpense(input: FuelCalculationInput): FuelCostBreakdown {
  const {
    totalJourneyDistanceKm,
    sharedDistanceKm,
    detourDistanceKm,
    mileageKmPerLitre,
    petrolPricePerLitre,
    participantCount,
  } = input;

  if (!Number.isFinite(totalJourneyDistanceKm) || totalJourneyDistanceKm <= 0) {
    throw new Error('Total journey distance must be greater than 0 km.');
  }
  if (!Number.isFinite(sharedDistanceKm) || sharedDistanceKm < 0) {
    throw new Error('Shared journey distance cannot be negative.');
  }
  if (!Number.isFinite(detourDistanceKm) || detourDistanceKm < 0) {
    throw new Error('Detour distance cannot be negative.');
  }
  if (!Number.isFinite(mileageKmPerLitre) || mileageKmPerLitre <= 0) {
    throw new Error('Vehicle mileage must be greater than 0 km/litre.');
  }
  if (!Number.isFinite(petrolPricePerLitre) || petrolPricePerLitre <= 0) {
    throw new Error('Petrol price must be greater than ₹0/litre.');
  }
  if (!Number.isInteger(participantCount) || participantCount < 1) {
    throw new Error('Participant count must be at least 1.');
  }

  const effectiveSharedKm = Math.min(sharedDistanceKm, totalJourneyDistanceKm);
  const perKmRateInr = petrolPricePerLitre / mileageKmPerLitre;

  const totalJourneyFuelLitres = totalJourneyDistanceKm / mileageKmPerLitre;
  const totalJourneyFuelInr = totalJourneyFuelLitres * petrolPricePerLitre;

  const sharedSectionFuelInr = (effectiveSharedKm / mileageKmPerLitre) * petrolPricePerLitre;
  const detourFuelInr = (detourDistanceKm / mileageKmPerLitre) * petrolPricePerLitre;

  // When participantCount === 1 (rider travelling alone), passenger contribution is 0.
  // Otherwise participants split the shared corridor fuel equally, and passenger covers extra detour fuel.
  const passengerCount = participantCount - 1;
  const passengerContributionInr =
    passengerCount === 0
      ? 0
      : sharedSectionFuelInr / participantCount + detourFuelInr / passengerCount;

  // Rider's net fuel expense cannot go below 0
  const totalWithDetourInr = totalJourneyFuelInr + detourFuelInr;
  const totalPassengerRecoveredInr = passengerContributionInr * passengerCount;
  const riderNetCostInr = Math.max(0, totalWithDetourInr - totalPassengerRecoveredInr);
  const riderSavingsInr = Math.max(0, totalJourneyFuelInr - riderNetCostInr);

  const formulaSummary =
    participantCount === 1
      ? `(${round2(totalJourneyDistanceKm)} km / ${round2(mileageKmPerLitre)} km/L) × ₹${round2(petrolPricePerLitre)}/L = ₹${round2(totalJourneyFuelInr)}`
      : `Shared (${round2(effectiveSharedKm)} km ÷ ${participantCount}) + Detour (${round2(detourDistanceKm)} km) at ₹${round2(perKmRateInr)}/km = ₹${round2(passengerContributionInr)} per passenger`;

  return {
    totalJourneyFuelLitres: round2(totalJourneyFuelLitres),
    totalJourneyFuelInr: round2(totalJourneyFuelInr),
    sharedSectionFuelInr: round2(sharedSectionFuelInr),
    detourFuelInr: round2(detourFuelInr),
    passengerContributionInr: round2(passengerContributionInr),
    riderNetCostInr: round2(riderNetCostInr),
    riderSavingsInr: round2(riderSavingsInr),
    perKmRateInr: round2(perKmRateInr),
    commercialMarkupInr: 0,
    formulaSummary,
  };
}
