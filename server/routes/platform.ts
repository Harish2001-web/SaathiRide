import { Router } from 'express';
import {
  CITY_COMPLIANCE_RULES,
  SUPPORTED_CITIES,
} from '../../src/shared/cities.ts';
import { calculateFuelExpense } from '../../src/shared/pricing.ts';
import type {
  AppSettings,
  CityName,
  Journey,
  NotificationItem,
  Report,
  Review,
  RideRequest,
  UserPublic,
  Vehicle,
  VerificationRecord,
} from '../../src/shared/types.ts';
import {
  applyAcceptRideRequest,
  canTransitionJourneyStatus,
  canTransitionRequestStatus,
  validatePublishEligibility,
  validateRideRequestCreation,
} from '../../src/shared/workflow.ts';
import {
  DEFAULT_APP_SETTINGS,
  DEMO_JOURNEYS,
  DEMO_NOTIFICATIONS,
  DEMO_REPORTS,
  DEMO_REQUESTS,
  DEMO_REVIEWS,
  DEMO_USERS_PUBLIC,
  DEMO_VEHICLES,
  DEMO_VERIFICATIONS,
} from '../data/demoSeed.ts';
import {
  type AuthedRequest,
  requireAdmin,
  requireAuth,
  sanitizeString,
} from '../middleware/security.ts';

export class PlatformStore {
  users: UserPublic[] = structuredClone(DEMO_USERS_PUBLIC);
  vehicles: Vehicle[] = structuredClone(DEMO_VEHICLES);
  journeys: Journey[] = structuredClone(DEMO_JOURNEYS);
  requests: RideRequest[] = structuredClone(DEMO_REQUESTS);
  notifications: NotificationItem[] = structuredClone(DEMO_NOTIFICATIONS);
  reviews: Review[] = structuredClone(DEMO_REVIEWS);
  reports: Report[] = structuredClone(DEMO_REPORTS);
  verifications: VerificationRecord[] = structuredClone(DEMO_VERIFICATIONS);
  settings: AppSettings = structuredClone(DEFAULT_APP_SETTINGS);
}

export function createPlatformRouter(store: PlatformStore) {
  const router = Router();

  // Compliance & public config
  router.get('/compliance', (_req, res) => {
    res.json({
      settings: store.settings,
      cities: CITY_COMPLIANCE_RULES,
    });
  });

  // Auth status / me
  router.get('/auth/me', (req: AuthedRequest, res) => {
    if (!req.principal) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    const profile = store.users.find((u) => u.uid === req.principal!.uid) ?? null;
    res.json({
      principal: req.principal,
      profile,
    });
  });

  // Auth REST validation endpoints (client completes Firebase Auth; server validates metadata)
  router.post('/auth/register', (req, res) => {
    const { fullName, email, mobileNumber, preferredCity } = req.body ?? {};
    if (!sanitizeString(fullName, 80) || !sanitizeString(email, 160)) {
      res.status(400).json({ error: 'Full name and email are required.' });
      return;
    }
    if (!SUPPORTED_CITIES.includes(preferredCity as CityName)) {
      res.status(400).json({ error: 'Select a supported metropolitan city.' });
      return;
    }
    res.json({
      ok: true,
      mobileNumberValid: /^[0-9+\-\s]{10,16}$/.test(String(mobileNumber || '')),
    });
  });

  router.post('/auth/login', (req, res) => {
    const email = sanitizeString(req.body?.email, 160);
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    res.json({ ok: true });
  });

  // Users profile
  router.get('/users/profile', requireAuth, (req: AuthedRequest, res) => {
    const profile = store.users.find((u) => u.uid === req.principal!.uid);
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ profile });
  });

  router.put('/users/profile', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.principal!.uid;
    const existing = store.users.find((u) => u.uid === uid);
    const displayName = sanitizeString(req.body?.displayName, 80);
    const preferredCity = req.body?.preferredCity as CityName;
    if (!displayName || !SUPPORTED_CITIES.includes(preferredCity)) {
      res.status(400).json({ error: 'Valid display name and preferred city are required.' });
      return;
    }
    const now = new Date().toISOString();
    if (existing) {
      existing.displayName = displayName;
      existing.preferredCity = preferredCity;
      existing.updatedAt = now;
      res.json({ profile: existing });
      return;
    }
    const created: UserPublic = {
      uid,
      displayName,
      preferredCity,
      rolePreference: 'BOTH',
      verificationStatus: 'UNVERIFIED',
      phoneVerified: false,
      licenceVerified: false,
      vehicleVerified: false,
      insuranceVerified: false,
      ratingAvg: 0,
      ratingCount: 0,
      completedJourneys: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(created);
    res.status(201).json({ profile: created });
  });

  // Vehicles
  router.get('/vehicles', requireAuth, (req: AuthedRequest, res) => {
    const mine = store.vehicles.filter((v) => v.ownerId === req.principal!.uid);
    res.json({ vehicles: mine });
  });

  router.post('/vehicles', requireAuth, (req: AuthedRequest, res) => {
    const { vehicleType, makeModel, registrationMasked, mileageKmPerLitre, seatCapacity } =
      req.body ?? {};
    if (vehicleType !== 'TWO_WHEELER' && vehicleType !== 'CAR') {
      res.status(400).json({ error: 'Vehicle type must be TWO_WHEELER or CAR.' });
      return;
    }
    const cleanModel = sanitizeString(makeModel, 80);
    const cleanReg = sanitizeString(registrationMasked, 20);
    const mileage = Number(mileageKmPerLitre);
    const seats = Number(seatCapacity);
    if (!cleanModel || !cleanReg || !Number.isFinite(mileage) || mileage < 5 || seats < 1) {
      res.status(400).json({ error: 'Invalid vehicle details provided.' });
      return;
    }
    const vehicle: Vehicle = {
      id: `veh-${Date.now()}`,
      ownerId: req.principal!.uid,
      vehicleType,
      makeModel: cleanModel,
      registrationMasked: cleanReg,
      mileageKmPerLitre: mileage,
      seatCapacity: seats,
      verified: false,
      createdAt: new Date().toISOString(),
    };
    store.vehicles.push(vehicle);
    res.status(201).json({ vehicle });
  });

  router.put('/vehicles/:id', requireAuth, (req: AuthedRequest, res) => {
    const vehicle = store.vehicles.find((v) => v.id === req.params.id);
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle not found.' });
      return;
    }
    if (vehicle.ownerId !== req.principal!.uid && !req.principal!.isAdmin) {
      res.status(403).json({ error: 'Not authorized to edit this vehicle.' });
      return;
    }
    if (req.body?.makeModel) vehicle.makeModel = sanitizeString(req.body.makeModel, 80);
    if (Number.isFinite(Number(req.body?.mileageKmPerLitre))) {
      vehicle.mileageKmPerLitre = Number(req.body.mileageKmPerLitre);
    }
    res.json({ vehicle });
  });

  // Journeys
  router.get('/journeys', (req, res) => {
    const city = req.query.city as CityName | undefined;
    const status = req.query.status as string | undefined;
    let items = store.journeys;
    if (city && SUPPORTED_CITIES.includes(city)) {
      items = items.filter((j) => j.city === city);
    }
    if (status) {
      items = items.filter((j) => j.status === status);
    }
    res.json({ journeys: items });
  });

  router.get('/journeys/:id', (req, res) => {
    const journey = store.journeys.find((j) => j.id === req.params.id);
    if (!journey) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    res.json({ journey });
  });

  router.post('/journeys', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.principal!.uid;
    const user =
      store.users.find((u) => u.uid === uid) ??
      ({
        uid,
        displayName: 'Commuter',
        preferredCity: 'Hyderabad',
        rolePreference: 'BOTH',
        verificationStatus: 'UNVERIFIED',
        phoneVerified: false,
        licenceVerified: false,
        vehicleVerified: false,
        insuranceVerified: false,
        ratingAvg: 0,
        ratingCount: 0,
        completedJourneys: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } satisfies UserPublic);

    const body = req.body ?? {};
    const city = body.city as CityName;
    if (!SUPPORTED_CITIES.includes(city)) {
      res.status(400).json({ error: 'Unsupported city.' });
      return;
    }
    const isDemo = Boolean(body.isDemo);
    const vehicleType = body.vehicleType === 'CAR' ? 'CAR' : 'TWO_WHEELER';
    const eligibility = validatePublishEligibility({
      user,
      vehicleType,
      isDemo,
      settings: store.settings,
      city,
    });
    if (!eligibility.valid) {
      res.status(403).json({ error: eligibility.reason });
      return;
    }

    const totalDistanceKm = Number(body.totalDistanceKm);
    const mileage = Number(body.vehicleMileageKmPerLitre);
    const petrolPrice = Number(body.petrolPricePerLitre);
    const totalSeats = Number(body.totalSeats);
    if (
      !Number.isFinite(totalDistanceKm) ||
      totalDistanceKm <= 0 ||
      !Number.isFinite(mileage) ||
      mileage <= 0 ||
      !Number.isFinite(petrolPrice) ||
      petrolPrice <= 0 ||
      !Number.isInteger(totalSeats) ||
      totalSeats < 1
    ) {
      res.status(400).json({ error: 'Invalid journey distance, mileage, fuel price, or seats.' });
      return;
    }

    const fuel = calculateFuelExpense({
      totalJourneyDistanceKm: totalDistanceKm,
      sharedDistanceKm: totalDistanceKm,
      detourDistanceKm: 0,
      mileageKmPerLitre: mileage,
      petrolPricePerLitre: petrolPrice,
      participantCount: 1,
    });

    const now = new Date().toISOString();
    const journey: Journey = {
      id: `j-${Date.now()}`,
      riderId: uid,
      riderName: user.displayName,
      riderPhotoUrl: user.photoUrl,
      riderVerified: user.verificationStatus === 'VERIFIED',
      riderRatingAvg: user.ratingAvg,
      city,
      originName: sanitizeString(body.originName, 160),
      destinationName: sanitizeString(body.destinationName, 160),
      originLat: Number(body.originLat),
      originLng: Number(body.originLng),
      destinationLat: Number(body.destinationLat),
      destinationLng: Number(body.destinationLng),
      waypoints: Array.isArray(body.waypoints) ? body.waypoints : undefined,
      vehicleType,
      vehicleLabel: sanitizeString(body.vehicleLabel, 80) || vehicleType,
      vehicleMileageKmPerLitre: mileage,
      departureDate: sanitizeString(body.departureDate, 20),
      departureTime: sanitizeString(body.departureTime, 10),
      totalDistanceKm,
      petrolPricePerLitre: petrolPrice,
      estimatedTotalFuelInr: fuel.totalJourneyFuelInr,
      totalSeats,
      availableSeats: totalSeats,
      status: 'PUBLISHED',
      isDemo,
      createdAt: now,
      updatedAt: now,
    };

    store.journeys.unshift(journey);
    res.status(201).json({ journey });
  });

  router.put('/journeys/:id', requireAuth, (req: AuthedRequest, res) => {
    const journey = store.journeys.find((j) => j.id === req.params.id);
    if (!journey) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    if (journey.riderId !== req.principal!.uid && !req.principal!.isAdmin) {
      res.status(403).json({ error: 'Not authorized to modify this journey.' });
      return;
    }
    if (req.body?.status) {
      if (!canTransitionJourneyStatus(journey.status, req.body.status)) {
        res.status(400).json({
          error: `Invalid transition from ${journey.status} to ${req.body.status}.`,
        });
        return;
      }
      journey.status = req.body.status;
      journey.updatedAt = new Date().toISOString();
    }
    res.json({ journey });
  });

  router.delete('/journeys/:id', requireAuth, (req: AuthedRequest, res) => {
    const journey = store.journeys.find((j) => j.id === req.params.id);
    if (!journey) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    if (journey.riderId !== req.principal!.uid && !req.principal!.isAdmin) {
      res.status(403).json({ error: 'Not authorized to cancel this journey.' });
      return;
    }
    if (!canTransitionJourneyStatus(journey.status, 'CANCELLED')) {
      res.status(400).json({ error: `Cannot cancel journey in ${journey.status} state.` });
      return;
    }
    journey.status = 'CANCELLED';
    journey.updatedAt = new Date().toISOString();
    res.json({ journey });
  });

  // Ride Requests
  router.get('/requests', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.principal!.uid;
    const relevant = store.requests.filter(
      (r) => r.passengerId === uid || r.riderId === uid || req.principal!.isAdmin
    );
    res.json({ requests: relevant });
  });

  router.post('/requests', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.principal!.uid;
    const body = req.body ?? {};
    const journey = store.journeys.find((j) => j.id === body.journeyId);
    if (!journey) {
      res.status(404).json({ error: 'Target journey not found.' });
      return;
    }

    const guard = validateRideRequestCreation({
      journey,
      passengerId: uid,
      existingRequests: store.requests,
    });
    if (!guard.valid) {
      res.status(400).json({ error: guard.reason });
      return;
    }

    const user = store.users.find((u) => u.uid === uid);
    const now = new Date().toISOString();
    const request: RideRequest = {
      id: `req-${Date.now()}`,
      journeyId: journey.id,
      riderId: journey.riderId,
      passengerId: uid,
      passengerName: user?.displayName ?? sanitizeString(body.passengerName, 80) ?? 'Passenger',
      passengerPhotoUrl: user?.photoUrl,
      pickupName: sanitizeString(body.pickupName, 160),
      dropoffName: sanitizeString(body.dropoffName, 160),
      pickupLat: Number(body.pickupLat),
      pickupLng: Number(body.pickupLng),
      dropoffLat: Number(body.dropoffLat),
      dropoffLng: Number(body.dropoffLng),
      overlapPercentage: Number(body.overlapPercentage ?? 0),
      detourKm: Number(body.detourKm ?? 0),
      sharedDistanceKm: Number(body.sharedDistanceKm ?? 1),
      estimatedContributionInr: Number(body.estimatedContributionInr ?? 0),
      seatsRequested: 1,
      message: sanitizeString(body.message, 300),
      status: 'REQUESTED',
      isDemo: journey.isDemo,
      createdAt: now,
      updatedAt: now,
    };

    store.requests.unshift(request);
    res.status(201).json({ request });
  });

  router.put('/requests/:id/accept', requireAuth, (req: AuthedRequest, res) => {
    const request = store.requests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'Ride request not found.' });
      return;
    }
    const journey = store.journeys.find((j) => j.id === request.journeyId);
    if (!journey) {
      res.status(404).json({ error: 'Journey not found.' });
      return;
    }
    try {
      const updated = applyAcceptRideRequest({
        journey,
        request,
        actingUserId: req.principal!.uid,
      });
      Object.assign(journey, updated.journey);
      Object.assign(request, updated.request);
      res.json({ journey, request });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to accept request.' });
    }
  });

  router.put('/requests/:id/reject', requireAuth, (req: AuthedRequest, res) => {
    const request = store.requests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'Ride request not found.' });
      return;
    }
    if (request.riderId !== req.principal!.uid) {
      res.status(403).json({ error: 'Only the rider can reject this request.' });
      return;
    }
    if (!canTransitionRequestStatus(request.status, 'REJECTED')) {
      res.status(400).json({ error: `Cannot reject request in ${request.status} status.` });
      return;
    }
    request.status = 'REJECTED';
    request.updatedAt = new Date().toISOString();
    res.json({ request });
  });

  router.put('/requests/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const request = store.requests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'Ride request not found.' });
      return;
    }
    if (request.passengerId !== req.principal!.uid) {
      res.status(403).json({ error: 'Only the passenger can cancel this request.' });
      return;
    }
    if (!canTransitionRequestStatus(request.status, 'CANCELLED')) {
      res.status(400).json({ error: `Cannot cancel request in ${request.status} status.` });
      return;
    }
    request.status = 'CANCELLED';
    request.updatedAt = new Date().toISOString();
    res.json({ request });
  });

  // Reviews
  router.post('/reviews', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.principal!.uid;
    const { journeyId, targetUserId, rating, comment, role } = req.body ?? {};
    const numRating = Number(rating);
    if (!journeyId || !targetUserId || targetUserId === uid || numRating < 1 || numRating > 5) {
      res.status(400).json({ error: 'Valid journey, target user, and rating (1-5) required.' });
      return;
    }
    const reviewer = store.users.find((u) => u.uid === uid);
    const review: Review = {
      id: `rev-${Date.now()}`,
      journeyId: sanitizeString(journeyId, 128),
      reviewerId: uid,
      reviewerName: reviewer?.displayName ?? 'Commuter',
      targetUserId: sanitizeString(targetUserId, 128),
      rating: numRating,
      comment: sanitizeString(comment, 500),
      role: role === 'RIDER' ? 'RIDER' : 'PASSENGER',
      createdAt: new Date().toISOString(),
    };
    store.reviews.unshift(review);
    res.status(201).json({ review });
  });

  router.get('/reviews/:userId', (req, res) => {
    const userReviews = store.reviews.filter((r) => r.targetUserId === req.params.userId);
    res.json({ reviews: userReviews });
  });

  // Admin endpoints (strictly protected with requireAdmin)
  router.get('/admin/dashboard', requireAdmin, (_req, res) => {
    res.json({
      analytics: {
        totalUsers: store.users.length,
        verifiedUsers: store.users.filter((u) => u.verificationStatus === 'VERIFIED').length,
        publishedJourneys: store.journeys.filter((j) => j.status === 'PUBLISHED').length,
        completedJourneys: store.journeys.filter((j) => j.status === 'COMPLETED').length,
        pendingVerifications: store.verifications.filter((v) => v.status === 'PENDING').length,
        openReports: store.reports.filter(
          (r) => r.status === 'OPEN' || r.status === 'UNDER_REVIEW'
        ).length,
      },
      users: store.users,
      journeys: store.journeys,
      verifications: store.verifications,
      reports: store.reports,
      settings: store.settings,
    });
  });

  router.get('/admin/reports', requireAdmin, (_req, res) => {
    res.json({ reports: store.reports });
  });

  router.put('/admin/verifications/:id', requireAdmin, (req, res) => {
    const record = store.verifications.find((v) => v.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Verification record not found.' });
      return;
    }
    const status = req.body?.status;
    if (status !== 'APPROVED' && status !== 'REJECTED') {
      res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
      return;
    }
    record.status = status;
    record.reviewerNotes = sanitizeString(req.body?.reviewerNotes, 300);
    record.updatedAt = new Date().toISOString();

    const user = store.users.find((u) => u.uid === record.userId);
    if (user && status === 'APPROVED') {
      if (record.documentType === 'DRIVING_LICENCE') user.licenceVerified = true;
      if (record.documentType === 'VEHICLE_RC') user.vehicleVerified = true;
      if (record.documentType === 'INSURANCE') user.insuranceVerified = true;
      if (record.documentType === 'PHONE') user.phoneVerified = true;
      user.verificationStatus = 'VERIFIED';
    }
    res.json({ verification: record, user });
  });

  return router;
}
