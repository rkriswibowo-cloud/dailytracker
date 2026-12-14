import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import { getAuth, sendEmailVerification, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { checkVerifiedLogin, isSpikeConfigured } from '../src/services/auth-spike.ts';

try {
  const sendVerification = process.argv.includes('--send-verification');
  const firebaseConfig = {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  };
  if (!Object.values(firebaseConfig).every(Boolean) || (!sendVerification && !isSpikeConfigured)) {
    throw new Error('Required Firebase or Apps Script configuration is incomplete.');
  }

  const input = readFileSync(0, 'utf8').trim();
  const { email, password } = JSON.parse(Buffer.from(input, 'base64').toString('utf8'));
  if (!email || !password) throw new Error('Enter both the test email and password.');

  if (sendVerification) {
    const auth = getAuth(initializeApp(firebaseConfig));
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    try {
      if (user.emailVerified) {
        console.log('The test account email is already verified.');
      } else {
        await sendEmailVerification(user);
        console.log('Verification email sent. Open the link before running the live check.');
      }
    } finally {
      await signOut(auth);
    }
  } else {
    await checkVerifiedLogin(email, password, randomUUID());
    console.log('Verified Firebase login and Apps Script authorization passed.');
  }
} catch (error) {
  console.error('Live authentication check failed.', error instanceof Error ? error.message : '');
  process.exitCode = 1;
}
