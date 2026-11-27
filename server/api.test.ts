import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server';
import { CITY_HUBS } from '../src/shared/cities';

async function startTestServer() {
  const { app } = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  return { server, baseUrl };
}

test('API rejects unauthorized access to protected routes and admin routes', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const profileRes = await fetch(`${baseUrl}/api/users/profile`);
    assert.equal(profileRes.status, 401);

    const adminDenied = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { 'x-demo-user-id': 'demo-passenger-1' },
    });
    assert.equal(adminDenied.status, 403);

    const adminAllowed = await fetch(`${baseUrl}/api/admin/dashboard`, {
      headers: { 'x-demo-user-id': 'demo-admin-1' },
    });
    assert.equal(adminAllowed.status, 200);
  } finally {
    server.close();
  }
});

test('API computes pricing and smart route-overlap matching', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const priceRes = await fetch(`${baseUrl}/api/pricing/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        totalJourneyDistanceKm: 20,
        sharedDistanceKm: 20,
        detourDistanceKm: 0,
        mileageKmPerLitre: 40,
        petrolPricePerLitre: 100,
        participantCount: 2,
      }),
    });
    assert.equal(priceRes.status, 200);
    const priceData = (await priceRes.json()) as { breakdown: { totalJourneyFuelInr: number } };
    assert.equal(priceData.breakdown.totalJourneyFuelInr, 50);

    const habsiguda = CITY_HUBS.Hyderabad.find((h) => h.name === 'Habsiguda Metro')!;
    const madhapur = CITY_HUBS.Hyderabad.find((h) => h.name === 'Madhapur HITEC City')!;
    const today = new Date().toISOString().slice(0, 10);

    const matchRes = await fetch(`${baseUrl}/api/matching/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: 'Hyderabad',
        pickup: habsiguda,
        dropoff: madhapur,
        departureDate: today,
        departureTime: '09:05',
      }),
    });
    assert.equal(matchRes.status, 200);
    const matchData = (await matchRes.json()) as { compatible: Array<{ journey: { id: string } }> };
    assert.ok(matchData.compatible.length >= 1);
    assert.equal(matchData.compatible[0].journey.id, 'j-hyd-uppal-gachibowli');
  } finally {
    server.close();
  }
});

test('API enforces duplicate request prevention, seat reservation, and cancellation', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const habsiguda = CITY_HUBS.Hyderabad.find((h) => h.name === 'Habsiguda Metro')!;
    const madhapur = CITY_HUBS.Hyderabad.find((h) => h.name === 'Madhapur HITEC City')!;

    // Passenger 1 submits request to Uppal -> Gachibowli (1 seat left)
    const req1Res = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-demo-user-id': 'demo-passenger-1',
      },
      body: JSON.stringify({
        journeyId: 'j-hyd-uppal-gachibowli',
        pickupName: habsiguda.name,
        dropoffName: madhapur.name,
        pickupLat: habsiguda.lat,
        pickupLng: habsiguda.lng,
        dropoffLat: madhapur.lat,
        dropoffLng: madhapur.lng,
        overlapPercentage: 84,
        detourKm: 0.6,
        sharedDistanceKm: 17.2,
        estimatedContributionInr: 24.71,
      }),
    });
    assert.equal(req1Res.status, 201);
    const req1Data = (await req1Res.json()) as { request: { id: string } };

    // Duplicate request by same passenger fails
    const dupRes = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-demo-user-id': 'demo-passenger-1',
      },
      body: JSON.stringify({
        journeyId: 'j-hyd-uppal-gachibowli',
        pickupName: habsiguda.name,
        dropoffName: madhapur.name,
        pickupLat: habsiguda.lat,
        pickupLng: habsiguda.lng,
        dropoffLat: madhapur.lat,
        dropoffLng: madhapur.lng,
      }),
    });
    assert.equal(dupRes.status, 400);

    // Rider accepts req1 -> seats become 0
    const accept1 = await fetch(`${baseUrl}/api/requests/${req1Data.request.id}/accept`, {
      method: 'PUT',
      headers: { 'x-demo-user-id': 'demo-rider-1' },
    });
    assert.equal(accept1.status, 200);

    // Rider trying to accept existing req-demo-2 on same full journey fails
    const accept2 = await fetch(`${baseUrl}/api/requests/req-demo-2/accept`, {
      method: 'PUT',
      headers: { 'x-demo-user-id': 'demo-rider-1' },
    });
    assert.equal(accept2.status, 400);

    // Rider cancels journey
    const cancelRes = await fetch(`${baseUrl}/api/journeys/j-hyd-uppal-gachibowli`, {
      method: 'DELETE',
      headers: { 'x-demo-user-id': 'demo-rider-1' },
    });
    assert.equal(cancelRes.status, 200);
  } finally {
    server.close();
  }
});

test('API serves open-source mapping config, route calculation, and search validation', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const configRes = await fetch(`${baseUrl}/api/maps/config`);
    assert.equal(configRes.status, 200);
    const configData = (await configRes.json()) as {
      providerName: string;
      tileUrlTemplate: string;
      routingProvider: string;
      geocodingProvider: string;
    };
    assert.equal(configData.providerName, 'openstreetmap');
    assert.ok(configData.tileUrlTemplate.includes('openstreetmap.org'));
    assert.equal(configData.routingProvider, 'OSRM');
    assert.equal(configData.geocodingProvider, 'Nominatim');

    const shortSearch = await fetch(`${baseUrl}/api/maps/search?q=hi`);
    assert.equal(shortSearch.status, 400);

    const uppal = CITY_HUBS.Hyderabad.find((h) => h.name === 'Uppal Ring Road')!;
    const gachibowli = CITY_HUBS.Hyderabad.find((h) => h.name === 'Gachibowli Circle')!;
    const routeRes = await fetch(`${baseUrl}/api/maps/route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: { lat: uppal.lat, lng: uppal.lng },
        destination: { lat: gachibowli.lat, lng: gachibowli.lng },
        travelMode: 'TWO_WHEELER',
      }),
    });
    assert.equal(routeRes.status, 200);
    const routeData = (await routeRes.json()) as {
      source: string;
      distanceKm: number;
      durationMinutes: number;
      geometry: Array<{ lat: number; lng: number }>;
    };
    assert.ok(routeData.source === 'osrm' || routeData.source === 'estimated');
    assert.ok(routeData.distanceKm > 10);
    assert.ok(routeData.durationMinutes >= 10);
    assert.ok(Array.isArray(routeData.geometry) && routeData.geometry.length >= 2);
  } finally {
    server.close();
  }
});
