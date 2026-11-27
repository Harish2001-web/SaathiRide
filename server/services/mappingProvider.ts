import { CITY_CENTER_COORDS } from '../../src/shared/cities.ts';
import { haversineDistanceKm } from '../../src/shared/matching.ts';
import type { CityName, LatLngPoint, PlacePoint, VehicleType } from '../../src/shared/types.ts';

export interface MappingProviderConfig {
  providerName: string;
  tileUrlTemplate: string;
  tileAttribution: string;
  maxZoom: number;
  osrmBaseUrl: string;
  nominatimBaseUrl: string;
  userAgent: string;
  countryCodes: string;
  nominatimMinIntervalMs: number;
  cacheTtlMs: number;
  requestTimeoutMs: number;
}

export interface RouteComputeInput {
  origin: LatLngPoint;
  destination: LatLngPoint;
  waypoints?: LatLngPoint[];
  travelMode?: VehicleType | 'DRIVE';
}

export interface RouteComputeResult {
  source: 'osrm' | 'estimated';
  provider: string;
  isSimulatedRoute: boolean;
  distanceKm: number;
  durationMinutes: number;
  geometry: LatLngPoint[];
  notice?: string;
}

export interface AddressSearchResult {
  source: 'nominatim' | 'cache' | 'unavailable';
  provider: string;
  attribution: string;
  results: PlacePoint[];
  notice?: string;
}

export interface GeocodeResult {
  source: 'nominatim' | 'cache' | 'unavailable';
  formattedAddress?: string;
  placeId?: string;
  lat?: number;
  lng?: number;
  attribution: string;
  notice?: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export function getDefaultMappingProviderConfig(): MappingProviderConfig {
  return {
    providerName: process.env.MAPPING_PROVIDER || 'openstreetmap',
    tileUrlTemplate:
      process.env.OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    tileAttribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 18,
    osrmBaseUrl: (process.env.OSRM_BASE_URL || 'https://router.project-osrm.org').replace(/\/+$/, ''),
    nominatimBaseUrl: (
      process.env.NOMINATIM_BASE_URL || 'https://nominatim.openstreetmap.org'
    ).replace(/\/+$/, ''),
    userAgent:
      process.env.MAPPING_USER_AGENT ||
      'SaathiRide/1.0 (https://saathiride.in; contact@saathiride.in)',
    countryCodes: 'in',
    nominatimMinIntervalMs: 1100, // Nominatim Usage Policy: max 1 req/sec
    cacheTtlMs: 15 * 60 * 1000,
    requestTimeoutMs: 5500,
  };
}

function roundCoord(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function estimateFallbackRoute(
  points: LatLngPoint[],
  travelMode: VehicleType | 'DRIVE' = 'CAR',
  notice?: string
): RouteComputeResult {
  let straightKm = 0;
  for (let i = 0; i < points.length - 1; i++) {
    straightKm += haversineDistanceKm(points[i], points[i + 1]);
  }
  const roadFactor = points.length > 2 ? 1.16 : 1.28;
  const distanceKm = Math.max(1, Math.round(straightKm * roadFactor * 100) / 100);
  const avgSpeedKmh = travelMode === 'TWO_WHEELER' ? 28 : 24;
  return {
    source: 'estimated',
    provider: 'corridor-estimator',
    isSimulatedRoute: true,
    distanceKm,
    durationMinutes: Math.max(4, Math.round((distanceKm / avgSpeedKmh) * 60)),
    geometry: points.map((p) => ({ lat: p.lat, lng: p.lng })),
    notice,
  };
}

export class MappingService {
  private readonly config: MappingProviderConfig;
  private readonly fetchImpl: typeof fetch;
  private readonly routeCache = new Map<string, CacheEntry<RouteComputeResult>>();
  private readonly searchCache = new Map<string, CacheEntry<PlacePoint[]>>();
  private readonly geocodeCache = new Map<string, CacheEntry<Omit<GeocodeResult, 'source'>>>();
  private nominatimQueue: Promise<void> = Promise.resolve();
  private lastNominatimCallMs = 0;

  constructor(
    config: Partial<MappingProviderConfig> = {},
    fetchImpl: typeof fetch = fetch
  ) {
    this.config = { ...getDefaultMappingProviderConfig(), ...config };
    this.fetchImpl = fetchImpl;
  }

  getPublicConfig() {
    return {
      providerName: this.config.providerName,
      tileUrlTemplate: this.config.tileUrlTemplate,
      tileAttribution: this.config.tileAttribution,
      maxZoom: this.config.maxZoom,
      routingProvider: 'OSRM',
      geocodingProvider: 'Nominatim',
      geocodingAttribution: 'Address search via OpenStreetMap Nominatim',
    };
  }

  private getCached<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
    const entry = map.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      map.delete(key);
      return null;
    }
    return entry.value;
  }

  private setCached<T>(map: Map<string, CacheEntry<T>>, key: string, value: T) {
    if (map.size > 250) {
      const oldestKey = map.keys().next().value;
      if (oldestKey) map.delete(oldestKey);
    }
    map.set(key, {
      value,
      expiresAt: Date.now() + this.config.cacheTtlMs,
    });
  }

  /**
   * Serializes outbound Nominatim requests with >= 1.1s spacing
   * in compliance with the OpenStreetMap Nominatim Usage Policy.
   */
  private enqueueNominatim<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.nominatimQueue.then(async () => {
      const elapsed = Date.now() - this.lastNominatimCallMs;
      const waitMs = Math.max(0, this.config.nominatimMinIntervalMs - elapsed);
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
      this.lastNominatimCallMs = Date.now();
      return fn();
    });
    // Ensure queue recovers even if a single upstream request rejects
    this.nominatimQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async computeRoute(input: RouteComputeInput): Promise<RouteComputeResult> {
    const points: LatLngPoint[] =
      input.waypoints && input.waypoints.length >= 2
        ? input.waypoints
        : [input.origin, input.destination];

    const mode = input.travelMode === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'CAR';
    const coordPairs = points.map((p) => `${roundCoord(p.lng)},${roundCoord(p.lat)}`).join(';');
    const cacheKey = `${mode}:${coordPairs}`;

    const cached = this.getCached(this.routeCache, cacheKey);
    if (cached) {
      return cached;
    }

    const osrmUrl = `${this.config.osrmBaseUrl}/route/v1/driving/${points
      .map((p) => `${p.lng},${p.lat}`)
      .join(';')}?overview=full&geometries=geojson&steps=false`;

    try {
      const resp = await this.fetchImpl(osrmUrl, {
        headers: {
          'User-Agent': this.config.userAgent,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(this.config.requestTimeoutMs),
      });

      if (!resp.ok) {
        return estimateFallbackRoute(
          points,
          mode,
          `OSRM returned HTTP ${resp.status}; using estimated corridor distance.`
        );
      }

      const data = (await resp.json()) as {
        code?: string;
        routes?: Array<{
          distance?: number;
          duration?: number;
          geometry?: {
            type?: string;
            coordinates?: Array<[number, number]>;
          };
        }>;
      };

      const route = data.routes?.[0];
      if (data.code !== 'Ok' || !route || typeof route.distance !== 'number') {
        return estimateFallbackRoute(
          points,
          mode,
          'OSRM route unavailable for these coordinates; using estimated corridor distance.'
        );
      }

      const distanceKm = Math.max(0.5, Math.round((route.distance / 1000) * 100) / 100);
      const rawMinutes =
        typeof route.duration === 'number'
          ? route.duration / 60
          : (distanceKm / 25) * 60;
      const adjustedMinutes =
        mode === 'TWO_WHEELER'
          ? Math.max(3, Math.round(rawMinutes * 0.88))
          : Math.max(3, Math.round(rawMinutes));

      const coords = route.geometry?.coordinates;
      const geometry: LatLngPoint[] =
        Array.isArray(coords) && coords.length >= 2
          ? coords
              .filter(
                (c): c is [number, number] =>
                  Array.isArray(c) &&
                  c.length >= 2 &&
                  Number.isFinite(c[0]) &&
                  Number.isFinite(c[1])
              )
              .map(([lng, lat]) => ({ lat, lng }))
          : points.map((p) => ({ lat: p.lat, lng: p.lng }));

      const result: RouteComputeResult = {
        source: 'osrm',
        provider: 'OSRM',
        isSimulatedRoute: false,
        distanceKm,
        durationMinutes: adjustedMinutes,
        geometry,
      };
      this.setCached(this.routeCache, cacheKey, result);
      return result;
    } catch {
      return estimateFallbackRoute(
        points,
        mode,
        'OSRM routing service unreachable; using estimated corridor distance.'
      );
    }
  }

  async searchAddresses(
    rawQuery: string,
    city?: CityName
  ): Promise<AddressSearchResult> {
    const q = rawQuery.trim();
    const attribution = 'Address search via OpenStreetMap Nominatim';
    if (q.length < 3) {
      return {
        source: 'unavailable',
        provider: 'Nominatim',
        attribution,
        results: [],
        notice: 'Enter at least 3 characters to search OpenStreetMap addresses.',
      };
    }

    const cacheKey = `${city ?? 'IN'}:${q.toLowerCase()}`;
    const cached = this.getCached(this.searchCache, cacheKey);
    if (cached) {
      return {
        source: 'cache',
        provider: 'Nominatim',
        attribution,
        results: cached,
      };
    }

    const url = new URL(`${this.config.nominatimBaseUrl}/search`);
    url.searchParams.set('q', city ? `${q}, ${city}, India` : `${q}, India`);
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('countrycodes', this.config.countryCodes);
    url.searchParams.set('limit', '5');
    url.searchParams.set('addressdetails', '1');

    if (city && CITY_CENTER_COORDS[city]) {
      const c = CITY_CENTER_COORDS[city];
      // Bias results within ~40km bounding box of selected Indian metro
      const delta = 0.36;
      url.searchParams.set(
        'viewbox',
        `${(c.lng - delta).toFixed(4)},${(c.lat + delta).toFixed(4)},${(c.lng + delta).toFixed(4)},${(c.lat - delta).toFixed(4)}`
      );
      url.searchParams.set('bounded', '0');
    }

    try {
      const data = await this.enqueueNominatim(async () => {
        const resp = await this.fetchImpl(url.toString(), {
          headers: {
            'User-Agent': this.config.userAgent,
            'Accept-Language': 'en-IN,en',
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(this.config.requestTimeoutMs),
        });
        if (!resp.ok) {
          throw new Error(`HTTP_${resp.status}`);
        }
        return (await resp.json()) as Array<{
          place_id?: number | string;
          display_name?: string;
          name?: string;
          lat?: string;
          lon?: string;
        }>;
      });

      const results: PlacePoint[] = data
        .map((item): PlacePoint | null => {
          const lat = Number(item.lat);
          const lng = Number(item.lon);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          const display = (item.display_name || item.name || '').trim();
          const shortName =
            display.split(',').slice(0, 2).join(', ').trim() || item.name || q;
          return {
            name: shortName.slice(0, 120),
            lat,
            lng,
            placeId: item.place_id ? `osm:${item.place_id}` : undefined,
          };
        })
        .filter((x): x is PlacePoint => x !== null);

      this.setCached(this.searchCache, cacheKey, results);
      return {
        source: 'nominatim',
        provider: 'Nominatim',
        attribution,
        results,
      };
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      return {
        source: 'unavailable',
        provider: 'Nominatim',
        attribution,
        results: [],
        notice:
          code === 'HTTP_429'
            ? 'Nominatim rate limit reached. Select a verified metro hub or retry in a moment.'
            : 'OpenStreetMap address search is temporarily unavailable; use verified metro hubs above.',
      };
    }
  }

  async geocodeAddress(rawAddress: string, city?: CityName): Promise<GeocodeResult> {
    const addr = rawAddress.trim();
    const attribution = 'Geocoding via OpenStreetMap Nominatim';
    if (!addr) {
      return {
        source: 'unavailable',
        attribution,
        notice: 'Address is required.',
      };
    }

    const cacheKey = `geo:${city ?? 'IN'}:${addr.toLowerCase()}`;
    const cached = this.getCached(this.geocodeCache, cacheKey);
    if (cached) {
      return {
        ...cached,
        source: 'cache',
      };
    }

    const searchRes = await this.searchAddresses(addr, city);
    const first = searchRes.results[0];
    if (!first) {
      return {
        source: 'unavailable',
        attribution,
        notice: searchRes.notice || 'Location could not be geocoded via Nominatim.',
      };
    }

    const payload: Omit<GeocodeResult, 'source'> = {
      formattedAddress: first.name,
      placeId: first.placeId,
      lat: first.lat,
      lng: first.lng,
      attribution,
    };
    this.setCached(this.geocodeCache, cacheKey, payload);
    return {
      ...payload,
      source: 'nominatim',
    };
  }
}

export const defaultMappingService = new MappingService();
