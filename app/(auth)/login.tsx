import { Batik, ocean } from '../../src/features/auth/Batik';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Fingerprint from 'lucide-react-native/icons/fingerprint-pattern';
import { useState } from 'react';
import { ActivityIndicator, ImageBackground, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notify } from '../../src/components/ui/AppToast';
import { Copy } from '../../src/components/ui/ui';
import { authMessage, login } from '../../src/features/auth/actions';
import { AuthForm } from '../../src/features/auth/AuthForm';
import { authenticateBiometric, useBiometrics } from '../../src/features/auth/biometrics';
import { getQuickLogin } from '../../src/features/auth/quick-login';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, spacing } from '../../src/theme/tokens';

export default function Login() {
  const [showForm, setShowForm] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const loginWallpaperUri = usePreferences((s) => s.loginWallpaperUri);
  const biometricEnabled = usePreferences((s) => s.biometricEnabled);
  const biometricStatus = useBiometrics();
  const { top, bottom } = useSafeAreaInsets();

  async function handleFingerprintLogin() {
    if (bioBusy) return;
    if (!biometricEnabled) {
      notify('info', 'Login sidik jari belum aktif', 'Masuk dulu, lalu aktifkan Biometrik di Pengaturan → Keamanan & Pengingat.');
      return;
    }
    if (biometricStatus !== 'ready') {
      notify('info', 'Sidik jari belum terdaftar', 'Daftarkan sidik jari di pengaturan perangkat, lalu coba lagi.');
      return;
    }
    setBioBusy(true);
    try {
      const allowed = await authenticateBiometric('Masuk ke DailySpend dengan sidik jari');
      if (!allowed) {
        notify('info', 'Biometrik gagal atau dibatalkan', 'Gunakan tombol Masuk untuk login dengan email dan kata sandi.');
        return;
      }
      const saved = await getQuickLogin();
      if (!saved) {
        notify('info', 'Login sidik jari belum aktif', 'Masuk sekali dengan email dan kata sandi untuk mengaktifkannya.');
        setShowForm(true);
        return;
      }
      await login(saved.email, saved.password);
    } catch (failure) {
      notify('error', 'Gagal masuk dengan sidik jari', authMessage(failure));
    } finally {
      setBioBusy(false);
    }
  }

  if (showForm) {
    return <AuthForm mode="login" onBack={() => setShowForm(false)} />;
  }

  const bottomPad = Platform.OS === 'android' ? Math.max(bottom, 26) : Math.max(bottom, 20);

  const content = (
    <View style={[styles.overlay, { paddingTop: top + 28, paddingBottom: bottomPad }]}>
      <Batik />
      <View style={styles.headerBlock}>
        <View style={styles.brandPill}>
          <Copy style={styles.brandPillText}>DailySpend</Copy>
        </View>
        <Copy accessibilityRole="header" style={styles.headline}>
          {'Atur uang,\nlebih tenang.'}
        </Copy>
      </View>

      <View style={styles.bottomActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Masuk dengan sidik jari"
          disabled={bioBusy}
          onPress={() => void handleFingerprintLogin()}
          style={styles.fingerprintBtn}
        >
          {bioBusy ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Fingerprint size={26} color={colors.white} strokeWidth={2} />
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Masuk"
          onPress={() => setShowForm(true)}
          style={styles.signInBtn}
        >
          <Copy style={styles.signInText}>Masuk</Copy>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Daftar"
          onPress={() => router.push('/register')}
          style={styles.signUpCircle}
        >
          <Copy style={styles.register}>Daftar</Copy>
          <ArrowRight size={18} color={colors.white} strokeWidth={2.2} />
        </Pressable>
      </View>
    </View>
  );

  if (loginWallpaperUri) {
    return (
      <ImageBackground source={{ uri: loginWallpaperUri }} resizeMode="cover" style={styles.bg}>
        <View style={styles.wallpaperTint}>{content}</View>
      </ImageBackground>
    );
  }

  return (
    <LinearGradient
      colors={ocean}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={styles.bg}
    >
      {content}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1 },
  wallpaperTint: { flex: 1, backgroundColor: 'rgba(5, 17, 54, 0.34)' },
  overlay: {
    flex: 1,

    justifyContent: 'space-between',
  },
  headerBlock: { gap: spacing.xl, marginHorizontal: spacing.xl },
  brandPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  brandPillText: {
    color: '#DBEAFE',
    fontFamily: font.semibold,
    fontSize: 16,
    letterSpacing: 0.4,
  },
  headline: {
    color: colors.white,
    fontFamily: font.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
  },
  bottomActions: {
    marginHorizontal: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fingerprintBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#AADBE7',
    backgroundColor: 'rgba(10, 39, 82, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
  },
  signInBtn: {
    flex: 1,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  signInText: {
    color: colors.ink,
    fontFamily: font.bold,
    fontSize: 16,
  },
  register: { color: colors.white, fontFamily: font.bold, fontSize: 15 },
  signUpCircle: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: '#AADBE7',
    height: 56,
    borderRadius: 28,
    backgroundColor: '#0A2752', alignItems: 'center', justifyContent: 'center',
  },
});
