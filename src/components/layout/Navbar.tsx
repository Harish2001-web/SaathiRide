import React from 'react';
import { BRAND_CONFIG } from '../../config/brand';

export type AppPage =
  | 'landing'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'publish'
  | 'find'
  | 'ride-details'
  | 'requests'
  | 'my-journeys'
  | 'profile'
  | 'notifications'
  | 'admin';

interface NavbarProps {
  currentPage: AppPage;
  isAuthenticated: boolean;
  onNavigate: (page: AppPage) => void;
  onOpenAssistant: () => void;
}

export function BrandLogoMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#059669" />
      <path
        d="M7 18.5C9.5 14 12.5 10.5 19.5 9.5M19.5 9.5L15.5 8M19.5 9.5L18 13.5"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="19.5" r="2.2" fill="#FFFFFF" />
      <circle cx="20.5" cy="19.5" r="2.2" fill="#A7F3D0" />
    </svg>
  );
}

export function Navbar({
  isAuthenticated,
  onNavigate,
  onOpenAssistant,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left"
        >
          <BrandLogoMark />
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            {BRAND_CONFIG.name}
          </span>
        </button>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary navigation">
          <a
            href="#how-it-works"
            className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            How It Works
          </a>
          <a
            href="#fuel-example"
            className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            Fuel Split Math
          </a>
          <a
            href="#compliance"
            className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
          >
            Compliance
          </a>
          <button
            type="button"
            onClick={onOpenAssistant}
            className="whitespace-nowrap text-sm font-medium text-slate-600 transition-colors hover:text-emerald-700"
          >
            FAQ Assistant
          </button>
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          {!isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="hidden whitespace-nowrap text-sm font-semibold text-slate-700 hover:text-slate-900 sm:inline-flex"
              >
                Log in
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                Get Started
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              Open Workspace
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
