import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  DEMO_USERS_PRIVATE,
  DEMO_USERS_PUBLIC,
} from '../../server/data/demoSeed';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { CityName, UserPrivate, UserPublic } from '../shared/types';

export type DemoAccountId = 'demo-rider-1' | 'demo-passenger-1' | 'demo-admin-1';

interface RegisterPayload {
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
  preferredCity: CityName;
  photoUrl?: string;
}

interface ExtraProfileFields {
  displayName?: string;
  preferredCity?: CityName;
  mobileNumber?: string;
  photoUrl?: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  currentUser: UserPublic | null;
  privateInfo: UserPrivate | null;
  isDemoSession: boolean;
  isAdmin: boolean;
  authReady: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (payload: RegisterPayload) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  enterDemoMode: (accountId: DemoAccountId) => void;
  updateLocalProfile: (updated: UserPublic, updatedPrivate?: UserPrivate) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ADMIN_EMAIL = 'hellohell15959@gmail.com';
const DEMO_STORAGE_KEY = 'saathiride_demo_uid';

function sanitizeDisplayName(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (trimmed.length >= 2) return trimmed.slice(0, 80);
  return 'Commuter';
}

function normalizeTimestampToIso(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'toDate' in val) {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserPublic | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivate | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  // Serialize profile load/creation per UID to prevent race conditions between
  // onAuthStateChanged and signInWithPopup / registerWithEmail / signInWithEmail.
  const inFlightProfileRef = useRef<Record<string, Promise<void> | undefined>>({});
  const pendingExtraRef = useRef<Record<string, ExtraProfileFields | undefined>>({});

  const loadOrCreateFirestoreProfile = async (
    fbUser: FirebaseUser,
    extra?: ExtraProfileFields
  ): Promise<void> => {
    if (extra) {
      pendingExtraRef.current[fbUser.uid] = {
        ...pendingExtraRef.current[fbUser.uid],
        ...extra,
      };
    }

    const existingPromise = inFlightProfileRef.current[fbUser.uid];
    if (existingPromise) {
      await existingPromise;
      // If extra registration fields arrived while the initial load ran, apply them via update
      if (pendingExtraRef.current[fbUser.uid]) {
        return loadOrCreateFirestoreProfile(fbUser);
      }
      return;
    }

    const task = (async () => {
      const mergedExtra = pendingExtraRef.current[fbUser.uid];
      delete pendingExtraRef.current[fbUser.uid];

      // Ensure auth token is ready before issuing Firestore writes
      await fbUser.getIdToken();

      const userPath = `users/${fbUser.uid}`;
      const privatePath = `users/${fbUser.uid}/private/info`;
      const userRef = doc(db, 'users', fbUser.uid);
      const privRef = doc(db, 'users', fbUser.uid, 'private', 'info');

      let publicData: UserPublic | null = null;
      let snapExists = false;

      try {
        const snap = await getDoc(userRef);
        const raw = snap.data();
        snapExists = snap.exists() && Boolean(raw);
        if (snapExists && raw) {
          publicData = {
            ...(raw as UserPublic),
            createdAt: normalizeTimestampToIso(raw.createdAt),
            updatedAt: normalizeTimestampToIso(raw.updatedAt),
          };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, userPath);
      }

      const nowIso = new Date().toISOString();

      if (!snapExists) {
        const safeName = sanitizeDisplayName(mergedExtra?.displayName ?? fbUser.displayName);
        const safeCity = mergedExtra?.preferredCity ?? 'Hyderabad';
        const safePhoto = (mergedExtra?.photoUrl ?? fbUser.photoURL ?? '').slice(0, 500);

        const publicPayload = {
          uid: fbUser.uid,
          displayName: safeName,
          preferredCity: safeCity,
          photoUrl: safePhoto,
          rolePreference: 'BOTH' as const,
          verificationStatus: 'UNVERIFIED' as const,
          phoneVerified: false,
          licenceVerified: false,
          vehicleVerified: false,
          insuranceVerified: false,
          ratingAvg: 0,
          ratingCount: 0,
          completedJourneys: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        try {
          await setDoc(userRef, publicPayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, userPath);
        }

        publicData = {
          ...publicPayload,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
      } else if (publicData && mergedExtra && (mergedExtra.preferredCity || mergedExtra.displayName || mergedExtra.photoUrl)) {
        const nextName = sanitizeDisplayName(mergedExtra.displayName ?? publicData.displayName);
        const nextCity = mergedExtra.preferredCity ?? publicData.preferredCity;
        const nextPhoto = (mergedExtra.photoUrl ?? publicData.photoUrl ?? '').slice(0, 500);
        try {
          await updateDoc(userRef, {
            displayName: nextName,
            preferredCity: nextCity,
            photoUrl: nextPhoto,
            updatedAt: serverTimestamp(),
          });
          publicData = {
            ...publicData,
            displayName: nextName,
            preferredCity: nextCity,
            photoUrl: nextPhoto,
            updatedAt: nowIso,
          };
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, userPath);
        }
      }

      if (publicData) {
        setCurrentUser(publicData);
      }

      // Ensure private PII doc exists and is synced
      let privSnapExists = false;
      let privData: UserPrivate | null = null;
      try {
        const privSnap = await getDoc(privRef);
        const rawPriv = privSnap.data();
        privSnapExists = privSnap.exists() && Boolean(rawPriv);
        if (privSnapExists && rawPriv) {
          privData = {
            ...(rawPriv as UserPrivate),
            updatedAt: normalizeTimestampToIso(rawPriv.updatedAt),
          };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, privatePath);
      }

      const safeEmail = (fbUser.email || 'commuter@saathiride.in').slice(0, 160);
      const safeMobile = (mergedExtra?.mobileNumber ?? '').trim().slice(0, 20);

      if (!privSnapExists) {
        const privPayload = {
          uid: fbUser.uid,
          email: safeEmail,
          mobileNumber: safeMobile,
          emergencyContactName: '',
          emergencyContactPhone: '',
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(privRef, privPayload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, privatePath);
        }
        privData = {
          uid: fbUser.uid,
          email: safeEmail,
          mobileNumber: safeMobile,
          emergencyContactName: '',
          emergencyContactPhone: '',
          updatedAt: nowIso,
        };
      } else if (privData && mergedExtra?.mobileNumber) {
        try {
          await updateDoc(privRef, {
            mobileNumber: safeMobile,
            updatedAt: serverTimestamp(),
          });
          privData = {
            ...privData,
            mobileNumber: safeMobile,
            updatedAt: nowIso,
          };
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, privatePath);
        }
      }

      if (privData) {
        setPrivateInfo(privData);
      }
    })();

    inFlightProfileRef.current[fbUser.uid] = task;
    try {
      await task;
    } finally {
      delete inFlightProfileRef.current[fbUser.uid];
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        sessionStorage.removeItem(DEMO_STORAGE_KEY);
        setFirebaseUser(fbUser);
        setIsDemoSession(false);
        try {
          await loadOrCreateFirestoreProfile(fbUser);
        } catch {
          // Error is already structured and logged by handleFirestoreError; explicit sign-in methods surface it to UI
        } finally {
          setAuthReady(true);
        }
      } else {
        setFirebaseUser(null);
        const savedDemo = sessionStorage.getItem(DEMO_STORAGE_KEY) as DemoAccountId | null;
        if (savedDemo) {
          const demoUser = DEMO_USERS_PUBLIC.find((u) => u.uid === savedDemo);
          if (demoUser) {
            setCurrentUser(demoUser);
            setPrivateInfo(DEMO_USERS_PRIVATE[savedDemo] ?? null);
            setIsDemoSession(true);
          }
        } else {
          setCurrentUser(null);
          setPrivateInfo(null);
          setIsDemoSession(false);
        }
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const enterDemoMode = (accountId: DemoAccountId) => {
    const demoUser = DEMO_USERS_PUBLIC.find((u) => u.uid === accountId);
    if (!demoUser) return;
    sessionStorage.setItem(DEMO_STORAGE_KEY, accountId);
    setFirebaseUser(null);
    setIsDemoSession(true);
    setCurrentUser(demoUser);
    setPrivateInfo(DEMO_USERS_PRIVATE[accountId] ?? null);
  };

  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    sessionStorage.removeItem(DEMO_STORAGE_KEY);
    setIsDemoSession(false);
    await loadOrCreateFirestoreProfile(cred.user);
  };

  const signInWithEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    sessionStorage.removeItem(DEMO_STORAGE_KEY);
    setIsDemoSession(false);
    await loadOrCreateFirestoreProfile(cred.user);
  };

  const registerWithEmail = async (payload: RegisterPayload) => {
    const cred = await createUserWithEmailAndPassword(
      auth,
      payload.email.trim(),
      payload.password
    );
    pendingExtraRef.current[cred.user.uid] = {
      displayName: payload.fullName.trim(),
      preferredCity: payload.preferredCity,
      mobileNumber: payload.mobileNumber,
      photoUrl: payload.photoUrl,
    };
    await updateProfile(cred.user, {
      displayName: payload.fullName.trim(),
      photoURL: payload.photoUrl || undefined,
    });
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email send is best-effort
    }
    sessionStorage.removeItem(DEMO_STORAGE_KEY);
    setIsDemoSession(false);
    await loadOrCreateFirestoreProfile(cred.user, {
      displayName: payload.fullName.trim(),
      preferredCity: payload.preferredCity,
      mobileNumber: payload.mobileNumber,
      photoUrl: payload.photoUrl,
    });
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    sessionStorage.removeItem(DEMO_STORAGE_KEY);
    setIsDemoSession(false);
    setCurrentUser(null);
    setPrivateInfo(null);
    if (auth.currentUser) {
      await firebaseSignOut(auth);
    }
  };

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    if (auth.currentUser) {
      const token = await auth.currentUser.getIdToken();
      return { Authorization: `Bearer ${token}` };
    }
    if (isDemoSession && currentUser) {
      return { 'x-demo-user-id': currentUser.uid };
    }
    return {};
  };

  const isAdmin =
    (Boolean(firebaseUser?.emailVerified) && firebaseUser?.email === ADMIN_EMAIL) ||
    (isDemoSession && currentUser?.uid === 'demo-admin-1');

  const updateLocalProfile = (updated: UserPublic, updatedPrivate?: UserPrivate) => {
    setCurrentUser(updated);
    if (updatedPrivate) setPrivateInfo(updatedPrivate);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        currentUser,
        privateInfo,
        isDemoSession,
        isAdmin,
        authReady,
        getAuthHeaders,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        enterDemoMode,
        updateLocalProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
