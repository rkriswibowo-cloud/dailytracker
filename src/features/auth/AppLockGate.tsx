import Lock from 'lucide-react-native/icons/lock';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Button, Copy } from '../../components/ui/ui';
import { usePreferences } from '../../stores/preferences';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { logout } from './actions';
import { authenticateBiometric, consumeRecentBiometricAuth, useBiometrics } from './biometrics';

const INACTIVITY_MS = 120_000;

export function AppLockGate({ children }: { children: ReactNode }) {
  const { hydrated, hydrationFailed, hydrate } = usePreferences();
  if (!hydrated) {
    return hydrationFailed ? (
      <View style={styles.root}>
        <Button label="Gagal membaca pengaturan. Coba lagi" onPress={() => void hydrate()} />
      </View>
    ) : null;
  }
  return <SessionLock>{children}</SessionLock>;
}

function SessionLock({ children }: { children: ReactNode }) {
  const { appLockEnabled, biometricEnabled } = usePreferences();
  const [locked, setLocked] = useState(() => appLockEnabled && !consumeRecentBiometricAuth());
  const status = useBiometrics();
  const wasBackground = useRef(false);
  const prompting = useRef(false);
  const canPrompt = biometricEnabled && status === 'ready';
  const [verifying, setVerifying] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');
  const inactivityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const promptBiometric = useCallback(async () => {
    if (!canPrompt || prompting.current || AppState.currentState === 'background') return;
    prompting.current = true;
    setVerifying(true);
    setError('');
    try {
      if (await authenticateBiometric('Masuk ke DailySpend')) {
        setLocked(false);
      } else {
        setError('Biometrik gagal atau dibatalkan. Coba lagi atau masuk dengan email dan kata sandi.');
      }
    } catch {
      setError('Biometrik tidak tersedia. Masuk dengan email dan kata sandi.');
    } finally {
      prompting.current = false;
      setVerifying(false);
    }
  }, [canPrompt]);

  useEffect(() => {
    if (!locked || !appLockEnabled) return;
    const timer = setTimeout(() => void promptBiometric(), 100);
    return () => clearTimeout(timer);
  }, [locked, appLockEnabled, promptBiometric]);

  const resetInactivity = useCallback(() => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    if (!appLockEnabled || locked) return;
    inactivityTimer.current = setTimeout(() => {
      setLocked(true);
    }, INACTIVITY_MS);
  }, [appLockEnabled, locked]);

  useEffect(() => {
    resetInactivity();
    return () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [resetInactivity]);

  useEffect(() => {
    if (!appLockEnabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        wasBackground.current = true;
        setError('');
        setLocked(true);
      } else if (state === 'active' && locked && wasBackground.current) {
        wasBackground.current = false;
        void promptBiometric();
      }
    });
    return () => sub.remove();
  }, [appLockEnabled, locked, promptBiometric]);

  async function handleEmailLogin() {
    if (signingOut) return;
    setSigningOut(true);
    setError('');
    try {
      await logout();
    } catch {
      setSigningOut(false);
      setError('Gagal keluar. Periksa koneksi lalu coba lagi.');
    }
  }

  if (!locked || !appLockEnabled) {
    return (
      <View style={{ flex: 1 }} onTouchStart={resetInactivity}>
        {children}
      </View>
    );
  }

  const subtitle = canPrompt
    ? 'Gunakan biometrik untuk membuka aplikasi.'
    : status === 'checking'
      ? 'Memeriksa sensor biometrik...'
      : status === 'unenrolled'
        ? 'Biometrik belum terdaftar di HP ini. Daftarkan sidik jari atau wajah, lalu coba lagi.'
        : 'Biometrik tidak tersedia. Masuk dengan email dan kata sandi untuk melanjutkan.';

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <View style={styles.icon}>
          <Lock size={28} color={colors.primary} />
        </View>
        <Copy accessibilityRole="header" style={styles.title}>
          Aplikasi Terkunci
        </Copy>
        <Copy style={styles.subtitle}>{subtitle}</Copy>
        {canPrompt ? (
          <Button
            label="Masuk dengan Biometrik"
            busy={verifying}
            onPress={() => void promptBiometric()}
          />
        ) : null}
        {error ? (
          <Copy accessibilityLiveRegion="polite" style={styles.error}>
            {error}
          </Copy>
        ) : null}
        <Button
          label="Masuk dengan Email & Kata Sandi"
          secondary
          busy={signingOut}
          disabled={verifying}
          onPress={() => void handleEmailLogin()}
        />
        <Copy style={styles.hint}>
          Tidak ada PIN cadangan. Jika biometrik gagal, masuk ulang dengan email dan kata sandi.
        </Copy>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ink, justifyContent: 'center', padding: spacing.xl },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  title: { fontFamily: font.bold, fontSize: 22, textAlign: 'center' },
  subtitle: { color: colors.muted, textAlign: 'center', fontSize: 14 },
  error: { color: colors.dangerInk, textAlign: 'center', fontSize: 13 },
  hint: { color: colors.muted, textAlign: 'center', fontSize: 12 },
});
