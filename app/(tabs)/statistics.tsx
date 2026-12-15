import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import { Card, Page } from '../../src/components/ui/Page';
import { Copy } from '../../src/components/ui/ui';
import { buildPeriodReport, enumerateDates, type PeriodKind } from '../../src/features/budgets/budget-calc';
import { buildMonthGrid, shiftYearMonth } from '../../src/features/budgets/calendar-utils';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR, localDateInJakarta } from '../../src/utils/money';

const periods: { key: PeriodKind; label: string }[] = [
  { key: 'daily', label: 'Harian' },
  { key: 'weekly', label: 'Mingguan' },
  { key: 'monthly', label: 'Bulanan' },
];

const weekDays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export default function Statistics() {
  const { budgets, transactions, categories } = useFinanceStore();
  const dark = usePreferences((s) => s.theme === 'dark');
  const [period, setPeriod] = useState<PeriodKind>('monthly');
  const today = localDateInJakarta();
  const [calendarMonth, setCalendarMonth] = useState(() => today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);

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

  const pieData = useMemo(
    () =>
      report.categoryBreakdown.map((item) => ({
        value: item.amount,
        color: categoryMap.get(item.categoryId)?.color ?? colors.primary,
        text: `${item.percentage}%`,
      })),
    [report.categoryBreakdown, categoryMap],
  );

  const monthCells = useMemo(
    () => buildMonthGrid(calendarMonth, transactions, budgets),
    [calendarMonth, transactions, budgets],
  );

  const selectedDayTxs = useMemo(
    () => transactions.filter((tx) => !tx.deleted_at && tx.type === 'expense' && tx.local_date === selectedDate),
    [transactions, selectedDate],
  );
  const selectedDayTotal = selectedDayTxs.reduce((acc, tx) => acc + tx.amount, 0);

  const cardSurface = dark ? { backgroundColor: '#1E293B', borderColor: '#334155' } : null;
  const mutedText = dark ? '#94A3B8' : colors.muted;
  const inkText = dark ? colors.white : colors.ink;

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
              style={[styles.periodChip, cardSurface, active && styles.periodChipActive]}
            >
              <Copy style={[styles.periodText, dark && { color: colors.white }, active && styles.periodTextActive]}>
                {item.label}
              </Copy>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.grid}>
        <View style={[styles.metricCard, cardSurface]}>
          <Copy style={[styles.metricLabel, { color: mutedText }]}>Total pengeluaran</Copy>
          <Copy style={[styles.metricValue, { color: inkText }]}>{formatIDR(report.total)}</Copy>
        </View>
        <View style={[styles.metricCard, cardSurface]}>
          <Copy style={[styles.metricLabel, { color: mutedText }]}>Rata-rata harian</Copy>
          <Copy style={[styles.metricValue, { color: inkText }]}>{formatIDR(report.dailyAverage)}</Copy>
        </View>
        <View style={[styles.metricCard, cardSurface]}>
          <Copy style={[styles.metricLabel, { color: mutedText }]}>Hari tertinggi</Copy>
          <Copy style={[styles.metricValue, { color: inkText }]}>
            {report.highestDay ? formatIDR(report.highestDay.amount) : '–'}
          </Copy>
          {report.highestDay ? (
            <Copy style={[styles.metricSub, { color: mutedText }]}>{report.highestDay.date}</Copy>
          ) : null}
        </View>
        <View style={[styles.metricCard, cardSurface]}>
          <Copy style={[styles.metricLabel, { color: mutedText }]}>Hari lewat batas</Copy>
          <Copy style={[styles.metricValue, { color: inkText }]}>{report.daysOverBudget} hari</Copy>
        </View>
      </View>

      {report.total > 0 && (
        <Card title="Grafik aktivitas (ribu Rp)">
          <View accessible accessibilityLabel={`Grafik batang pengeluaran ${report.start} sampai ${report.end}`}>
            <BarChart
              data={barData}
              barWidth={22}
              spacing={14}
              roundedTop
              noOfSections={3}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor={dark ? '#475569' : '#CBD5E1'}
              yAxisTextStyle={{ color: mutedText, fontSize: 11 }}
              xAxisLabelTextStyle={{ color: mutedText, fontSize: 11 }}
              isAnimated
            />
          </View>
        </Card>
      )}

      <Card title="Rincian per kategori">
        {!report.categoryBreakdown.length ? (
          <Copy style={{ color: mutedText }}>Belum ada data pengeluaran pada periode ini.</Copy>
        ) : (
          <View style={styles.catList}>
            <View
              style={styles.donutWrap}
              accessible
              accessibilityLabel={`Grafik donat proporsi kategori periode ${period}`}
            >
              <PieChart
                data={pieData}
                donut
                radius={74}
                innerRadius={46}
                innerCircleColor={dark ? '#1E293B' : colors.white}
                centerLabelComponent={() => (
                  <View style={{ alignItems: 'center' }}>
                    <Copy style={{ fontSize: 11, color: mutedText }}>Total</Copy>
                    <Copy style={{ fontSize: 12, fontFamily: font.bold, color: inkText }}>
                      {formatIDR(report.total)}
                    </Copy>
                  </View>
                )}
              />
            </View>
            {report.categoryBreakdown.map((item) => {
              const cat = categoryMap.get(item.categoryId);
              const barColor = cat?.color ?? colors.primary;
              return (
                <View key={item.categoryId} style={styles.catRow}>
                  <View style={styles.catTop}>
                    <View style={styles.catNameRow}>
                      <View style={[styles.dot, { backgroundColor: barColor }]} />
                      <Copy style={[styles.catName, { color: inkText }]}>{cat?.name ?? 'Lainnya'}</Copy>
                    </View>
                    <Copy style={[styles.catAmount, { color: inkText }]}>
                      {formatIDR(item.amount)} ({item.percentage}%)
                    </Copy>
                  </View>
                  <View style={[styles.track, dark && { backgroundColor: '#334155' }]}>
                    <View style={[styles.fill, { width: `${item.percentage}%`, backgroundColor: barColor }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card title="Kalender pengeluaran">
        <View style={styles.calHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bulan sebelumnya"
            onPress={() => setCalendarMonth((m) => shiftYearMonth(m, -1))}
            style={styles.calNavBtn}
          >
            <ChevronLeft size={20} color={inkText} />
          </Pressable>
          <Copy style={[styles.calMonthTitle, { color: inkText }]}>{calendarMonth}</Copy>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Bulan berikutnya"
            onPress={() => setCalendarMonth((m) => shiftYearMonth(m, 1))}
            style={styles.calNavBtn}
          >
            <ChevronRight size={20} color={inkText} />
          </Pressable>
        </View>

        <View style={styles.weekHeader}>
          {weekDays.map((d) => (
            <Copy key={d} style={[styles.weekDayText, { color: mutedText }]}>
              {d}
            </Copy>
          ))}
        </View>

        <View style={styles.calGrid}>
          {monthCells.map((cell, idx) => {
            if (!cell) return <View key={`empty-${idx}`} style={styles.calCell} />;
            const isSelected = cell.date === selectedDate;
            const hasSpend = cell.spent > 0;
            return (
              <Pressable
                key={cell.date}
                accessibilityRole="button"
                accessibilityLabel={`${cell.date}, pengeluaran ${formatIDR(cell.spent)}`}
                onPress={() => setSelectedDate(cell.date)}
                style={[
                  styles.calCell,
                  isSelected && { backgroundColor: colors.primary, borderRadius: radius.sm },
                ]}
              >
                <Copy style={[styles.calDayNum, { color: isSelected ? colors.white : inkText }]}>
                  {cell.day}
                </Copy>
                {hasSpend ? (
                  <View
                    style={[
                      styles.calDot,
                      {
                        backgroundColor: cell.overBudget
                          ? colors.danger
                          : isSelected
                            ? colors.mint
                            : colors.secondary,
                      },
                    ]}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.daySummary, dark && { borderTopColor: '#334155' }]}>
          <Copy style={[styles.daySummaryTitle, { color: inkText }]}>
            {selectedDate} · {formatIDR(selectedDayTotal)}
          </Copy>
          {!selectedDayTxs.length ? (
            <Copy style={{ color: mutedText, fontSize: 13 }}>Tidak ada pengeluaran pada tanggal ini.</Copy>
          ) : (
            selectedDayTxs.map((tx) => (
              <Copy key={tx.id} style={{ color: mutedText, fontSize: 13 }}>
                • {categoryMap.get(tx.category_id)?.name ?? 'Lainnya'}: {formatIDR(tx.amount)}
                {tx.note ? ` (${tx.note})` : ''}
              </Copy>
            ))
          )}
        </View>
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
  metricLabel: { fontSize: 12, fontFamily: font.semibold },
  metricValue: { fontSize: 17, fontFamily: font.bold },
  metricSub: { fontSize: 11 },
  catList: { gap: spacing.md },
  donutWrap: { alignItems: 'center', paddingVertical: spacing.sm },
  catRow: { gap: spacing.xs },
  catTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  catNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  catName: { fontFamily: font.semibold, fontSize: 14 },
  catAmount: { fontFamily: font.bold, fontSize: 14 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  calNavBtn: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  calMonthTitle: { fontFamily: font.bold, fontSize: 16 },
  weekHeader: { flexDirection: 'row', marginTop: spacing.xs },
  weekDayText: { width: '14.28%', textAlign: 'center', fontSize: 12, fontFamily: font.semibold },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: '14.28%', height: 42, alignItems: 'center', justifyContent: 'center', gap: 3 },
  calDayNum: { fontSize: 13, fontFamily: font.semibold },
  calDot: { width: 6, height: 6, borderRadius: 3 },
  daySummary: { paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: '#E2E8F0', gap: 4 },
  daySummaryTitle: { fontFamily: font.bold, fontSize: 14 },
});
