import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark';

type PreferencesState = {
  theme: ThemeMode;
  appLockEnabled: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
};

const THEME_KEY = 'dailyspend.theme';
const LOCK_KEY = 'dailyspend.applock';

export const usePreferences = create<PreferencesState>((set) => ({
  theme: 'light',
  appLockEnabled: false,
  hydrated: false,

  async hydrate() {
    try {
      const [themeRaw, lockRaw] = await Promise.all([
        AsyncStorage.getItem(THEME_KEY),
        AsyncStorage.getItem(LOCK_KEY),
      ]);
      set({
        theme: themeRaw === 'dark' ? 'dark' : 'light',
        appLockEnabled: lockRaw === 'true',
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
}));
