import { digestStringAsync, CryptoDigestAlgorithm } from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import Lock from 'lucide-react-native/icons/lock';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, TextInput, View } from 'react-native';
import { Button, Copy } from '../../components/ui/ui';
import { usePreferences } from '../../stores/preferences';
import { colors, font, radius, spacing } from '../../theme/tokens';

const PIN_HASH_KEY = 'dailyspend.pin_hash';

export async function saveAppPin(pin: string): Promise<void> {
  const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, pin);
  await SecureStore.setItemAsync(PIN_HASH_KEY, hash);
}

export async function hasAppPin(): Promise<boolean> {
  const existing = await SecureStore.getItemAsync(PIN_HASH_KEY);
  return Boolean(existing);
}

const INACTIVITY_MS = 120_000;

export function AppLockGate({ children }: { children: ReactNode }) {
  const { appLockEnabled, hydrate, hydrated } = usePreferences();
  const [locked, setLocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');
  const inactivityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!hydrated) void hydrate();
  }, [hydrated, hydrate]);

  const promptBiometric = useCallback(async () => {
    setError('');
    try {
      const available = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (available && enrolled) {
        const res = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Buka kunci DailySpend',
          fallbackLabel: 'Gunakan PIN',
          cancelLabel: 'Batal',
        });
        if (res.success) {
          setLocked(false);
          setPinInput('');
        }
      }
    } catch {
      // Fallback to PIN input if biometric prompt fails.
    }
  }, []);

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
        setLocked(true);
      } else if (state === 'active' && locked) {
        void promptBiometric();
      }
    });
    return () => sub.remove();
  }, [appLockEnabled, locked, promptBiometric]);

  async function verifyPin() {
    const stored = await SecureStore.getItemAsync(PIN_HASH_KEY);
    if (!stored) {
      setLocked(false);
      return;
    }
    const hashed = await digestStringAsync(CryptoDigestAlgorithm.SHA256, pinInput.trim());
    if (hashed === stored) {
      setLocked(false);
      setPinInput('');
      setError('');
    } else {
      setError('PIN tidak cocok.');
    }
  }

  if (!locked || !appLockEnabled) {
    return (
      <View style={{ flex: 1 }} onTouchStart={resetInactivity}>
        {children}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.card}>
        <View style={styles.icon}>
          <Lock size={28} color={colors.primary} />
        </View>
        <Copy accessibilityRole="header" style={styles.title}>
          Aplikasi Terkunci
        </Copy>
        <Copy style={styles.subtitle}>Gunakan biometrik atau masukkan PIN Anda untuk melanjutkan.</Copy>
        <Button label="Buka dengan Biometrik" onPress={() => void promptBiometric()} />
        <TextInput
          accessibilityLabel="PIN Aplikasi"
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          placeholder="Masukkan PIN (4–6 digit)"
          placeholderTextColor={colors.muted}
          value={pinInput}
          onChangeText={setPinInput}
          style={styles.input}
        />
        {error ? <Copy style={{ color: colors.dangerInk }}>{error}</Copy> : null}
        <Button label="Buka dengan PIN" secondary onPress={() => void verifyPin()} />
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
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
    fontFamily: font.regular,
    fontSize: 16,
    textAlign: 'center',
  },
});
