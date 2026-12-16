import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase';
import { type AvailabilityStatus, type UserProfile, UserRole } from '../types/domain';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  sanitizeText,
  VALIDATION_LIMITS,
} from '../lib/validationConstants';

export interface SignupInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO;
  organizationName?: string;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  needsProfileCompletion: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signupWithEmail: (input: SignupInput) => Promise<UserProfile>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile | null>;
  loginWithGoogle: () => Promise<{ needsCompletion: boolean; profile: UserProfile | null }>;
  completeOAuthProfile: (input: {
    fullName: string;
    phone: string;
    role: UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO;
    organizationName?: string;
  }) => Promise<UserProfile>;
  requestPasswordReset: (email: string) => Promise<void>;
  updateOwnProfile: (updates: {
    fullName?: string;
    phone?: string;
    organizationName?: string;
    skills?: string[];
    availability?: AvailabilityStatus;
    currentLat?: number;
    currentLng?: number;
  }) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email address already exists.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password does not meet security requirements.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email address or password.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completion.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized for Google Sign-In in Firebase Console (Authentication > Settings > Authorized domains).';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication > Sign-in method). Enable Email/Password or use Google Sign-In.';
    case 'auth/network-request-failed':
      return 'Network error while contacting authentication service. Please check your connection.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed.';
  }
}

export function getDashboardPathForRole(role?: UserRole): string {
  switch (role) {
    case UserRole.ADMIN:
      return '/admin';
    case UserRole.VOLUNTEER:
      return '/volunteer';
    case UserRole.NGO:
      return '/ngo';
    default:
      return '/public';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsProfileCompletion, setNeedsProfileCompletion] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const signupInProgressRef = useRef(false);

  const loadUserProfile = useCallback(async (fbUser: FirebaseUser): Promise<UserProfile | null> => {
    try {
      const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid)).catch(() => null);
      const isBootstrappedAdmin =
        fbUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
        fbUser.emailVerified;
      const hasAdminGrant = Boolean(adminSnap && adminSnap.exists());

      if (!userSnap.exists()) {
        // Auto-provision ONLY the bootstrapped primary administrator profile if verified Google Sign-In
        if (isBootstrappedAdmin) {
          const adminProfile: UserProfile = {
            uid: fbUser.uid,
            fullName: sanitizeText(fbUser.displayName || 'System Administrator', 100),
            email: fbUser.email || BOOTSTRAPPED_ADMIN_EMAIL,
            phone: 'Not Provided',
            role: UserRole.ADMIN,
            isDemo: false,
            createdBy: fbUser.uid,
            updatedBy: fbUser.uid,
          };
          await setDoc(doc(db, 'users', fbUser.uid), {
            ...adminProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(adminProfile);
          setNeedsProfileCompletion(false);
          return adminProfile;
        }
        setProfile(null);
        setNeedsProfileCompletion(true);
        return null;
      }

      const data = userSnap.data() as UserProfile;
      const effectiveRole =
        isBootstrappedAdmin || hasAdminGrant ? UserRole.ADMIN : data.role;
      const resolvedProfile: UserProfile = {
        ...data,
        uid: fbUser.uid,
        role: effectiveRole,
      };
      setProfile(resolvedProfile);
      setNeedsProfileCompletion(false);
      return resolvedProfile;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setProfile(null);
        setNeedsProfileCompletion(false);
        setAuthReady(true);
        return;
      }
      if (signupInProgressRef.current) {
        setAuthReady(true);
        return;
      }
      try {
        await loadUserProfile(fbUser);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to load user profile.');
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [loadUserProfile]);

  const signupWithEmail = async (input: SignupInput): Promise<UserProfile> => {
    setAuthError(null);
    // Security guard: public signup can never request admin
    const allowedRoles = new Set<UserRole>([UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO]);
    if (!allowedRoles.has(input.role)) {
      throw new Error('Invalid registration role selected.');
    }

    signupInProgressRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
      await updateProfile(cred.user, {
        displayName: sanitizeText(input.fullName, VALIDATION_LIMITS.FULL_NAME_MAX),
      });
      await sendEmailVerification(cred.user).catch(() => {});

      const userDoc: Record<string, unknown> = {
        uid: cred.user.uid,
        fullName: sanitizeText(input.fullName, VALIDATION_LIMITS.FULL_NAME_MAX),
        email: sanitizeText(input.email.trim().toLowerCase(), VALIDATION_LIMITS.EMAIL_MAX),
        phone: sanitizeText(input.phone, VALIDATION_LIMITS.PHONE_MAX),
        role: input.role,
        isDemo: false,
        createdBy: cred.user.uid,
        updatedBy: cred.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (input.role === UserRole.NGO && input.organizationName) {
        userDoc.organizationName = sanitizeText(input.organizationName, VALIDATION_LIMITS.ORG_NAME_MAX);
      }
      if (input.role === UserRole.VOLUNTEER) {
        userDoc.skills = [];
        userDoc.availability = 'Available';
      }

      await setDoc(doc(db, 'users', cred.user.uid), userDoc);
      const createdProfile: UserProfile = {
        uid: cred.user.uid,
        fullName: userDoc.fullName as string,
        email: userDoc.email as string,
        phone: userDoc.phone as string,
        role: input.role,
        organizationName: userDoc.organizationName as string | undefined,
        skills: userDoc.skills as string[] | undefined,
        availability: userDoc.availability as AvailabilityStatus | undefined,
        isDemo: false,
        createdBy: cred.user.uid,
        updatedBy: cred.user.uid,
      };
      setFirebaseUser(cred.user);
      setProfile(createdProfile);
      setNeedsProfileCompletion(false);
      return createdProfile;
    } catch (err) {
      const message = mapFirebaseAuthError(err);
      setAuthError(message);
      throw new Error(message);
    } finally {
      signupInProgressRef.current = false;
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<UserProfile | null> => {
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setFirebaseUser(cred.user);
      return await loadUserProfile(cred.user);
    } catch (err) {
      const message = mapFirebaseAuthError(err);
      setAuthError(message);
      throw new Error(message);
    }
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(cred.user);
      const loaded = await loadUserProfile(cred.user);
      return {
        needsCompletion: !loaded,
        profile: loaded,
      };
    } catch (err) {
      const message = mapFirebaseAuthError(err);
      setAuthError(message);
      throw new Error(message);
    }
  };

  const completeOAuthProfile = async (input: {
    fullName: string;
    phone: string;
    role: UserRole.PUBLIC | UserRole.VOLUNTEER | UserRole.NGO;
    organizationName?: string;
  }): Promise<UserProfile> => {
    if (!firebaseUser) {
      throw new Error('No authenticated user session found.');
    }
    const allowedRoles = new Set<UserRole>([UserRole.PUBLIC, UserRole.VOLUNTEER, UserRole.NGO]);
    if (!allowedRoles.has(input.role)) {
      throw new Error('Invalid registration role.');
    }

    const userDoc: Record<string, unknown> = {
      uid: firebaseUser.uid,
      fullName: sanitizeText(input.fullName, VALIDATION_LIMITS.FULL_NAME_MAX),
      email: sanitizeText(firebaseUser.email || '', VALIDATION_LIMITS.EMAIL_MAX),
      phone: sanitizeText(input.phone, VALIDATION_LIMITS.PHONE_MAX),
      role: input.role,
      isDemo: false,
      createdBy: firebaseUser.uid,
      updatedBy: firebaseUser.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.role === UserRole.NGO && input.organizationName) {
      userDoc.organizationName = sanitizeText(input.organizationName, VALIDATION_LIMITS.ORG_NAME_MAX);
    }
    if (input.role === UserRole.VOLUNTEER) {
      userDoc.skills = [];
      userDoc.availability = 'Available';
    }

    try {
      await setDoc(doc(db, 'users', firebaseUser.uid), userDoc);
      const created: UserProfile = {
        uid: firebaseUser.uid,
        fullName: userDoc.fullName as string,
        email: userDoc.email as string,
        phone: userDoc.phone as string,
        role: input.role,
        organizationName: userDoc.organizationName as string | undefined,
        skills: userDoc.skills as string[] | undefined,
        availability: userDoc.availability as AvailabilityStatus | undefined,
        isDemo: false,
        createdBy: firebaseUser.uid,
        updatedBy: firebaseUser.uid,
      };
      setProfile(created);
      setNeedsProfileCompletion(false);
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${firebaseUser.uid}`);
    }
  };

  const requestPasswordReset = async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      const message = mapFirebaseAuthError(err);
      setAuthError(message);
      throw new Error(message);
    }
  };

  const updateOwnProfile = async (updates: {
    fullName?: string;
    phone?: string;
    organizationName?: string;
    skills?: string[];
    availability?: AvailabilityStatus;
    currentLat?: number;
    currentLng?: number;
  }) => {
    if (!firebaseUser || !profile) throw new Error('Not signed in.');
    const patch: Record<string, unknown> = {
      updatedBy: firebaseUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) {
      patch.fullName = sanitizeText(updates.fullName, VALIDATION_LIMITS.FULL_NAME_MAX);
    }
    if (updates.phone !== undefined) {
      patch.phone = sanitizeText(updates.phone, VALIDATION_LIMITS.PHONE_MAX);
    }
    if (updates.organizationName !== undefined) {
      patch.organizationName = sanitizeText(updates.organizationName, VALIDATION_LIMITS.ORG_NAME_MAX);
    }
    if (updates.skills !== undefined) {
      patch.skills = updates.skills.slice(0, 10).map((s) => sanitizeText(s, 60));
    }
    if (updates.availability !== undefined) {
      patch.availability = updates.availability;
    }
    if (updates.currentLat !== undefined) {
      patch.currentLat = Number(updates.currentLat);
    }
    if (updates.currentLng !== undefined) {
      patch.currentLng = Number(updates.currentLng);
    }

    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), patch);
      await loadUserProfile(firebaseUser);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
    }
  };

  const refreshProfile = async () => {
    if (firebaseUser) {
      await loadUserProfile(firebaseUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
    setFirebaseUser(null);
    setProfile(null);
    setNeedsProfileCompletion(false);
    setAuthError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        needsProfileCompletion,
        authError,
        clearAuthError: () => setAuthError(null),
        signupWithEmail,
        loginWithEmail,
        loginWithGoogle,
        completeOAuthProfile,
        requestPasswordReset,
        updateOwnProfile,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
