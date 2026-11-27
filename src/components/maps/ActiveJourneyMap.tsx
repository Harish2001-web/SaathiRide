import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { LocateFixed, Pause, Play, RotateCcw, ShieldAlert } from 'lucide-react';
import { DEFAULT_MAPPING_CONFIG, type MappingClientConfig } from '../../config/maps';
import { CITY_CENTER_COORDS } from '../../shared/cities';
import {
  estimateRemainingMinutes,
  formatGpsCoords,
  interpolatePositionAlongRoute,
} from '../../shared/liveTracking';
import type { CityName, Journey, LatLngPoint, PlacePoint, VehicleType } from '../../shared/types';

interface ActiveJourneyMapProps {
  journey: Journey;
  roleLabel: string;
  pickup?: PlacePoint | null;
  dropoff?: PlacePoint | null;
  mapConfig?: MappingClientConfig;
  onOpenSos?: () => void;
  onFinishRide?: () => void;
  canFinishRide?: boolean;
}

function createPinIcon(color: string, labelCode: string): L.DivIcon {
  return L.divIcon({
    className: 'saathiride-leaflet-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:${color};border:2.5px solid #FFFFFF;box-shadow:0 2px 8px rgba(15,23,42,0.35);color:#FFFFFF;font-size:11px;font-weight:700;font-family:system-ui,sans-serif;">${labelCode}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

function createLiveTrackerIcon(vehicleType: VehicleType): L.DivIcon {
  const badge = vehicleType === 'TWO_WHEELER' ? '2W' : 'CAR';
  return L.divIcon({
    className: 'saathiride-live-gps-pin',
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.28);border:2px solid rgba(5,150,105,0.55);"></span>
      <span style="position:relative;display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:#059669;border:2.5px solid #FFFFFF;box-shadow:0 3px 10px rgba(5,150,105,0.45);color:#FFFFFF;font-size:9px;font-weight:800;font-family:system-ui,sans-serif;letter-spacing:-0.02em;">${badge}</span>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
}

const ORIGIN_ICON = createPinIcon('#0F172A', 'A');
const DEST_ICON = createPinIcon('#059669', 'B');
const PICKUP_ICON = createPinIcon('#2563EB', 'P');
const DROPOFF_ICON = createPinIcon('#D97706', 'D');

function LiveViewportController({
  city,
  points,
  livePosition,
  followLive,
}: {
  city: CityName;
  points: LatLngPoint[];
  livePosition: LatLngPoint;
  followLive: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (followLive) {
      map.setView([livePosition.lat, livePosition.lng], Math.max(map.getZoom(), 13), {
        animate: true,
      });
      return;
    }
    if (points.length >= 2) {
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: false });
    } else {
      const center = CITY_CENTER_COORDS[city];
      map.setView([center.lat, center.lng], 12, { animate: false });
    }
  }, [map, city, points, livePosition.lat, livePosition.lng, followLive]);

  return null;
}

export function ActiveJourneyMap({
  journey,
  roleLabel,
  pickup,
  dropoff,
  mapConfig = DEFAULT_MAPPING_CONFIG,
  onOpenSos,
  onFinishRide,
  canFinishRide = false,
}: ActiveJourneyMapProps) {
  const [fetchedGeometry, setFetchedGeometry] = useState<LatLngPoint[] | null>(null);
  const [routeSource, setRouteSource] = useState<'osrm' | 'estimated'>('estimated');
  const [progress, setProgress] = useState<number>(0.22);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [followLive, setFollowLive] = useState<boolean>(false);
  const [tileUnavailable, setTileUnavailable] = useState(false);

  useEffect(() => {
    setProgress(0.22);
    setIsPlaying(true);
    setFetchedGeometry(null);
  }, [journey.id]);

  // Fetch road route geometry from /api/maps/route (OSRM with offline fallback)
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/maps/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        origin: { lat: journey.originLat, lng: journey.originLng },
        destination: { lat: journey.destinationLat, lng: journey.destinationLng },
        waypoints:
          journey.waypoints && journey.waypoints.length >= 2
            ? journey.waypoints
            : undefined,
        travelMode: journey.vehicleType,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { source?: 'osrm' | 'estimated'; geometry?: LatLngPoint[] } | null) => {
        if (!data) return;
        if (Array.isArray(data.geometry) && data.geometry.length >= 2) {
          setFetchedGeometry(data.geometry);
        }
        setRouteSource(data.source === 'osrm' ? 'osrm' : 'estimated');
      })
      .catch(() => {
        // Keep waypoint/line fallback silently
      });

    return () => controller.abort();
  }, [
    journey.originLat,
    journey.originLng,
    journey.destinationLat,
    journey.destinationLng,
    journey.waypoints,
    journey.vehicleType,
  ]);

  // Advance simulated GPS position smoothly while playing
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 1) return 1;
        const next = Number((prev + 0.025).toFixed(3));
        if (next >= 1) {
          setIsPlaying(false);
          return 1;
        }
        return next;
      });
    }, 900);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const routePoints = useMemo<LatLngPoint[]>(() => {
    if (fetchedGeometry && fetchedGeometry.length >= 2) return fetchedGeometry;
    if (journey.waypoints && journey.waypoints.length >= 2) return journey.waypoints;
    return [
      { lat: journey.originLat, lng: journey.originLng },
      { lat: journey.destinationLat, lng: journey.destinationLng },
    ];
  }, [fetchedGeometry, journey]);

  const sim = useMemo(
    () => interpolatePositionAlongRoute(routePoints, progress),
    [routePoints, progress]
  );

  const etaMinutes = estimateRemainingMinutes(sim.remainingKm, journey.vehicleType);
  const liveIcon = useMemo(
    () => createLiveTrackerIcon(journey.vehicleType),
    [journey.vehicleType]
  );

  const boundsPoints = useMemo<LatLngPoint[]>(() => {
    const pts: LatLngPoint[] = [...routePoints];
    if (pickup) pts.push({ lat: pickup.lat, lng: pickup.lng });
    if (dropoff) pts.push({ lat: dropoff.lat, lng: dropoff.lng });
    return pts;
  }, [routePoints, pickup, dropoff]);

  const fullPositions = useMemo(
    () => routePoints.map((p) => [p.lat, p.lng] as [number, number]),
    [routePoints]
  );
  const travelledPositions = useMemo(
    () => sim.travelledPath.map((p) => [p.lat, p.lng] as [number, number]),
    [sim.travelledPath]
  );
  const remainingPositions = useMemo(
    () => sim.remainingPath.map((p) => [p.lat, p.lng] as [number, number]),
    [sim.remainingPath]
  );

  return (
    <section
      data-testid="active-journey-view"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
    >
      {/* Active Journey Summary Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 font-bold uppercase tracking-wider text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />
              Active Journey · {roleLabel}
            </span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
              Simulated GPS
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
              {routeSource === 'osrm' ? 'Road Route' : 'Estimated Route'}
            </span>
          </div>
          <h3 className="mt-2 font-display text-xl font-bold text-slate-900">
            {journey.originName} → {journey.destinationName}
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            {journey.city} · {journey.riderName} · {journey.vehicleLabel} · Departs{' '}
            {journey.departureTime}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenSos && (
            <button
              type="button"
              onClick={onOpenSos}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Emergency SOS
            </button>
          )}
          {canFinishRide && onFinishRide && (
            <button
              type="button"
              onClick={onFinishRide}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Finish Ride
            </button>
          )}
        </div>
      </div>

      {/* Live Progress Metrics Strip */}
      <div className="grid gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 sm:grid-cols-4">
        <div>
          <p className="text-[11px] font-medium text-slate-500">Route Progress</p>
          <p className="tabular-nums text-base font-bold text-emerald-700">
            {sim.progressPercent}% complete
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Estimated Arrival</p>
          <p className="tabular-nums text-base font-bold text-slate-900">
            {sim.progressPercent >= 100
              ? 'Arrived at destination'
              : `~${etaMinutes} min remaining`}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Distance Remaining</p>
          <p className="tabular-nums text-base font-bold text-slate-900">
            {sim.remainingKm.toFixed(1)} km left
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Simulated GPS Coordinates</p>
          <p
            data-testid="simulated-gps-coords"
            className="tabular-nums font-mono text-xs font-semibold text-slate-800"
          >
            {formatGpsCoords(sim.position)}
          </p>
        </div>
      </div>

      {tileUnavailable && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
          Map tiles could not load right now; route line and simulated GPS position remain active.
        </div>
      )}

      {/* Interactive React Leaflet Map */}
      <div
        className="relative z-0 h-96 w-full"
        role="region"
        aria-label={`${journey.city} active journey live route map`}
      >
        <MapContainer
          center={[sim.position.lat, sim.position.lng]}
          zoom={13}
          maxZoom={mapConfig.maxZoom}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            url={mapConfig.tileUrlTemplate}
            attribution={mapConfig.tileAttribution}
            maxZoom={mapConfig.maxZoom}
            eventHandlers={{
              tileerror: () => setTileUnavailable(true),
              tileload: () => setTileUnavailable(false),
            }}
          />

          <LiveViewportController
            city={journey.city}
            points={boundsPoints}
            livePosition={sim.position}
            followLive={followLive}
          />

          {/* Base Route Halo */}
          {fullPositions.length >= 2 && (
            <Polyline
              positions={fullPositions}
              pathOptions={{ color: '#CBD5E1', weight: 8, opacity: 0.55 }}
            />
          )}

          {/* Remaining Route Path */}
          {remainingPositions.length >= 2 && (
            <Polyline
              positions={remainingPositions}
              pathOptions={{
                color: '#0EA5E9',
                weight: 4.5,
                opacity: 0.9,
                dashArray: '7 6',
              }}
            />
          )}

          {/* Completed / Travelled Path */}
          {travelledPositions.length >= 2 && (
            <Polyline
              positions={travelledPositions}
              pathOptions={{
                color: '#059669',
                weight: 5.5,
                opacity: 0.98,
              }}
            />
          )}

          <Marker position={[journey.originLat, journey.originLng]} icon={ORIGIN_ICON}>
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Start</p>
                <p className="text-slate-600">{journey.originName}</p>
              </div>
            </Popup>
          </Marker>

          <Marker position={[journey.destinationLat, journey.destinationLng]} icon={DEST_ICON}>
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-emerald-700">Destination</p>
                <p className="text-slate-600">{journey.destinationName}</p>
              </div>
            </Popup>
          </Marker>

          {pickup && (
            <Marker position={[pickup.lat, pickup.lng]} icon={PICKUP_ICON}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-blue-700">Your Pickup</p>
                  <p className="text-slate-600">{pickup.name}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {dropoff && (
            <Marker position={[dropoff.lat, dropoff.lng]} icon={DROPOFF_ICON}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-amber-700">Your Drop-off</p>
                  <p className="text-slate-600">{dropoff.name}</p>
                </div>
              </Popup>
            </Marker>
          )}

          <Marker position={[sim.position.lat, sim.position.lng]} icon={liveIcon}>
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-emerald-700">
                  Live Position ({sim.progressPercent}%)
                </p>
                <p className="font-mono text-[11px] text-slate-600">
                  {formatGpsCoords(sim.position)}
                </p>
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>

      {/* Simulation Controls & Legend */}
      <div className="flex flex-col gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (progress >= 1) setProgress(0);
              setIsPlaying((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause GPS
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                {progress >= 1 ? 'Replay Route' : 'Resume GPS'}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setProgress(0);
              setIsPlaying(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>

          <button
            type="button"
            onClick={() => setFollowLive((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              followLive
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <LocateFixed className="h-3.5 w-3.5" />
            {followLive ? 'Following GPS' : 'Follow GPS'}
          </button>
        </div>

        <div className="flex flex-1 items-center gap-3 sm:max-w-xs">
          <label htmlFor="gps-progress-slider" className="shrink-0 text-xs font-semibold text-slate-600">
            Progress
          </label>
          <input
            id="gps-progress-slider"
            type="range"
            min={0}
            max={100}
            value={sim.progressPercent}
            onChange={(e) => {
              setIsPlaying(false);
              setProgress(Number(e.target.value) / 100);
            }}
            className="w-full accent-emerald-600"
          />
        </div>
      </div>

      {/* Bottom Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Completed Path
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Upcoming Path
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-900" /> Start (A)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-emerald-200" /> Live GPS Marker
        </span>
        <span className="ml-auto text-slate-400">Map data © OpenStreetMap contributors</span>
      </div>
    </section>
  );
}
