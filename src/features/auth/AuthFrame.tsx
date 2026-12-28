import { Batik, ocean } from './Batik';
import { LinearGradient } from 'expo-linear-gradient';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import type { ReactNode } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Copy } from '../../components/ui/ui';
import { usePreferences } from '../../stores/preferences';
import { colors, font, spacing } from '../../theme/tokens';

export function AuthFrame({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();
  const loginWallpaperUri = usePreferences((s) => s.loginWallpaperUri);
  const dark = usePreferences((s) => s.theme === 'dark');

  // Balance the shorter sheet above and below the form on taller screens.
  const inset = Math.round(Math.min(76, Math.max(0, (screenHeight - 730) / 2)));
  const heroHeight = inset + Math.round(Math.min(Math.max(screenHeight * 0.22, 144), 205));
  const sheetBg = dark ? '#0F172A' : colors.white;
  const titleColor = dark ? '#F8FAFC' : '#0F172A';
  const subtitleColor = dark ? '#94A3B8' : '#64748B';

  const heroContent = (
    <View style={[styles.heroInner, { paddingTop: insets.top + 12 }]}>
      <View style={styles.topRow}>
        {onBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Kembali" onPress={onBack} style={styles.backBtn}>
            <ArrowLeft size={20} color={colors.white} />
          </Pressable>
        ) : (
          <View style={styles.brandPill}>
            <Copy style={styles.brandPillText}>DailySpend</Copy>
          </View>
        )}
        {onBack && <Copy style={styles.brandPillText}>DailySpend</Copy>}
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.root, { backgroundColor: sheetBg }]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        bounces={false}
        contentContainerStyle={styles.scrollContent}
      >
        {loginWallpaperUri ? (
          <ImageBackground source={{ uri: loginWallpaperUri }} resizeMode="cover" style={[styles.hero, { height: heroHeight }]}>
            <View style={styles.wallpaperTint}>{heroContent}</View>
          </ImageBackground>
        ) : (
          <LinearGradient
            colors={ocean}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={[styles.hero, { height: heroHeight }]}
          >
            {heroContent}
          </LinearGradient>
        )}

        <Animated.View
          entering={FadeInDown.duration(260).reduceMotion(ReduceMotion.System)}
          style={[
            styles.sheet,
            { backgroundColor: sheetBg, paddingBottom: 0 },
          ]}
        >
          <View style={[styles.sheetInner, { paddingBottom: spacing.sm + inset }]}>
            <View style={styles.header}>
              <Copy accessibilityRole="header" style={[styles.title, { color: titleColor }]}>
                {title}
              </Copy>
              <Copy style={[styles.subtitle, { color: subtitleColor }]}>{subtitle}</Copy>
            </View>
            {children}
          </View>
          <Batik footer />
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  hero: { width: '100%' },
  wallpaperTint: { flex: 1, backgroundColor: 'rgba(5, 17, 54, 0.24)' },
  heroInner: { flex: 1 },
  topRow: { paddingHorizontal: spacing.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(15, 23, 42, 0.36)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.38)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  brandPillText: {
    color: colors.white,
    fontFamily: font.semibold,
    fontSize: 18,
    letterSpacing: 0.4,
  },
  sheet: {
    flex: 1,
    marginTop: -32,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,

    paddingTop: 40,
  },
  sheetInner: {
    flexGrow: 1,
    justifyContent: 'center',
    width: '100%',
    maxWidth: 460,
    paddingHorizontal: spacing.xl,
    alignSelf: 'center',
    gap: spacing.md,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: 28,
    fontFamily: font.bold,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
});
