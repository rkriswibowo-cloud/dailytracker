import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { logout } from './actions';
import { isSessionExpired, recordLastActive } from './idle-logout';

/**
 * Memantau waktu terakhir aplikasi dibuka/aktif.
 * Jika sudah login tetapi tidak dibuka selama >= 10 menit, otomatis logout.
 */
export function IdleLogoutWatcher() {
  const loggingOut = useRef(false);

  useEffect(() => {
    let active = true;

    async function checkTimeoutAndTouch() {
      if (loggingOut.current) return;
      const expired = await isSessionExpired();
      if (!active || loggingOut.current) return;
      if (expired) {
        loggingOut.current = true;
        await logout().catch(() => {
          loggingOut.current = false;
        });
        return;
      }
      await recordLastActive();
    }

    void checkTimeoutAndTouch();

    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        void recordLastActive();
      } else if (state === 'active') {
        void checkTimeoutAndTouch();
      }
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  return null;
}
