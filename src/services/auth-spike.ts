import { getApps, initializeApp } from 'firebase/app';
import { initializeAuth, inMemoryPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};
const apiUrl = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL;
const scriptUrl = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

export const isSpikeConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId &&
  apiUrl && scriptUrl.test(apiUrl),
);

export async function checkVerifiedLogin(email: string, password: string, requestId: string) {
  if (!isSpikeConfigured || !apiUrl) {
    throw new Error('Konfigurasi pengujian belum lengkap.');
  }

  const app = getApps().find(({ name }) => name === 'phase-zero') ??
    initializeApp(firebaseConfig, 'phase-zero');
  const auth = initializeAuth(app, { persistence: inMemoryPersistence });

  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password).catch(() => {
      throw new Error('Login gagal. Periksa akun uji, sandi, dan koneksi.');
    });
    if (!user.emailVerified) {
      throw new Error('Email akun uji belum diverifikasi.');
    }

    const idToken = await user.getIdToken(true).catch(() => {
      throw new Error('Sesi akun uji gagal diperbarui. Periksa koneksi dan coba lagi.');
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'auth.check', idToken, requestId, payload: {} }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Unexpected HTTP response');
      const result = await response.json();
      if (result?.ok !== true || result.requestId !== requestId || result.data?.uid !== user.uid) {
        throw new Error('Unexpected API response');
      }
    } catch {
      throw new Error('Otorisasi API gagal. Periksa deployment, konfigurasi, dan koneksi.');
    } finally {
      clearTimeout(timeout);
    }
  } finally {
    await signOut(auth);
  }
}
