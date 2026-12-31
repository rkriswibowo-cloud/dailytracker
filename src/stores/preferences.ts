import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

type PreferencesState = {
  theme: ThemeMode;
  appLockEnabled: boolean;
  biometricEnabled: boolean;
  dailyReminderEnabled: boolean;
  loginWallpaperUri: string | null;
  savingsTarget: number | null;
  hydrated: boolean;
  hydrationFailed: boolean;
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  setDailyReminderEnabled: (enabled: boolean) => Promise<void>;
  setLoginWallpaperUri: (uri: string | null) => Promise<void>;
  setSavingsTarget: (target: number | null) => Promise<void>;
};

const THEME_KEY = 'dailyspend.theme';
const LOCK_KEY = 'dailyspend.applock';
const REMINDER_KEY = 'dailyspend.daily_reminder';
const WALLPAPER_KEY = 'dailyspend.login_wallpaper';
const SAVINGS_TARGET_KEY = 'dailyspend.savings_target';

export const usePreferences = create<PreferencesState>((set) => ({
  theme: 'light',
  appLockEnabled: false,
  biometricEnabled: false,
  dailyReminderEnabled: false,
  loginWallpaperUri: null,
  savingsTarget: null,
  hydrated: false,
  hydrationFailed: false,

  async hydrate() {
    try {
      const [themeRaw, lockRaw, reminderRaw, wallpaperRaw, targetRaw] = await Promise.all([
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(LOCK_KEY),
        AsyncStorage.getItem(REMINDER_KEY),
        AsyncStorage.getItem(WALLPAPER_KEY),
        AsyncStorage.getItem(SAVINGS_TARGET_KEY),
      ]);
      // Mode lama 'pin' tidak lagi didukung: kunci aplikasi sekarang hanya biometrik.
      const biometricLockEnabled = lockRaw === 'true';
      const parsedTarget = targetRaw ? Number(targetRaw) : NaN;
      const savingsTarget = Number.isSafeInteger(parsedTarget) && parsedTarget > 0 ? parsedTarget : null;
      set({
        theme: themeRaw === 'dark' ? 'dark' : 'light',
        appLockEnabled: biometricLockEnabled,
        biometricEnabled: biometricLockEnabled,
        dailyReminderEnabled: reminderRaw === 'true',
        loginWallpaperUri: wallpaperRaw || null,
        savingsTarget,
        hydrated: true,
        hydrationFailed: false,
      });
    } catch {
      set({ hydrationFailed: true });
    }
  },

  async setTheme(theme) {
    set({ theme });
    await AsyncStorage.setItem(THEME_KEY, theme).catch(() => {});
  },

  async setAppLockEnabled(enabled) {
    await AsyncStorage.setItem(LOCK_KEY, enabled ? 'true' : 'false').catch(() => {});
    set({ appLockEnabled: enabled, biometricEnabled: enabled });
  },

  async setDailyReminderEnabled(enabled) {
    set({ dailyReminderEnabled: enabled });
    await AsyncStorage.setItem(REMINDER_KEY, enabled ? 'true' : 'false').catch(() => {});
  },

  async setLoginWallpaperUri(uri) {
    set({ loginWallpaperUri: uri });
    if (uri) {
      await AsyncStorage.setItem(WALLPAPER_KEY, uri).catch(() => {});
    } else {
      await AsyncStorage.removeItem(WALLPAPER_KEY).catch(() => {});
    }
  },

  async setSavingsTarget(target) {
    const valid = target !== null && Number.isSafeInteger(target) && target > 0 ? target : null;
    set({ savingsTarget: valid });
    if (valid !== null) {
      await AsyncStorage.setItem(SAVINGS_TARGET_KEY, String(valid)).catch(() => {});
    } else {
      await AsyncStorage.removeItem(SAVINGS_TARGET_KEY).catch(() => {});
    }
  },
}));
