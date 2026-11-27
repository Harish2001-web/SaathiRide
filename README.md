# SaathiRide — Peer-to-Peer Fuel-Cost Sharing Mobility Platform

SaathiRide is a full-stack, non-commercial peer-to-peer ride-sharing platform built for Indian metropolitan commutes (`Hyderabad`, `Bengaluru`, `Chennai`, `Mumbai`, `Delhi`). Riders travelling along existing corridors share spare seats with co-commuters by splitting transparent, formula-calculated fuel costs—with zero commercial markup.

## Core Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide icons, `react-leaflet` & `leaflet`
- **Backend**: Node.js, Express, TypeScript (`server.ts` on port `3000`)
- **Database & Auth**: Firebase Firestore & Firebase Authentication (Email/Password + Google + clearly labelled Demo Mode)
- **AI Support**: Server-side `@google/genai` (`gemini-4-hydrogen`) Travel & FAQ Assistant (`POST /api/ai/assistant`)
- **Maps**: OpenStreetMap tiles (`Leaflet`), `OSRM` road routing & distance estimation, and rate-limited `Nominatim` address search/geocoding via a configurable provider layer (`src/config/maps.ts` & `server/services/mappingProvider.ts`) with deterministic corridor geometry fallback when offline

## Project Structure

- `src/shared/` — Pure deterministic domain logic:
  - `pricing.ts` — Fuel expense-sharing formula (`calculateFuelExpense`)
  - `matching.ts` — Route-overlap projection, detour calculation & deterministic ranking (`evaluateJourneyMatch`, `rankJourneyMatches`)
  - `workflow.ts` — State transitions, compliance gating (`validatePublishEligibility`), transactional seat reservation (`applyAcceptRideRequest`)
  - `cities.ts` — Supported Indian metro hubs & state regulatory compliance rules
- `server/` — Express REST API (`pricing`, `matching`, `maps`, `ai`, `platform`), RS256 Firebase ID token verification & rate limiting
- `src/pages/` — All 12 application views (`Landing`, `Register`, `Login`, `Dashboard`, `Publish Journey`, `Find Journey`, `Ride Details`, `Ride Requests`, `My Journeys`, `Profile & Verification`, `Notifications`, `Admin Console`)
- `firestore.rules` & `firebase-blueprint.json` — Least-privilege Firestore security rules and schema blueprint

## Environment Variables

Copy `.env.example` and configure runtime secrets in the environment (never commit secrets):

- `GEMINI_API_KEY` — Server-side Gemini API key for the Travel & FAQ Assistant
- `APP_URL` — Public application origin URL
- Optional mapping provider overrides: `OSM_TILE_URL`, `OSRM_BASE_URL`, `NOMINATIM_BASE_URL`, `MAPPING_USER_AGENT`

## Running Tests & Development

```bash
# Run pure logic, backend API, and Firestore rules unit tests
npx tsx --test src/shared/*.test.ts server/api.test.ts firestore.rules.test.ts

# Start development server (Express + Vite middleware on port 3000)
npm run dev

# Build for production (Cloud Run ready)
npm run build
npm start
```
