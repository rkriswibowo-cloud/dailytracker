import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

type PreferencesState = {
  theme: ThemeMode;
  appLockEnabled: boolean;
  dailyReminderEnabled: boolean;
  loginWallpaperUri: string | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  setDailyReminderEnabled: (enabled: boolean) => Promise<void>;
  setLoginWallpaperUri: (uri: string | null) => Promise<void>;
};

const THEME_KEY = 'dailyspend.theme';
const LOCK_KEY = 'dailyspend.applock';
const REMINDER_KEY = 'dailyspend.daily_reminder';
const WALLPAPER_KEY = 'dailyspend.login_wallpaper';

export const usePreferences = create<PreferencesState>((set) => ({
  theme: 'light',
  appLockEnabled: false,
  dailyReminderEnabled: false,
  loginWallpaperUri: null,
  hydrated: false,

  async hydrate() {
    try {
      const [themeRaw, lockRaw, reminderRaw, wallpaperRaw] = await Promise.all([
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(LOCK_KEY),
        AsyncStorage.getItem(REMINDER_KEY),
        AsyncStorage.getItem(WALLPAPER_KEY),
      ]);
      set({
        theme: themeRaw === 'dark' ? 'dark' : 'light',
        appLockEnabled: lockRaw === 'true',
        dailyReminderEnabled: reminderRaw === 'true',
        loginWallpaperUri: wallpaperRaw || null,
        hydrated: true,
      });
    } catch {
      set({ hydrated: true });
    }
  },

  async setTheme(theme) {
    set({ theme });
    await AsyncStorage.setItem(THEME_KEY, theme).catch(() => {});
  },

  async setAppLockEnabled(enabled) {
    set({ appLockEnabled: enabled });
    await AsyncStorage.setItem(LOCK_KEY, enabled ? 'true' : 'false').catch(() => {});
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
}));
