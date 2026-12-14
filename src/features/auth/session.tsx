import { onIdTokenChanged, type User } from 'firebase/auth';
import { useEffect, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { auth } from '../../services/firebase-auth';
import { useFinanceStore } from '../../stores/finance';

type Session = { ready: boolean; user: User | null; verified: boolean };
const signedOut: Session = { ready: true, user: null, verified: false };
export const useSession = create<Session>(() => ({ ...signedOut, ready: !auth }));

function triggerBackgroundSync(user: User) {
  if (!process.env.EXPO_PUBLIC_APPS_SCRIPT_URL) return;
  void user
    .getIdToken()
    .then((token) => useFinanceStore.getState().syncNow(token))
    .catch(() => {});
}

export function SessionProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (!auth) return;
    return onIdTokenChanged(
      auth,
      (user) => {
        const verified = user?.emailVerified === true;
        useSession.setState({ ready: true, user, verified });
        if (user && verified) {
          void useFinanceStore
            .getState()
            .loadForUser(user.uid, user.email ?? '', user.displayName)
            .then(() => triggerBackgroundSync(user));
        } else {
          void useFinanceStore.getState().reset();
        }
      },
      () => {
        useSession.setState(signedOut);
        void useFinanceStore.getState().reset();
      },
    );
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const { user, verified } = useSession.getState();
      if (user && verified) triggerBackgroundSync(user);
    });
    return () => sub.remove();
  }, []);

  return children;
}
