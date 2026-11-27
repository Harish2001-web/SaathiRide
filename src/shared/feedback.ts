import type { Journey, Review, RideRequest } from './types.ts';

export interface FeedbackTarget {
  journeyId: string;
  targetUserId: string;
  targetName: string;
  routeLabel: string;
  departureLabel: string;
  role: 'RIDER' | 'PASSENGER';
}

export const MAX_FEEDBACK_COMMENT_LENGTH = 240;

const RATING_LABELS: Record<number, string> = {
  1: 'Needs improvement',
  2: 'Fair',
  3: 'Okay',
  4: 'Good ride',
  5: 'Great ride!',
};

export function getRatingLabel(rating: number): string {
  return RATING_LABELS[rating] ?? 'Great ride!';
}

export function validateFeedbackSubmission(params: {
  rating: number;
  comment: string;
}): { valid: boolean; error?: string; trimmedComment: string } {
  const { rating, comment } = params;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, error: 'Please choose a rating between 1 and 5 stars.', trimmedComment: '' };
  }
  const trimmedComment = comment.trim();
  if (trimmedComment.length > MAX_FEEDBACK_COMMENT_LENGTH) {
    return {
      valid: false,
      error: `Please keep your comment under ${MAX_FEEDBACK_COMMENT_LENGTH} characters.`,
      trimmedComment,
    };
  }
  return { valid: true, trimmedComment };
}

export function resolveFeedbackTarget(params: {
  journey: Journey;
  currentUserId: string;
  requests: RideRequest[];
  reviews: Review[];
}): { canReview: boolean; alreadyReviewed: boolean; existingReview?: Review; target: FeedbackTarget | null } {
  const { journey, currentUserId, requests, reviews } = params;
  const existingReview = reviews.find(
    (rev) => rev.journeyId === journey.id && rev.reviewerId === currentUserId
  );
  const alreadyReviewed = Boolean(existingReview);

  if (journey.status !== 'COMPLETED') {
    return { canReview: false, alreadyReviewed, existingReview, target: null };
  }

  const routeLabel = `${journey.originName} → ${journey.destinationName}`;
  const departureLabel = `${journey.city} · ${journey.departureDate} at ${journey.departureTime}`;
  const isRider = journey.riderId === currentUserId;

  if (!isRider) {
    return {
      canReview: !alreadyReviewed,
      alreadyReviewed,
      existingReview,
      target: {
        journeyId: journey.id,
        targetUserId: journey.riderId,
        targetName: journey.riderName,
        routeLabel,
        departureLabel,
        role: 'PASSENGER',
      },
    };
  }

  const matchedPassengerReq = requests.find(
    (r) =>
      r.journeyId === journey.id &&
      (r.status === 'ACCEPTED' || r.status === 'COMPLETED') &&
      r.passengerId !== currentUserId
  );

  if (matchedPassengerReq) {
    return {
      canReview: !alreadyReviewed,
      alreadyReviewed,
      existingReview,
      target: {
        journeyId: journey.id,
        targetUserId: matchedPassengerReq.passengerId,
        targetName: matchedPassengerReq.passengerName,
        routeLabel,
        departureLabel,
        role: 'RIDER',
      },
    };
  }

  if (journey.isDemo) {
    return {
      canReview: !alreadyReviewed,
      alreadyReviewed,
      existingReview,
      target: {
        journeyId: journey.id,
        targetUserId: 'demo-passenger-1',
        targetName: 'Co-Commuter',
        routeLabel,
        departureLabel,
        role: 'RIDER',
      },
    };
  }

  return { canReview: false, alreadyReviewed, existingReview, target: null };
}
