import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth } from 'firebase/auth';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

function createAuth() {
  if (!config.apiKey || !config.projectId || !config.appId) return null;
  const existing = getApps().find(({ name }) => name === '[DEFAULT]');
  const client = existing ? getAuth(existing) : initializeAuth(initializeApp(config), {
    persistence: getReactNativePersistence(AsyncStorage),
  });
  client.languageCode = 'id';
  return client;
}

export const auth = createAuth();
