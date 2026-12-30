import { FirebaseError } from 'firebase/app';
import {
  createUserWithEmailAndPassword, reload, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
import { auth } from '../../services/firebase-auth';
import { clearLastActive, recordLastActive } from './idle-logout';

function client() {
  if (!auth) throw new Error('Konfigurasi Firebase belum tersedia.');
  return auth;
}

export async function login(email: string, password: string) {
  await signInWithEmailAndPassword(client(), email, password);
  await recordLastActive();
}

export async function register(email: string, password: string) {
  await createUserWithEmailAndPassword(client(), email, password);
  await recordLastActive();
}

export async function sendVerification() {
  const user = client().currentUser;
  if (user && !user.emailVerified) await sendEmailVerification(user);
}

export async function refreshVerification() {
  const user = client().currentUser;
  if (!user) return false;
  await reload(user);
  if (!user.emailVerified) return false;
  await user.getIdToken(true);
  return client().currentUser?.uid === user.uid;
}

export async function resetPassword(email: string) {
  try {
    await sendPasswordResetEmail(client(), email);
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'auth/user-not-found') throw error;
  }
}

export async function logout() {
  await clearLastActive();
  await signOut(client());
}

export function authMessage(error: unknown) {
  if (!(error instanceof FirebaseError)) return 'Layanan belum tersedia. Coba lagi.';
  switch (error.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/user-disabled':
      return 'Email atau kata sandi tidak dapat digunakan.';
    case 'auth/email-already-in-use':
      return 'Pendaftaran gagal. Coba masuk atau atur ulang kata sandi.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return 'Kata sandi belum memenuhi kebijakan keamanan.';
    case 'auth/invalid-email':
      return 'Periksa format alamat email.';
    case 'auth/network-request-failed':
      return 'Koneksi terputus. Periksa internet dan coba lagi.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Coba lagi nanti.';
    default:
      return 'Permintaan belum berhasil. Coba lagi.';
  }
}
