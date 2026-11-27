import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { DEFAULT_MAPPING_CONFIG } from '../../config/maps';
import { CITY_HUBS } from '../../shared/cities';
import type { CityName, PlacePoint } from '../../shared/types';

interface PlaceSelectorProps {
  id: string;
  label: string;
  city: CityName;
  value: PlacePoint | null;
  onChange: (place: PlacePoint) => void;
  placeholder?: string;
}

interface SearchApiResponse {
  source?: 'nominatim' | 'cache' | 'unavailable';
  attribution?: string;
  results?: PlacePoint[];
  notice?: string;
}

export function PlaceSelector({
  id,
  label,
  city,
  value,
  onChange,
  placeholder = 'Search locality, street, or transit hub...',
}: PlaceSelectorProps) {
  const [queryText, setQueryText] = useState(value?.name ?? '');
  const [open, setOpen] = useState(false);
  const [osmResults, setOsmResults] = useState<PlacePoint[]>([]);
  const [searchingOsm, setSearchingOsm] = useState(false);
  const [osmNotice, setOsmNotice] = useState<string | null>(null);

  useEffect(() => {
    setQueryText(value?.name ?? '');
  }, [value?.name]);

  const hubs = useMemo(() => CITY_HUBS[city] ?? [], [city]);

  const filteredHubs = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return hubs;
    return hubs.filter((h) => h.name.toLowerCase().includes(q));
  }, [hubs, queryText]);

  // Query Nominatim via our rate-limited server proxy when user types >= 3 chars
  useEffect(() => {
    const trimmed = queryText.trim();
    const matchesCurrentValue = value?.name && trimmed === value.name.trim();
    if (
      !open ||
      matchesCurrentValue ||
      trimmed.length < DEFAULT_MAPPING_CONFIG.nominatimMinSearchLength
    ) {
      setOsmResults([]);
      setOsmNotice(null);
      setSearchingOsm(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearchingOsm(true);
      setOsmNotice(null);
      const url = `/api/maps/search?q=${encodeURIComponent(trimmed)}&city=${encodeURIComponent(city)}`;
      fetch(url, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: SearchApiResponse | null) => {
          if (!data) {
            setOsmResults([]);
            setOsmNotice('Address search unavailable right now; choose a verified hub above.');
            return;
          }
          setOsmResults(Array.isArray(data.results) ? data.results : []);
          setOsmNotice(data.notice ?? null);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setOsmResults([]);
          setOsmNotice('Address search unavailable right now; choose a verified hub above.');
        })
        .finally(() => {
          setSearchingOsm(false);
        });
    }, DEFAULT_MAPPING_CONFIG.nominatimDebounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [queryText, city, open, value?.name]);

  const handlePick = (place: PlacePoint) => {
    setQueryText(place.name);
    onChange(place);
    setOpen(false);
    setOsmResults([]);
  };

  return (
    <div className="relative">
      <label
        htmlFor={id}
        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
      >
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          id={id}
          type="text"
          value={queryText}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setQueryText(e.target.value);
            setOpen(true);
          }}
          className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
        />
      </div>

      {open && (
        <div className="absolute z-30 mt-1.5 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Popular Stops in {city}
          </div>
          {filteredHubs.length > 0 ? (
            filteredHubs.map((hub) => (
              <button
                key={hub.name}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handlePick(hub);
                }}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-slate-800 hover:bg-emerald-50"
              >
                <span className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{hub.name}</span>
                </span>
                <span className="tabular-nums text-[11px] text-slate-400">
                  {hub.lat.toFixed(2)}, {hub.lng.toFixed(2)}
                </span>
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-xs text-slate-500">
              No popular stop matches in {city} — check street suggestions below.
            </div>
          )}

          {/* OpenStreetMap Address Search Section */}
          {(searchingOsm || osmResults.length > 0 || osmNotice) && (
            <div className="border-t border-slate-100">
              <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>Street &amp; Area Suggestions</span>
                {searchingOsm && <Loader2 className="h-3 w-3 animate-spin text-emerald-600" />}
              </div>

              {osmResults.map((place, idx) => (
                <button
                  key={`${place.placeId ?? place.name}-${idx}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handlePick(place);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm text-slate-700 hover:bg-emerald-50"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                    <span className="truncate">{place.name}</span>
                  </span>
                  <span className="tabular-nums shrink-0 text-[11px] text-slate-400">
                    {place.lat.toFixed(2)}, {place.lng.toFixed(2)}
                  </span>
                </button>
              ))}

              {osmNotice && (
                <div className="px-3 py-2 text-xs text-slate-500">{osmNotice}</div>
              )}

              <div className="border-t border-slate-100 bg-slate-50 px-3 py-1 text-[10px] text-slate-400">
                Map search powered by OpenStreetMap
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
