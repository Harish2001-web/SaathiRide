import React, { useState } from 'react';
import { Flag, X } from 'lucide-react';
import { useData } from '../../context/DataContext';
import type { ReportCategory } from '../../shared/types';

interface ReportModalProps {
  open: boolean;
  onClose: () => void;
  targetUserId?: string;
  targetJourneyId?: string;
  targetLabel?: string;
}

const CATEGORIES: Array<{ value: ReportCategory; label: string }> = [
  { value: 'COMMERCIAL_SOLICITATION', label: 'Commercial Fare / Profit Demand' },
  { value: 'SAFETY', label: 'Unsafe Driving or Helmet Violation' },
  { value: 'NO_SHOW', label: 'No-Show or Last-Minute Abandonment' },
  { value: 'HARASSMENT', label: 'Misconduct or Harassment' },
  { value: 'OTHER', label: 'Other Compliance Issue' },
];

export function ReportModal({
  open,
  onClose,
  targetUserId,
  targetJourneyId,
  targetLabel,
}: ReportModalProps) {
  const { submitReport } = useData();
  const [category, setCategory] = useState<ReportCategory>('COMMERCIAL_SOLICITATION');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 10) {
      setError('Please describe the incident in at least 10 characters.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitReport({
        category,
        description,
        targetUserId,
        targetJourneyId,
      });
      setSubmitted(true);
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Flag className="h-5 w-5" />
            </div>
            <div>
              <h2 id="report-modal-title" className="font-display text-lg font-bold text-slate-900">
                Report Safety or Compliance Issue
              </h2>
              {targetLabel && <p className="text-xs text-slate-500">{targetLabel}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              onClose();
            }}
            aria-label="Close report dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="mt-5 space-y-4">
            <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
              Your report has been logged for administrator compliance review. Thank you for keeping SaathiRide strictly non-commercial and safe.
            </p>
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                onClose();
              }}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="report-category"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Issue Category
              </label>
              <select
                id="report-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-desc"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Details
              </label>
              <textarea
                id="report-desc"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {error && <p className="text-xs font-medium text-red-600">{error}</p>}

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
