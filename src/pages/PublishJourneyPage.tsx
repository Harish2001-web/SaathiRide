import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Fuel, Info } from 'lucide-react';
import { JourneyMap } from '../components/maps/JourneyMap';
import { PlaceSelector } from '../components/maps/PlaceSelector';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import {
  CITY_COMPLIANCE_RULES,
  CITY_HUBS,
  SUPPORTED_CITIES,
} from '../shared/cities';
import { calculateFuelExpense } from '../shared/pricing';
import type { MappingClientConfig } from '../config/maps';
import type { CityName, LatLngPoint, PlacePoint, VehicleType } from '../shared/types';
import { validatePublishEligibility } from '../shared/workflow';
import type { AppPage } from '../components/layout/Navbar';

interface PublishJourneyPageProps {
  mapConfig: MappingClientConfig;
  onNavigate: (page: AppPage, journeyId?: string) => void;
}

export function PublishJourneyPage({
  mapConfig,
  onNavigate,
}: PublishJourneyPageProps) {
  const { currentUser, isDemoSession } = useAuth();
  const { vehicles, settings, publishJourney } = useData();

  const defaultCity: CityName = currentUser?.preferredCity ?? 'Hyderabad';
  const [city, setCity] = useState<CityName>(defaultCity);
  const [origin, setOrigin] = useState<PlacePoint | null>(CITY_HUBS[defaultCity][0]);
  const [destination, setDestination] = useState<PlacePoint | null>(
    CITY_HUBS[defaultCity][CITY_HUBS[defaultCity].length - 1]
  );

  const myVehicles = vehicles.filter((v) => v.ownerId === currentUser?.uid);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(
    myVehicles[0]?.id ?? 'custom'
  );
  const [vehicleType, setVehicleType] = useState<VehicleType>(
    myVehicles[0]?.vehicleType ?? 'CAR'
  );
  const [vehicleLabel, setVehicleLabel] = useState(
    myVehicles[0]?.makeModel ?? 'Honda City / Personal Commute'
  );
  const [mileage, setMileage] = useState<number>(myVehicles[0]?.mileageKmPerLitre ?? 18);
  const [totalSeats, setTotalSeats] = useState<number>(myVehicles[0]?.seatCapacity ?? 2);

  const [departureDate, setDepartureDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [departureTime, setDepartureTime] = useState<string>('09:00');
  const [distanceKm, setDistanceKm] = useState<number>(22);
  const [durationMinutes, setDurationMinutes] = useState<number>(42);
  const [routeSource, setRouteSource] = useState<'osrm' | 'estimated'>('estimated');
  const [routeGeometry, setRouteGeometry] = useState<LatLngPoint[] | null>(null);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);

  // Default to Demo Mode when in a Demo session or when live rides are gated
  const [publishAsDemo, setPublishAsDemo] = useState<boolean>(
    isDemoSession || !settings.liveRidesGloballyEnabled
  );
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cityRule = CITY_COMPLIANCE_RULES[city];
  const petrolPrice = cityRule.petrolPriceInr;

  // Update hubs when city switches
  const handleCityChange = (nextCity: CityName) => {
    setCity(nextCity);
    const hubs = CITY_HUBS[nextCity];
    setOrigin(hubs[0] ?? null);
    setDestination(hubs[hubs.length - 1] ?? null);
  };

  // Sync vehicle fields when picking a saved vehicle
  const handleVehicleSelect = (val: string) => {
    setSelectedVehicleId(val);
    const found = myVehicles.find((v) => v.id === val);
    if (found) {
      setVehicleType(found.vehicleType);
      setVehicleLabel(found.makeModel);
      setMileage(found.mileageKmPerLitre);
      setTotalSeats(found.seatCapacity);
    }
  };

  // Compute road distance and polyline via OSRM (/api/maps/route) whenever origin/dest/mode changes
  useEffect(() => {
    if (!origin || !destination) return;
    const controller = new AbortController();
    fetch('/api/maps/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode: vehicleType,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            distanceKm?: number;
            durationMinutes?: number;
            source?: 'osrm' | 'estimated';
            geometry?: LatLngPoint[];
            notice?: string;
          } | null
        ) => {
          if (!data?.distanceKm) return;
          setDistanceKm(data.distanceKm);
          setDurationMinutes(data.durationMinutes ?? 35);
          setRouteSource(data.source === 'osrm' ? 'osrm' : 'estimated');
          setRouteGeometry(
            Array.isArray(data.geometry) && data.geometry.length >= 2
              ? data.geometry
              : null
          );
          setRouteNotice(data.notice ?? null);
        }
      )
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setRouteSource('estimated');
        setRouteNotice('Live road routing is unavailable right now; using estimated road distance.');
      });
    return () => controller.abort();
  }, [origin, destination, vehicleType]);

  if (!currentUser) return null;

  const eligibility = validatePublishEligibility({
    user: currentUser,
    vehicleType,
    isDemo: publishAsDemo,
    settings,
    city,
  });

  const fuelEstimate = calculateFuelExpense({
    totalJourneyDistanceKm: Math.max(1, distanceKm),
    sharedDistanceKm: Math.max(1, distanceKm),
    detourDistanceKm: 0,
    mileageKmPerLitre: Math.max(5, mileage),
    petrolPricePerLitre: petrolPrice,
    participantCount: 2,
  });

  const handleConfirmPublish = async () => {
    if (!origin || !destination) {
      setError('Please select both starting location and destination.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const sampledWaypoints =
        routeGeometry && routeGeometry.length >= 2
          ? routeGeometry.filter(
              (_, idx, arr) =>
                idx === 0 ||
                idx === arr.length - 1 ||
                idx % Math.max(1, Math.floor(arr.length / 10)) === 0
            )
          : [
              { lat: origin.lat, lng: origin.lng },
              { lat: destination.lat, lng: destination.lng },
            ];
      const created = await publishJourney({
        city,
        originName: origin.name,
        destinationName: destination.name,
        originLat: origin.lat,
        originLng: origin.lng,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        waypoints: sampledWaypoints,
        vehicleType,
        vehicleLabel: `${vehicleLabel} (${mileage} km/L)`,
        vehicleMileageKmPerLitre: mileage,
        departureDate,
        departureTime,
        totalDistanceKm: distanceKm,
        petrolPricePerLitre: petrolPrice,
        totalSeats: vehicleType === 'TWO_WHEELER' ? 1 : totalSeats,
        isDemo: publishAsDemo,
      });
      onNavigate('ride-details', created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish journey.');
      setReviewOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">
            1. Where &amp; When You&apos;re Going
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Only share trips you already plan to make—this platform is for splitting fuel, not taxi bookings.
          </p>

          <div className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="pub-city"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  City
                </label>
                <select
                  id="pub-city"
                  value={city}
                  onChange={(e) => handleCityChange(e.target.value as CityName)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                >
                  {SUPPORTED_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="pub-date"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Departure Date
                </label>
                <input
                  id="pub-date"
                  type="date"
                  value={departureDate}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="pub-time"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Departure Time
                </label>
                <input
                  id="pub-time"
                  type="time"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <PlaceSelector
                id="pub-origin"
                label="Starting Location"
                city={city}
                value={origin}
                onChange={setOrigin}
              />
              <PlaceSelector
                id="pub-dest"
                label="Destination"
                city={city}
                value={destination}
                onChange={setDestination}
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">
            2. Your Vehicle &amp; Mileage
          </h2>

          <div className="mt-4 space-y-4">
            {myVehicles.length > 0 && (
              <div>
                <label
                  htmlFor="pub-saved-vehicle"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Saved Vehicle
                </label>
                <select
                  id="pub-saved-vehicle"
                  value={selectedVehicleId}
                  onChange={(e) => handleVehicleSelect(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                >
                  {myVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.makeModel} ({v.vehicleType === 'TWO_WHEELER' ? 'Two-Wheeler' : 'Car'} ·{' '}
                      {v.mileageKmPerLitre} km/L)
                    </option>
                  ))}
                  <option value="custom">Enter custom vehicle details</option>
                </select>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pub-veh-type"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Vehicle Type
                </label>
                <select
                  id="pub-veh-type"
                  value={vehicleType}
                  onChange={(e) => {
                    const nextType = e.target.value as VehicleType;
                    setVehicleType(nextType);
                    if (nextType === 'TWO_WHEELER') {
                      setTotalSeats(1);
                      if (mileage < 25) setMileage(40);
                    } else {
                      if (mileage > 30) setMileage(18);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                >
                  <option value="CAR">Car (Carpool)</option>
                  <option value="TWO_WHEELER">Two-Wheeler (Motorcycle / Scooter)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="pub-veh-model"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Vehicle Make & Model
                </label>
                <input
                  id="pub-veh-model"
                  type="text"
                  value={vehicleLabel}
                  onChange={(e) => setVehicleLabel(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="pub-mileage"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Actual Mileage (km/Litre)
                </label>
                <input
                  id="pub-mileage"
                  type="number"
                  min={5}
                  max={90}
                  value={mileage}
                  onChange={(e) => setMileage(Number(e.target.value) || 15)}
                  className="tabular-nums w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="pub-seats"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Available Passenger Seats
                </label>
                <select
                  id="pub-seats"
                  value={vehicleType === 'TWO_WHEELER' ? 1 : totalSeats}
                  disabled={vehicleType === 'TWO_WHEELER'}
                  onChange={(e) => setTotalSeats(Number(e.target.value))}
                  className="tabular-nums w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 disabled:bg-slate-100"
                >
                  <option value={1}>1 Seat</option>
                  {vehicleType === 'CAR' && (
                    <>
                      <option value={2}>2 Seats</option>
                      <option value={3}>3 Seats</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Trip Type Selector */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-bold text-slate-900">
            3. Trip Visibility
          </h2>
          <p className="mt-1 text-xs text-slate-600">{cityRule.regulatoryNote}</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPublishAsDemo(true)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                publishAsDemo
                  ? 'border-amber-500 bg-amber-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">Practice / Sample Trip</p>
              <p className="mt-1 text-xs text-slate-600">
                Try out route matching and fuel cost splitting using sample data. Works for both cars and two-wheelers.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setPublishAsDemo(false)}
              className={`rounded-xl border p-4 text-left transition-colors ${
                !publishAsDemo
                  ? 'border-emerald-600 bg-emerald-50'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">Real Commute Trip</p>
              <p className="mt-1 text-xs text-slate-600">
                Visible to real commuters. Requires ID and vehicle verification plus local carpool approval.
              </p>
            </button>
          </div>

          {!eligibility.valid && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">Verification Needed for Real Trips</p>
                <p className="mt-0.5">{eligibility.reason}</p>
              </div>
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          {!reviewOpen ? (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                disabled={!eligibility.valid || !origin || !destination}
                onClick={() => setReviewOpen(true)}
                className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Review Before Publishing
              </button>
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <div className="text-xs text-emerald-950">
                  <p className="font-bold">Confirm Journey Declaration</p>
                  <p className="mt-1">
                    I confirm I am already travelling from <strong>{origin?.name}</strong> to{' '}
                    <strong>{destination?.name}</strong> on {departureDate} at {departureTime}, and will only recover transparent fuel expenses (₹{fuelEstimate.passengerContributionInr.toFixed(2)} estimated for 100% shared distance) with ₹0 commercial markup.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReviewOpen(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Edit Details
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmPublish()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? 'Publishing...' : 'Confirm & Publish Journey'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Right Preview: Map + Fuel Calculation */}
      <div className="space-y-6 lg:col-span-5">
        <JourneyMap
          city={city}
          origin={origin}
          destination={destination}
          vehicleType={vehicleType}
          isDemoRoute={publishAsDemo}
          routeGeometry={routeGeometry}
          routeSource={routeSource}
          mapConfig={mapConfig}
          heightClass="h-72"
        />

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <Fuel className="h-4 w-4" />
            Fuel Cost Estimate
          </div>
          {routeNotice && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
              {routeNotice}
            </p>
          )}
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">
                {routeSource === 'osrm' ? 'Road Distance' : 'Estimated Distance'}
              </span>
              <span className="tabular-nums font-semibold text-slate-900">
                {distanceKm} km (~{durationMinutes} min)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">{city} Petrol Rate</span>
              <span className="tabular-nums font-semibold text-slate-900">
                ₹{petrolPrice.toFixed(2)}/L
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Estimated Total Fuel</span>
              <span className="tabular-nums font-semibold text-slate-900">
                ₹{fuelEstimate.totalJourneyFuelInr.toFixed(2)} ({fuelEstimate.totalJourneyFuelLitres} L)
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-2.5">
              <span className="font-semibold text-slate-800">Suggested Passenger Share (50/50)</span>
              <span className="tabular-nums font-mono text-base font-bold text-emerald-700">
                ₹{fuelEstimate.passengerContributionInr.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>App Fee / Extra Markup</span>
              <span className="tabular-nums font-semibold">₹0.00</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
