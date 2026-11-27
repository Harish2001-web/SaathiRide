import { Router } from 'express';
import { calculateFuelExpense } from '../../src/shared/pricing.ts';

export const pricingRouter = Router();

pricingRouter.post('/calculate', (req, res) => {
  try {
    const {
      totalJourneyDistanceKm,
      sharedDistanceKm,
      detourDistanceKm,
      mileageKmPerLitre,
      petrolPricePerLitre,
      participantCount,
    } = req.body ?? {};

    const breakdown = calculateFuelExpense({
      totalJourneyDistanceKm: Number(totalJourneyDistanceKm),
      sharedDistanceKm: Number(sharedDistanceKm ?? totalJourneyDistanceKm),
      detourDistanceKm: Number(detourDistanceKm ?? 0),
      mileageKmPerLitre: Number(mileageKmPerLitre),
      petrolPricePerLitre: Number(petrolPricePerLitre),
      participantCount: Number(participantCount ?? 2),
    });

    res.json({ breakdown });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid fuel calculation parameters.',
    });
  }
});
