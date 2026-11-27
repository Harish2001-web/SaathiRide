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
import { DEFAULT_MAPPING_CONFIG, type MappingClientConfig } from '../../config/maps';
import { CITY_CENTER_COORDS } from '../../shared/cities';
import type { CityName, LatLngPoint, PlacePoint, VehicleType } from '../../shared/types';

interface JourneyMapProps {
  city: CityName;
  origin?: PlacePoint | null;
  destination?: PlacePoint | null;
  waypoints?: LatLngPoint[];
  pickup?: PlacePoint | null;
  dropoff?: PlacePoint | null;
  vehicleType?: VehicleType;
  isDemoRoute?: boolean;
  routeGeometry?: LatLngPoint[] | null;
  routeSource?: 'osrm' | 'estimated';
  mapConfig?: MappingClientConfig;
  className?: string;
  heightClass?: string;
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

const ORIGIN_ICON = createPinIcon('#0F172A', 'A');
const DEST_ICON = createPinIcon('#059669', 'B');
const PICKUP_ICON = createPinIcon('#2563EB', 'P');
const DROPOFF_ICON = createPinIcon('#D97706', 'D');

function MapViewportController({
  city,
  points,
}: {
  city: CityName;
  points: LatLngPoint[];
}) {
  const map = useMap();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [map]);

  useEffect(() => {
    if (points.length >= 2) {
      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15, animate: false });
    } else if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 13, { animate: false });
    } else {
      const center = CITY_CENTER_COORDS[city];
      map.setView([center.lat, center.lng], 12, { animate: false });
    }
  }, [map, city, points]);

  return null;
}

export function JourneyMap({
  city,
  origin,
  destination,
  waypoints,
  pickup,
  dropoff,
  vehicleType = 'CAR',
  isDemoRoute = false,
  routeGeometry,
  routeSource,
  mapConfig = DEFAULT_MAPPING_CONFIG,
  className = '',
  heightClass = 'h-80',
}: JourneyMapProps) {
  const [fetchedGeometry, setFetchedGeometry] = useState<LatLngPoint[] | null>(null);
  const [fetchedSource, setFetchedSource] = useState<'osrm' | 'estimated'>('estimated');
  const [tileUnavailable, setTileUnavailable] = useState(false);

  // If parent didn't already supply OSRM route geometry, fetch road route geometry from /api/maps/route
  useEffect(() => {
    if (routeGeometry && routeGeometry.length >= 2) {
      setFetchedGeometry(null);
      return;
    }
    if (!origin || !destination) {
      setFetchedGeometry(null);
      return;
    }

    const controller = new AbortController();
    fetch('/api/maps/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        origin: { lat: origin.lat, lng: origin.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        waypoints: waypoints && waypoints.length >= 2 ? waypoints : undefined,
        travelMode: vehicleType,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            source?: 'osrm' | 'estimated';
            geometry?: LatLngPoint[];
          } | null
        ) => {
          if (!data) return;
          if (Array.isArray(data.geometry) && data.geometry.length >= 2) {
            setFetchedGeometry(data.geometry);
          }
          setFetchedSource(data.source === 'osrm' ? 'osrm' : 'estimated');
        }
      )
      .catch(() => {
        // Keep corridor waypoint polyline fallback silently
      });

    return () => controller.abort();
  }, [origin, destination, waypoints, vehicleType, routeGeometry]);

  const activeSource: 'osrm' | 'estimated' =
    routeGeometry && routeGeometry.length >= 2
      ? routeSource ?? 'osrm'
      : fetchedGeometry && fetchedGeometry.length >= 2
      ? fetchedSource
      : 'estimated';

  const polylinePoints = useMemo<LatLngPoint[]>(() => {
    if (routeGeometry && routeGeometry.length >= 2) return routeGeometry;
    if (fetchedGeometry && fetchedGeometry.length >= 2) return fetchedGeometry;
    if (waypoints && waypoints.length >= 2) return waypoints;
    if (origin && destination) {
      return [
        { lat: origin.lat, lng: origin.lng },
        { lat: destination.lat, lng: destination.lng },
      ];
    }
    return [];
  }, [routeGeometry, fetchedGeometry, waypoints, origin, destination]);

  const boundsPoints = useMemo<LatLngPoint[]>(() => {
    const pts: LatLngPoint[] = [...polylinePoints];
    if (origin) pts.push({ lat: origin.lat, lng: origin.lng });
    if (destination) pts.push({ lat: destination.lat, lng: destination.lng });
    if (pickup) pts.push({ lat: pickup.lat, lng: pickup.lng });
    if (dropoff) pts.push({ lat: dropoff.lat, lng: dropoff.lng });
    return pts;
  }, [polylinePoints, origin, destination, pickup, dropoff]);

  const initialCenter = origin
    ? { lat: origin.lat, lng: origin.lng }
    : CITY_CENTER_COORDS[city];

  const routePositions = useMemo(
    () => polylinePoints.map((p) => [p.lat, p.lng] as [number, number]),
    [polylinePoints]
  );

  return (
    <div
      data-testid="journey-map"
      data-route-source={activeSource}
      data-demo-route={isDemoRoute ? 'true' : 'false'}
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${className}`}
      role="region"
      aria-label={`${city} interactive OpenStreetMap route map`}
    >
      {/* Top Status Overlay */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3.5 py-2 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-800">{city} Route Map</span>
          {isDemoRoute && (
            <span className="rounded-md bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
              Sample Ride
            </span>
          )}
          <span
            className={`rounded-md px-2 py-0.5 font-medium ${
              activeSource === 'osrm'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {activeSource === 'osrm'
              ? 'Road Route'
              : 'Estimated Route'}
          </span>
        </div>
        <span className="text-slate-500">OpenStreetMap</span>
      </div>

      {tileUnavailable && (
        <div className="border-b border-amber-200 bg-amber-50 px-3.5 py-1.5 text-[11px] text-amber-900">
          Map background could not load right now; route line and stops are still shown.
        </div>
      )}

      {/* Isolate Leaflet z-index stack inside z-0 so app modals/dropdowns always sit above */}
      <div className={`relative z-0 w-full ${heightClass}`}>
        <MapContainer
          center={[initialCenter.lat, initialCenter.lng]}
          zoom={12}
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

          <MapViewportController city={city} points={boundsPoints} />

          {routePositions.length >= 2 && (
            <>
              <Polyline
                positions={routePositions}
                pathOptions={{
                  color: '#A7F3D0',
                  weight: 9,
                  opacity: 0.85,
                }}
              />
              <Polyline
                positions={routePositions}
                pathOptions={{
                  color: activeSource === 'osrm' ? '#059669' : '#0EA5E9',
                  weight: 4.5,
                  opacity: 0.95,
                  dashArray: activeSource === 'estimated' ? '7 6' : undefined,
                }}
              />
            </>
          )}

          {origin && (
            <Marker position={[origin.lat, origin.lng]} icon={ORIGIN_ICON}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-slate-900">Rider Origin</p>
                  <p className="text-slate-600">{origin.name}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {destination && (
            <Marker position={[destination.lat, destination.lng]} icon={DEST_ICON}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-emerald-700">Rider Destination</p>
                  <p className="text-slate-600">{destination.name}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {pickup && (
            <Marker position={[pickup.lat, pickup.lng]} icon={PICKUP_ICON}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-blue-700">Passenger Pickup</p>
                  <p className="text-slate-600">{pickup.name}</p>
                </div>
              </Popup>
            </Marker>
          )}

          {dropoff && (
            <Marker position={[dropoff.lat, dropoff.lng]} icon={DROPOFF_ICON}>
              <Popup>
                <div className="text-xs">
                  <p className="font-bold text-amber-700">Passenger Drop-off</p>
                  <p className="text-slate-600">{dropoff.name}</p>
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      {/* Bottom Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200 bg-white px-3.5 py-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-900" /> Rider Origin (A)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Rider Destination (B)
        </span>
        {pickup && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Passenger Pickup (P)
          </span>
        )}
        {dropoff && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Passenger Drop (D)
          </span>
        )}
      </div>
    </div>
  );
}
