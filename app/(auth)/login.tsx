import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import { useState } from 'react';
import { ImageBackground, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Copy } from '../../src/components/ui/ui';
import { AuthForm } from '../../src/features/auth/AuthForm';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, spacing } from '../../src/theme/tokens';

export default function Login() {
  const [showForm, setShowForm] = useState(false);
  const loginWallpaperUri = usePreferences((s) => s.loginWallpaperUri);
  const { top, bottom } = useSafeAreaInsets();

  if (showForm) {
    return <AuthForm mode="login" onBack={() => setShowForm(false)} />;
  }

  const bottomPad = Platform.OS === 'android' ? Math.max(bottom, 26) : Math.max(bottom, 20);

  const content = (
    <View style={[styles.overlay, { paddingTop: top + 28, paddingBottom: bottomPad }]}>
      <View style={styles.headerBlock}>
        <View style={styles.brandPill}>
          <Copy style={styles.brandPillText}>DailySpend</Copy>
        </View>
        <Copy accessibilityRole="header" style={styles.headline}>
          {'Modern Tools\nfor Modern\nFinance'}
        </Copy>
      </View>

      <View style={styles.bottomActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign In"
          onPress={() => setShowForm(true)}
          style={styles.signInBtn}
        >
          <Copy style={styles.signInText}>Sign In</Copy>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign Up"
          onPress={() => router.push('/register')}
          style={styles.signUpCircle}
        >
          <ArrowRight size={22} color={colors.ink} strokeWidth={2.2} />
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
      colors={['#051136', '#0C358A', '#1759C4']}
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
    paddingHorizontal: spacing.xl,
    justifyContent: 'space-between',
  },
  headerBlock: { gap: spacing.md },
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
    fontSize: 12,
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  signUpCircle: {
    width: 56,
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
});
