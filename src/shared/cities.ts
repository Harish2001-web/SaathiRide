import type { CityComplianceRule, CityName, PlacePoint } from './types.ts';

export const SUPPORTED_CITIES: CityName[] = [
  'Hyderabad',
  'Bengaluru',
  'Chennai',
  'Mumbai',
  'Delhi',
];

export const CITY_CENTER_COORDS: Record<CityName, { lat: number; lng: number }> = {
  Hyderabad: { lat: 17.4239, lng: 78.4738 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
};

export const CITY_HUBS: Record<CityName, PlacePoint[]> = {
  Hyderabad: [
    { name: 'Uppal Ring Road', lat: 17.4018, lng: 78.5602 },
    { name: 'Habsiguda Metro', lat: 17.4178, lng: 78.5405 },
    { name: 'Tarnaka', lat: 17.4282, lng: 78.5345 },
    { name: 'Secunderabad Railway Station', lat: 17.4344, lng: 78.5013 },
    { name: 'Begumpet', lat: 17.4447, lng: 78.4664 },
    { name: 'Ameerpet', lat: 17.4375, lng: 78.4483 },
    { name: 'Jubilee Hills Check Post', lat: 17.4285, lng: 78.4143 },
    { name: 'Madhapur HITEC City', lat: 17.4486, lng: 78.3908 },
    { name: 'Gachibowli Circle', lat: 17.4401, lng: 78.3489 },
    { name: 'LB Nagar', lat: 17.3457, lng: 78.5522 },
    { name: 'Kukatpally KPHB', lat: 17.4933, lng: 78.3914 },
  ],
  Bengaluru: [
    { name: 'KR Puram', lat: 13.0012, lng: 77.6957 },
    { name: 'Indiranagar 100ft Road', lat: 12.9784, lng: 77.6408 },
    { name: 'MG Road', lat: 12.9756, lng: 77.6066 },
    { name: 'Koramangala Sony World', lat: 12.9352, lng: 77.6245 },
    { name: 'Silk Board Junction', lat: 12.9177, lng: 77.6238 },
    { name: 'HSR Layout Sector 2', lat: 12.9121, lng: 77.6446 },
    { name: 'Whitefield ITPL', lat: 12.9852, lng: 77.7364 },
    { name: 'Electronic City Phase 1', lat: 12.8452, lng: 77.6602 },
  ],
  Chennai: [
    { name: 'Velachery Vijayanagar', lat: 12.9791, lng: 80.2184 },
    { name: 'Guindy Kathipara', lat: 13.0068, lng: 80.2072 },
    { name: 'T. Nagar Panagal Park', lat: 13.0418, lng: 80.2341 },
    { name: 'Anna Nagar Tower', lat: 13.085, lng: 80.2101 },
    { name: 'Tidel Park Taramani', lat: 12.9896, lng: 80.2485 },
    { name: 'Sholinganallur OMR', lat: 12.901, lng: 80.2279 },
  ],
  Mumbai: [
    { name: 'Thane Teen Hath Naka', lat: 19.1932, lng: 72.9631 },
    { name: 'Powai Hiranandani', lat: 19.1197, lng: 72.9051 },
    { name: 'Andheri East Metro', lat: 19.1197, lng: 72.8464 },
    { name: 'Bandra Kurla Complex (BKC)', lat: 19.0653, lng: 72.8681 },
    { name: 'Dadar TT Circle', lat: 19.0178, lng: 72.8478 },
    { name: 'Lower Parel', lat: 18.9982, lng: 72.8266 },
  ],
  Delhi: [
    { name: 'Noida Sector 62', lat: 28.6279, lng: 77.3649 },
    { name: 'Akshardham', lat: 28.6127, lng: 77.2773 },
    { name: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
    { name: 'AIIMS Hauz Khas', lat: 28.5672, lng: 77.21 },
    { name: 'Saket Metro', lat: 28.5208, lng: 77.2016 },
    { name: 'Gurugram Cyber City', lat: 28.495, lng: 77.0895 },
  ],
};

export const CITY_COMPLIANCE_RULES: Record<CityName, CityComplianceRule> = {
  Hyderabad: {
    city: 'Hyderabad',
    state: 'Telangana',
    petrolPriceInr: 107.41,
    twoWheelerSharingPermitted: false,
    carpoolingPermitted: true,
    regulatoryNote:
      'Non-commercial carpooling cost sharing is permitted; private two-wheeler passenger sharing requires state transport clearance before live deployment.',
  },
  Bengaluru: {
    city: 'Bengaluru',
    state: 'Karnataka',
    petrolPriceInr: 102.86,
    twoWheelerSharingPermitted: false,
    carpoolingPermitted: true,
    regulatoryNote:
      'Karnataka Motor Vehicles rules require explicit aggregator/shared-mobility clearance for two-wheelers. Live two-wheeler trips remain gated until verified.',
  },
  Chennai: {
    city: 'Chennai',
    state: 'Tamil Nadu',
    petrolPriceInr: 100.75,
    twoWheelerSharingPermitted: false,
    carpoolingPermitted: true,
    regulatoryNote:
      'Private non-commercial expense sharing is subject to state transport department guidelines and insurance validity checks.',
  },
  Mumbai: {
    city: 'Mumbai',
    state: 'Maharashtra',
    petrolPriceInr: 103.44,
    twoWheelerSharingPermitted: false,
    carpoolingPermitted: true,
    regulatoryNote:
      'Maharashtra state rules require verified private insurance and non-profit fuel-only sharing.',
  },
  Delhi: {
    city: 'Delhi',
    state: 'NCT Delhi',
    petrolPriceInr: 94.77,
    twoWheelerSharingPermitted: false,
    carpoolingPermitted: true,
    regulatoryNote:
      'Non-commercial ride sharing must remain strictly non-profit fuel-cost recovery without commercial fare collection.',
  },
};

export function findCityHub(city: CityName, name: string): PlacePoint | undefined {
  const hubs = CITY_HUBS[city] || [];
  const lower = name.trim().toLowerCase();
  return hubs.find(
    (h) => h.name.toLowerCase() === lower || h.name.toLowerCase().includes(lower)
  );
}
