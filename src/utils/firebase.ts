/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_SEEDS,
  DEFAULT_UPGRADES,
  normalizeUpgrades,
  type Language,
  type SavedProgress,
} from '../types/game';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (client is offline).');
      return false;
    }
    // A permission-denied or not-found response still confirms network reachability.
    return true;
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  language: Language,
  termsAccepted = true,
): Promise<void> {
  const profilePath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safeEmail = (email || '').slice(0, 254);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: uid,
        email: safeEmail,
        language,
        termsAccepted: Boolean(termsAccepted),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        language,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }
}

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function sanitizeProgressForCloud(uid: string, p: SavedProgress) {
  return {
    ownerId: uid,
    money: clampNumber(p.money, 0, 100000000, 5500),
    goalCount: clampNumber(p.goalCount, 0, 100000, 0),
    waterLevel: clampNumber(p.waterLevel, 0, 10000, 100),
    maxWater: clampNumber(p.maxWater, 1, 10000, 100),
    seeds: {
      lettuce: clampNumber(p.seeds?.lettuce ?? DEFAULT_SEEDS.lettuce, 0, 99999, 0),
      herb: clampNumber(p.seeds?.herb ?? DEFAULT_SEEDS.herb, 0, 99999, 0),
      tomato: clampNumber(p.seeds?.tomato ?? DEFAULT_SEEDS.tomato, 0, 99999, 0),
      strawberry: clampNumber(p.seeds?.strawberry ?? DEFAULT_SEEDS.strawberry, 0, 99999, 0),
    },
    fertilizerCount: clampNumber(p.fertilizerCount, 0, 100000, 10),
    harvestedBasket: (p.harvestedBasket || []).slice(0, 40).map((item) => ({
      cropType: item.cropType,
      value: clampNumber(item.value, 0, 100000, 0),
    })),
    basketPacked: Boolean(p.basketPacked),
    selectedCrop: p.selectedCrop || 'lettuce',
    upgrades: {
      waterCapacityLevel: clampNumber(
        Number(p.upgrades?.waterCapacityLevel ?? DEFAULT_UPGRADES.waterCapacityLevel),
        0,
        10,
        0,
      ),
      basketCapacityLevel: clampNumber(
        Number(p.upgrades?.basketCapacityLevel ?? DEFAULT_UPGRADES.basketCapacityLevel),
        0,
        10,
        0,
      ),
      fertilizerLevel: clampNumber(
        Math.max(
          Number(p.upgrades?.fertilizerLevel ?? DEFAULT_UPGRADES.fertilizerLevel),
          p.upgrades?.doubleFertilizer ? 1 : 0,
        ),
        0,
        10,
        0,
      ),
      harvestBonusLevel: clampNumber(
        Number(p.upgrades?.harvestBonusLevel ?? DEFAULT_UPGRADES.harvestBonusLevel),
        0,
        10,
        0,
      ),
      fastWatering: Boolean(p.upgrades?.fastWatering),
      autoIrrigation: Boolean(p.upgrades?.autoIrrigation),
      doubleFertilizer:
        Boolean(p.upgrades?.doubleFertilizer) ||
        Number(p.upgrades?.fertilizerLevel ?? 0) >= 1,
      extraHydroUnlocked: Boolean(p.upgrades?.extraHydroUnlocked),
      extraBedsUnlocked: Boolean(p.upgrades?.extraBedsUnlocked),
    },
    orders: (p.orders || []).slice(0, 5).map((o) => ({
      id: Number(o.id),
      client: String(o.client).slice(0, 60),
      cropType: o.cropType,
      required: Number(o.required),
      delivered: Number(o.delivered),
      bonusMoney: Number(o.bonusMoney),
      bonusGoal: Number(o.bonusGoal),
      ...(o.tier ? { tier: o.tier } : {}),
      ...(typeof o.scaledDay === 'number' ? { scaledDay: Number(o.scaledDay) } : {}),
    })),
    nextOrderId: clampNumber(p.nextOrderId, 1, 1000000, 4),
    dayStats: {
      dayNumber: Number(p.dayStats?.dayNumber ?? 1),
      dayTime: Number(p.dayStats?.dayTime ?? 0),
      harvestedToday: Number(p.dayStats?.harvestedToday ?? 0),
      earnedToday: Number(p.dayStats?.earnedToday ?? 0),
      plantedToday: Number(p.dayStats?.plantedToday ?? 0),
      ordersCompletedToday: Number(p.dayStats?.ordersCompletedToday ?? 0),
      totalHarvested: clampNumber(
        Number(p.dayStats?.totalHarvested ?? p.dayStats?.harvestedToday ?? 0),
        0,
        100000000,
        0,
      ),
      totalEarned: clampNumber(
        Number(p.dayStats?.totalEarned ?? p.dayStats?.earnedToday ?? 0),
        0,
        1000000000,
        0,
      ),
      totalOrdersCompleted: clampNumber(
        Number(p.dayStats?.totalOrdersCompleted ?? p.dayStats?.ordersCompletedToday ?? 0),
        0,
        10000000,
        0,
      ),
    },
    plots: (p.plots || []).slice(0, 16).map((pl) => ({
      id: Number(pl.id),
      kind: pl.kind,
      state: pl.state,
      cropType: pl.cropType,
      growth: Number(pl.growth),
      watered: Boolean(pl.watered),
      bonusYield: Boolean(pl.bonusYield),
      unlocked: Boolean(pl.unlocked),
    })),
    playerPos: {
      x: clampNumber(p.playerPos?.x ?? 0, -50, 50, 0),
      z: clampNumber(p.playerPos?.z ?? 5.4, -50, 50, 5.4),
    },
    playerYaw: clampNumber(p.playerYaw, -100, 100, 0),
    playerPitch: clampNumber(p.playerPitch, -Math.PI, Math.PI, -0.05),
    tutorialStep: clampNumber(p.tutorialStep, 0, 20, 0),
  };
}

export async function saveCloudProgress(
  uid: string,
  email: string,
  language: Language,
  progress: SavedProgress,
): Promise<void> {
  await ensureUserProfile(uid, email, language, true);
  const savePath = `users/${uid}/greenhouseSaves/main`;
  const ref = doc(db, 'users', uid, 'greenhouseSaves', 'main');
  const payload = sanitizeProgressForCloud(uid, progress);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const { ownerId: _ownerId, ...mutableFields } = payload;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, savePath);
  }
}

export async function loadCloudProgress(uid: string): Promise<SavedProgress | null> {
  const savePath = `users/${uid}/greenhouseSaves/main`;
  const ref = doc(db, 'users', uid, 'greenhouseSaves', 'main');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      money: Number(data.money ?? 5500),
      goalCount: Number(data.goalCount ?? 0),
      waterLevel: Number(data.waterLevel ?? 100),
      maxWater: Number(data.maxWater ?? 100),
      seeds: (data.seeds as SavedProgress['seeds']) || { ...DEFAULT_SEEDS },
      fertilizerCount: Number(data.fertilizerCount ?? 10),
      harvestedBasket: (data.harvestedBasket as SavedProgress['harvestedBasket']) || [],
      basketPacked: Boolean(data.basketPacked),
      selectedCrop: (data.selectedCrop as SavedProgress['selectedCrop']) || 'lettuce',
      upgrades: normalizeUpgrades(data.upgrades as Partial<SavedProgress['upgrades']>),
      orders: (data.orders as SavedProgress['orders']) || [],
      nextOrderId: Number(data.nextOrderId ?? 4),
      dayStats: (() => {
        const rawDs = (data.dayStats as Partial<SavedProgress['dayStats']>) || {};
        const harvestedToday = Number(rawDs.harvestedToday ?? 0);
        const earnedToday = Number(rawDs.earnedToday ?? 0);
        const ordersCompletedToday = Number(rawDs.ordersCompletedToday ?? 0);
        return {
          dayNumber: Number(rawDs.dayNumber ?? 1),
          dayTime: Number(rawDs.dayTime ?? 0),
          harvestedToday,
          earnedToday,
          plantedToday: Number(rawDs.plantedToday ?? 0),
          ordersCompletedToday,
          totalHarvested: Math.max(harvestedToday, Number(rawDs.totalHarvested ?? harvestedToday)),
          totalEarned: Math.max(earnedToday, Number(rawDs.totalEarned ?? earnedToday)),
          totalOrdersCompleted: Math.max(
            ordersCompletedToday,
            Number(rawDs.totalOrdersCompleted ?? ordersCompletedToday),
          ),
        };
      })(),
      plots: (data.plots as SavedProgress['plots']) || [],
      playerPos: (data.playerPos as SavedProgress['playerPos']) || { x: 0, z: 5.4 },
      playerYaw: Number(data.playerYaw ?? 0),
      playerPitch: Number(data.playerPitch ?? -0.05),
      tutorialStep: Number(data.tutorialStep ?? 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

export async function signInEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerEmail(
  email: string,
  password: string,
  language: Language,
  termsAccepted: boolean,
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await ensureUserProfile(cred.user.uid, cred.user.email || email.trim(), language, termsAccepted);
  return cred.user;
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signInWithGoogle(language: Language): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(cred.user.uid, cred.user.email || '', language, true);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function mapAuthError(error: unknown, lang: Language): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error);

  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return lang === 'es'
      ? 'Correo o contraseña incorrectos.'
      : 'Incorrect email or password.';
  }
  if (code === 'auth/email-already-in-use') {
    return lang === 'es'
      ? 'Ese correo ya está registrado. Prueba iniciar sesión.'
      : 'That email is already registered. Try signing in.';
  }
  if (code === 'auth/weak-password') {
    return lang === 'es'
      ? 'La contraseña es muy débil (mínimo 6 caracteres).'
      : 'Password is too weak (minimum 6 characters).';
  }
  if (code === 'auth/invalid-email') {
    return lang === 'es' ? 'El formato del correo no es válido.' : 'Invalid email address format.';
  }
  if (code === 'auth/too-many-requests') {
    return lang === 'es'
      ? 'Demasiados intentos. Espera un momento antes de intentar de nuevo.'
      : 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return lang === 'es'
      ? 'Activa el proveedor Correo/Contraseña en Firebase Console (o usa Google en el botón de la nube).'
      : 'Enable Email/Password sign-in in Firebase Console (or use Google via the cloud button).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return lang === 'es' ? 'Ventana de acceso cerrada antes de completar.' : 'Sign-in popup closed before completion.';
  }
  return lang === 'es'
    ? `Error de autenticación: ${msg.slice(0, 80)}`
    : `Authentication error: ${msg.slice(0, 80)}`;
}
