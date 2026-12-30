import type { ExpoConfig } from 'expo/config';

const easProjectId = '834733c0-594f-4083-9735-60839edce402';

const config: ExpoConfig = {
  name: 'DailySpend',
  slug: 'dailyspend',
  scheme: 'dailyspend',
  version: '0.1.0',
  runtimeVersion: { policy: 'appVersion' },
  platforms: ['android', 'ios'],
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  updates: {
    url: `https://u.expo.dev/${easProjectId}`,
    enabled: true,
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 3000,
  },
  ios: {
    bundleIdentifier: 'com.ronykriswibowo.dailyspend',
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: 'com.ronykriswibowo.dailyspend',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#000000',
    },
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-sqlite',
    'expo-secure-store',
    ['expo-local-authentication', { faceIDPermission: 'Izinkan DailySpend menggunakan Face ID untuk membuka aplikasi.' }],
    'expo-updates',
    'expo-notifications',
    '@react-native-community/datetimepicker',
    ['expo-image-picker', {
      photosPermission: 'DailySpend menggunakan galeri untuk memilih wallpaper halaman login.',
      cameraPermission: false,
      microphonePermission: false,
    }],
  ],
  extra: {
    eas: {
      projectId: easProjectId,
    },
  },
};

export default config;
