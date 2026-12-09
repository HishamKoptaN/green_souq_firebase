import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getStorage } from 'firebase-admin/storage';
import * as admin from 'firebase-admin';

if (!getApps().length) {
  initializeApp();
}

const firebaseConfig = (() => {
  try {
    return JSON.parse(process.env.FIREBASE_CONFIG ?? '{}');
  } catch {
    return {} as Record<string, string>;
  }
})();

/** Bucket name for uploads in both the emulator and production. */
export const bucketName = (): string =>
  process.env.STORAGE_BUCKET ||
  firebaseConfig.storageBucket ||
  `${firebaseConfig.projectId ?? process.env.GCLOUD_PROJECT ?? 'greensoouq-dev'}.firebasestorage.app`;

export const db = getFirestore();
export const auth = getAuth();
export const storage = () => getStorage().bucket(bucketName());
export { admin };
