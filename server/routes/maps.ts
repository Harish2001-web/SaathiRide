import { Router } from 'express';
import { SUPPORTED_CITIES } from '../../src/shared/cities.ts';
import type { CityName, LatLngPoint, VehicleType } from '../../src/shared/types.ts';
import { sanitizeString } from '../middleware/security.ts';
import { defaultMappingService, type MappingService } from '../services/mappingProvider.ts';

function parseCity(raw: unknown): CityName | undefined {
  if (typeof raw !== 'string') return undefined;
  return SUPPORTED_CITIES.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
}

export function createMapsRouter(mappingService: MappingService = defaultMappingService) {
  const router = Router();

  router.get('/config', (_req, res) => {
    res.json(mappingService.getPublicConfig());
  });

  router.get('/search', async (req, res) => {
    const q = sanitizeString(req.query.q, 140);
    const city = parseCity(req.query.city);
    if (!q || q.length < 3) {
      res.status(400).json({
        error: 'Search query must be at least 3 characters.',
        results: [],
      });
      return;
    }

    const result = await mappingService.searchAddresses(q, city);
    res.json(result);
  });

  router.post('/route', async (req, res) => {
    const { origin, destination, waypoints, travelMode } = req.body ?? {};
    const originLat = Number(origin?.lat);
    const originLng = Number(origin?.lng);
    const destLat = Number(destination?.lat);
    const destLng = Number(destination?.lng);

    if (
      !Number.isFinite(originLat) ||
      !Number.isFinite(originLng) ||
      !Number.isFinite(destLat) ||
      !Number.isFinite(destLng)
    ) {
      res.status(400).json({ error: 'Valid origin and destination coordinates are required.' });
      return;
    }

    const parsedWaypoints: LatLngPoint[] | undefined = Array.isArray(waypoints)
      ? waypoints
          .map((w: { lat?: unknown; lng?: unknown }) => ({
            lat: Number(w?.lat),
            lng: Number(w?.lng),
          }))
          .filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lng))
          .slice(0, 20)
      : undefined;

    const mode: VehicleType | 'DRIVE' =
      travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'CAR';

    const routeResult = await mappingService.computeRoute({
      origin: { lat: originLat, lng: originLng },
      destination: { lat: destLat, lng: destLng },
      waypoints: parsedWaypoints && parsedWaypoints.length >= 2 ? parsedWaypoints : undefined,
      travelMode: mode,
    });

    res.json(routeResult);
  });

  router.post('/geocode', async (req, res) => {
    const address = sanitizeString(req.body?.address, 180);
    const city = parseCity(req.body?.city);
    if (!address) {
      res.status(400).json({ error: 'Address is required.' });
      return;
    }

    const geoResult = await mappingService.geocodeAddress(address, city);
    if (geoResult.source === 'unavailable' || geoResult.lat === undefined || geoResult.lng === undefined) {
      res.status(404).json({
        error: geoResult.notice || 'Location could not be geocoded.',
        source: geoResult.source,
        attribution: geoResult.attribution,
      });
      return;
    }

    res.json(geoResult);
  });

  return router;
}

export const mapsRouter = createMapsRouter();
