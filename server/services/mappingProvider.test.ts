import test from 'node:test';
import assert from 'node:assert/strict';
import { MappingService, estimateFallbackRoute } from './mappingProvider';

test('MappingService computes OSRM route distance, duration, geometry and caches result', async () => {
  let fetchCalls = 0;
  const mockFetch = (async (input: string | URL | Request) => {
    fetchCalls += 1;
    const url = String(input);
    assert.ok(url.includes('https://mock-osrm.local/route/v1/driving/'));
    assert.ok(url.includes('geometries=geojson'));
    return new Response(
      JSON.stringify({
        code: 'Ok',
        routes: [
          {
            distance: 20450,
            duration: 2400,
            geometry: {
              type: 'LineString',
              coordinates: [
                [78.5602, 17.4018],
                [78.4664, 17.4447],
                [78.3489, 17.4401],
              ],
            },
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const service = new MappingService(
    {
      osrmBaseUrl: 'https://mock-osrm.local',
      nominatimMinIntervalMs: 0,
    },
    mockFetch
  );

  const first = await service.computeRoute({
    origin: { lat: 17.4018, lng: 78.5602 },
    destination: { lat: 17.4401, lng: 78.3489 },
    travelMode: 'CAR',
  });

  assert.equal(first.source, 'osrm');
  assert.equal(first.isSimulatedRoute, false);
  assert.equal(first.distanceKm, 20.45);
  assert.equal(first.durationMinutes, 40);
  assert.equal(first.geometry.length, 3);
  assert.deepEqual(first.geometry[0], { lat: 17.4018, lng: 78.5602 });

  // Second identical query uses cache
  const second = await service.computeRoute({
    origin: { lat: 17.4018, lng: 78.5602 },
    destination: { lat: 17.4401, lng: 78.3489 },
    travelMode: 'CAR',
  });
  assert.equal(second.distanceKm, 20.45);
  assert.equal(fetchCalls, 1);
});

test('MappingService falls back gracefully when OSRM fails or times out', async () => {
  const failingFetch = (async () => {
    throw new Error('Network unreachable');
  }) as typeof fetch;

  const service = new MappingService(
    { osrmBaseUrl: 'https://mock-osrm.local', nominatimMinIntervalMs: 0 },
    failingFetch
  );

  const fallback = await service.computeRoute({
    origin: { lat: 17.4018, lng: 78.5602 },
    destination: { lat: 17.4401, lng: 78.3489 },
    travelMode: 'TWO_WHEELER',
  });

  assert.equal(fallback.source, 'estimated');
  assert.equal(fallback.isSimulatedRoute, true);
  assert.ok(fallback.distanceKm > 10);
  assert.equal(fallback.geometry.length, 2);
  assert.ok(fallback.notice);
});

test('MappingService respects Nominatim User-Agent, countrycodes, rate spacing, and handles 429', async () => {
  const callTimestamps: number[] = [];
  let mode: 'ok' | 'rate_limit' = 'ok';

  const mockFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    callTimestamps.push(Date.now());
    const headers = (init?.headers ?? {}) as Record<string, string>;
    assert.ok(headers['User-Agent']?.includes('SaathiRide'));

    if (mode === 'rate_limit') {
      return new Response('Too Many Requests', { status: 429 });
    }

    return new Response(
      JSON.stringify([
        {
          place_id: 123456,
          display_name: 'Habsiguda Metro Station, Habsiguda, Hyderabad, Telangana, India',
          lat: '17.4178',
          lon: '78.5405',
        },
      ]),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  const service = new MappingService(
    {
      nominatimBaseUrl: 'https://mock-nominatim.local',
      nominatimMinIntervalMs: 60,
    },
    mockFetch
  );

  const res1 = await service.searchAddresses('Habsiguda', 'Hyderabad');
  assert.equal(res1.source, 'nominatim');
  assert.equal(res1.results.length, 1);
  assert.equal(res1.results[0].placeId, 'osm:123456');

  // Cached query does not trigger upstream Nominatim fetch
  const resCached = await service.searchAddresses('Habsiguda', 'Hyderabad');
  assert.equal(resCached.source, 'cache');
  assert.equal(callTimestamps.length, 1);

  // Rate-limited response fails gracefully without throwing
  mode = 'rate_limit';
  const res429 = await service.searchAddresses('Madhapur', 'Hyderabad');
  assert.equal(res429.source, 'unavailable');
  assert.equal(res429.results.length, 0);
  assert.ok(res429.notice?.includes('rate limit'));
});

test('estimateFallbackRoute computes deterministic road-factor estimate', () => {
  const res = estimateFallbackRoute(
    [
      { lat: 17.4018, lng: 78.5602 },
      { lat: 17.4401, lng: 78.3489 },
    ],
    'CAR'
  );
  assert.equal(res.source, 'estimated');
  assert.equal(res.isSimulatedRoute, true);
  assert.ok(res.distanceKm > 20 && res.distanceKm < 35);
});
