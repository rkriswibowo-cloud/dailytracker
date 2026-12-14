import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Wallet from 'lucide-react-native/icons/wallet';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Page } from '../../src/components/ui/Page';
import { Button, Copy } from '../../src/components/ui/ui';
import {
  periodBudgetStatus,
  type BudgetStatusKind,
  type PeriodKind,
} from '../../src/features/budgets/budget-calc';
import { summarizeExpenses } from '../../src/features/transactions/calculations';
import { useFinanceStore } from '../../src/stores/finance';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR, localDateInJakarta } from '../../src/utils/money';

const periodLabels: { key: PeriodKind; label: string }[] = [
  { key: 'daily', label: 'Harian' },
  { key: 'weekly', label: 'Mingguan' },
  { key: 'monthly', label: 'Bulanan' },
];

const statusMeta: Record<BudgetStatusKind, { label: string; bg: string; fg: string; bar: string }> = {
  unset: { label: 'Belum diatur', bg: '#1E293B', fg: '#CBD5E1', bar: '#64748B' },
  safe: { label: 'Aman', bg: '#065F46', fg: '#D1FAE5', bar: colors.secondary },
  warning: { label: 'Mendekati batas (≥80%)', bg: '#78350F', fg: '#FEF3C7', bar: colors.warning },
  reached: { label: 'Batas tercapai (100%)', bg: '#7F1D1D', fg: '#FEE2E2', bar: colors.danger },
  exceeded: { label: 'Melebihi batas (>100%)', bg: '#991B1B', fg: '#FEE2E2', bar: colors.danger },
};

export default function Home() {
  const { transactions, categories, budgets, loading, openAddSheet, openEditSheet } = useFinanceStore();
  const [period, setPeriod] = useState<PeriodKind>('daily');
  const today = localDateInJakarta();

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories],
  );

  const totals = useMemo(() => summarizeExpenses(transactions, today), [transactions, today]);
  const budgetStatus = useMemo(
    () => periodBudgetStatus(budgets, transactions, period, today),
    [budgets, transactions, period, today],
  );
  const recent = transactions.slice(0, 5);
  const badge = statusMeta[budgetStatus.status];
  const clampedPct = Math.min(100, Math.max(0, Math.round(budgetStatus.percentage ?? 0)));

  return (
    <Page title="DailySpend" subtitle="Ringkasan pengeluaran Anda">
      <LinearGradient colors={[colors.ink, colors.primary]} style={styles.hero}>
        <View style={styles.periodRow}>
          {periodLabels.map((item) => {
            const active = period === item.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setPeriod(item.key)}
                style={[styles.periodChip, active && styles.periodChipActive]}
              >
                <Copy style={[styles.periodText, active && styles.periodTextActive]}>{item.label}</Copy>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.heroTop}>
          <Wallet color={colors.mint} size={22} />
          <Copy style={styles.heroBadge}>
            {period === 'daily' ? 'Hari ini' : period === 'weekly' ? 'Minggu ini' : 'Bulan ini'}
          </Copy>
          <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
            <Copy style={[styles.statusText, { color: badge.fg }]}>{badge.label}</Copy>
          </View>
        </View>

        <Copy style={styles.heroAmount}>{formatIDR(budgetStatus.spent)}</Copy>

        {budgetStatus.limit === null ? (
          <View style={styles.unsetRow}>
            <Copy style={styles.heroSub}>Batas pengeluaran: Belum diatur</Copy>
            <Pressable accessibilityRole="button" onPress={() => router.push('/settings')} style={styles.setBudgetBtn}>
              <Copy style={styles.setBudgetText}>Atur batas</Copy>
            </Pressable>
          </View>
        ) : (
          <View style={styles.budgetDetails}>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${clampedPct}%`, backgroundColor: badge.bar }]} />
            </View>
            <View style={styles.budgetRow}>
              <Copy style={styles.heroSub}>
                Batas: {formatIDR(budgetStatus.limit)}
                {budgetStatus.incomplete ? ' (sebagian hari)' : ''}
              </Copy>
              <Copy style={styles.heroSub}>
                {Math.round(budgetStatus.percentage ?? 0)}% · Sisa{' '}
                {formatIDR(budgetStatus.remaining ?? 0)}
              </Copy>
            </View>
          </View>
        )}
      </LinearGradient>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Copy style={styles.summaryLabel}>Minggu ini</Copy>
          <Copy style={styles.summaryValue}>{formatIDR(totals.week)}</Copy>
        </View>
        <View style={styles.summaryCard}>
          <Copy style={styles.summaryLabel}>Bulan ini</Copy>
          <Copy style={styles.summaryValue}>{formatIDR(totals.month)}</Copy>
        </View>
      </View>

      <Card title="Transaksi terbaru">
        {loading && !transactions.length ? (
          <Copy style={{ color: colors.muted }}>Memuat transaksi…</Copy>
        ) : !recent.length ? (
          <View style={{ gap: spacing.md }}>
            <Copy style={{ color: colors.muted }}>Belum ada transaksi untuk ditampilkan.</Copy>
            <Button label="Catat pengeluaran" onPress={openAddSheet} />
          </View>
        ) : (
          <View style={styles.list}>
            {recent.map((tx) => {
              const cat = categoryMap.get(tx.category_id);
              return (
                <Pressable
                  key={tx.id}
                  accessibilityRole="button"
                  onPress={() => openEditSheet(tx)}
                  style={styles.txRow}
                >
                  <View style={[styles.dot, { backgroundColor: cat?.color ?? colors.muted }]} />
                  <View style={styles.txMeta}>
                    <Copy style={styles.txCategory}>{cat?.name ?? 'Lainnya'}</Copy>
                    <Copy style={styles.txSub} numberOfLines={1}>
                      {tx.local_date}
                      {tx.note ? ` · ${tx.note}` : ''}
                    </Copy>
                  </View>
                  <Copy style={styles.txAmount}>{formatIDR(tx.amount)}</Copy>
                </Pressable>
              );
            })}
          </View>
        )}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm },
  periodRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs },
  periodChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  periodChipActive: { backgroundColor: colors.mint },
  periodText: { color: colors.mint, fontSize: 12, fontFamily: font.semibold },
  periodTextActive: { color: colors.primary },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  heroBadge: { color: colors.mint, fontFamily: font.semibold, flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  statusText: { fontSize: 11, fontFamily: font.bold },
  heroAmount: { color: colors.white, fontSize: 30, fontFamily: font.bold },
  heroSub: { color: '#E2E8F0', fontSize: 13 },
  unsetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  setBudgetBtn: {
    backgroundColor: colors.mint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  setBudgetText: { color: colors.primary, fontFamily: font.bold, fontSize: 12 },
  budgetDetails: { gap: spacing.xs },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  budgetRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
  summaryRow: { flexDirection: 'row', gap: spacing.md },
  summaryCard: {
    flex: 1,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: spacing.xs,
  },
  summaryLabel: { color: colors.muted, fontSize: 13, fontFamily: font.semibold },
  summaryValue: { color: colors.ink, fontSize: 18, fontFamily: font.bold },
  list: { gap: spacing.sm },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  txMeta: { flex: 1, gap: 2 },
  txCategory: { fontFamily: font.semibold, fontSize: 15 },
  txSub: { color: colors.muted, fontSize: 12 },
  txAmount: { fontFamily: font.bold, color: colors.ink, fontSize: 15 },
});
