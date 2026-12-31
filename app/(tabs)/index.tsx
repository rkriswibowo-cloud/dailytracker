import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import ArrowDownRight from 'lucide-react-native/icons/arrow-down-right';
import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import Bell from 'lucide-react-native/icons/bell';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Eye from 'lucide-react-native/icons/eye';
import Landmark from 'lucide-react-native/icons/landmark';
import Wallet from 'lucide-react-native/icons/wallet';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BatikCardModal } from '../../src/components/finance/BatikCardModal';
import { Button, Copy } from '../../src/components/ui/ui';
import { useSession } from '../../src/features/auth/session';
import { buildPeriodReport, periodBudgetStatus, type PeriodKind } from '../../src/features/budgets/budget-calc';
import { summarizeExpenses } from '../../src/features/transactions/calculations';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR, localDateInJakarta } from '../../src/utils/money';

const periodLabels: { key: PeriodKind; label: string }[] = [
  { key: 'daily', label: 'Harian' },
  { key: 'weekly', label: 'Mingguan' },
  { key: 'monthly', label: 'Bulanan' },
];

const periodOrder: Record<PeriodKind, number> = { daily: 0, weekly: 1, monthly: 2 };

export default function Home() {
  const { user } = useSession();
  const {
    transactions,
    categories,
    budgets,
    savingsBanks,
    savingsEntries,
    pendingCount,
    loading,
    openAddSheet,
    openEditSheet,
  } = useFinanceStore();
  const dark = usePreferences((s) => s.theme === 'dark');
  const savingsTarget = usePreferences((s) => s.savingsTarget);
  const { top } = useSafeAreaInsets();
  const [period, setPeriod] = useState<PeriodKind>('daily');
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const today = localDateInJakarta();
  const currentMonth = today.slice(0, 7);

  const savingsTotal = useMemo(
    () => savingsEntries.reduce((sum, entry) => sum + entry.amount, 0),
    [savingsEntries],
  );
  const savingsThisMonth = useMemo(
    () => savingsEntries.filter((e) => e.month_key === currentMonth).reduce((sum, e) => sum + e.amount, 0),
    [savingsEntries, currentMonth],
  );
  const savingsTargetLabel = useMemo(() => {
    if (!savingsTarget || savingsTarget <= 0) return null;
    const progressPct = Math.min(100, (savingsTotal / savingsTarget) * 100);
    const remainingPct = Math.max(0, 100 - progressPct);
    if (savingsTotal >= savingsTarget) return 'Target tercapai';
    return `Kurang ${Math.round(remainingPct)}%`;
  }, [savingsTarget, savingsTotal]);
  const savingsBankBreakdown = useMemo(() => {
    const totalsByBank = new Map<string, number>();
    for (const entry of savingsEntries) {
      totalsByBank.set(entry.bank_id, (totalsByBank.get(entry.bank_id) ?? 0) + entry.amount);
    }
    return savingsBanks.map((bank) => ({
      id: bank.id,
      name: bank.name,
      color: bank.color,
      amount: totalsByBank.get(bank.id) ?? 0,
    }));
  }, [savingsBanks, savingsEntries]);

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories],
  );

  const totals = useMemo(() => summarizeExpenses(transactions, today), [transactions, today]);
  const budgetStatus = useMemo(
    () => periodBudgetStatus(budgets, transactions, period, today),
    [budgets, transactions, period, today],
  );
  const dailyStatus = useMemo(
    () => periodBudgetStatus(budgets, transactions, 'daily', today),
    [budgets, transactions, today],
  );
  const isOverDailyLimit = dailyStatus.status === 'exceeded';
  const monthlyReport = useMemo(
    () => buildPeriodReport(budgets, transactions, 'monthly', today),
    [budgets, transactions, today],
  );
  const topCategories = monthlyReport.categoryBreakdown.slice(0, 3);
  const recent = transactions.slice(0, 3);

  const initials = useMemo(() => {
    const src = (user?.displayName || user?.email || 'DS').trim();
    const parts = src.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 2).toUpperCase();
  }, [user]);

  const hasAlert =
    budgetStatus.status === 'warning' ||
    budgetStatus.status === 'reached' ||
    budgetStatus.status === 'exceeded' ||
    pendingCount > 0;

  const dotColor =
    budgetStatus.status === 'exceeded' || budgetStatus.status === 'reached'
      ? colors.danger
      : budgetStatus.status === 'warning' || pendingCount > 0
        ? colors.warning
        : '#22C55E';

  const cyclePeriod = () => {
    setPeriod((prev) => (prev === 'daily' ? 'weekly' : prev === 'weekly' ? 'monthly' : 'daily'));
  };

  const prevPeriodRef = useRef<PeriodKind>(period);
  const rollY = useSharedValue(0);
  const rollScale = useSharedValue(1);
  const rollOpacity = useSharedValue(1);

  useEffect(() => {
    const prev = prevPeriodRef.current;
    if (prev === period) return;
    const forward = periodOrder[period] > periodOrder[prev] || (prev === 'monthly' && period === 'daily');
    prevPeriodRef.current = period;
    rollY.value = forward ? -16 : 16;
    rollScale.value = 0.94;
    rollOpacity.value = 0.55;
    rollY.value = withSpring(0, { damping: 16, stiffness: 210 });
    rollScale.value = withSpring(1, { damping: 16, stiffness: 210 });
    rollOpacity.value = withTiming(1, { duration: 220 });
  }, [period, rollY, rollScale, rollOpacity]);

  const cardRollStyle = useAnimatedStyle(() => ({
    width: '100%',
    opacity: rollOpacity.value,
    transform: [{ translateY: rollY.value }, { scale: rollScale.value }],
  }));

  return (
    <View style={[styles.screen, dark && { backgroundColor: colors.ink }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View
          style={[
            styles.hero,
            {
              backgroundColor: isOverDailyLimit ? '#7F1D1D' : '#0B4DA2',
            },
          ]}
        >
          <Image
            source={require('../../assets/hero-clouds-bg.jpg')}
            resizeMode="cover"
            accessible={false}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              opacity: isOverDailyLimit ? 0.22 : 0.96,
            }}
          />
          <LinearGradient
            pointerEvents="none"
            colors={
              isOverDailyLimit
                ? ['rgba(127,29,29,0.72)', 'rgba(185,28,28,0.45)', 'rgba(127,29,29,0.68)']
                : ['rgba(7,26,75,0.45)', 'rgba(10,59,140,0.08)', 'rgba(7,26,75,0.22)']
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
          />
          <View style={[styles.heroInner, { paddingTop: top + 12 }]}>
          <View style={styles.topBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profil pengguna"
              onPress={() => router.push('/settings')}
              style={styles.avatar}
            >
              <Copy style={styles.avatarText}>{initials}</Copy>
            </Pressable>

            <View style={styles.periodPills}>
              {periodLabels.map((item) => {
                const active = period === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setPeriod(item.key)}
                    style={[styles.periodPill, active && styles.periodPillActive]}
                  >
                    <Copy style={[styles.periodText, active && styles.periodTextActive]}>
                      {item.label}
                    </Copy>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.rightActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lihat kartu batik"
                onPress={() => setCardModalOpen(true)}
                style={styles.bellBtn}
              >
                <Eye size={19} color={colors.white} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Notifikasi"
                onPress={() => setNotifyOpen(true)}
                style={styles.bellBtn}
              >
                <Bell size={20} color={colors.white} />
                <View style={[styles.bellDot, { backgroundColor: dotColor }]} />
              </Pressable>
            </View>
          </View>

          <View style={styles.balanceCenter}>
            <Copy style={styles.balanceLabel}>
              {period === 'daily'
                ? 'Pengeluaran Hari Ini'
                : period === 'weekly'
                  ? 'Pengeluaran Minggu Ini'
                  : 'Pengeluaran Bulan Ini'}
            </Copy>
            <Copy style={styles.balanceAmount}>{formatIDR(budgetStatus.spent)}</Copy>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/settings')}
              style={styles.statusPill}
            >
              <ArrowUpRight size={14} color="#BFDBFE" />
              <Copy style={styles.statusPillText}>
                {budgetStatus.limit === null
                  ? 'Batas belum diatur'
                  : `${Math.round(budgetStatus.percentage ?? 0)}% terpakai · Sisa ${formatIDR(budgetStatus.remaining ?? 0)}`}
              </Copy>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ganti periode kartu ringkasan"
            onPress={cyclePeriod}
            style={styles.stackWrap}
          >
            <View style={[styles.stackLayer, styles.stackBack]} />
            <View style={[styles.stackLayer, styles.stackMid]} />
            <Animated.View style={cardRollStyle}>
              <LinearGradient
                colors={['rgba(7,26,75,0.52)', 'rgba(10,59,140,0.40)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.stackFront}
              >
                <View style={styles.cardRow}>
                  <View>
                    <Copy style={styles.cardMeta}>
                      {period === 'daily' ? 'Hari Ini' : period === 'weekly' ? 'Minggu Ini' : 'Bulan Ini'}
                    </Copy>
                    <Copy style={styles.cardValue}>
                      {formatIDR(
                        period === 'daily' ? totals.today : period === 'weekly' ? totals.week : totals.month,
                      )}
                    </Copy>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Copy style={styles.cardMeta}>
                      {period === 'daily' ? 'Minggu Ini' : period === 'weekly' ? 'Hari Ini' : 'Minggu Ini'}
                    </Copy>
                    <Copy style={styles.cardValue}>
                      {formatIDR(
                        period === 'daily' ? totals.week : period === 'weekly' ? totals.today : totals.week,
                      )}
                    </Copy>
                  </View>
                </View>
                <View style={styles.cardFooter}>
                  <Copy style={styles.cardNumber}>
                    {budgetStatus.limit !== null
                      ? `Batas ${period === 'daily' ? 'Harian' : period === 'weekly' ? 'Mingguan' : 'Bulanan'} ${formatIDR(budgetStatus.limit)}`
                      : `DailySpend · ${period === 'daily' ? 'Harian' : period === 'weekly' ? 'Mingguan' : 'Bulanan'}`}
                  </Copy>
                  <View style={styles.cardBrand}>
                    <Wallet size={15} color="#DBEAFE" />
                    <Copy style={styles.cardBrandText}>IDR</Copy>
                  </View>
                </View>
              </LinearGradient>
            </Animated.View>
          </Pressable>
          </View>
        </View>

        <View style={styles.actionRow}>
          <Pressable
            accessibilityRole="button"
            onPress={openAddSheet}
            style={[styles.actionPill, dark && styles.surfaceDark]}
          >
            <ArrowUpRight size={17} color={dark ? colors.white : colors.ink} />
            <Copy style={[styles.actionText, dark && { color: colors.white }]}>Catat</Copy>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ganti periode"
            onPress={cyclePeriod}
            style={[styles.actionCircle, dark && styles.surfaceDark]}
          >
            <ArrowUpDown size={17} color={dark ? colors.white : colors.ink} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/settings')}
            style={[styles.actionPill, dark && styles.surfaceDark]}
          >
            <ArrowDownRight size={17} color={dark ? colors.white : colors.ink} />
            <Copy style={[styles.actionText, dark && { color: colors.white }]}>Atur Batas</Copy>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buka Tabungan Abadi"
            onPress={() => router.push('/savings')}
            style={({ pressed }) => [styles.savingsCardOuter, pressed && { opacity: 0.94, transform: [{ scale: 0.99 }] }]}
          >
            <View style={styles.savingsCard}>
              <Image
                source={require('../../assets/tabungan-card-bg.jpg')}
                resizeMode="cover"
                accessible={false}
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
              />
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(3, 19, 48, 0.28)', 'rgba(3, 19, 48, 0.08)', 'rgba(3, 19, 48, 0.54)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
              />
              <View style={styles.savingsCardInner}>
                <View style={styles.savingsTopRow}>
                  <View style={styles.savingsBrandRow}>
                    <View style={styles.savingsIconWrap}>
                      <Landmark size={16} color="#FDE68A" />
                    </View>
                    <Copy style={styles.savingsLabel}>TABUNGAN ABADI</Copy>
                  </View>
                  <View style={styles.savingsBankBadge}>
                    <Copy style={styles.savingsBankBadgeText}>{savingsBanks.length} Bank</Copy>
                  </View>
                </View>

                <View style={styles.savingsMidRight}>
                  <Copy style={styles.savingsAmount}>{formatIDR(savingsTotal)}</Copy>
                </View>

                <View style={styles.savingsBottomRow}>
                  <View style={styles.savingsMonthPill}>
                    <Copy style={styles.savingsMonthText} numberOfLines={1}>
                      Bulan ini +{formatIDR(savingsThisMonth)}
                      {savingsTargetLabel ? ` · ${savingsTargetLabel}` : ''}
                    </Copy>
                  </View>
                  <View style={styles.savingsArrowWrap}>
                    <ChevronRight size={17} color="#FDE68A" strokeWidth={2.4} />
                  </View>
                </View>
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.twoColRow}>
          <View style={[styles.colCard, dark && styles.surfaceDark]}>
            <View style={styles.colHeader}>
              <Copy accessibilityRole="header" style={[styles.colTitle, dark && { color: colors.white }]} numberOfLines={1}>
                Transaksi
              </Copy>
              <Pressable accessibilityRole="button" onPress={() => router.push('/history')}>
                <Copy style={[styles.colLink, dark && { color: '#94A3B8' }]}>Semua</Copy>
              </Pressable>
            </View>

            {loading && !transactions.length ? (
              <Copy style={{ color: dark ? '#94A3B8' : colors.muted, fontSize: 12 }}>Memuat…</Copy>
            ) : !recent.length ? (
              <View style={{ gap: spacing.xs }}>
                <Copy style={{ color: dark ? '#94A3B8' : colors.muted, fontSize: 12 }}>
                  Belum ada transaksi.
                </Copy>
                <Button label="Catat" onPress={openAddSheet} />
              </View>
            ) : (
              <View style={styles.compactList}>
                {recent.map((tx) => {
                  const cat = categoryMap.get(tx.category_id);
                  return (
                    <Pressable
                      key={tx.id}
                      accessibilityRole="button"
                      onPress={() => openEditSheet(tx)}
                      style={[styles.compactTxRow, { borderColor: dark ? '#334155' : '#E2E8F0' }]}
                    >
                      <View style={styles.compactTopRow}>
                        <View style={[styles.compactDot, { backgroundColor: cat?.color ?? colors.primary }]} />
                        <Copy
                          style={[styles.compactName, dark && { color: colors.white }]}
                          numberOfLines={1}
                        >
                          {cat?.name ?? 'Lainnya'}
                        </Copy>
                      </View>
                      <Copy style={[styles.compactAmount, dark && { color: colors.white }]} numberOfLines={1}>
                        -{formatIDR(tx.amount)}
                      </Copy>
                      <Copy style={[styles.compactSub, dark && { color: '#94A3B8' }]} numberOfLines={1}>
                        {tx.local_date.slice(5)}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </Copy>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={[styles.colCard, dark && styles.surfaceDark]}>
            <View style={styles.colHeader}>
              <Copy accessibilityRole="header" style={[styles.colTitle, dark && { color: colors.white }]} numberOfLines={1}>
                Top Kategori
              </Copy>
              <Pressable accessibilityRole="button" onPress={() => router.push('/statistics')}>
                <Copy style={[styles.colLink, dark && { color: '#94A3B8' }]}>Detail</Copy>
              </Pressable>
            </View>

            {!topCategories.length ? (
              <Copy style={{ color: dark ? '#94A3B8' : colors.muted, fontSize: 12 }}>
                Belum ada data bulan ini.
              </Copy>
            ) : (
              <View style={styles.compactList}>
                {topCategories.map((item) => {
                  const cat = categoryMap.get(item.categoryId);
                  const barColor = cat?.color ?? colors.primary;
                  return (
                    <View key={item.categoryId} style={styles.compactCatRow}>
                      <View style={styles.compactCatHead}>
                        <View style={styles.compactTopRow}>
                          <View style={[styles.compactDot, { backgroundColor: barColor }]} />
                          <Copy
                            style={[styles.compactName, dark && { color: colors.white }]}
                            numberOfLines={1}
                          >
                            {cat?.name ?? 'Lainnya'}
                          </Copy>
                        </View>
                        <Copy style={[styles.compactPct, dark && { color: '#CBD5E1' }]}>
                          {item.percentage}%
                        </Copy>
                      </View>
                      <View style={[styles.topCatTrack, dark && { backgroundColor: '#334155' }]}>
                        <View style={[styles.topCatFill, { width: `${item.percentage}%`, backgroundColor: barColor }]} />
                      </View>
                      <Copy style={[styles.compactSub, dark && { color: '#94A3B8' }]} numberOfLines={1}>
                        {formatIDR(item.amount)}
                      </Copy>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <View style={[styles.tipCard, dark && styles.surfaceDark]}>
            <View style={styles.tipHeader}>
              <Copy style={[styles.tipTitle, dark && { color: colors.white }]}>Insight Pengeluaran</Copy>
              <Copy style={[styles.tipAvg, { color: dark ? '#93C5FD' : colors.primary }]}>
                Rata-rata {formatIDR(monthlyReport.dailyAverage)}/hari
              </Copy>
            </View>
            <Copy style={{ color: dark ? '#94A3B8' : colors.muted, fontSize: 13, lineHeight: 19 }}>
              {budgetStatus.limit === null
                ? 'Atur batas harian di Pengaturan agar sistem bisa memberi peringatan otomatis saat mendekati limit.'
                : budgetStatus.status === 'exceeded'
                  ? `Pengeluaran periode ini melebihi batas sebesar ${formatIDR(Math.abs(budgetStatus.remaining ?? 0))}.`
                  : `Sisa batas periode ini ${formatIDR(budgetStatus.remaining ?? 0)} (${Math.max(0, 100 - Math.round(budgetStatus.percentage ?? 0))}% tersisa).`}
            </Copy>
          </View>
        </View>
      </ScrollView>

      <Modal transparent visible={notifyOpen} animationType="fade" onRequestClose={() => setNotifyOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, dark && styles.surfaceDark]}>
            <Copy accessibilityRole="header" style={[styles.modalTitle, dark && { color: colors.white }]}>
              Notifikasi & Status
            </Copy>
            <View style={styles.notifyItem}>
              <Copy style={[styles.notifyLabel, dark && { color: colors.white }]}>Status Batas Harian</Copy>
              <Copy style={{ color: dark ? '#94A3B8' : colors.muted, fontSize: 13 }}>
                {budgetStatus.limit === null
                  ? 'Batas harian belum diatur. Ketuk Atur Batas untuk menetapkan limit.'
                  : budgetStatus.status === 'exceeded'
                    ? `Melebihi batas (${Math.round(budgetStatus.percentage ?? 0)}%). Sisa ${formatIDR(budgetStatus.remaining ?? 0)}.`
                    : budgetStatus.status === 'reached'
                      ? 'Batas harian tepat tercapai (100%).'
                      : budgetStatus.status === 'warning'
                        ? `Mendekati batas harian (${Math.round(budgetStatus.percentage ?? 0)}%).`
                        : `Aman (${Math.round(budgetStatus.percentage ?? 0)}% terpakai).`}
              </Copy>
            </View>
            <View style={styles.notifyItem}>
              <Copy style={[styles.notifyLabel, dark && { color: colors.white }]}>Sinkronisasi Cloud</Copy>
              <Copy style={{ color: dark ? '#94A3B8' : colors.muted, fontSize: 13 }}>
                {pendingCount > 0
                  ? `${pendingCount} data tersimpan di perangkat menunggu sinkronisasi.`
                  : hasAlert
                    ? 'Data tersinkronisasi.'
                    : 'Semua data aman dan tersinkronisasi.'}
              </Copy>
            </View>
            <Button label="Tutup" secondary onPress={() => setNotifyOpen(false)} />
          </View>
        </View>
      </Modal>

      <BatikCardModal
        visible={cardModalOpen}
        onClose={() => setCardModalOpen(false)}
        onManageSavings={() => router.push('/savings')}
        ownerName={user?.displayName?.trim() || user?.email?.split('@')[0] || 'Pengguna DailySpend'}
        activeMonth={currentMonth}
        savingsTotal={savingsTotal}
        savingsThisMonth={savingsThisMonth}
        bankBreakdown={savingsBankBreakdown}
        dark={dark}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { paddingBottom: 110, gap: spacing.lg },
  hero: {
    borderBottomLeftRadius: 34,
    borderBottomRightRadius: 34,
    overflow: 'hidden',
  },
  heroInner: {
    paddingHorizontal: spacing.xl,
    paddingBottom: 0,
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontFamily: font.bold, fontSize: 14 },
  periodPills: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 20,
    padding: 3,
    gap: 2,
  },
  periodPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16 },
  periodPillActive: { backgroundColor: colors.white },
  periodText: { color: '#DBEAFE', fontSize: 11, fontFamily: font.semibold },
  periodTextActive: { color: colors.primary, fontFamily: font.bold },
  rightActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#0B2D78',
  },
  balanceCenter: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  balanceLabel: {
    color: '#E0F2FE',
    fontSize: 14,
    fontFamily: font.semibold,
    textShadowColor: 'rgba(7, 26, 75, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  balanceAmount: {
    color: colors.white,
    fontSize: 36,
    fontFamily: font.bold,
    letterSpacing: -0.8,
    textShadowColor: 'rgba(7, 26, 75, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(7, 26, 75, 0.56)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusPillText: { color: colors.white, fontSize: 12, fontFamily: font.semibold },
  stackWrap: { marginTop: spacing.sm, alignItems: 'center' },
  stackLayer: {
    height: 10,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  stackBack: { width: '78%', opacity: 0.65 },
  stackMid: { width: '88%', marginTop: -3, opacity: 0.85 },
  stackFront: {
    width: '100%',
    marginTop: -3,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    gap: spacing.lg,
  },
  cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardMeta: { color: '#BFDBFE', fontSize: 11, fontFamily: font.semibold },
  cardValue: { color: colors.white, fontSize: 17, fontFamily: font.bold },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardNumber: { color: '#E2E8F0', fontSize: 12, fontFamily: font.semibold },
  cardBrand: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardBrandText: { color: colors.white, fontFamily: font.bold, fontSize: 14, letterSpacing: 1 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  actionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E9ECF2',
  },
  actionCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E9ECF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  surfaceDark: { backgroundColor: '#1E293B', borderColor: '#334155', borderWidth: 1 },
  section: { paddingHorizontal: spacing.xl, gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontFamily: font.bold, fontSize: 19, color: colors.ink },
  viewAll: { fontFamily: font.semibold, fontSize: 13, color: colors.muted },
  emptyBox: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  txList: { gap: spacing.sm },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 6,
  },
  txAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E9ECF2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txDot: { width: 14, height: 14, borderRadius: 7 },
  txMeta: { flex: 1, gap: 2 },
  txName: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  txSub: { fontSize: 12, color: colors.muted },
  txAmount: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  insightCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  topCatRow: { gap: 6 },
  topCatHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  topCatNameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  topCatName: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  topCatVal: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  topCatTrack: { height: 7, borderRadius: 4, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  topCatFill: { height: 7, borderRadius: 4 },
  twoColRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  colCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    gap: 10,
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  colTitle: { fontFamily: font.bold, fontSize: 13, color: colors.ink, flex: 1 },
  colLink: { fontFamily: font.semibold, fontSize: 11, color: colors.muted },
  compactList: { gap: 8 },
  compactTxRow: {
    gap: 2,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  compactCatRow: { gap: 4, paddingBottom: 4 },
  compactCatHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  compactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  compactDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  compactName: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, flexShrink: 1 },
  compactAmount: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  compactPct: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  compactSub: { fontSize: 10, color: colors.muted },
  tipCard: {
    backgroundColor: '#EEF2FF',
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  tipHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  tipTitle: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  tipAvg: { fontFamily: font.bold, fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalTitle: { fontFamily: font.bold, fontSize: 20, color: colors.ink },
  notifyItem: { gap: 4 },
  notifyLabel: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  savingsCardOuter: {
    width: '100%',
    borderRadius: 22,
    elevation: 6,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  savingsCard: {
    width: '100%',
    height: 142,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#0A3B7A',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
  },
  savingsCardInner: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
  },
  savingsMidRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  savingsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  savingsBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  savingsIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(3, 19, 48, 0.50)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savingsLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: '#FDE68A',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  savingsBankBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(3, 19, 48, 0.46)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  savingsBankBadgeText: {
    fontFamily: font.semibold,
    fontSize: 11,
    color: '#F8FAFC',
  },
  savingsAmount: {
    fontFamily: font.bold,
    fontSize: 27,
    color: colors.white,
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  savingsBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  savingsMonthPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(3, 19, 48, 0.48)',
    borderWidth: 1,
    borderColor: 'rgba(224, 242, 254, 0.30)',
  },
  savingsMonthText: {
    fontSize: 12,
    color: '#F1F5F9',
    fontFamily: font.semibold,
  },
  savingsArrowWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(3, 19, 48, 0.50)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.42)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
