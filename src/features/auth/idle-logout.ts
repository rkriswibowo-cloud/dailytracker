import AsyncStorage from '@react-native-async-storage/async-storage';

export const AUTO_LOGOUT_MS = 10 * 60 * 1000;
const LAST_ACTIVE_KEY = 'dailyspend.last_active_at';

export function hasTimedOut(
  lastActiveAt: number | null,
  now: number,
  timeoutMs: number = AUTO_LOGOUT_MS,
): boolean {
  if (lastActiveAt === null || !Number.isFinite(lastActiveAt) || lastActiveAt <= 0) {
    return false;
  }
  return now - lastActiveAt >= timeoutMs;
}

export async function recordLastActive(now: number = Date.now()): Promise<void> {
  await AsyncStorage.setItem(LAST_ACTIVE_KEY, String(now)).catch(() => {});
}

export async function clearLastActive(): Promise<void> {
  await AsyncStorage.removeItem(LAST_ACTIVE_KEY).catch(() => {});
}

export async function getLastActive(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_ACTIVE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function isSessionExpired(now: number = Date.now()): Promise<boolean> {
  const lastActiveAt = await getLastActive();
  return hasTimedOut(lastActiveAt, now, AUTO_LOGOUT_MS);
}
