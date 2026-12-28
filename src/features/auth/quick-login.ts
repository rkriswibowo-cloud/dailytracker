import * as SecureStore from 'expo-secure-store';

const QUICK_LOGIN_KEY = 'dailyspend.quick_login';

export type QuickLogin = { email: string; password: string };

export async function saveQuickLogin(email: string, password: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(QUICK_LOGIN_KEY, JSON.stringify({ email, password }));
  } catch {
    // Penyimpanan aman tidak tersedia; login sidik jari tetap nonaktif.
  }
}

export async function getQuickLogin(): Promise<QuickLogin | null> {
  try {
    const raw = await SecureStore.getItemAsync(QUICK_LOGIN_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof (parsed as QuickLogin).email === 'string' &&
      typeof (parsed as QuickLogin).password === 'string'
    ) {
      return parsed as QuickLogin;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearQuickLogin(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(QUICK_LOGIN_KEY);
  } catch {
    // Abaikan kegagalan penghapusan.
  }
}
