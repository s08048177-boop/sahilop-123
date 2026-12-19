import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { AnalyzedProject, AndroidConfig, ScreenOrientation } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
  path: string | null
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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface SavedProjectRecord {
  id: string;
  ownerId: string;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  orientation: ScreenOrientation;
  themeColor: string;
  statusBarColor: string;
  zipFileName: string;
  totalFiles: number;
  updatedAtMs: number;
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await syncUserProfile(result.user);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function clampString(value: string, maxLen: number, fallback = ''): string {
  const clean = (value || fallback).trim();
  return clean.slice(0, maxLen);
}

function safeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 100);
  return cleaned.length > 0 ? cleaned : `proj-${Date.now()}`;
}

export async function syncUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = clampString(user.displayName || '', 100, 'Google User');
  const email = clampString(user.email, 200);
  const photoURL = clampString(user.photoURL || '', 500, '');

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          displayName,
          email,
          photoURL,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProjectConfig(
  userId: string,
  project: AnalyzedProject,
  config: AndroidConfig
): Promise<string> {
  const validPkg = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,}$/.test(config.packageId.trim())
    ? config.packageId.trim()
    : 'com.app.myapp';
  const projectId = safeDocId(validPkg.replace(/\./g, '_'));
  const path = `users/${userId}/projects/${projectId}`;
  const ref = doc(db, 'users', userId, 'projects', projectId);

  const safeTheme = /^#[0-9a-fA-F]{6}$/.test(config.themeColor) ? config.themeColor : '#15803d';
  const safeStatus = /^#[0-9a-fA-F]{6}$/.test(config.statusBarColor)
    ? config.statusBarColor
    : '#14532d';

  const basePayload = {
    appName: clampString(config.appName, 80, 'My App'),
    packageId: clampString(validPkg, 120),
    versionName: clampString(config.versionName, 32, '1.0.0'),
    versionCode: Math.min(2147483647, Math.max(1, Math.round(config.versionCode || 1))),
    minSdk: Math.min(35, Math.max(21, Math.round(config.minSdk || 23))),
    targetSdk: Math.min(36, Math.max(21, Math.round(config.targetSdk || 34))),
    orientation: config.orientation,
    themeColor: safeTheme,
    statusBarColor: safeStatus,
    zipFileName: clampString(project.zipFileName, 160, 'project.zip'),
    totalFiles: Math.min(50000, Math.max(0, Math.round(project.totalFiles || 0))),
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        id: projectId,
        ownerId: userId,
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          ...basePayload,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    return projectId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadSavedProjects(userId: string): Promise<SavedProjectRecord[]> {
  const path = `users/${userId}/projects`;
  try {
    const q = query(
      collection(db, 'users', userId, 'projects'),
      where('ownerId', '==', userId),
      orderBy('updatedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updated = data.updatedAt && typeof data.updatedAt.toMillis === 'function'
        ? data.updatedAt.toMillis()
        : Date.now();
      return {
        id: d.id,
        ownerId: String(data.ownerId || userId),
        appName: String(data.appName || 'My App'),
        packageId: String(data.packageId || 'com.app.myapp'),
        versionName: String(data.versionName || '1.0.0'),
        versionCode: Number(data.versionCode || 1),
        minSdk: Number(data.minSdk || 23),
        targetSdk: Number(data.targetSdk || 34),
        orientation: (data.orientation || 'portrait') as ScreenOrientation,
        themeColor: String(data.themeColor || '#15803d'),
        statusBarColor: String(data.statusBarColor || '#14532d'),
        zipFileName: String(data.zipFileName || 'project.zip'),
        totalFiles: Number(data.totalFiles || 0),
        updatedAtMs: updated,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteSavedProject(userId: string, projectId: string): Promise<void> {
  const path = `users/${userId}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
