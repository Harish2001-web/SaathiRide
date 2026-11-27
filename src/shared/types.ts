export type CityName = 'Hyderabad' | 'Bengaluru' | 'Chennai' | 'Mumbai' | 'Delhi';

export type VehicleType = 'TWO_WHEELER' | 'CAR';

export type RolePreference = 'RIDER' | 'PASSENGER' | 'BOTH';

export type VerificationStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'SUSPENDED';

export type JourneyStatus = 'DRAFT' | 'PUBLISHED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type RequestStatus = 'REQUESTED' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';

export type NotificationType =
  | 'NEW_REQUEST'
  | 'REQUEST_ACCEPTED'
  | 'REQUEST_REJECTED'
  | 'JOURNEY_CANCELLED'
  | 'JOURNEY_UPDATED'
  | 'VERIFICATION_UPDATE';

export type DocumentType = 'DRIVING_LICENCE' | 'VEHICLE_RC' | 'INSURANCE' | 'PHONE';

export type VerificationRecordStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type ReportCategory =
  | 'SAFETY'
  | 'COMMERCIAL_SOLICITATION'
  | 'NO_SHOW'
  | 'HARASSMENT'
  | 'OTHER';

export type ReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PlacePoint extends LatLngPoint {
  name: string;
  placeId?: string;
}

export interface UserPublic {
  uid: string;
  displayName: string;
  preferredCity: CityName;
  photoUrl?: string;
  rolePreference: RolePreference;
  verificationStatus: VerificationStatus;
  phoneVerified: boolean;
  licenceVerified: boolean;
  vehicleVerified: boolean;
  insuranceVerified: boolean;
  ratingAvg: number;
  ratingCount: number;
  completedJourneys: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivate {
  uid: string;
  email: string;
  mobileNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  ownerId: string;
  vehicleType: VehicleType;
  makeModel: string;
  registrationMasked: string;
  mileageKmPerLitre: number;
  seatCapacity: number;
  verified: boolean;
  createdAt: string;
}

export interface Journey {
  id: string;
  riderId: string;
  riderName: string;
  riderPhotoUrl?: string;
  riderVerified: boolean;
  riderRatingAvg?: number;
  vehicleId?: string;
  city: CityName;
  originName: string;
  destinationName: string;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
  waypoints?: LatLngPoint[];
  encodedPolyline?: string;
  vehicleType: VehicleType;
  vehicleLabel: string;
  vehicleMileageKmPerLitre: number;
  departureDate: string;
  departureTime: string;
  totalDistanceKm: number;
  petrolPricePerLitre: number;
  estimatedTotalFuelInr: number;
  totalSeats: number;
  availableSeats: number;
  status: JourneyStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RideRequest {
  id: string;
  journeyId: string;
  riderId: string;
  passengerId: string;
  passengerName: string;
  passengerPhotoUrl?: string;
  pickupName: string;
  dropoffName: string;
  pickupLat: number;
  pickupLng: number;
  dropoffLat: number;
  dropoffLng: number;
  overlapPercentage: number;
  detourKm: number;
  sharedDistanceKm: number;
  estimatedContributionInr: number;
  seatsRequested: number;
  message?: string;
  status: RequestStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  actorId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedJourneyId?: string;
  relatedRequestId?: string;
  read: boolean;
  createdAt: string;
}

export interface Review {
  id: string;
  journeyId: string;
  reviewerId: string;
  reviewerName: string;
  targetUserId: string;
  rating: number;
  comment?: string;
  role: 'RIDER' | 'PASSENGER';
  createdAt: string;
}

export interface Report {
  id: string;
  reporterId: string;
  targetUserId?: string;
  targetJourneyId?: string;
  category: ReportCategory;
  description: string;
  status: ReportStatus;
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRecord {
  id: string;
  userId: string;
  userName: string;
  documentType: DocumentType;
  maskedReference: string;
  status: VerificationRecordStatus;
  reviewerNotes?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface CityComplianceRule {
  city: CityName;
  state: string;
  petrolPriceInr: number;
  twoWheelerSharingPermitted: boolean;
  carpoolingPermitted: boolean;
  regulatoryNote: string;
}

export interface AppSettings {
  demoModeEnabled: boolean;
  liveRidesGloballyEnabled: boolean;
  maxDetourKm: number;
  minOverlapPercent: number;
  maxTimeWindowMinutes: number;
  costSharePolicy: 'PROPORTIONAL_EQUAL_SPLIT';
}

export interface FuelCalculationInput {
  totalJourneyDistanceKm: number;
  sharedDistanceKm: number;
  detourDistanceKm: number;
  mileageKmPerLitre: number;
  petrolPricePerLitre: number;
  participantCount: number; // total people sharing (e.g., 2 = 1 rider + 1 passenger)
}

export interface FuelCostBreakdown {
  totalJourneyFuelLitres: number;
  totalJourneyFuelInr: number;
  sharedSectionFuelInr: number;
  detourFuelInr: number;
  passengerContributionInr: number;
  riderNetCostInr: number;
  riderSavingsInr: number;
  perKmRateInr: number;
  commercialMarkupInr: 0;
  formulaSummary: string;
}

export interface MatchingSearchInput {
  city: CityName;
  pickup: PlacePoint;
  dropoff: PlacePoint;
  departureDate: string;
  departureTime: string;
  vehicleTypeFilter?: VehicleType | 'ALL';
}

export interface RouteMatchResult {
  journey: Journey;
  compatible: boolean;
  matchScore: number; // 0 to 100
  pickupDistanceToRouteKm: number;
  dropoffDistanceToRouteKm: number;
  overlapPercentage: number;
  detourKm: number;
  sharedDistanceKm: number;
  timeDifferenceMinutes: number;
  costBreakdown: FuelCostBreakdown;
  recommendationReasons: string[];
  incompatibilityReason?: string;
}
