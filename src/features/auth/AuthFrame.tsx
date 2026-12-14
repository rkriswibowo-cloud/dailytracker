import { LinearGradient } from 'expo-linear-gradient';
import Wallet from 'lucide-react-native/icons/wallet';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { Copy } from '../../components/ui/ui';
import { colors, font, radius, spacing } from '../../theme/tokens';

export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="height" style={styles.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1,
        paddingBottom: insets.bottom + spacing.xl }}>
        <LinearGradient colors={[colors.ink, colors.primary]} style={[styles.hero, { paddingTop: insets.top + 28 }]}>
          <View style={styles.brand}>
            <View style={styles.icon}><Wallet size={24} color={colors.primary} /></View>
            <Copy style={styles.brandName}>DailySpend</Copy>
          </View>
          <Copy style={styles.tagline}>Track smarter. Spend better.</Copy>
        </LinearGradient>
        <Animated.View entering={FadeInDown.duration(250).reduceMotion(ReduceMotion.System)} style={styles.content}>
          <Copy accessibilityRole="header" style={styles.title}>{title}</Copy>
          <Copy style={styles.subtitle}>{subtitle}</Copy>
          {children}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: { paddingHorizontal: spacing.xl, paddingBottom: 62, gap: spacing.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.mint,
    alignItems: 'center', justifyContent: 'center' },
  brandName: { fontSize: 25, fontFamily: font.bold, color: colors.white },
  tagline: { color: colors.mint, fontFamily: font.semibold },
  content: { backgroundColor: colors.white, marginHorizontal: spacing.lg, marginTop: -34,
    borderRadius: radius.lg, borderWidth: 1, borderColor: '#E2E8F0', padding: spacing.xl, gap: spacing.md },
  title: { fontSize: 28, fontFamily: font.bold },
  subtitle: { color: colors.muted, marginBottom: spacing.sm, lineHeight: 22 },
});
