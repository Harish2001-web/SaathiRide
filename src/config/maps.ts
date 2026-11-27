export interface MappingClientConfig {
  providerName: string;
  tileUrlTemplate: string;
  tileAttribution: string;
  maxZoom: number;
  routingProvider: string;
  geocodingProvider: string;
  geocodingAttribution: string;
  nominatimMinSearchLength: number;
  nominatimDebounceMs: number;
}

export const DEFAULT_MAPPING_CONFIG: MappingClientConfig = {
  providerName: 'openstreetmap',
  tileUrlTemplate:
    import.meta.env.VITE_OSM_TILE_URL ||
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  maxZoom: 18,
  routingProvider: 'OSRM',
  geocodingProvider: 'Nominatim',
  geocodingAttribution: 'Address search via OpenStreetMap Nominatim',
  nominatimMinSearchLength: 3,
  nominatimDebounceMs: 650,
};
