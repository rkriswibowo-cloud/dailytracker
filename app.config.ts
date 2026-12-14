import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'DailySpend',
  slug: 'dailyspend',
  scheme: 'dailyspend',
  version: '0.1.0',
  platforms: ['android'],
  userInterfaceStyle: 'automatic',
  android: {
    package: 'com.ronykriswibowo.dailyspend',
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-sqlite',
    'expo-secure-store',
    'expo-local-authentication',
    'expo-notifications',
    '@react-native-community/datetimepicker',
  ],
};

export default config;
