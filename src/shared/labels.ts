import type {
  DocumentType,
  JourneyStatus,
  NotificationType,
  ReportCategory,
  ReportStatus,
  RequestStatus,
  RouteMatchResult,
  VehicleType,
  VerificationRecordStatus,
  VerificationStatus,
} from './types.ts';

export function formatVerificationStatus(status: VerificationStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'Verified';
    case 'PENDING':
      return 'Under Review';
    case 'SUSPENDED':
      return 'Paused';
    case 'UNVERIFIED':
    default:
      return 'Not Verified';
  }
}

export function formatJourneyStatus(status: JourneyStatus): string {
  switch (status) {
    case 'DRAFT':
      return 'Draft';
    case 'PUBLISHED':
      return 'Open for Requests';
    case 'IN_PROGRESS':
      return 'On the Way';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
      return 'Cancelled';
  }
}

export function formatRequestStatus(status: RequestStatus): string {
  switch (status) {
    case 'REQUESTED':
      return 'Waiting for Rider';
    case 'ACCEPTED':
      return 'Confirmed';
    case 'REJECTED':
      return 'Declined';
    case 'CANCELLED':
      return 'Cancelled';
    case 'COMPLETED':
      return 'Completed';
  }
}

export function formatDocumentType(docType: DocumentType): string {
  switch (docType) {
    case 'DRIVING_LICENCE':
      return 'Driving Licence';
    case 'VEHICLE_RC':
      return 'Vehicle Registration (RC)';
    case 'INSURANCE':
      return 'Motor Insurance';
    case 'PHONE':
      return 'Phone Number';
  }
}

export function formatVerificationRecordStatus(status: VerificationRecordStatus): string {
  switch (status) {
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Needs Re-submission';
    case 'PENDING':
    default:
      return 'Pending Review';
  }
}

export function formatVehicleType(type: VehicleType): string {
  return type === 'TWO_WHEELER' ? 'Two-Wheeler' : 'Car';
}

export function formatNotificationType(type: NotificationType): string {
  switch (type) {
    case 'NEW_REQUEST':
      return 'New Ride Request';
    case 'REQUEST_ACCEPTED':
      return 'Ride Confirmed';
    case 'REQUEST_REJECTED':
      return 'Request Declined';
    case 'JOURNEY_CANCELLED':
      return 'Ride Cancelled';
    case 'JOURNEY_UPDATED':
      return 'Ride Updated';
    case 'VERIFICATION_UPDATE':
      return 'Verification Update';
  }
}

export function formatReportCategory(category: ReportCategory): string {
  switch (category) {
    case 'SAFETY':
      return 'Safety Concern';
    case 'COMMERCIAL_SOLICITATION':
      return 'Extra Fare Requested';
    case 'NO_SHOW':
      return 'Rider/Passenger No-Show';
    case 'HARASSMENT':
      return 'Harassment';
    case 'OTHER':
      return 'Other Issue';
  }
}

export function formatReportStatus(status: ReportStatus): string {
  switch (status) {
    case 'OPEN':
      return 'Open';
    case 'UNDER_REVIEW':
      return 'Under Review';
    case 'RESOLVED':
      return 'Resolved';
    case 'DISMISSED':
      return 'Closed';
  }
}

export function formatRoundedRupees(amountInr: number): string {
  const safe = Number.isFinite(amountInr) ? Math.max(0, Math.round(amountInr)) : 0;
  return `₹${safe}`;
}

export function formatFuelContribution(amountInr: number): string {
  return `Estimated fuel contribution: ${formatRoundedRupees(amountInr)}`;
}

export function formatMatchQuality(score: number): string {
  if (score >= 85) return 'Great route match';
  if (score >= 65) return 'Good route match';
  return 'Along your route';
}

export function formatMatchHighlights(
  match: Pick<RouteMatchResult, 'overlapPercentage' | 'detourKm' | 'timeDifferenceMinutes' | 'journey'>
): string[] {
  const highlights: string[] = [
    match.overlapPercentage >= 70
      ? 'Follows most of your route'
      : 'Heads in the same direction',
    match.detourKm <= 1.5
      ? 'Pickup and drop are right along the way'
      : 'Includes a short pickup or drop adjustment',
    match.timeDifferenceMinutes <= 15
      ? 'Leaves close to your preferred time'
      : 'Leaves on the same day near your schedule',
  ];
  if (match.journey.riderVerified) {
    highlights.push('Verified rider profile');
  }
  return highlights;
}

export function formatMismatchReason(reason?: string): string {
  if (!reason) return 'Not a close fit for your selected route and time.';
  const lower = reason.toLowerCase();
  if (lower.includes('completed')) return 'This ride has already finished.';
  if (lower.includes('cancelled')) return 'This ride was cancelled.';
  if (lower.includes('seat')) return 'All seats on this ride are already taken.';
  if (lower.includes('pickup')) return 'Pickup point is a little too far from this rider’s route.';
  if (lower.includes('drop')) return 'Drop-off point is a little too far from this rider’s route.';
  if (lower.includes('reverse') || lower.includes('direction')) {
    return 'This rider is travelling in a different direction.';
  }
  if (lower.includes('time') || lower.includes('departure') || lower.includes('date')) {
    return 'Leaves outside your preferred travel schedule.';
  }
  if (lower.includes('overlap')) return 'Only a small part of the route overlaps with yours.';
  if (lower.includes('detour')) return 'Would require too much extra travel for the rider.';
  if (lower.includes('vehicle')) return 'Does not match your selected vehicle type.';
  return 'Not a close fit for your selected route and time.';
}
