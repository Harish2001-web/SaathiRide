import React, { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import {
  getRatingLabel,
  MAX_FEEDBACK_COMMENT_LENGTH,
  validateFeedbackSubmission,
  type FeedbackTarget,
} from '../../shared/feedback';

interface PostRideFeedbackModalProps {
  open: boolean;
  target: FeedbackTarget | null;
  onClose: () => void;
  onSubmit: (data: { rating: number; comment: string }) => Promise<void>;
}

export function PostRideFeedbackModal({
  open,
  target,
  onClose,
  onSubmit,
}: PostRideFeedbackModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setRating(5);
      setComment('');
      setModalError(null);
      setSubmitting(false);
    }
  }, [open, target?.journeyId]);

  if (!open || !target) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const check = validateFeedbackSubmission({ rating, comment });
    if (!check.valid) {
      setModalError(check.error ?? 'Please check your feedback.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({ rating, comment: check.trimmedComment });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to submit feedback right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-ride-feedback-title"
    >
      <form
        onSubmit={(e) => void handleFormSubmit(e)}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Ride Completed
            </p>
            <h2
              id="post-ride-feedback-title"
              className="mt-1 font-display text-lg font-bold text-slate-900"
            >
              Rate your ride with {target.targetName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close feedback modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <p className="font-semibold text-slate-900">{target.routeLabel}</p>
          <p className="mt-0.5 text-slate-500">{target.departureLabel}</p>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Star Rating</span>
            <span className="text-xs font-semibold text-amber-700">{getRatingLabel(rating)}</span>
          </div>
          <div
            className="mt-2 flex items-center gap-2"
            role="group"
            aria-label="Choose star rating"
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const selected = rating >= star;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  aria-pressed={rating === star}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl border py-2.5 text-sm font-bold transition-colors ${
                    selected
                      ? 'border-amber-400 bg-amber-50 text-amber-700'
                      : 'border-slate-200 bg-white text-slate-400 hover:border-slate-300'
                  }`}
                >
                  <Star
                    className={`h-4 w-4 ${selected ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`}
                  />
                  <span>{star}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="post-ride-comment" className="text-xs font-semibold text-slate-700">
              Short Comment (Optional)
            </label>
            <span className="tabular-nums text-[11px] text-slate-400">
              {comment.length}/{MAX_FEEDBACK_COMMENT_LENGTH}
            </span>
          </div>
          <textarea
            id="post-ride-comment"
            rows={3}
            maxLength={MAX_FEEDBACK_COMMENT_LENGTH}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share how the ride went (punctuality, safety, smooth fuel split)..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
          />
        </div>

        {modalError && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {modalError}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Maybe Later
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </div>
      </form>
    </div>
  );
}
