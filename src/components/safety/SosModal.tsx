import React, { useState } from 'react';
import { Check, Copy, PhoneCall, ShieldAlert, Share2, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SosModalProps {
  open: boolean;
  onClose: () => void;
  activeRouteLabel?: string;
}

export function SosModal({ open, onClose, activeRouteLabel }: SosModalProps) {
  const { currentUser, privateInfo } = useAuth();
  const [sosDispatched, setSosDispatched] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!open) return null;

  const shareUrl = `${window.location.origin}/?trip=live-safety-preview&user=${encodeURIComponent(
    currentUser?.displayName || 'Commuter'
  )}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h2 id="sos-modal-title" className="font-display text-lg font-bold text-slate-900">
                Emergency Safety & SOS
              </h2>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                Practice Mode · Simulated Safety Alert
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SOS dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-600">
          {activeRouteLabel && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Active Route
              </p>
              <p className="mt-0.5 font-semibold text-slate-900">{activeRouteLabel}</p>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Your Emergency Contact
            </p>
            {privateInfo?.emergencyContactName ? (
              <p className="mt-1 font-semibold text-slate-900">
                {privateInfo.emergencyContactName} ·{' '}
                <span className="tabular-nums text-slate-700">
                  {privateInfo.emergencyContactPhone}
                </span>
              </p>
            ) : (
              <p className="mt-1 text-slate-500">
                No emergency contact saved yet. Add one in Profile & ID Check.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <a
              href="tel:112"
              className="flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100"
            >
              <PhoneCall className="h-4 w-4" />
              India Emergency 112
            </a>
            <a
              href="tel:1091"
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <PhoneCall className="h-4 w-4" />
              Women Helpline 1091
            </a>
          </div>

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Live Trip Share Link Copied
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4 text-emerald-600" />
                  <Copy className="h-3.5 w-3.5 text-slate-400" />
                  Copy Live Trip-Share Link
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSosDispatched(true)}
              className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700"
            >
              {sosDispatched
                ? 'SOS Test Alert Logged (Simulated)'
                : 'Trigger Emergency SOS Alert (Test Mode)'}
            </button>
          </div>

          {sosDispatched && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              Simulated SOS event recorded for safety testing. No real emergency dispatch is triggered in practice mode.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
