import React, { useState } from 'react';
import { Check, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import {
  formatDocumentType,
  formatJourneyStatus,
  formatReportCategory,
  formatReportStatus,
  formatVehicleType,
  formatVerificationRecordStatus,
} from '../shared/labels';

export function AdminDashboardPage() {
  const { isAdmin } = useAuth();
  const {
    users,
    journeys,
    verifications,
    reports,
    settings,
    reviewVerification,
    updateReportStatus,
    updateAppSettings,
  } = useData();

  const [tab, setTab] = useState<'kyc' | 'reports' | 'journeys' | 'compliance'>('kyc');
  const [adminNote, setAdminNote] = useState('');

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-red-600" />
        <h2 className="mt-3 font-display text-lg font-bold text-slate-900">
          Administrator Access Required
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          This safety & admin console is restricted to verified administrators or the Sample Admin role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Admin Analytics KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Registered Commuters</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900">
            {users.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Active & Completed Rides</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-slate-900">
            {journeys.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Pending ID Checks</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-amber-700">
            {verifications.filter((v) => v.status === 'PENDING').length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold text-slate-500">Open Safety Reports</p>
          <p className="tabular-nums mt-2 font-display text-2xl font-bold text-red-600">
            {reports.filter((r) => r.status === 'OPEN' || r.status === 'UNDER_REVIEW').length}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
        {[
          { key: 'kyc' as const, label: 'ID & Document Checks' },
          { key: 'reports' as const, label: 'Safety Reports' },
          { key: 'journeys' as const, label: 'Rides & Users' },
          { key: 'compliance' as const, label: 'Safety & Matching Rules' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === t.key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'kyc' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">
            ID & Vehicle Checks
          </h3>
          <div className="divide-y divide-slate-100">
            {verifications.map((rec) => (
              <div
                key={rec.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {rec.userName} · {formatDocumentType(rec.documentType)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-slate-600">
                    ID Ref: {rec.maskedReference} · Status:{' '}
                    <strong>{formatVerificationRecordStatus(rec.status)}</strong>
                  </p>
                </div>

                {rec.status === 'PENDING' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void reviewVerification(rec.id, 'REJECTED', adminNote || 'Needs clarity')
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void reviewVerification(rec.id, 'APPROVED', adminNote || 'Verified')
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'reports' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">
            Safety & Overcharging Reports
          </h3>
          <input
            type="text"
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            placeholder="Optional reviewer note for next status update..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="divide-y divide-slate-100">
            {reports.map((rep) => (
              <div key={rep.id} className="space-y-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-red-700">
                    {formatReportCategory(rep.category)} · {formatReportStatus(rep.status)}
                  </span>
                  <div className="flex gap-2">
                    {(['UNDER_REVIEW', 'RESOLVED', 'DISMISSED'] as const).map((nextStatus) => (
                      <button
                        key={nextStatus}
                        type="button"
                        onClick={() => void updateReportStatus(rep.id, nextStatus, adminNote)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Mark {formatReportStatus(nextStatus)}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-800">{rep.description}</p>
                {rep.adminNotes && (
                  <p className="text-xs text-slate-500">Reviewer note: {rep.adminNotes}</p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'journeys' && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              All Posted Rides
            </h3>
            <div className="mt-3 divide-y divide-slate-100">
              {journeys.map((j) => (
                <div key={j.id} className="flex flex-wrap justify-between gap-2 py-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">
                      {j.originName} → {j.destinationName} ({j.city})
                    </p>
                    <p className="text-slate-500">
                      {j.riderName} · {formatVehicleType(j.vehicleType)} · {j.departureDate}{' '}
                      {j.departureTime}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{formatJourneyStatus(j.status)}</p>
                    <p className="text-slate-500">{j.isDemo ? 'Sample' : 'Real Ride'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === 'compliance' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            Ride Matching & Safety Rules
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-sm">
              <span>
                <strong className="block text-slate-900">Allow Sample Practice Rides</strong>
                <span className="text-xs text-slate-500">
                  Shows clearly labelled practice routes for trying out the app.
                </span>
              </span>
              <input
                type="checkbox"
                checked={settings.demoModeEnabled}
                onChange={(e) =>
                  void updateAppSettings({
                    ...settings,
                    demoModeEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4 text-sm">
              <span>
                <strong className="block text-slate-900">Allow Real Commute Trips</strong>
                <span className="text-xs text-slate-500">
                  Keep off until local carpool rules are cleared.
                </span>
              </span>
              <input
                type="checkbox"
                checked={settings.liveRidesGloballyEnabled}
                onChange={(e) =>
                  void updateAppSettings({
                    ...settings,
                    liveRidesGloballyEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <label className="block rounded-xl border border-slate-200 p-4 text-xs font-semibold text-slate-700">
              Max Extra Pickup/Drop Distance (km)
              <input
                type="number"
                step="0.5"
                min={1}
                max={20}
                value={settings.maxDetourKm}
                onChange={(e) =>
                  void updateAppSettings({
                    ...settings,
                    maxDetourKm: Number(e.target.value) || 6,
                  })
                }
                className="tabular-nums mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <label className="block rounded-xl border border-slate-200 p-4 text-xs font-semibold text-slate-700">
              Minimum Same-Route Match (%)
              <input
                type="number"
                min={10}
                max={90}
                value={settings.minOverlapPercent}
                onChange={(e) =>
                  void updateAppSettings({
                    ...settings,
                    minOverlapPercent: Number(e.target.value) || 25,
                  })
                }
                className="tabular-nums mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>
          </div>
        </section>
      )}
    </div>
  );
}
