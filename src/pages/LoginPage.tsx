import React, { useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { useAuth, type DemoAccountId } from '../context/AuthContext';
import { BrandLogoMark, type AppPage } from '../components/layout/Navbar';

interface LoginPageProps {
  onNavigate: (page: AppPage) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
  const { signInWithEmail, signInWithGoogle, sendPasswordReset, enterDemoMode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signInWithEmail(email, password);
      onNavigate('dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await sendPasswordReset(email);
      setResetSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const startDemo = (id: DemoAccountId, target: AppPage = 'dashboard') => {
    enterDemoMode(id);
    onNavigate(target);
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-lg space-y-6">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-2.5">
            <BrandLogoMark />
            <span className="font-display text-lg font-bold text-slate-900">
              Sign in to {BRAND_CONFIG.name}
            </span>
          </div>

          {!resetMode ? (
            <form onSubmit={(e) => void handleLogin(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-600"
                >
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-semibold uppercase tracking-wider text-slate-600"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setError(null);
                    }}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                />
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
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>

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
                Sign in with Google
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleReset(e)} className="mt-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <KeyRound className="h-4 w-4 text-emerald-600" />
                Password Recovery
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              />
              {resetSent && (
                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  Password reset link dispatched if an account exists for {email}.
                </p>
              )}
              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
              )}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setResetMode(false)}
                  className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700"
                >
                  Back to Login
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white"
                >
                  Send Reset Link
                </button>
              </div>
            </form>
          )}

          <p className="mt-5 text-center text-xs text-slate-600">
            New to {BRAND_CONFIG.name}?{' '}
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Create an account
            </button>
          </p>
        </div>

        {/* Demo Mode Role Switcher */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Demo Mode · Instant Role Preview
            </p>
            <span className="text-xs font-medium text-amber-800">Simulated Data</span>
          </div>
          <p className="mt-1 text-xs text-amber-800">
            Test complete rider, passenger, and compliance admin workflows without configuring credentials.
          </p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => startDemo('demo-passenger-1', 'find')}
              className="flex flex-col items-start rounded-xl border border-amber-300 bg-white p-3 text-left hover:border-emerald-500"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                Demo Passenger
              </span>
              <span className="mt-1 text-[11px] text-slate-500">Meera Nair · Hyderabad</span>
            </button>

            <button
              type="button"
              onClick={() => startDemo('demo-rider-1', 'dashboard')}
              className="flex flex-col items-start rounded-xl border border-amber-300 bg-white p-3 text-left hover:border-emerald-500"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                Demo Rider
              </span>
              <span className="mt-1 text-[11px] text-slate-500">Karthik Rao · CB350</span>
            </button>

            <button
              type="button"
              onClick={() => startDemo('demo-admin-1', 'admin')}
              className="flex flex-col items-start rounded-xl border border-amber-300 bg-white p-3 text-left hover:border-emerald-500"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Demo Admin
              </span>
              <span className="mt-1 text-[11px] text-slate-500">Compliance Review</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
