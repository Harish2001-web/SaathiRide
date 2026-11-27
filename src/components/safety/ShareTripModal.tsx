import React, { useEffect, useState } from 'react';
import { Check, Clock, Copy, Link2, MapPin, Share2, X } from 'lucide-react';
import type { ShareTripPayload } from '../../shared/shareTrip';

interface ShareTripModalProps {
  open: boolean;
  onClose: () => void;
  payload: ShareTripPayload;
}

export function ShareTripModal({ open, onClose, payload }: ShareTripModalProps) {
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (!open) {
      setCopiedSnippet(false);
      setCopiedLink(false);
    }
  }, [open]);

  if (!open) return null;

  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(payload.snippet);
      setCopiedSnippet(true);
      window.setTimeout(() => setCopiedSnippet(false), 2500);
    } catch {
      setCopiedSnippet(true);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(payload.deepLink);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(true);
    }
  };

  const handleNativeShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `SaathiRide Trip: ${payload.routeLabel}`,
        text: payload.snippet,
        url: payload.deepLink,
      });
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-trip-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="share-trip-title" className="font-display text-lg font-bold text-slate-900">
                Share Trip with Friends & Family
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Temporary link valid for {payload.expiresInHours} hours
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Trip dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Key Trip Summary */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <div>
                <p className="font-bold text-slate-900">{payload.routeLabel}</p>
                <p className="text-xs text-slate-600">
                  {payload.city} · {payload.riderName} ({payload.vehicleLabel})
                </p>
              </div>
            </div>
            <div className="mt-2.5 flex items-center gap-2 text-xs font-medium text-slate-700">
              <Clock className="h-3.5 w-3.5 text-emerald-700" />
              <span>
                Leaves {payload.departureDate} at {payload.departureTime} · Estimated arrival ~
                {payload.estimatedArrivalTime}
              </span>
            </div>
          </div>

          {/* Temporary Deep Link */}
          <div>
            <label
              htmlFor="share-trip-link"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Link2 className="h-3.5 w-3.5 text-emerald-600" />
              Temporary Deep Link
            </label>
            <div className="flex gap-2">
              <input
                id="share-trip-link"
                type="text"
                readOnly
                value={payload.deepLink}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Link Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Shareable Text Snippet */}
          <div>
            <label
              htmlFor="share-trip-snippet"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Shareable Message Snippet
            </label>
            <textarea
              id="share-trip-snippet"
              readOnly
              rows={5}
              value={payload.snippet}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            {canWebShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Share2 className="h-3.5 w-3.5 text-emerald-600" />
                Share via App
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopySnippet()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              {copiedSnippet ? (
                <>
                  <Check className="h-4 w-4" />
                  Message Copied!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy Message & Link
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
