import { Router } from 'express';
import { SUPPORTED_CITIES } from '../../src/shared/cities.ts';
import { DEFAULT_MATCHING_CONFIG, rankJourneyMatches } from '../../src/shared/matching.ts';
import type { CityName, Journey, VehicleType } from '../../src/shared/types.ts';
import { sanitizeString } from '../middleware/security.ts';

export function createMatchingRouter(getJourneys: () => Journey[]) {
  const router = Router();

  router.post('/search', (req, res) => {
    const body = req.body ?? {};
    const city = body.city as CityName;
    if (!SUPPORTED_CITIES.includes(city)) {
      res.status(400).json({ error: 'Unsupported city selected.' });
      return;
    }

    const pickupLat = Number(body.pickup?.lat);
    const pickupLng = Number(body.pickup?.lng);
    const dropoffLat = Number(body.dropoff?.lat);
    const dropoffLng = Number(body.dropoff?.lng);

    if (
      !Number.isFinite(pickupLat) ||
      !Number.isFinite(pickupLng) ||
      !Number.isFinite(dropoffLat) ||
      !Number.isFinite(dropoffLng)
    ) {
      res.status(400).json({ error: 'Valid pickup and destination coordinates are required.' });
      return;
    }

    const departureDate = sanitizeString(body.departureDate, 20);
    const departureTime = sanitizeString(body.departureTime, 10);
    if (!departureDate || !departureTime) {
      res.status(400).json({ error: 'Departure date and time are required.' });
      return;
    }

    const vehicleTypeFilter = (body.vehicleTypeFilter ?? 'ALL') as VehicleType | 'ALL';
    const candidateJourneys: Journey[] = Array.isArray(body.journeys)
      ? body.journeys
      : getJourneys();

    const result = rankJourneyMatches(
      candidateJourneys,
      {
        city,
        pickup: {
          name: sanitizeString(body.pickup?.name, 160) || 'Pickup',
          lat: pickupLat,
          lng: pickupLng,
        },
        dropoff: {
          name: sanitizeString(body.dropoff?.name, 160) || 'Destination',
          lat: dropoffLat,
          lng: dropoffLng,
        },
        departureDate,
        departureTime,
        vehicleTypeFilter,
      },
      DEFAULT_MATCHING_CONFIG
    );

    res.json({
      compatible: result.compatible,
      incompatibleCount: result.incompatible.length,
      incompatibilityReasons: result.incompatible.slice(0, 5).map((r) => ({
        journeyId: r.journey.id,
        route: `${r.journey.originName} -> ${r.journey.destinationName}`,
        reason: r.incompatibilityReason,
      })),
    });
  });

  return router;
}
