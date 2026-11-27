import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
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
} from '../../server/data/demoSeed';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { calculateFuelExpense } from '../shared/pricing';
import type {
  AppSettings,
  DocumentType,
  Journey,
  JourneyStatus,
  NotificationItem,
  Report,
  ReportCategory,
  ReportStatus,
  Review,
  RideRequest,
  RouteMatchResult,
  UserPublic,
  Vehicle,
  VerificationRecord,
  VerificationRecordStatus,
} from '../shared/types';
import {
  validatePublishEligibility,
  validateRideRequestCreation,
} from '../shared/workflow';
import { useAuth } from './AuthContext';

interface PublishJourneyInput {
  city: Journey['city'];
  originName: string;
  destinationName: string;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
  waypoints?: Journey['waypoints'];
  vehicleType: Journey['vehicleType'];
  vehicleLabel: string;
  vehicleMileageKmPerLitre: number;
  departureDate: string;
  departureTime: string;
  totalDistanceKm: number;
  petrolPricePerLitre: number;
  totalSeats: number;
  isDemo: boolean;
}

interface DataContextValue {
  users: UserPublic[];
  vehicles: Vehicle[];
  journeys: Journey[];
  requests: RideRequest[];
  notifications: NotificationItem[];
  reviews: Review[];
  reports: Report[];
  verifications: VerificationRecord[];
  settings: AppSettings;
  publishJourney: (input: PublishJourneyInput) => Promise<Journey>;
  updateJourneyStatus: (journeyId: string, status: JourneyStatus) => Promise<void>;
  createRideRequest: (
    match: RouteMatchResult,
    message?: string,
    pickup?: { name: string; lat: number; lng: number } | null,
    dropoff?: { name: string; lat: number; lng: number } | null
  ) => Promise<RideRequest>;
  acceptRideRequest: (requestId: string) => Promise<void>;
  rejectRideRequest: (requestId: string) => Promise<void>;
  cancelRideRequest: (requestId: string) => Promise<void>;
  addVehicle: (vehicle: Omit<Vehicle, 'id' | 'ownerId' | 'verified' | 'createdAt'>) => Promise<Vehicle>;
  submitVerification: (docType: DocumentType, maskedReference: string) => Promise<void>;
  reviewVerification: (
    recordId: string,
    status: VerificationRecordStatus,
    notes?: string
  ) => Promise<void>;
  submitReview: (params: {
    journeyId: string;
    targetUserId: string;
    rating: number;
    comment: string;
    role: 'RIDER' | 'PASSENGER';
  }) => Promise<void>;
  submitReport: (params: {
    category: ReportCategory;
    description: string;
    targetUserId?: string;
    targetJourneyId?: string;
  }) => Promise<void>;
  updateReportStatus: (
    reportId: string,
    status: ReportStatus,
    adminNotes?: string
  ) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  updateAppSettings: (next: AppSettings) => Promise<void>;
  updateProfileFields: (params: {
    displayName: string;
    preferredCity: UserPublic['preferredCity'];
    rolePreference: UserPublic['rolePreference'];
    mobileNumber: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);
const DEMO_SEED_JOURNEY_IDS = new Set(DEMO_JOURNEYS.map((j) => j.id));
const DEMO_SEED_REQUEST_IDS = new Set(DEMO_REQUESTS.map((r) => r.id));

export function DataProvider({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    privateInfo,
    firebaseUser,
    isDemoSession,
    isAdmin,
    updateLocalProfile,
  } = useAuth();

  const [users, setUsers] = useState<UserPublic[]>(DEMO_USERS_PUBLIC);
  const [vehicles, setVehicles] = useState<Vehicle[]>(DEMO_VEHICLES);
  const [journeys, setJourneys] = useState<Journey[]>(DEMO_JOURNEYS);
  const [requests, setRequests] = useState<RideRequest[]>(DEMO_REQUESTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    DEMO_NOTIFICATIONS
  );
  const [reviews, setReviews] = useState<Review[]>(DEMO_REVIEWS);
  const [reports, setReports] = useState<Report[]>(DEMO_REPORTS);
  const [verifications, setVerifications] = useState<VerificationRecord[]>(
    DEMO_VERIFICATIONS
  );
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);

  // Sync with Firestore when authenticated via Firebase (not Demo Mode)
  useEffect(() => {
    if (!firebaseUser || isDemoSession) {
      return;
    }

    const unsubs: Array<() => void> = [];

    // Public/active journeys
    unsubs.push(
      onSnapshot(
        query(collection(db, 'journeys'), where('status', 'in', ['PUBLISHED', 'IN_PROGRESS'])),
        (snap) => {
          const liveJourneys = snap.docs.map((d) => ({
            ...(d.data() as Journey),
            id: d.id,
          }));
          // Merge live Firestore journeys with clearly-tagged demo journeys when demoModeEnabled
          setJourneys((prev) => {
            const demoOnly = prev.filter((j) => j.isDemo);
            const liveIds = new Set(liveJourneys.map((j) => j.id));
            return [...liveJourneys, ...demoOnly.filter((d) => !liveIds.has(d.id))];
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'journeys')
      )
    );

    // Own vehicles
    unsubs.push(
      onSnapshot(
        query(collection(db, 'vehicles'), where('ownerId', '==', firebaseUser.uid)),
        (snap) => {
          setVehicles(snap.docs.map((d) => ({ ...(d.data() as Vehicle), id: d.id })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'vehicles')
      )
    );

    // Notifications for current user
    unsubs.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', firebaseUser.uid)),
        (snap) => {
          setNotifications(
            snap.docs.map((d) => ({ ...(d.data() as NotificationItem), id: d.id }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      )
    );

    // Passenger requests
    unsubs.push(
      onSnapshot(
        query(collection(db, 'rideRequests'), where('passengerId', '==', firebaseUser.uid)),
        (snap) => {
          const mine = snap.docs.map((d) => ({ ...(d.data() as RideRequest), id: d.id }));
          setRequests((prev) => {
            const others = prev.filter((r) => r.passengerId !== firebaseUser.uid);
            return [...mine, ...others];
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rideRequests')
      )
    );

    // Rider incoming requests
    unsubs.push(
      onSnapshot(
        query(collection(db, 'rideRequests'), where('riderId', '==', firebaseUser.uid)),
        (snap) => {
          const incoming = snap.docs.map((d) => ({ ...(d.data() as RideRequest), id: d.id }));
          setRequests((prev) => {
            const others = prev.filter((r) => r.riderId !== firebaseUser.uid);
            return [...incoming, ...others];
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'rideRequests')
      )
    );

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [firebaseUser, isDemoSession]);

  const publishJourney = async (input: PublishJourneyInput): Promise<Journey> => {
    if (!currentUser) throw new Error('Please sign in to publish a journey.');

    const eligibility = validatePublishEligibility({
      user: currentUser,
      vehicleType: input.vehicleType,
      isDemo: input.isDemo,
      settings,
      city: input.city,
    });
    if (!eligibility.valid) {
      throw new Error(eligibility.reason);
    }

    const fuel = calculateFuelExpense({
      totalJourneyDistanceKm: input.totalDistanceKm,
      sharedDistanceKm: input.totalDistanceKm,
      detourDistanceKm: 0,
      mileageKmPerLitre: input.vehicleMileageKmPerLitre,
      petrolPricePerLitre: input.petrolPricePerLitre,
      participantCount: 1,
    });

    const id = `j-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const newJourney: Journey = {
      id,
      riderId: currentUser.uid,
      riderName: currentUser.displayName,
      riderPhotoUrl: currentUser.photoUrl,
      riderVerified: currentUser.verificationStatus === 'VERIFIED',
      riderRatingAvg: currentUser.ratingAvg,
      city: input.city,
      originName: input.originName,
      destinationName: input.destinationName,
      originLat: input.originLat,
      originLng: input.originLng,
      destinationLat: input.destinationLat,
      destinationLng: input.destinationLng,
      waypoints: input.waypoints,
      vehicleType: input.vehicleType,
      vehicleLabel: input.vehicleLabel,
      vehicleMileageKmPerLitre: input.vehicleMileageKmPerLitre,
      departureDate: input.departureDate,
      departureTime: input.departureTime,
      totalDistanceKm: input.totalDistanceKm,
      petrolPricePerLitre: input.petrolPricePerLitre,
      estimatedTotalFuelInr: fuel.totalJourneyFuelInr,
      totalSeats: input.totalSeats,
      availableSeats: input.totalSeats,
      status: 'PUBLISHED',
      isDemo: input.isDemo,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (firebaseUser && !isDemoSession) {
      try {
        await setDoc(doc(db, 'journeys', id), {
          riderId: currentUser.uid,
          riderName: (currentUser.displayName || 'Commuter').trim().slice(0, 80),
          riderPhotoUrl: (currentUser.photoUrl || '').slice(0, 500),
          riderVerified: currentUser.verificationStatus === 'VERIFIED',
          city: input.city,
          originName: input.originName.trim().slice(0, 160),
          destinationName: input.destinationName.trim().slice(0, 160),
          originLat: input.originLat,
          originLng: input.originLng,
          destinationLat: input.destinationLat,
          destinationLng: input.destinationLng,
          vehicleType: input.vehicleType,
          vehicleLabel: input.vehicleLabel.trim().slice(0, 80),
          vehicleMileageKmPerLitre: input.vehicleMileageKmPerLitre,
          departureDate: input.departureDate,
          departureTime: input.departureTime,
          totalDistanceKm: input.totalDistanceKm,
          petrolPricePerLitre: input.petrolPricePerLitre,
          estimatedTotalFuelInr: fuel.totalJourneyFuelInr,
          totalSeats: input.totalSeats,
          availableSeats: input.totalSeats,
          status: 'PUBLISHED',
          isDemo: input.isDemo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `journeys/${id}`);
      }
    }

    setJourneys((prev) => [newJourney, ...prev]);
    return newJourney;
  };

  const updateJourneyStatus = async (journeyId: string, status: JourneyStatus) => {
    if (!currentUser) throw new Error('Authentication required.');
    const target = journeys.find((j) => j.id === journeyId);
    if (!target) throw new Error('Journey not found.');
    if (target.riderId !== currentUser.uid && !isAdmin) {
      throw new Error('Only the rider can update this journey.');
    }

    if (firebaseUser && !isDemoSession && !DEMO_SEED_JOURNEY_IDS.has(journeyId)) {
      try {
        await updateDoc(doc(db, 'journeys', journeyId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `journeys/${journeyId}`);
      }
    }

    const nowIso = new Date().toISOString();
    setJourneys((prev) =>
      prev.map((j) => (j.id === journeyId ? { ...j, status, updatedAt: nowIso } : j))
    );

    if (status === 'CANCELLED') {
      const affected = requests.filter(
        (r) => r.journeyId === journeyId && (r.status === 'REQUESTED' || r.status === 'ACCEPTED')
      );
      setRequests((prev) =>
        prev.map((r) =>
          r.journeyId === journeyId && (r.status === 'REQUESTED' || r.status === 'ACCEPTED')
            ? { ...r, status: 'CANCELLED', updatedAt: nowIso }
            : r
        )
      );
      const alerts: NotificationItem[] = affected.map((r, i) => ({
        id: `notif-${Date.now()}-${i}`,
        userId: r.passengerId,
        actorId: currentUser.uid,
        type: 'JOURNEY_CANCELLED',
        title: 'Journey cancelled by rider',
        body: `${target.originName} -> ${target.destinationName} on ${target.departureDate} was cancelled.`,
        relatedJourneyId: journeyId,
        relatedRequestId: r.id,
        read: false,
        createdAt: nowIso,
      }));
      if (alerts.length > 0) {
        setNotifications((prev) => [...alerts, ...prev]);
      }
    }
  };

  const createRideRequest = async (
    match: RouteMatchResult,
    message?: string,
    pickup?: { name: string; lat: number; lng: number } | null,
    dropoff?: { name: string; lat: number; lng: number } | null
  ): Promise<RideRequest> => {
    if (!currentUser) throw new Error('Please sign in to send a ride request.');

    const guard = validateRideRequestCreation({
      journey: match.journey,
      passengerId: currentUser.uid,
      existingRequests: requests,
    });
    if (!guard.valid) throw new Error(guard.reason);

    const id = `req-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const request: RideRequest = {
      id,
      journeyId: match.journey.id,
      riderId: match.journey.riderId,
      passengerId: currentUser.uid,
      passengerName: currentUser.displayName,
      passengerPhotoUrl: currentUser.photoUrl,
      pickupName: pickup?.name ?? match.journey.originName,
      dropoffName: dropoff?.name ?? match.journey.destinationName,
      pickupLat: pickup?.lat ?? match.journey.originLat,
      pickupLng: pickup?.lng ?? match.journey.originLng,
      dropoffLat: dropoff?.lat ?? match.journey.destinationLat,
      dropoffLng: dropoff?.lng ?? match.journey.destinationLng,
      overlapPercentage: match.overlapPercentage,
      detourKm: match.detourKm,
      sharedDistanceKm: match.sharedDistanceKm,
      estimatedContributionInr: match.costBreakdown.passengerContributionInr,
      seatsRequested: 1,
      message: message?.trim().slice(0, 300),
      status: 'REQUESTED',
      isDemo: match.journey.isDemo,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (firebaseUser && !isDemoSession && !DEMO_SEED_JOURNEY_IDS.has(match.journey.id)) {
      try {
        await setDoc(doc(db, 'rideRequests', id), {
          journeyId: request.journeyId,
          riderId: request.riderId,
          passengerId: request.passengerId,
          passengerName: (request.passengerName || 'Commuter').trim().slice(0, 80),
          passengerPhotoUrl: (request.passengerPhotoUrl || '').slice(0, 500),
          pickupName: request.pickupName.trim().slice(0, 160),
          dropoffName: request.dropoffName.trim().slice(0, 160),
          pickupLat: request.pickupLat,
          pickupLng: request.pickupLng,
          dropoffLat: request.dropoffLat,
          dropoffLng: request.dropoffLng,
          overlapPercentage: request.overlapPercentage,
          detourKm: request.detourKm,
          sharedDistanceKm: Math.max(0.5, request.sharedDistanceKm),
          estimatedContributionInr: request.estimatedContributionInr,
          seatsRequested: 1,
          message: request.message || '',
          status: 'REQUESTED',
          isDemo: request.isDemo,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `rideRequests/${id}`);
      }
    }

    setRequests((prev) => [request, ...prev]);
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        userId: match.journey.riderId,
        actorId: currentUser.uid,
        type: 'NEW_REQUEST',
        title: `New request from ${currentUser.displayName}`,
        body: `${match.overlapPercentage}% route overlap · ₹${match.costBreakdown.passengerContributionInr} estimated fuel share.`,
        relatedJourneyId: match.journey.id,
        relatedRequestId: id,
        read: false,
        createdAt: nowIso,
      },
      ...prev,
    ]);
    return request;
  };

  const acceptRideRequest = async (requestId: string) => {
    if (!currentUser) throw new Error('Authentication required.');
    const reqItem = requests.find((r) => r.id === requestId);
    if (!reqItem) throw new Error('Ride request not found.');
    const journey = journeys.find((j) => j.id === reqItem.journeyId);
    if (!journey) throw new Error('Journey not found.');
    if (journey.riderId !== currentUser.uid) {
      throw new Error('Only the rider can accept this request.');
    }
    if (journey.availableSeats < 1) {
      throw new Error('No available seats left on this journey.');
    }
    if (reqItem.status !== 'REQUESTED') {
      throw new Error(`Cannot accept request in ${reqItem.status} status.`);
    }

    if (firebaseUser && !isDemoSession && !DEMO_SEED_JOURNEY_IDS.has(journey.id)) {
      try {
        await runTransaction(db, async (tx) => {
          const jRef = doc(db, 'journeys', journey.id);
          const rRef = doc(db, 'rideRequests', reqItem.id);
          const jSnap = await tx.get(jRef);
          const rSnap = await tx.get(rRef);
          if (!jSnap.exists() || !rSnap.exists()) {
            throw new Error('Journey or request no longer exists.');
          }
          const seats = (jSnap.data().availableSeats as number) ?? 0;
          if (seats < 1) throw new Error('Journey is now full.');
          tx.update(jRef, {
            availableSeats: seats - 1,
            updatedAt: serverTimestamp(),
          });
          tx.update(rRef, {
            status: 'ACCEPTED',
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rideRequests/${requestId}`);
      }
    }

    const nowIso = new Date().toISOString();
    setJourneys((prev) =>
      prev.map((j) =>
        j.id === journey.id
          ? { ...j, availableSeats: Math.max(0, j.availableSeats - 1), updatedAt: nowIso }
          : j
      )
    );
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'ACCEPTED', updatedAt: nowIso } : r
      )
    );
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        userId: reqItem.passengerId,
        actorId: currentUser.uid,
        type: 'REQUEST_ACCEPTED',
        title: `Seat confirmed with ${currentUser.displayName}`,
        body: `Your shared journey ${journey.originName} -> ${journey.destinationName} is confirmed.`,
        relatedJourneyId: journey.id,
        relatedRequestId: reqItem.id,
        read: false,
        createdAt: nowIso,
      },
      ...prev,
    ]);
  };

  const rejectRideRequest = async (requestId: string) => {
    if (!currentUser) throw new Error('Authentication required.');
    const reqItem = requests.find((r) => r.id === requestId);
    if (!reqItem || reqItem.riderId !== currentUser.uid) {
      throw new Error('Not authorized to reject this request.');
    }

    if (firebaseUser && !isDemoSession && !DEMO_SEED_REQUEST_IDS.has(requestId)) {
      try {
        await updateDoc(doc(db, 'rideRequests', requestId), {
          status: 'REJECTED',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `rideRequests/${requestId}`);
      }
    }

    const nowIso = new Date().toISOString();
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'REJECTED', updatedAt: nowIso } : r
      )
    );
    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        userId: reqItem.passengerId,
        actorId: currentUser.uid,
        type: 'REQUEST_REJECTED',
        title: 'Ride request declined',
        body: `Your request for ${reqItem.pickupName} -> ${reqItem.dropoffName} was declined.`,
        relatedJourneyId: reqItem.journeyId,
        relatedRequestId: reqItem.id,
        read: false,
        createdAt: nowIso,
      },
      ...prev,
    ]);
  };

  const cancelRideRequest = async (requestId: string) => {
    if (!currentUser) throw new Error('Authentication required.');
    const reqItem = requests.find((r) => r.id === requestId);
    if (!reqItem || reqItem.passengerId !== currentUser.uid) {
      throw new Error('Only the passenger can cancel this pending request.');
    }

    if (firebaseUser && !isDemoSession && !DEMO_SEED_REQUEST_IDS.has(requestId)) {
      try {
        await updateDoc(doc(db, 'rideRequests', requestId), {
          status: 'CANCELLED',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `rideRequests/${requestId}`);
      }
    }

    const nowIso = new Date().toISOString();
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, status: 'CANCELLED', updatedAt: nowIso } : r
      )
    );
  };

  const addVehicle = async (
    vehicleInput: Omit<Vehicle, 'id' | 'ownerId' | 'verified' | 'createdAt'>
  ): Promise<Vehicle> => {
    if (!currentUser) throw new Error('Please sign in first.');
    const id = `veh-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const vehicle: Vehicle = {
      ...vehicleInput,
      id,
      ownerId: currentUser.uid,
      verified: false,
      createdAt: nowIso,
    };

    if (firebaseUser && !isDemoSession) {
      try {
        await setDoc(doc(db, 'vehicles', id), {
          ownerId: currentUser.uid,
          vehicleType: vehicleInput.vehicleType,
          makeModel: vehicleInput.makeModel,
          registrationMasked: vehicleInput.registrationMasked,
          mileageKmPerLitre: vehicleInput.mileageKmPerLitre,
          seatCapacity: vehicleInput.seatCapacity,
          verified: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `vehicles/${id}`);
      }
    }

    setVehicles((prev) => [vehicle, ...prev]);
    return vehicle;
  };

  const submitVerification = async (docType: DocumentType, maskedReference: string) => {
    if (!currentUser) throw new Error('Please sign in first.');
    const id = `ver-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const rec: VerificationRecord = {
      id,
      userId: currentUser.uid,
      userName: currentUser.displayName,
      documentType: docType,
      maskedReference: maskedReference.trim(),
      status: 'PENDING',
      submittedAt: nowIso,
      updatedAt: nowIso,
    };

    if (firebaseUser && !isDemoSession) {
      try {
        await setDoc(doc(db, 'verificationRecords', id), {
          userId: currentUser.uid,
          userName: currentUser.displayName,
          documentType: docType,
          maskedReference: maskedReference.trim(),
          status: 'PENDING',
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `verificationRecords/${id}`);
      }
    }

    setVerifications((prev) => [rec, ...prev]);
  };

  const reviewVerification = async (
    recordId: string,
    status: VerificationRecordStatus,
    notes?: string
  ) => {
    if (!isAdmin) throw new Error('Administrator authorization required.');
    const nowIso = new Date().toISOString();
    const targetRec = verifications.find((v) => v.id === recordId);
    if (!targetRec) throw new Error('Verification record not found.');

    setVerifications((prev) =>
      prev.map((v) =>
        v.id === recordId
          ? { ...v, status, reviewerNotes: notes, updatedAt: nowIso }
          : v
      )
    );

    if (status === 'APPROVED') {
      setUsers((prev) =>
        prev.map((u) => {
          if (u.uid !== targetRec.userId) return u;
          const updated: UserPublic = {
            ...u,
            phoneVerified:
              targetRec.documentType === 'PHONE' ? true : u.phoneVerified,
            licenceVerified:
              targetRec.documentType === 'DRIVING_LICENCE' ? true : u.licenceVerified,
            vehicleVerified:
              targetRec.documentType === 'VEHICLE_RC' ? true : u.vehicleVerified,
            insuranceVerified:
              targetRec.documentType === 'INSURANCE' ? true : u.insuranceVerified,
            verificationStatus: 'VERIFIED',
            updatedAt: nowIso,
          };
          if (currentUser?.uid === u.uid) updateLocalProfile(updated);
          return updated;
        })
      );
    }

    setNotifications((prev) => [
      {
        id: `notif-${Date.now()}`,
        userId: targetRec.userId,
        actorId: currentUser?.uid ?? 'admin',
        type: 'VERIFICATION_UPDATE',
        title: `Verification ${status.toLowerCase()}`,
        body: `Your ${targetRec.documentType.replace('_', ' ')} review status is now ${status}.`,
        read: false,
        createdAt: nowIso,
      },
      ...prev,
    ]);
  };

  const submitReview = async (params: {
    journeyId: string;
    targetUserId: string;
    rating: number;
    comment: string;
    role: 'RIDER' | 'PASSENGER';
  }) => {
    if (!currentUser) throw new Error('Please sign in first.');
    const id = `rev-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const review: Review = {
      id,
      journeyId: params.journeyId,
      reviewerId: currentUser.uid,
      reviewerName: currentUser.displayName,
      targetUserId: params.targetUserId,
      rating: params.rating,
      comment: params.comment.trim(),
      role: params.role,
      createdAt: nowIso,
    };

    if (firebaseUser && !isDemoSession) {
      try {
        await setDoc(doc(db, 'reviews', id), {
          journeyId: params.journeyId,
          reviewerId: currentUser.uid,
          reviewerName: currentUser.displayName,
          targetUserId: params.targetUserId,
          rating: params.rating,
          comment: params.comment.trim(),
          role: params.role,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reviews/${id}`);
      }
    }

    setReviews((prev) => [review, ...prev]);
  };

  const submitReport = async (params: {
    category: ReportCategory;
    description: string;
    targetUserId?: string;
    targetJourneyId?: string;
  }) => {
    if (!currentUser) throw new Error('Please sign in first.');
    const id = `rep-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const report: Report = {
      id,
      reporterId: currentUser.uid,
      targetUserId: params.targetUserId,
      targetJourneyId: params.targetJourneyId,
      category: params.category,
      description: params.description.trim(),
      status: 'OPEN',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (firebaseUser && !isDemoSession) {
      try {
        await setDoc(doc(db, 'reports', id), {
          reporterId: currentUser.uid,
          ...(params.targetUserId ? { targetUserId: params.targetUserId } : {}),
          ...(params.targetJourneyId ? { targetJourneyId: params.targetJourneyId } : {}),
          category: params.category,
          description: params.description.trim(),
          status: 'OPEN',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
      }
    }

    setReports((prev) => [report, ...prev]);
  };

  const updateReportStatus = async (
    reportId: string,
    status: ReportStatus,
    adminNotes?: string
  ) => {
    if (!isAdmin) throw new Error('Administrator authorization required.');
    const nowIso = new Date().toISOString();
    setReports((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? { ...r, status, adminNotes: adminNotes ?? r.adminNotes, updatedAt: nowIso }
          : r
      )
    );
  };

  const markNotificationRead = async (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  };

  const updateAppSettings = async (next: AppSettings) => {
    if (!isAdmin) throw new Error('Administrator authorization required.');
    setSettings(next);
  };

  const updateProfileFields = async (params: {
    displayName: string;
    preferredCity: UserPublic['preferredCity'];
    rolePreference: UserPublic['rolePreference'];
    mobileNumber: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  }) => {
    if (!currentUser) throw new Error('Please sign in first.');
    const nowIso = new Date().toISOString();

    const safeDisplayName =
      params.displayName.trim().length >= 2
        ? params.displayName.trim().slice(0, 80)
        : currentUser.displayName;
    const safeMobile = params.mobileNumber.trim().slice(0, 20);
    const safeEmergencyName = params.emergencyContactName.trim().slice(0, 80);
    const safeEmergencyPhone = params.emergencyContactPhone.trim().slice(0, 20);

    if (firebaseUser && !isDemoSession) {
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          displayName: safeDisplayName,
          preferredCity: params.preferredCity,
          rolePreference: params.rolePreference,
          updatedAt: serverTimestamp(),
        });
        const privRef = doc(db, 'users', currentUser.uid, 'private', 'info');
        const privSnap = await getDoc(privRef);
        if (privSnap.exists()) {
          await updateDoc(privRef, {
            mobileNumber: safeMobile,
            emergencyContactName: safeEmergencyName,
            emergencyContactPhone: safeEmergencyPhone,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(privRef, {
            uid: currentUser.uid,
            email: (firebaseUser.email || privateInfo?.email || 'commuter@saathiride.in').slice(0, 160),
            mobileNumber: safeMobile,
            emergencyContactName: safeEmergencyName,
            emergencyContactPhone: safeEmergencyPhone,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      }
    }

    const updatedPublic: UserPublic = {
      ...currentUser,
      displayName: safeDisplayName,
      preferredCity: params.preferredCity,
      rolePreference: params.rolePreference,
      updatedAt: nowIso,
    };
    const updatedPriv = {
      uid: currentUser.uid,
      email: privateInfo?.email ?? '',
      mobileNumber: safeMobile,
      emergencyContactName: safeEmergencyName,
      emergencyContactPhone: safeEmergencyPhone,
      updatedAt: nowIso,
    };
    updateLocalProfile(updatedPublic, updatedPriv);
    setUsers((prev) => prev.map((u) => (u.uid === currentUser.uid ? updatedPublic : u)));
  };

  return (
    <DataContext.Provider
      value={{
        users,
        vehicles,
        journeys,
        requests,
        notifications,
        reviews,
        reports,
        verifications,
        settings,
        publishJourney,
        updateJourneyStatus,
        createRideRequest,
        acceptRideRequest,
        rejectRideRequest,
        cancelRideRequest,
        addVehicle,
        submitVerification,
        reviewVerification,
        submitReview,
        submitReport,
        updateReportStatus,
        markNotificationRead,
        updateAppSettings,
        updateProfileFields,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
