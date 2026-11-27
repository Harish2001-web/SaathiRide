import { CITY_COMPLIANCE_RULES } from './cities.ts';
import type {
  AppSettings,
  Journey,
  JourneyStatus,
  RequestStatus,
  RideRequest,
  UserPublic,
  VehicleType,
} from './types.ts';

const JOURNEY_TRANSITIONS: Record<JourneyStatus, JourneyStatus[]> = {
  DRAFT: ['PUBLISHED', 'CANCELLED'],
  PUBLISHED: ['IN_PROGRESS', 'CANCELLED', 'COMPLETED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

const REQUEST_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  REQUESTED: ['ACCEPTED', 'REJECTED', 'CANCELLED'],
  ACCEPTED: ['COMPLETED', 'CANCELLED'],
  REJECTED: [],
  CANCELLED: [],
  COMPLETED: [],
};

export function canTransitionJourneyStatus(
  from: JourneyStatus,
  to: JourneyStatus
): boolean {
  return JOURNEY_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionRequestStatus(
  from: RequestStatus,
  to: RequestStatus
): boolean {
  return REQUEST_TRANSITIONS[from]?.includes(to) ?? false;
}

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates whether a user is eligible to publish a journey under legal compliance
 * and verification rules.
 */
export function validatePublishEligibility(params: {
  user: UserPublic;
  vehicleType: VehicleType;
  isDemo: boolean;
  settings: AppSettings;
  city: Journey['city'];
}): ValidationResult {
  const { user, vehicleType, isDemo, settings, city } = params;

  if (isDemo) {
    if (!settings.demoModeEnabled) {
      return { valid: false, reason: 'Demo mode is currently disabled by administrator.' };
    }
    return { valid: true };
  }

  if (!settings.liveRidesGloballyEnabled) {
    return {
      valid: false,
      reason:
        'Real-world journeys are disabled until regional regulatory approvals are confirmed. Switch to Demo Mode to simulate journeys.',
    };
  }

  const rule = CITY_COMPLIANCE_RULES[city];
  if (vehicleType === 'TWO_WHEELER' && !rule.twoWheelerSharingPermitted) {
    return {
      valid: false,
      reason: `Private two-wheeler passenger sharing in ${city} (${rule.state}) requires regulatory clearance before live publishing.`,
    };
  }

  if (
    user.verificationStatus !== 'VERIFIED' ||
    !user.phoneVerified ||
    !user.licenceVerified ||
    !user.vehicleVerified ||
    !user.insuranceVerified
  ) {
    return {
      valid: false,
      reason:
        'Real-world journeys require verified phone, driving licence, vehicle RC, and insurance documents.',
    };
  }

  return { valid: true };
}

/**
 * Validates whether a passenger can submit a new join request for a journey.
 */
export function validateRideRequestCreation(params: {
  journey: Journey;
  passengerId: string;
  existingRequests: RideRequest[];
}): ValidationResult {
  const { journey, passengerId, existingRequests } = params;

  if (journey.riderId === passengerId) {
    return { valid: false, reason: 'You cannot request to join your own journey.' };
  }

  if (journey.status !== 'PUBLISHED') {
    return {
      valid: false,
      reason: `Journey is currently ${journey.status} and cannot accept new requests.`,
    };
  }

  if (journey.availableSeats < 1) {
    return { valid: false, reason: 'This journey has no available seats remaining.' };
  }

  const hasDuplicate = existingRequests.some(
    (r) =>
      r.journeyId === journey.id &&
      r.passengerId === passengerId &&
      (r.status === 'REQUESTED' || r.status === 'ACCEPTED')
  );

  if (hasDuplicate) {
    return {
      valid: false,
      reason: 'You already have an active or pending request for this journey.',
    };
  }

  return { valid: true };
}

/**
 * Pure transactional state transition for accepting a ride request.
 * Prevents double seat reservations and accepting full journeys.
 */
export function applyAcceptRideRequest(params: {
  journey: Journey;
  request: RideRequest;
  actingUserId: string;
}): { journey: Journey; request: RideRequest } {
  const { journey, request, actingUserId } = params;

  if (journey.riderId !== actingUserId || request.riderId !== actingUserId) {
    throw new Error('Only the journey owner can accept this request.');
  }
  if (request.journeyId !== journey.id) {
    throw new Error('Ride request does not match the target journey.');
  }
  if (request.passengerId === actingUserId) {
    throw new Error('Rider cannot accept their own request.');
  }
  if (journey.status !== 'PUBLISHED') {
    throw new Error(`Cannot accept requests when journey is ${journey.status}.`);
  }
  if (!canTransitionRequestStatus(request.status, 'ACCEPTED')) {
    throw new Error(`Cannot transition request from ${request.status} to ACCEPTED.`);
  }
  if (journey.availableSeats < request.seatsRequested) {
    throw new Error('Journey has no available seats left to reserve.');
  }

  const now = new Date().toISOString();
  return {
    journey: {
      ...journey,
      availableSeats: journey.availableSeats - request.seatsRequested,
      updatedAt: now,
    },
    request: {
      ...request,
      status: 'ACCEPTED',
      updatedAt: now,
    },
  };
}
