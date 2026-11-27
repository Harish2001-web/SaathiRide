import React, { useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, Star } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { SUPPORTED_CITIES } from '../shared/cities';
import {
  formatDocumentType,
  formatVerificationRecordStatus,
  formatVerificationStatus,
} from '../shared/labels';
import type { CityName, DocumentType, RolePreference, VehicleType } from '../shared/types';

export function ProfileVerificationPage() {
  const { currentUser, privateInfo } = useAuth();
  const {
    vehicles,
    verifications,
    reviews,
    updateProfileFields,
    addVehicle,
    submitVerification,
  } = useData();

  const [displayName, setDisplayName] = useState(currentUser?.displayName ?? '');
  const [preferredCity, setPreferredCity] = useState<CityName>(
    currentUser?.preferredCity ?? 'Hyderabad'
  );
  const [rolePreference, setRolePreference] = useState<RolePreference>(
    currentUser?.rolePreference ?? 'BOTH'
  );
  const [mobileNumber, setMobileNumber] = useState(privateInfo?.mobileNumber ?? '');
  const [emergencyContactName, setEmergencyContactName] = useState(
    privateInfo?.emergencyContactName ?? ''
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    privateInfo?.emergencyContactPhone ?? ''
  );
  const [profileSaved, setProfileSaved] = useState(false);

  const [vehType, setVehType] = useState<VehicleType>('CAR');
  const [makeModel, setMakeModel] = useState('');
  const [regMasked, setRegMasked] = useState('');
  const [mileage, setMileage] = useState(18);
  const [seatCapacity, setSeatCapacity] = useState(2);

  const [docType, setDocType] = useState<DocumentType>('DRIVING_LICENCE');
  const [docRef, setDocRef] = useState('');
  const [docMsg, setDocMsg] = useState<string | null>(null);

  if (!currentUser) return null;

  const myVehicles = vehicles.filter((v) => v.ownerId === currentUser.uid);
  const myDocs = verifications.filter((v) => v.userId === currentUser.uid);
  const myReviews = reviews.filter((r) => r.targetUserId === currentUser.uid);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfileFields({
      displayName,
      preferredCity,
      rolePreference,
      mobileNumber,
      emergencyContactName,
      emergencyContactPhone,
    });
    setProfileSaved(true);
    window.setTimeout(() => setProfileSaved(false), 3000);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!makeModel.trim() || !regMasked.trim()) return;
    await addVehicle({
      vehicleType: vehType,
      makeModel: makeModel.trim(),
      registrationMasked: regMasked.trim(),
      mileageKmPerLitre: mileage,
      seatCapacity: vehType === 'TWO_WHEELER' ? 1 : seatCapacity,
    });
    setMakeModel('');
    setRegMasked('');
  };

  const handleSubmitDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docRef.trim()) return;
    await submitVerification(docType, docRef.trim());
    setDocRef('');
    setDocMsg('ID details submitted for review.');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        {/* Profile & Emergency Contact */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center gap-3.5">
            <img
              src={currentUser.photoUrl || BRAND_CONFIG.demoImages.riderAvatar}
              alt={currentUser.displayName}
              className="h-14 w-14 rounded-full object-cover ring-1 ring-slate-200"
            />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Personal & Safety Profile
              </h2>
              <p className="text-xs text-slate-500">
                Verification:{' '}
                <strong>{formatVerificationStatus(currentUser.verificationStatus)}</strong> ·
                Completed Trips:{' '}
                <span className="tabular-nums">{currentUser.completedJourneys}</span>
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Full Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Preferred City
              </label>
              <select
                value={preferredCity}
                onChange={(e) => setPreferredCity(e.target.value as CityName)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {SUPPORTED_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                How You Use SaathiRide
              </label>
              <select
                value={rolePreference}
                onChange={(e) => setRolePreference(e.target.value as RolePreference)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="BOTH">Both Rider & Passenger</option>
                <option value="RIDER">Primarily Rider</option>
                <option value="PASSENGER">Primarily Passenger</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Mobile Number
              </label>
              <input
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Emergency Contact Name
              </label>
              <input
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Family or trusted friend"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Emergency Contact Phone
              </label>
              <input
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="+91 ..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            {profileSaved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Profile saved
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              Save Profile
            </button>
          </div>
        </form>

        {/* Vehicles */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">My Vehicles</h3>
          <div className="mt-3 divide-y divide-slate-100">
            {myVehicles.length === 0 ? (
              <p className="py-2 text-xs text-slate-500">No vehicles added yet.</p>
            ) : (
              myVehicles.map((v) => (
                <div key={v.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{v.makeModel}</p>
                    <p className="text-xs text-slate-500">
                      {v.vehicleType === 'TWO_WHEELER' ? 'Two-Wheeler' : 'Car'} ·{' '}
                      {v.registrationMasked} · {v.mileageKmPerLitre} km/L · {v.seatCapacity} seat
                      {v.seatCapacity === 1 ? '' : 's'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">
                    {v.verified ? 'Verified' : 'Pending'}
                  </span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => void handleAddVehicle(e)}
            className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"
          >
            <select
              value={vehType}
              onChange={(e) => setVehType(e.target.value as VehicleType)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="CAR">Car</option>
              <option value="TWO_WHEELER">Two-Wheeler</option>
            </select>
            <input
              type="text"
              value={makeModel}
              onChange={(e) => setMakeModel(e.target.value)}
              placeholder="Make & Model (e.g. Honda Activa)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={regMasked}
              onChange={(e) => setRegMasked(e.target.value)}
              placeholder="Number plate (masked, e.g. TS09 •• 1234)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={5}
                max={90}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value) || 18)}
                placeholder="km/L"
                className="tabular-nums w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              {vehType === 'CAR' && (
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={seatCapacity}
                  onChange={(e) => setSeatCapacity(Number(e.target.value) || 2)}
                  className="tabular-nums w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
              )}
              <button
                type="submit"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Right: KYC Verification Checklist + Reviews */}
      <div className="space-y-6 lg:col-span-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            ID & Vehicle Check
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Enter only masked ID numbers (for example, last 4 digits) for safety checks—never upload full private documents.
          </p>

          <div className="mt-4 space-y-2 text-xs">
            {[
              { label: 'Phone Verified', ok: currentUser.phoneVerified },
              { label: 'Driving Licence', ok: currentUser.licenceVerified },
              { label: 'Vehicle RC', ok: currentUser.vehicleVerified },
              { label: 'Motor Insurance', ok: currentUser.insuranceVerified },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
              >
                <span className="font-medium text-slate-800">{item.label}</span>
                <span className={item.ok ? 'font-bold text-emerald-700' : 'text-slate-500'}>
                  {item.ok ? 'Verified' : 'Needed for Real Rides'}
                </span>
              </div>
            ))}
          </div>

          <form onSubmit={(e) => void handleSubmitDoc(e)} className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value as DocumentType)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="DRIVING_LICENCE">Driving Licence</option>
              <option value="VEHICLE_RC">Vehicle RC</option>
              <option value="INSURANCE">Third-Party / Comprehensive Insurance</option>
              <option value="PHONE">Phone Verification Code</option>
            </select>
            <input
              type="text"
              value={docRef}
              onChange={(e) => setDocRef(e.target.value)}
              placeholder="Masked ID number (e.g. TS09 2021•••••456)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              Submit for Verification
            </button>
            {docMsg && <p className="text-xs font-medium text-emerald-700">{docMsg}</p>}
          </form>

          {myDocs.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
              {myDocs.map((d) => (
                <div key={d.id} className="flex justify-between text-xs">
                  <span className="text-slate-700">
                    {formatDocumentType(d.documentType)} ({d.maskedReference})
                  </span>
                  <span className="font-semibold text-slate-900">
                    {formatVerificationRecordStatus(d.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">Reviews Received</h3>
          {myReviews.length === 0 ? (
            <p className="mt-2 text-xs text-slate-500">No reviews recorded yet.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {myReviews.map((rev) => (
                <div key={rev.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>{rev.reviewerName}</span>
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <Star className="h-3 w-3 fill-amber-500" /> {rev.rating}.0
                    </span>
                  </div>
                  {rev.comment && <p className="mt-1 text-slate-600">{rev.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
