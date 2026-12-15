import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePreferences } from '../../stores/preferences';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { Copy } from './ui';

export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const dark = usePreferences((s) => s.theme === 'dark');
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.page, dark && { backgroundColor: colors.ink }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Copy accessibilityRole="header" style={[styles.title, dark && { color: colors.white }]}>
          {title}
        </Copy>
        {subtitle ? (
          <Copy style={{ color: dark ? '#94A3B8' : colors.muted }}>{subtitle}</Copy>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  const dark = usePreferences((s) => s.theme === 'dark');
  return (
    <View
      style={[
        styles.card,
        dark && { backgroundColor: '#1E293B', borderColor: '#334155' },
      ]}
    >
      <Copy accessibilityRole="header" style={[styles.heading, dark && { color: colors.white }]}>
        {title}
      </Copy>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, paddingBottom: 110, gap: spacing.lg },
  title: { fontFamily: font.bold, fontSize: 28 },
  heading: { fontFamily: font.bold, fontSize: 18 },
  card: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
});
