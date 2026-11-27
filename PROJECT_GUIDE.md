# SaathiRide — Complete Project Guide

SaathiRide is a full-stack, peer-to-peer commute ride-sharing application built for Indian metropolitan cities (**Hyderabad**, **Bengaluru**, **Chennai**, **Mumbai**, and **Delhi**). It is designed strictly around **pre-existing journeys** and **transparent fuel-cost sharing**, rather than commercial taxi or bike-taxi dispatch.

---

## 1. Core Concept & Guardrails

- **Pre-Existing Trips Only**: Riders publish commutes they are already taking (`Origin → Destination`, departure date/time, vehicle mileage, and spare seats).
- **Non-Commercial Fuel Splitting**: Cost sharing is calculated from trip distance, vehicle mileage (`km/L`), city petrol rate (`₹/L`), and co-commuter count—with **₹0 app commission or commercial markup**.
- **Human-Readable Experience**: Passenger-facing search and ride-details views summarize fuel sharing clearly (for example, `Estimated fuel contribution: ₹23`) instead of exposing raw fuel litres or complex distance math.
- **Compliance & Sample Mode**: Includes an interactive **Sample Mode** (`DEMO_MODE=true`) for trying workflows immediately without real payments, while **Real Commute Trips** are gated behind identity/vehicle verification (`Phone`, `Driving Licence`, `Vehicle RC`, `Motor Insurance`) and city/state transport rules (`src/shared/cities.ts`).

---

## 2. Technology Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide icons, Motion
- **Mapping & Routing (Free / Open-Source)**:
  - `leaflet` + `react-leaflet` for interactive maps
  - OpenStreetMap raster tiles (`© OpenStreetMap contributors`)
  - OSRM (`router.project-osrm.org`) for road distance and route polyline calculation, with deterministic offline fallback
  - Nominatim (`nominatim.openstreetmap.org`) for rate-limited address search & geocoding
- **Backend**: Node.js, Express 4 (`server.ts` serving both API routes and Vite/static frontend on port `3000`)
- **Database & Authentication**: Firebase Authentication (Email/Password + Google) and Cloud Firestore (`firebase-blueprint.json`, `firestore.rules`)
- **AI Assistant**: Server-side `@google/genai` (`gemini-4-hydrogen`) powering the optional Travel & FAQ Assistant (`POST /api/ai/assistant`)
- **Testing & Quality**: Node's native test runner (`node:test`) executed via `tsx --test`, TypeScript (`tsc --noEmit`), and Playwright (`playwright-cli`)

---

## 3. Project Structure

```text
/
├── server.ts                        # Express app entry point (API + Vite middleware in dev / dist in prod)
├── server/
│   ├── data/demoSeed.ts             # Seeded sample users, vehicles, journeys, requests, reviews, reports
│   ├── middleware/security.ts       # RS256 Firebase ID token verification & sliding-window rate limiting
│   ├── routes/
│   │   ├── ai.ts                    # POST /api/ai/assistant (Gemini FAQ & travel helper)
│   │   ├── maps.ts                  # /api/maps/{config,search,route,geocode}
│   │   ├── matching.ts              # POST /api/matching/search
│   │   ├── pricing.ts               # POST /api/pricing/calculate
│   │   └── platform.ts              # Auth, users, vehicles, journeys, requests, reviews, admin endpoints
│   ├── services/
│   │   ├── mappingProvider.ts       # Configurable OSM/OSRM/Nominatim service with caching & rate spacing
│   │   └── mappingProvider.test.ts  # Unit tests for OSRM routing, fallback, and Nominatim rate limits
│   └── api.test.ts                  # REST API integration tests
├── src/
│   ├── App.tsx                      # Root router/state, ?autostart=1 & ?share=1 deep-link handling
│   ├── config/
│   │   ├── brand.ts                 # Brand copy & demo image paths
│   │   └── maps.ts                  # Client mapping provider configuration
│   ├── context/
│   │   ├── AuthContext.tsx          # Firebase Auth + Demo session management & serialized profile creation
│   │   └── DataContext.tsx          # Firestore real-time listeners + demo-mode state & transactions
│   ├── lib/firebase.ts              # Firebase SDK initialization & error helper
│   ├── shared/                      # Pure, framework-free domain logic & unit tests
│   │   ├── cities.ts                # Supported metros, curated stops, city petrol prices & rules
│   │   ├── pricing.ts               # Fuel expense-sharing formula & tests (pricing.test.ts)
│   │   ├── matching.ts              # Polyline projection, overlap %, detour, ranking & tests
│   │   ├── workflow.ts              # Publish eligibility, seat reservation & state machine tests
│   │   ├── shareTrip.ts             # Estimated arrival calculation, temporary deep links & snippets
│   │   ├── feedback.ts              # Post-ride feedback target resolution & validation
│   │   └── labels.ts                # Plain-language UI formatters (statuses, fuel estimates, highlights)
│   ├── components/
│   │   ├── ai/TravelAssistantDrawer.tsx
│   │   ├── layout/{AppShell.tsx, Navbar.tsx}
│   │   ├── maps/{JourneyMap.tsx, PlaceSelector.tsx}
│   │   ├── rides/PostRideFeedbackModal.tsx
│   │   └── safety/{ComplianceBanner.tsx, ReportModal.tsx, ShareTripModal.tsx, SosModal.tsx}
│   └── pages/
│       ├── LandingPage.tsx          # Marketing overview, interactive ₹100 fuel calculator, city rules
│       ├── RegisterPage.tsx / LoginPage.tsx
│       ├── DashboardPage.tsx        # Commuter overview, stats, nearby rides, notifications
│       ├── FindJourneyPage.tsx      # Search pickup/drop, ranked matches, interactive route map
│       ├── PublishJourneyPage.tsx   # Offer a Ride form with road distance & fuel estimate preview
│       ├── RideDetailsPage.tsx      # Map, rider profile/reviews, fuel contribution summary, Share Trip
│       ├── SharedTripViewPage.tsx   # Read-only recipient page for temporary shared trip deep links
│       ├── RideRequestsPage.tsx     # Accept/decline/cancel join requests
│       ├── MyJourneysPage.tsx       # Upcoming/In Progress/Completed/Cancelled rides + feedback prompt
│       ├── ProfileVerificationPage.tsx # Personal profile, emergency contact, vehicles & masked ID check
│       ├── NotificationsPage.tsx    # Real-time ride & verification alerts
│       └── AdminDashboardPage.tsx   # ID checks, safety reports, ride monitor & matching rules
├── firebase-blueprint.json          # Schema definitions for all 11 Firestore collections/subcollections
├── firestore.rules                  # Least-privilege Firestore rules (PII isolation, transactional seats)
├── firestore.rules.test.ts          # Automated verification of security rules
└── .env.example                     # Environment variable template
```

---

## 4. Key User Workflows

### A. Offering a Ride (`PublishJourneyPage.tsx`)
1. Choose **City**, **Starting Location**, **Destination**, **Departure Date**, and **Departure Time** (with Nominatim address search or quick local stop suggestions).
2. Select a saved vehicle or enter **Vehicle Type** (`Car` or `Two-Wheeler`), **Mileage (`km/L`)**, and **Available Seats**.
3. Road distance and route geometry are fetched automatically via `POST /api/maps/route` (OSRM with deterministic offline fallback).
4. Choose **Practice / Sample Trip** or **Real Commute Trip** (real trips require profile/document verification and city regulatory allowance).

### B. Finding & Joining a Ride (`FindJourneyPage.tsx` & `RideDetailsPage.tsx`)
1. Pick city, pickup location, destination, date, preferred departure time, and vehicle filter.
2. `rankJourneyMatches` evaluates direction compatibility, pickup/drop proximity to the rider's route, shared overlap %, extra distance, and time window.
3. Each matching card highlights route quality (`Great route match` / `Good route match`), plain-language fit reasons, and **`Estimated fuel contribution: ₹X`** with no app fee.
4. Clicking **View Ride Details** opens the interactive map, rider ratings, simple fuel-sharing summary, **Ask to Join This Ride** form, **Emergency SOS**, **Report Issue**, and **Share Trip**.

### C. Sharing a Trip (`ShareTripModal.tsx` & `SharedTripViewPage.tsx`)
1. On **Ride Details**, clicking **Share Trip** opens a modal displaying:
   - Route, departure time, and calculated **estimated arrival time**
   - A **24-hour temporary deep link** (`/?page=ride-details&journeyId=...&share=1&...&exp=...`)
   - A formatted **shareable message snippet** ready for WhatsApp/SMS
2. One-click **Copy Link**, **Copy Message & Link**, and native Web Share (`navigator.share`) when supported.
3. Recipients opening the link while signed out see **SharedTripViewPage** directly with route, departure, estimated arrival, and expiration enforcement—no login required.

### D. Completing a Ride & Post-Ride Feedback (`MyJourneysPage.tsx` & `PostRideFeedbackModal.tsx`)
1. Riders move trips from **Upcoming** (`Start Ride` → `In Progress`) to **Completed** (`Finish Ride`).
2. Marking a ride as **Completed** automatically switches to the **Completed** tab and opens **PostRideFeedbackModal** targeting the matched co-commuter.
3. Users select a **1–5 star rating** and optional short comment (up to 240 characters); submitted reviews persist via `DataContext.submitReview` and display on the user's profile and ride card (`Feedback submitted (X/5)`).

---

## 5. Backend REST API Reference

| Method & Path | Auth | Purpose |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Server health and demo mode status |
| `GET /api/compliance` | Public | City petrol rates, rules, and global settings |
| `GET /api/maps/config` | Public | Active OpenStreetMap / OSRM / Nominatim client settings |
| `GET /api/maps/search?q=&city=` | Public | Rate-limited Nominatim address search |
| `POST /api/maps/route` | Public | OSRM road route geometry, distance (`km`), and duration |
| `POST /api/maps/geocode` | Public | Rate-limited forward geocoding |
| `POST /api/pricing/calculate` | Public | Calculates fuel split breakdown |
| `POST /api/matching/search` | Public | Ranks compatible journeys for a pickup/drop query |
| `POST /api/ai/assistant` | Public | Gemini travel & FAQ assistant (`GEMINI_API_KEY`) |
| `GET /api/users/profile`, `PUT /api/users/profile` | Bearer Token | Read/update commuter profile & emergency contact |
| `GET/POST /api/vehicles`, `PUT /api/vehicles/:id` | Bearer Token | Manage commuter vehicles |
| `GET /api/journeys`, `GET /api/journeys/:id` | Public | List/inspect published journeys |
| `POST /api/journeys`, `PUT /api/journeys/:id`, `DELETE /api/journeys/:id` | Bearer Token | Create, update, or cancel journeys |
| `GET/POST /api/requests`, `PUT /api/requests/:id/{accept,reject,cancel}` | Bearer Token | Join request lifecycle & seat updates |
| `POST /api/reviews`, `GET /api/reviews/:userId` | Bearer / Public | Submit and fetch rider/passenger reviews |
| `GET /api/admin/{dashboard,reports}`, `PUT /api/admin/verifications/:id` | Admin | Review masked ID documents & safety reports |

---

## 6. Firestore Data Model & Security Rules

Defined in `firebase-blueprint.json` and enforced in `firestore.rules`:
- **Public vs. Private User Data**: `/users/{userId}` holds only public commuter info (name, city, verification flags, rating); PII (`email`, `mobileNumber`, `emergencyContactName`, `emergencyContactPhone`) is isolated under `/users/{userId}/private/{docId}` readable/writable only by the owner or an admin.
- **Collections**: `vehicles`, `journeys`, `rideRequests`, `notifications`, `reviews`, `reports`, `verificationRecords`, `admins`, `appSettings`.
- **Integrity Rules**: Default-deny fallback, strict field allowlists, transactional seat-count verification on request acceptance (`getAfter`), terminal-state locks (`COMPLETED`/`CANCELLED`), and masked-only reference requirements for verification records.

---

## 7. Environment Setup, Commands & Testing

### Environment Variables (`.env.example`)
- `GEMINI_API_KEY` — Required for `/api/ai/assistant` (server-side only; never exposed to the browser)
- `APP_URL` — Public application origin URL
- `DEMO_MODE` — Set `"true"` to enable sample Indian city rides
- Optional mapping overrides: `OSM_TILE_URL`, `OSRM_BASE_URL`, `NOMINATIM_BASE_URL`, `MAPPING_USER_AGENT`

### Common Commands
```bash
# Install dependencies
npm install

# Run development server (Express API + Vite SPA on http://localhost:3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Run all unit, API, mapping, and Firestore rule tests
npx --yes tsx --test src/shared/*.test.ts server/api.test.ts server/services/mappingProvider.test.ts firestore.rules.test.ts

# Build and run in production (Cloud Run compatible)
npm run build
npm start
```
