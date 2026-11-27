import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_CITIES } from '../shared/cities';
import type { CityName } from '../shared/types';
import { BrandLogoMark, type AppPage } from '../components/layout/Navbar';

interface RegisterPageProps {
  onNavigate: (page: AppPage) => void;
}

export function RegisterPage({ onNavigate }: RegisterPageProps) {
  const { registerWithEmail, signInWithGoogle } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [preferredCity, setPreferredCity] = useState<CityName>('Hyderabad');
  const [photoUrl, setPhotoUrl] = useState<string>(BRAND_CONFIG.demoImages.passengerAvatar);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (mobileNumber.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await registerWithEmail({
        fullName,
        email,
        mobileNumber,
        password,
        preferredCity,
        photoUrl,
      });
      onNavigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-lg">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark />
            <span className="font-display text-lg font-bold text-slate-900">
              Create your {BRAND_CONFIG.name} account
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Act as both a Rider (sharing existing rides) and a Passenger across Indian metros.
          </p>

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reg-name"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="reg-mobile"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Mobile Number
                </label>
                <input
                  id="reg-mobile"
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98480 12345"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-city"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Preferred City
                </label>
                <select
                  id="reg-city"
                  value={preferredCity}
                  onChange={(e) => setPreferredCity(e.target.value as CityName)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                >
                  {SUPPORTED_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Profile Photo Preset
              </span>
              <div className="flex items-center gap-3">
                {[
                  { label: 'Avatar A', url: BRAND_CONFIG.demoImages.passengerAvatar },
                  { label: 'Avatar B', url: BRAND_CONFIG.demoImages.riderAvatar },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setPhotoUrl(opt.url)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold ${
                      photoUrl === opt.url
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <img
                      src={opt.url}
                      alt={opt.label}
                      className="h-6 w-6 rounded-full object-cover"
                    />
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                New accounts start unverified. You can try sample rides right away or submit your Driving Licence, RC, or Insurance in Profile & ID Check.
              </span>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Creating account...' : 'Register Account'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>OR</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={() => {
              void signInWithGoogle()
                .then(() => onNavigate('dashboard'))
                .catch((err) =>
                  setError(err instanceof Error ? err.message : 'Google sign-in failed.')
                );
            }}
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Continue with Google
          </button>

          <p className="mt-5 text-center text-xs text-slate-600">
            Already registered?{' '}
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Sign in here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
