import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePreferences } from '../../stores/preferences';
import { colors, font, spacing } from '../../theme/tokens';
import { Copy } from './ui';

export function Page({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const dark = usePreferences((s) => s.theme === 'dark');
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.page, dark && styles.pageDark]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <View style={[styles.headerBlock, { borderBottomColor: dark ? 'rgba(148,163,184,0.18)' : 'rgba(60,60,67,0.14)' }]}>
          <Copy accessibilityRole="header" style={[styles.title, dark && { color: colors.white }]}>
            {title}
          </Copy>
          {subtitle ? (
            <Copy style={[styles.subtitle, dark && { color: '#94A3B8' }]}>{subtitle}</Copy>
          ) : null}
        </View>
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
        dark && styles.cardDark,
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
  page: { flex: 1, backgroundColor: '#F2F2F7' },
  pageDark: { backgroundColor: '#000000' },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 118, gap: spacing.md },
  headerBlock: {
    paddingHorizontal: 4,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 3,
    marginBottom: 2,
  },
  title: { fontFamily: font.bold, fontSize: 32, letterSpacing: -0.7, color: '#0F172A' },
  subtitle: { fontSize: 14, color: '#64748B', fontFamily: font.regular },
  heading: { fontFamily: font.semibold, fontSize: 16, letterSpacing: -0.2, color: '#0F172A' },
  card: {
    padding: spacing.lg,
    borderRadius: 16,
    backgroundColor: colors.white,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 60, 67, 0.14)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardDark: {
    backgroundColor: '#1C1C1E',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowOpacity: 0,
    elevation: 0,
  },
});
