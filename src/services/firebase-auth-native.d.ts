import type { Persistence } from 'firebase/auth';

// Firebase exposes this helper in its React Native build. The facade's shared types omit it.
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
