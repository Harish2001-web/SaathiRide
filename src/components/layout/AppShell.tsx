import React from 'react';
import {
  Bell,
  Compass,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PlusCircle,
  Route as RouteIcon,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { BRAND_CONFIG } from '../../config/brand';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { formatVerificationStatus } from '../../shared/labels';
import { BrandLogoMark, type AppPage } from './Navbar';

interface AppShellProps {
  currentPage: AppPage;
  pageTitle: string;
  onNavigate: (page: AppPage) => void;
  onOpenSos: () => void;
  onOpenAssistant: () => void;
  children: React.ReactNode;
}

export function AppShell({
  currentPage,
  pageTitle,
  onNavigate,
  onOpenSos,
  onOpenAssistant,
  children,
}: AppShellProps) {
  const { currentUser, isDemoSession, isAdmin, logout } = useAuth();
  const { notifications, requests } = useData();

  const unreadCount = notifications.filter(
    (n) => n.userId === currentUser?.uid && !n.read
  ).length;

  const pendingIncomingCount = requests.filter(
    (r) => r.riderId === currentUser?.uid && r.status === 'REQUESTED'
  ).length;

  const navItems: Array<{
    page: AppPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    counter?: number;
  }> = [
    { page: 'dashboard', label: 'Home', icon: LayoutDashboard },
    { page: 'find', label: 'Find a Ride', icon: Compass },
    { page: 'publish', label: 'Offer a Ride', icon: PlusCircle },
    {
      page: 'requests',
      label: 'Ride Requests',
      icon: MessageSquareText,
      counter: pendingIncomingCount,
    },
    { page: 'my-journeys', label: 'My Rides', icon: RouteIcon },
    {
      page: 'notifications',
      label: 'Notifications',
      icon: Bell,
      counter: unreadCount,
    },
    { page: 'profile', label: 'Profile & ID Check', icon: UserCheck },
  ];

  if (isAdmin) {
    navItems.push({ page: 'admin', label: 'Safety & Admin', icon: ShieldCheck });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="flex items-center gap-2.5 text-left"
            >
              <BrandLogoMark />
              <span className="font-display text-lg font-bold tracking-tight text-slate-900">
                {BRAND_CONFIG.name}
              </span>
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                currentPage === item.page ||
                (item.page === 'find' && currentPage === 'ride-details');
              return (
                <button
                  key={item.page}
                  type="button"
                  onClick={() => onNavigate(item.page)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-emerald-50 text-emerald-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.counter === 'number' && item.counter > 0 && (
                    <span className="tabular-nums text-xs font-bold text-emerald-700">
                      {item.counter}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-4">
            {currentUser && (
              <div className="mb-3 flex items-center gap-3">
                <img
                  src={currentUser.photoUrl || BRAND_CONFIG.demoImages.riderAvatar}
                  alt={currentUser.displayName}
                  className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {currentUser.displayName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {currentUser.preferredCity} · {formatVerificationStatus(currentUser.verificationStatus)}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                void logout().then(() => onNavigate('landing'));
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
            <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="lg:hidden"
                  aria-label="Go to Dashboard"
                >
                  <BrandLogoMark />
                </button>
                <div className="min-w-0">
                  <h1 className="truncate font-display text-lg font-bold text-slate-900 sm:text-xl">
                    {pageTitle}
                  </h1>
                  {isDemoSession && (
                    <p className="truncate text-xs font-medium text-amber-700">
                      Sample Mode · Practice rides shown (no real payments)
                    </p>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenAssistant}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
                >
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  <span className="hidden sm:inline">AI Guide</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSos}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 sm:text-sm"
                >
                  <ShieldAlert className="h-4 w-4" />
                  <span>SOS</span>
                </button>
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
        </div>
      </div>

      {/* Compact Mobile Bottom Nav */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex h-14 items-center justify-around border-t border-slate-200 bg-white lg:hidden"
        aria-label="Mobile navigation"
      >
        {[
          { page: 'dashboard' as AppPage, label: 'Home', icon: LayoutDashboard },
          { page: 'find' as AppPage, label: 'Find', icon: Compass },
          { page: 'publish' as AppPage, label: 'Publish', icon: PlusCircle },
          { page: 'requests' as AppPage, label: 'Requests', icon: MessageSquareText },
          { page: 'profile' as AppPage, label: 'Profile', icon: UserCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.page;
          return (
            <button
              key={item.page}
              type="button"
              onClick={() => onNavigate(item.page)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                active ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
