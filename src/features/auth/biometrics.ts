import * as LocalAuth from 'expo-local-authentication';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export async function detectBiometrics() {
  try {
    if (!(await LocalAuth.hasHardwareAsync())) return 'unsupported';
    return (await LocalAuth.isEnrolledAsync()) ? 'ready' : 'unenrolled';
  } catch {
    return 'unavailable';
  }
}

export function useBiometrics() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof detectBiometrics>> | 'checking'>('checking');
  useEffect(() => {
    const refresh = () => void detectBiometrics().then(setStatus);
    refresh();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, []);
  return status;
}

let lastBiometricSuccessAt = 0;
const RECENT_AUTH_WINDOW_MS = 15_000;

export async function authenticateBiometric(promptMessage: string) {
  const result = await LocalAuth.authenticateAsync({
    promptMessage,
    disableDeviceFallback: true,
    fallbackLabel: '',
    cancelLabel: 'Batal',
  });
  if (result.success) lastBiometricSuccessAt = Date.now();
  return result.success;
}

/**
 * Dipakai AppLockGate agar verifikasi sidik jari yang baru saja berhasil
 * (mis. dari tombol login sidik jari) tidak memicu prompt kedua saat tab dibuka.
 */
export function consumeRecentBiometricAuth(): boolean {
  const recent = Date.now() - lastBiometricSuccessAt < RECENT_AUTH_WINDOW_MS;
  lastBiometricSuccessAt = 0;
  return recent;
}
