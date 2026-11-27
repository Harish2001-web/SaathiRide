import React, { useEffect, useState } from 'react';
import { TravelAssistantDrawer } from './components/ai/TravelAssistantDrawer';
import { AppShell } from './components/layout/AppShell';
import { Navbar, type AppPage } from './components/layout/Navbar';
import { SosModal } from './components/safety/SosModal';
import { DEFAULT_MAPPING_CONFIG, type MappingClientConfig } from './config/maps';
import { useAuth } from './context/AuthContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DashboardPage } from './pages/DashboardPage';
import { FindJourneyPage } from './pages/FindJourneyPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MyJourneysPage } from './pages/MyJourneysPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProfileVerificationPage } from './pages/ProfileVerificationPage';
import { PublishJourneyPage } from './pages/PublishJourneyPage';
import { RegisterPage } from './pages/RegisterPage';
import { RideDetailsPage } from './pages/RideDetailsPage';
import { RideRequestsPage } from './pages/RideRequestsPage';
import { SharedTripViewPage } from './pages/SharedTripViewPage';
import { parseShareTripFromSearch } from './shared/shareTrip';
import type { PlacePoint, RouteMatchResult } from './shared/types';

const PAGE_TITLES: Record<AppPage, string> = {
  landing: 'SaathiRide',
  register: 'Create Account',
  login: 'Sign In',
  dashboard: 'Home Dashboard',
  publish: 'Offer a Ride',
  find: 'Find a Ride',
  'ride-details': 'Ride & Fuel Split Details',
  requests: 'Ride Requests',
  'my-journeys': 'My Rides',
  profile: 'Profile & Verification',
  notifications: 'Notifications',
  admin: 'Safety & Admin Console',
};

const VALID_PAGES: AppPage[] = [
  'landing',
  'register',
  'login',
  'dashboard',
  'publish',
  'find',
  'ride-details',
  'requests',
  'my-journeys',
  'profile',
  'notifications',
  'admin',
];

function getInitialPage(): AppPage {
  const params = new URLSearchParams(window.location.search);
  const p = params.get('page') as AppPage | null;
  if (p && VALID_PAGES.includes(p)) return p;
  if (params.get('autostart') === '1') return 'find';
  return 'landing';
}

function getInitialJourneyId(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('journeyId');
}

export default function App() {
  const { currentUser, authReady, enterDemoMode } = useAuth();
  const [page, setPage] = useState<AppPage>(getInitialPage);
  const [selectedJourneyId, setSelectedJourneyId] = useState<string | null>(getInitialJourneyId);
  const [sharedTripViewDismissed, setSharedTripViewDismissed] = useState(false);
  const [selectedMatch, setSelectedMatch] = useState<RouteMatchResult | null>(null);
  const [searchPickup, setSearchPickup] = useState<PlacePoint | null>(null);
  const [searchDropoff, setSearchDropoff] = useState<PlacePoint | null>(null);
  const [mapConfig, setMapConfig] = useState<MappingClientConfig>(DEFAULT_MAPPING_CONFIG);
  const [sosOpen, setSosOpen] = useState(false);
  const [sosRouteLabel, setSosRouteLabel] = useState<string | undefined>(undefined);
  const [assistantOpen, setAssistantOpen] = useState(false);

  // Load configurable open-source mapping endpoints on mount
  useEffect(() => {
    fetch('/api/maps/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Partial<MappingClientConfig> | null) => {
        if (data?.tileUrlTemplate) {
          setMapConfig((prev) => ({ ...prev, ...data }));
        }
      })
      .catch(() => {
        // Default open-source OSM/OSRM/Nominatim config stays active
      });
  }, []);

  // Support ?autostart=1 for instant demo testing
  useEffect(() => {
    if (!authReady) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !currentUser) {
      enterDemoMode('demo-passenger-1');
    }
  }, [authReady, currentUser, enterDemoMode]);

  const navigate = (nextPage: AppPage, journeyId?: string) => {
    if (journeyId) setSelectedJourneyId(journeyId);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSos = (routeLabel?: string) => {
    setSosRouteLabel(routeLabel);
    setSosOpen(true);
  };

  const parsedShareTrip =
    typeof window !== 'undefined'
      ? parseShareTripFromSearch(window.location.search)
      : { isShareLink: false, isExpired: false, journeyId: null, routeLabel: null, city: null, departureLabel: null, etaLabel: null, riderName: null, vehicleLabel: null, expiresAtMs: null };

  const isPublicPage = page === 'landing' || page === 'login' || page === 'register';
  const effectivePage: AppPage =
    !isPublicPage && authReady && !currentUser ? 'login' : page;

  const renderContent = () => {
    if (
      parsedShareTrip.isShareLink &&
      !sharedTripViewDismissed &&
      authReady &&
      !currentUser
    ) {
      return (
        <SharedTripViewPage
          sharedTrip={parsedShareTrip}
          onOpenApp={() => {
            setSharedTripViewDismissed(true);
            if (window.history.replaceState) {
              window.history.replaceState({}, '', '/');
            }
            navigate('landing');
          }}
        />
      );
    }

    if (effectivePage === 'landing') {
      return (
        <>
          <Navbar
            currentPage={effectivePage}
            isAuthenticated={Boolean(currentUser)}
            onNavigate={(p) => navigate(p)}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
          <LandingPage
            onNavigate={(p) => navigate(p)}
            onStartDemoPassenger={() => {
              enterDemoMode('demo-passenger-1');
              navigate('find');
            }}
            onStartDemoRider={() => {
              enterDemoMode('demo-rider-1');
              navigate('dashboard');
            }}
            onOpenAssistant={() => setAssistantOpen(true)}
          />
        </>
      );
    }

    if (effectivePage === 'register') {
      return <RegisterPage onNavigate={(p) => navigate(p)} />;
    }

    if (effectivePage === 'login') {
      return <LoginPage onNavigate={(p) => navigate(p)} />;
    }

    return (
      <AppShell
        currentPage={effectivePage}
        pageTitle={PAGE_TITLES[effectivePage]}
        onNavigate={(p) => navigate(p)}
        onOpenSos={() => openSos()}
        onOpenAssistant={() => setAssistantOpen(true)}
      >
        {effectivePage === 'dashboard' && <DashboardPage onNavigate={navigate} />}
        {effectivePage === 'publish' && (
          <PublishJourneyPage
            mapConfig={mapConfig}
            onNavigate={navigate}
          />
        )}
        {effectivePage === 'find' && (
          <FindJourneyPage
            mapConfig={mapConfig}
            onNavigate={navigate}
            onSelectMatch={(match, pickup, dropoff) => {
              setSelectedMatch(match);
              setSelectedJourneyId(match.journey.id);
              setSearchPickup(pickup ?? null);
              setSearchDropoff(dropoff ?? null);
            }}
          />
        )}
        {effectivePage === 'ride-details' && (
          <RideDetailsPage
            journeyId={selectedJourneyId}
            selectedMatch={selectedMatch}
            searchPickup={searchPickup}
            searchDropoff={searchDropoff}
            mapConfig={mapConfig}
            onNavigate={navigate}
            onOpenSos={openSos}
          />
        )}
        {effectivePage === 'requests' && <RideRequestsPage onNavigate={navigate} />}
        {effectivePage === 'my-journeys' && (
          <MyJourneysPage
            mapConfig={mapConfig}
            onNavigate={navigate}
            onOpenSos={openSos}
          />
        )}
        {effectivePage === 'profile' && <ProfileVerificationPage />}
        {effectivePage === 'notifications' && <NotificationsPage onNavigate={navigate} />}
        {effectivePage === 'admin' && <AdminDashboardPage />}
      </AppShell>
    );
  };

  return (
    <>
      {renderContent()}

      <SosModal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        activeRouteLabel={sosRouteLabel}
      />

      <TravelAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        city={currentUser?.preferredCity ?? 'Hyderabad'}
      />
    </>
  );
}
