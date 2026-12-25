import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'DailySpend',
  slug: 'dailyspend',
  scheme: 'dailyspend',
  version: '0.1.0',
  platforms: ['android'],
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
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
    'expo-local-authentication',
    'expo-notifications',
    '@react-native-community/datetimepicker',
    ['expo-image-picker', {
      photosPermission: 'DailySpend menggunakan galeri untuk memilih wallpaper halaman login.',
      cameraPermission: false,
      microphonePermission: false,
    }],
  ],
  runtimeVersion: {
    policy: 'appVersion',
  },
  updates: {
    url: 'https://u.expo.dev/834733c0-594f-4083-9735-60839edce402',
  },
  extra: {
    eas: {
      projectId: '834733c0-594f-4083-9735-60839edce402',
    },
  },
};

export default config;
