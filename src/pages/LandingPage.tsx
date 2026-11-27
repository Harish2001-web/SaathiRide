import React, { useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { BRAND_CONFIG } from '../config/brand';
import { CITY_COMPLIANCE_RULES, SUPPORTED_CITIES } from '../shared/cities';
import { calculateFuelExpense } from '../shared/pricing';
import type { AppPage } from '../components/layout/Navbar';

interface LandingPageProps {
  onNavigate: (page: AppPage) => void;
  onStartDemoRider: () => void;
  onStartDemoPassenger: () => void;
  onOpenAssistant: () => void;
}

export function LandingPage({
  onNavigate,
  onStartDemoRider,
  onStartDemoPassenger,
  onOpenAssistant,
}: LandingPageProps) {
  const [simDistance, setSimDistance] = useState(20);
  const [simMileage, setSimMileage] = useState(40);
  const [simPetrol, setSimPetrol] = useState(107.41);
  const [simPeople, setSimPeople] = useState(2);

  const simBreakdown = calculateFuelExpense({
    totalJourneyDistanceKm: Math.max(1, simDistance),
    sharedDistanceKm: Math.max(1, simDistance),
    detourDistanceKm: 0,
    mileageKmPerLitre: Math.max(5, simMileage),
    petrolPricePerLitre: Math.max(50, simPetrol),
    participantCount: Math.max(2, simPeople),
  });

  return (
    <div className="bg-white text-slate-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Non-Commercial Peer-to-Peer Mobility · India
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Share your existing commute. Split the fuel, not a fare.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              SaathiRide connects daily commuters already travelling along the same Indian metro corridor. Zero surge pricing, zero platform commission, and transparent formula-based fuel sharing.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onStartDemoPassenger}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Compass className="h-4 w-4" />
                Explore Demo Workspace
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:border-slate-500 hover:bg-slate-800"
              >
                Create Account
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onStartDemoRider}
                className="text-sm font-semibold text-emerald-300 underline-offset-4 hover:underline"
              >
                Try as Demo Rider
              </button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-800 pt-6 sm:max-w-lg">
              <div>
                <p className="tabular-nums font-display text-2xl font-bold text-white">₹0</p>
                <p className="mt-1 text-xs text-slate-400">Commercial fare markup</p>
              </div>
              <div>
                <p className="tabular-nums font-display text-2xl font-bold text-emerald-400">
                  5 Metros
                </p>
                <p className="mt-1 text-xs text-slate-400">HYD · BLR · CHN · MUM · DEL</p>
              </div>
              <div>
                <p className="tabular-nums font-display text-2xl font-bold text-white">
                  100%
                </p>
                <p className="mt-1 text-xs text-slate-400">Auditable fuel math</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
              <img
                src={BRAND_CONFIG.demoImages.hero}
                alt="Commuter sharing an existing morning ride across an Indian metro corridor"
                className="aspect-video w-full object-cover"
              />
              <div className="space-y-3 p-5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold uppercase tracking-wider text-emerald-400">
                    Example · Uppal to Gachibowli
                  </span>
                  <span className="tabular-nums">20 km · Motorcycle</span>
                </div>
                <p className="text-sm text-slate-200">
                  Rider already commutes 20 km at ₹100 total petrol cost. A co-commuter joins along the same corridor and shares half the eligible fuel expense.
                </p>
                <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs">
                  <span className="text-slate-400">Passenger Share</span>
                  <span className="tabular-nums font-mono text-base font-bold text-emerald-400">
                    ₹50.00
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            How SaathiRide Works
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
            Built around real pre-existing journeys, never on-demand taxi dispatch.
          </h2>
        </div>

        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {[
            {
              step: '01',
              title: 'Publish an Existing Commute',
              body: 'Riders travelling from home to office post their genuine departure time, route corridor, vehicle mileage, and spare seat.',
            },
            {
              step: '02',
              title: 'Same-Route Matching',
              body: 'Our smart matcher checks pickup and drop proximity along the rider’s route, shared distance %, and extra distance—explaining every match.',
            },
            {
              step: '03',
              title: 'Transparent Fuel Recovery',
              body: 'Fuel cost is computed purely from distance, mileage, and state petrol price. Riders reduce personal fuel burn; passengers pay zero commercial markup.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
              <span className="tabular-nums font-mono text-sm font-bold text-emerald-700">
                {item.step}
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Fuel Calculator Example */}
      <section
        id="fuel-example"
        className="border-y border-slate-200 bg-slate-50 py-16"
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-700">
              <Calculator className="h-4 w-4" />
              Live Fuel-Split Formula
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
              Audit every rupee before you request.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Adjust trip distance, vehicle mileage, city petrol rate, and co-commuter count to verify how SaathiRide caps cost sharing strictly at eligible fuel recovery.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSimDistance(20);
                  setSimMileage(20);
                  setSimPetrol(100);
                  setSimPeople(2);
                }}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Load ₹100 Example
              </button>
              <button
                type="button"
                onClick={onOpenAssistant}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Sparkles className="h-4 w-4 text-emerald-600" />
                Ask AI Guide about the Formula
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Shared Route Distance (km)
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={simDistance}
                  onChange={(e) => setSimDistance(Number(e.target.value) || 1)}
                  className="tabular-nums mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Vehicle Mileage (km/L)
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={simMileage}
                  onChange={(e) => setSimMileage(Number(e.target.value) || 10)}
                  className="tabular-nums mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                City Petrol Price (₹/L)
                <input
                  type="number"
                  step="0.01"
                  min={60}
                  max={150}
                  value={simPetrol}
                  onChange={(e) => setSimPetrol(Number(e.target.value) || 100)}
                  className="tabular-nums mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Total People Sharing (Rider + Passengers)
                <select
                  value={simPeople}
                  onChange={(e) => setSimPeople(Number(e.target.value))}
                  className="tabular-nums mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value={2}>2 People (1 Rider + 1 Passenger)</option>
                  <option value={3}>3 People (1 Rider + 2 Passengers)</option>
                  <option value={4}>4 People (1 Rider + 3 Passengers)</option>
                </select>
              </label>
            </div>

            <div className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-200 pt-5">
              <div>
                <p className="text-xs text-slate-500">Total Fuel Cost</p>
                <p className="tabular-nums mt-1 font-display text-xl font-bold text-slate-900">
                  ₹{simBreakdown.totalJourneyFuelInr.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Each Passenger Share</p>
                <p className="tabular-nums mt-1 font-display text-xl font-bold text-emerald-700">
                  ₹{simBreakdown.passengerContributionInr.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Rider Net Savings</p>
                <p className="tabular-nums mt-1 font-display text-xl font-bold text-slate-900">
                  ₹{simBreakdown.riderSavingsInr.toFixed(2)}
                </p>
              </div>
            </div>
            <p className="mt-3 font-mono text-xs text-slate-500">
              {simBreakdown.formulaSummary} · Commercial Fee: ₹0.00
            </p>
          </div>
        </div>
      </section>

      {/* Rider vs Passenger & Compliance */}
      <section id="compliance" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src={BRAND_CONFIG.demoImages.riderCard}
              alt="Verified commuter with helmet sharing route in Hyderabad"
              className="aspect-4/3 w-full rounded-2xl object-cover shadow-md"
            />
          </div>
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              Trust, Safety & Indian Regulatory Guardrails
            </div>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Designed for Indian state transport compliance from day one.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Private white-board vehicles cannot operate commercial taxi services. SaathiRide separates clearly labelled <strong>Demo Mode</strong> route simulations from <strong>Live Journeys</strong>, which remain gated until identity, driving licence, RC, and insurance verification pass and regional state transport rules permit sharing.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              {SUPPORTED_CITIES.map((city) => {
                const rule = CITY_COMPLIANCE_RULES[city];
                return (
                  <div key={city} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-900">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-600" />
                        {city} ({rule.state})
                      </span>
                      <span className="tabular-nums text-emerald-700">
                        ₹{rule.petrolPriceInr}/L
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">
                      Carpooling: {rule.carpoolingPermitted ? 'Allowed (Non-profit)' : 'Restricted'} ·
                      2W Live: {rule.twoWheelerSharingPermitted ? 'Allowed' : 'Demo / Gated'}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-4 pt-2 text-xs font-medium text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> ID & Document Checks
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Emergency SOS & Contact
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Anti-Commercial Reporting
              </span>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} {BRAND_CONFIG.name} · Non-Commercial Peer-to-Peer Fuel Sharing Platform
          </p>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => onNavigate('login')} className="hover:text-slate-900">
              Login
            </button>
            <button type="button" onClick={() => onNavigate('register')} className="hover:text-slate-900">
              Register
            </button>
            <button type="button" onClick={onStartDemoPassenger} className="hover:text-slate-900">
              Demo Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
