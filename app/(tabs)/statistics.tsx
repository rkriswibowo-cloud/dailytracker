import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BarChart } from 'react-native-gifted-charts';
import { Card, Page } from '../../src/components/ui/Page';
import { Copy } from '../../src/components/ui/ui';
import { buildPeriodReport, enumerateDates, type PeriodKind } from '../../src/features/budgets/budget-calc';
import { useFinanceStore } from '../../src/stores/finance';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR, localDateInJakarta } from '../../src/utils/money';

const periods: { key: PeriodKind; label: string }[] = [
  { key: 'daily', label: 'Harian' },
  { key: 'weekly', label: 'Mingguan' },
  { key: 'monthly', label: 'Bulanan' },
];

export default function Statistics() {
  const { budgets, transactions, categories } = useFinanceStore();
  const [period, setPeriod] = useState<PeriodKind>('monthly');
  const today = localDateInJakarta();

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories],
  );

  const report = useMemo(
    () => buildPeriodReport(budgets, transactions, period, today),
    [budgets, transactions, period, today],
  );

  const barData = useMemo(() => {
    const dates = enumerateDates(report.start, report.end).slice(-7);
    const byDate = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.deleted_at || tx.type !== 'expense') continue;
      byDate.set(tx.local_date, (byDate.get(tx.local_date) ?? 0) + tx.amount);
    }
    return dates.map((d) => ({
      value: Math.round((byDate.get(d) ?? 0) / 1000),
      label: d.slice(8, 10),
      frontColor: d === today ? colors.secondary : colors.primary,
    }));
  }, [report.start, report.end, transactions, today]);

  return (
    <Page title="Statistik" subtitle={`${report.start} s/d ${report.end}`}>
      <View style={styles.periodRow}>
        {periods.map((item) => {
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

      <View style={styles.grid}>
        <View style={styles.metricCard}>
          <Copy style={styles.metricLabel}>Total pengeluaran</Copy>
          <Copy style={styles.metricValue}>{formatIDR(report.total)}</Copy>
        </View>
        <View style={styles.metricCard}>
          <Copy style={styles.metricLabel}>Rata-rata harian</Copy>
          <Copy style={styles.metricValue}>{formatIDR(report.dailyAverage)}</Copy>
        </View>
        <View style={styles.metricCard}>
          <Copy style={styles.metricLabel}>Hari tertinggi</Copy>
          <Copy style={styles.metricValue}>
            {report.highestDay ? formatIDR(report.highestDay.amount) : '–'}
          </Copy>
          {report.highestDay ? (
            <Copy style={styles.metricSub}>{report.highestDay.date}</Copy>
          ) : null}
        </View>
        <View style={styles.metricCard}>
          <Copy style={styles.metricLabel}>Hari lewat batas</Copy>
          <Copy style={styles.metricValue}>{report.daysOverBudget} hari</Copy>
        </View>
      </View>

      {report.total > 0 && (
        <Card title="Grafik aktivitas (ribu Rp)">
          <View accessible accessibilityLabel={`Grafik pengeluaran ${report.start} sampai ${report.end}`}>
            <BarChart
              data={barData}
              barWidth={22}
              spacing={14}
              roundedTop
              noOfSections={3}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor="#CBD5E1"
              yAxisTextStyle={{ color: colors.muted, fontSize: 11 }}
              xAxisLabelTextStyle={{ color: colors.muted, fontSize: 11 }}
              isAnimated
            />
          </View>
        </Card>
      )}

      <Card title="Rincian per kategori">
        {!report.categoryBreakdown.length ? (
          <Copy style={{ color: colors.muted }}>Belum ada data pengeluaran pada periode ini.</Copy>
        ) : (
          <View style={styles.catList}>
            {report.categoryBreakdown.map((item) => {
              const cat = categoryMap.get(item.categoryId);
              const barColor = cat?.color ?? colors.primary;
              return (
                <View key={item.categoryId} style={styles.catRow}>
                  <View style={styles.catTop}>
                    <View style={styles.catNameRow}>
                      <View style={[styles.dot, { backgroundColor: barColor }]} />
                      <Copy style={styles.catName}>{cat?.name ?? 'Lainnya'}</Copy>
                    </View>
                    <Copy style={styles.catAmount}>
                      {formatIDR(item.amount)} ({item.percentage}%)
                    </Copy>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${item.percentage}%`, backgroundColor: barColor }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </Page>
  );
}

const styles = StyleSheet.create({
  periodRow: { flexDirection: 'row', gap: spacing.sm },
  periodChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  periodChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  periodText: { fontFamily: font.semibold, fontSize: 14 },
  periodTextActive: { color: colors.white },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metricCard: {
    width: '47%',
    flexGrow: 1,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: spacing.xs,
  },
  metricLabel: { color: colors.muted, fontSize: 12, fontFamily: font.semibold },
  metricValue: { color: colors.ink, fontSize: 17, fontFamily: font.bold },
  metricSub: { color: colors.muted, fontSize: 11 },
  catList: { gap: spacing.md },
  catRow: { gap: spacing.xs },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  catNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  catName: { fontFamily: font.semibold, fontSize: 14 },
  catAmount: { fontFamily: font.bold, fontSize: 14 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
