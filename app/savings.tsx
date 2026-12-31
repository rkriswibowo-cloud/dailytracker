import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Landmark from 'lucide-react-native/icons/landmark';
import Plus from 'lucide-react-native/icons/plus';
import Target from 'lucide-react-native/icons/target';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StatusBar, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BankLogo } from '../src/components/finance/BankLogo';
import { AppAlert } from '../src/components/ui/AppAlert';
import { notify } from '../src/components/ui/AppToast';
import { Button, Copy } from '../src/components/ui/ui';
import type { SavingsBankRecord, SavingsEntryRecord } from '../src/db/repositories';
import { shiftYearMonth } from '../src/features/budgets/calendar-utils';
import { useFinanceStore } from '../src/stores/finance';
import { usePreferences } from '../src/stores/preferences';
import { colors, font, radius, spacing } from '../src/theme/tokens';
import { formatIDR, localDateInJakarta, parsePositiveIDR } from '../src/utils/money';

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m || m < 1 || m > 12) return monthKey;
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

export default function SavingsScreen() {
  const insets = useSafeAreaInsets();
  const dark = usePreferences((s) => s.theme === 'dark');
  const savingsTarget = usePreferences((s) => s.savingsTarget);
  const setSavingsTarget = usePreferences((s) => s.setSavingsTarget);
  const {
    savingsBanks,
    savingsEntries,
    addSavingsBank,
    removeSavingsBank,
    addSavingsEntry,
    removeSavingsEntry,
  } = useFinanceStore();

  const currentMonth = localDateInJakarta().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [filterMode, setFilterMode] = useState<'month' | 'all'>('month');

  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState('');

  const [addingBank, setAddingBank] = useState(false);
  const [newBankName, setNewBankName] = useState('');
  const [managingBanks, setManagingBanks] = useState(false);

  const [pendingDeleteBank, setPendingDeleteBank] = useState<SavingsBankRecord | null>(null);
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<SavingsEntryRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const inkText = dark ? colors.white : colors.ink;
  const mutedText = dark ? '#94A3B8' : colors.muted;
  const cardBg = dark ? '#1E293B' : colors.white;
  const cardBorder = dark ? '#334155' : colors.border;
  const pageBg = dark ? '#0F172A' : colors.background;
  const inputDark = dark ? { backgroundColor: '#0F172A', borderColor: '#334155', color: colors.white } : null;

  const activeBankId = savingsBanks.some((b) => b.id === selectedBankId)
    ? selectedBankId
    : (savingsBanks[0]?.id ?? '');

  const bankMap = useMemo(
    () => new Map(savingsBanks.map((b) => [b.id, b])),
    [savingsBanks],
  );

  const totalSavings = useMemo(
    () => savingsEntries.reduce((sum, e) => sum + e.amount, 0),
    [savingsEntries],
  );

  const monthTotal = useMemo(
    () => savingsEntries.filter((e) => e.month_key === selectedMonth).reduce((sum, e) => sum + e.amount, 0),
    [savingsEntries, selectedMonth],
  );

  const targetProgress = useMemo(() => {
    if (!savingsTarget || savingsTarget <= 0) return null;
    const rawPct = (totalSavings / savingsTarget) * 100;
    const progressPct = Math.min(100, Math.round(rawPct));
    const remainingPct = Math.max(0, 100 - progressPct);
    const remainingAmount = Math.max(0, savingsTarget - totalSavings);
    const reached = totalSavings >= savingsTarget;
    return { progressPct, remainingPct, remainingAmount, reached };
  }, [savingsTarget, totalSavings]);

  const totalsByBank = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of savingsEntries) {
      map.set(entry.bank_id, (map.get(entry.bank_id) ?? 0) + entry.amount);
    }
    return map;
  }, [savingsEntries]);

  const visibleEntries = useMemo(
    () => (filterMode === 'all' ? savingsEntries : savingsEntries.filter((e) => e.month_key === selectedMonth)),
    [savingsEntries, filterMode, selectedMonth],
  );

  async function handleSaveTarget() {
    const parsed = parsePositiveIDR(targetInput);
    if (!parsed) {
      setError('Masukkan target tabungan dalam rupiah yang valid (lebih dari 0).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await setSavingsTarget(parsed);
      setEditingTarget(false);
      setTargetInput('');
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Target disimpan', `Target tabungan diatur ke ${formatIDR(parsed)}.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleClearTarget() {
    setBusy(true);
    setError('');
    try {
      await setSavingsTarget(null);
      setEditingTarget(false);
      setTargetInput('');
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('info', 'Target dihapus', 'Target tabungan sudah dikosongkan.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddBank() {
    const trimmed = newBankName.trim();
    if (!trimmed) return;
    setBusy(true);
    setError('');
    try {
      const created = await addSavingsBank(trimmed);
      setSelectedBankId(created.id);
      setNewBankName('');
      setAddingBank(false);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Bank ditambahkan', `"${created.name}" siap dipakai.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menambah bank.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeleteBank() {
    if (!pendingDeleteBank) return;
    setBusy(true);
    setError('');
    try {
      const target = pendingDeleteBank;
      await removeSavingsBank(target.id);
      if (selectedBankId === target.id) {
        const next = savingsBanks.find((b) => b.id !== target.id);
        setSelectedBankId(next?.id ?? '');
      }
      if (savingsBanks.length - 1 <= 1) {
        setManagingBanks(false);
      }
      setPendingDeleteBank(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Bank dihapus', `"${target.name}" dihapus dari daftar bank.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menghapus bank.');
      setPendingDeleteBank(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEntry() {
    const amount = parsePositiveIDR(amountText);
    if (!amount) {
      setError('Masukkan nominal tabungan dalam rupiah yang valid (lebih dari 0).');
      return;
    }
    if (!activeBankId) {
      setError('Pilih bank penyimpanan terlebih dahulu.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await addSavingsEntry({
        bankId: activeBankId,
        monthKey: selectedMonth,
        amount,
        note,
      });
      setAmountText('');
      setNote('');
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Tabungan tersimpan', `+${formatIDR(amount)} untuk ${formatMonthLabel(selectedMonth)}.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menyimpan tabungan.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeleteEntry() {
    if (!pendingDeleteEntry) return;
    setBusy(true);
    setError('');
    try {
      await removeSavingsEntry(pendingDeleteEntry.id);
      setPendingDeleteEntry(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Catatan dihapus', 'Entri tabungan telah dihapus.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menghapus catatan tabungan.');
      setPendingDeleteEntry(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: pageBg }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: cardBg, borderColor: cardBorder }]}
        >
          <ArrowLeft size={20} color={inkText} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Copy accessibilityRole="header" style={[styles.pageTitle, { color: inkText }]}>
            Tabungan Abadi
          </Copy>
          <Copy style={{ fontSize: 12, color: mutedText }}>
            Uang simpanan per bulan · Lokal di perangkat
          </Copy>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Image
            source={require('../assets/tabungan-card-bg.jpg')}
            resizeMode="stretch"
            accessible={false}
            style={styles.heroBg}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(3, 19, 48, 0.28)', 'rgba(3, 19, 48, 0.08)', 'rgba(3, 19, 48, 0.56)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.heroBg}
          />
          <View style={styles.heroInner}>
            <View style={styles.heroTop}>
              <Landmark size={18} color="#FDE68A" />
              <Copy style={styles.heroLabel}>Total Tabungan Terkumpul</Copy>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Copy style={styles.heroAmount}>{formatIDR(totalSavings)}</Copy>
            </View>
            <View>
              <View style={styles.heroDivider} />
              <View style={styles.heroRow}>
                <Copy style={styles.heroSubLabel}>{formatMonthLabel(selectedMonth)}</Copy>
                <Copy style={styles.heroSubVal}>+{formatIDR(monthTotal)}</Copy>
              </View>
            </View>
          </View>
        </View>

        {/* Target Tabungan */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Target size={17} color={dark ? '#60A5FA' : colors.primary} />
              <Copy style={[styles.cardTitle, { color: inkText }]}>Target Tabungan</Copy>
            </View>
            <View style={styles.headerActions}>
              {savingsTarget !== null && !editingTarget && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleClearTarget()}
                  style={styles.inlineBtn}
                >
                  <Trash2 size={14} color={colors.dangerInk} />
                  <Copy style={[styles.inlineBtnText, { color: colors.dangerInk }]}>Hapus</Copy>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setEditingTarget((v) => {
                    const next = !v;
                    setTargetInput(next && savingsTarget ? String(savingsTarget) : '');
                    return next;
                  });
                }}
                style={styles.inlineBtn}
              >
                <Copy style={[styles.inlineBtnText, { color: dark ? '#60A5FA' : colors.primary }]}>
                  {editingTarget ? 'Batal' : savingsTarget ? 'Ubah' : 'Atur Target'}
                </Copy>
              </Pressable>
            </View>
          </View>

          {editingTarget && (
            <View style={styles.newBankRow}>
              <TextInput
                accessibilityLabel="Nominal target tabungan"
                keyboardType="number-pad"
                placeholder="Contoh: 10000000"
                placeholderTextColor={mutedText}
                value={targetInput}
                onChangeText={setTargetInput}
                editable={!busy}
                style={[styles.input, inputDark, { flex: 1 }]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void handleSaveTarget()}
                style={styles.saveBankBtn}
              >
                <Copy style={{ color: colors.white, fontFamily: font.bold }}>Simpan</Copy>
              </Pressable>
            </View>
          )}

          {targetProgress && savingsTarget !== null ? (
            <View style={styles.targetBox}>
              <View style={styles.targetRow}>
                <Copy style={{ fontSize: 13, color: mutedText }}>
                  Terkumpul {formatIDR(totalSavings)}
                </Copy>
                <Copy style={{ fontSize: 13, fontFamily: font.bold, color: inkText }}>
                  Target {formatIDR(savingsTarget)}
                </Copy>
              </View>

              <View style={[styles.progressTrack, { backgroundColor: dark ? '#0F172A' : '#E2E8F0' }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${targetProgress.progressPct}%`,
                      backgroundColor: targetProgress.reached ? '#10B981' : colors.primary,
                    },
                  ]}
                />
              </View>

              <View style={styles.targetRow}>
                <Copy
                  style={{
                    fontSize: 13,
                    fontFamily: font.bold,
                    color: targetProgress.reached ? '#10B981' : dark ? '#60A5FA' : colors.primary,
                  }}
                >
                  {targetProgress.progressPct}% tercapai
                </Copy>
                <Copy
                  style={{
                    fontSize: 13,
                    fontFamily: font.semibold,
                    color: targetProgress.reached ? '#10B981' : colors.dangerInk,
                  }}
                >
                  {targetProgress.reached
                    ? 'Target tercapai! 🎉'
                    : `Kurang ${targetProgress.remainingPct}% (${formatIDR(targetProgress.remainingAmount)})`}
                </Copy>
              </View>
            </View>
          ) : (
            !editingTarget && (
              <Copy style={{ color: mutedText, fontSize: 13 }}>
                Belum ada target tabungan. Ketuk &quot;Atur Target&quot; untuk menentukan nominal yang ingin dicapai.
              </Copy>
            )
          )}
        </View>

        {/* Bank Penyimpanan */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.cardHeader}>
            <Copy style={[styles.cardTitle, { color: inkText }]}>Bank Penyimpanan</Copy>
            <View style={styles.headerActions}>
              {savingsBanks.length > 1 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setManagingBanks((v) => !v);
                    setAddingBank(false);
                  }}
                  style={styles.inlineBtn}
                >
                  <Trash2 size={14} color={managingBanks ? (dark ? colors.secondary : colors.primary) : colors.dangerInk} />
                  <Copy
                    style={[
                      styles.inlineBtnText,
                      managingBanks ? { color: dark ? colors.secondary : colors.primary } : { color: colors.dangerInk },
                    ]}
                  >
                    {managingBanks ? 'Selesai' : 'Hapus'}
                  </Copy>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setAddingBank((v) => !v);
                  setManagingBanks(false);
                }}
                style={styles.inlineBtn}
              >
                <Plus size={14} color={dark ? colors.secondary : colors.primary} />
                <Copy style={[styles.inlineBtnText, { color: dark ? colors.secondary : colors.primary }]}>
                  {addingBank ? 'Batal' : 'Tambah Bank'}
                </Copy>
              </Pressable>
            </View>
          </View>

          {managingBanks && (
            <Copy style={{ fontSize: 12, color: mutedText }}>
              Ketuk bank yang ingin dihapus.
            </Copy>
          )}

          {addingBank && (
            <View style={styles.newBankRow}>
              <TextInput
                placeholder="Contoh: BCA, BSI, BNI"
                placeholderTextColor={mutedText}
                value={newBankName}
                onChangeText={setNewBankName}
                editable={!busy}
                style={[styles.input, inputDark, { flex: 1 }]}
              />
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => void handleAddBank()}
                style={styles.saveBankBtn}
              >
                <Copy style={{ color: colors.white, fontFamily: font.bold }}>Tambah</Copy>
              </Pressable>
            </View>
          )}

          <View style={styles.bankGrid}>
            {savingsBanks.map((bank) => {
              const bankTotal = totalsByBank.get(bank.id) ?? 0;
              return (
                <Pressable
                  key={bank.id}
                  accessibilityRole="button"
                  accessibilityLabel={managingBanks ? `Hapus bank ${bank.name}` : `${bank.name} ${formatIDR(bankTotal)}`}
                  onPress={() => {
                    if (managingBanks) {
                      setPendingDeleteBank(bank);
                    } else {
                      setSelectedBankId(bank.id);
                    }
                  }}
                  style={[
                    styles.bankCard,
                    {
                      backgroundColor: dark ? '#0F172A' : '#F8FAFC',
                      borderColor: managingBanks
                        ? colors.dangerInk
                        : activeBankId === bank.id
                          ? colors.primary
                          : cardBorder,
                    },
                  ]}
                >
                  <View style={styles.bankCardTop}>
                    <BankLogo name={bank.name} color={bank.color} width={38} height={22} />
                    <Copy style={[styles.bankName, { color: inkText }]} numberOfLines={1}>
                      {bank.name}
                    </Copy>
                    {managingBanks && <X size={14} color={colors.dangerInk} strokeWidth={2.4} />}
                  </View>
                  <Copy style={[styles.bankAmount, { color: inkText }]} numberOfLines={1}>
                    {formatIDR(bankTotal)}
                  </Copy>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Form Tambah Tabungan Bulanan */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <Copy style={[styles.cardTitle, { color: inkText }]}>Tambah Tabungan Bulanan</Copy>

          <View style={[styles.monthPicker, { backgroundColor: dark ? '#0F172A' : '#F1F5F9', borderColor: cardBorder }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bulan sebelumnya"
              onPress={() => setSelectedMonth((m) => shiftYearMonth(m, -1))}
              style={styles.monthArrow}
            >
              <ChevronLeft size={20} color={inkText} />
            </Pressable>
            <Copy style={[styles.monthText, { color: inkText }]}>
              {formatMonthLabel(selectedMonth)}
            </Copy>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bulan berikutnya"
              onPress={() => setSelectedMonth((m) => shiftYearMonth(m, 1))}
              style={styles.monthArrow}
            >
              <ChevronRight size={20} color={inkText} />
            </Pressable>
          </View>

          <View style={styles.field}>
            <Copy style={[styles.label, { color: inkText }]}>Bank</Copy>
            <View style={styles.chips}>
              {savingsBanks.map((bank) => {
                const selected = bank.id === activeBankId;
                return (
                  <Pressable
                    key={bank.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedBankId(bank.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? colors.primary : dark ? '#0F172A' : colors.white,
                        borderColor: selected ? colors.primary : cardBorder,
                      },
                    ]}
                  >
                    <BankLogo name={bank.name} color={bank.color} width={30} height={18} />
                    <Copy style={[styles.chipText, { color: selected ? colors.white : inkText }]}>
                      {bank.name}
                    </Copy>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Copy style={[styles.label, { color: inkText }]}>Nominal (Rp)</Copy>
            <TextInput
              accessibilityLabel="Nominal tabungan"
              keyboardType="number-pad"
              placeholder="Contoh: 500000"
              placeholderTextColor={mutedText}
              value={amountText}
              onChangeText={setAmountText}
              editable={!busy}
              style={[styles.input, inputDark]}
            />
          </View>

          <View style={styles.field}>
            <Copy style={[styles.label, { color: inkText }]}>Catatan (opsional)</Copy>
            <TextInput
              accessibilityLabel="Catatan tabungan"
              placeholder="Contoh: Sisa gaji / bonus"
              placeholderTextColor={mutedText}
              value={note}
              onChangeText={setNote}
              editable={!busy}
              style={[styles.input, inputDark]}
            />
          </View>

          {error ? (
            <Copy accessibilityLiveRegion="polite" style={{ color: colors.dangerInk, fontSize: 13 }}>
              {error}
            </Copy>
          ) : null}

          <Button
            label="Simpan tabungan"
            icon={<Plus size={18} color={colors.white} strokeWidth={2.4} />}
            busy={busy}
            onPress={() => void handleSaveEntry()}
          />
        </View>

        {/* Riwayat Tabungan */}
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: cardBorder }]}>
          <View style={styles.cardHeader}>
            <Copy style={[styles.cardTitle, { color: inkText }]}>Riwayat Tabungan</Copy>
            <View style={[styles.filterPill, { backgroundColor: dark ? '#0F172A' : '#F1F5F9' }]}>
              <Pressable
                onPress={() => setFilterMode('month')}
                style={[styles.filterTab, filterMode === 'month' && { backgroundColor: colors.primary }]}
              >
                <Copy style={[styles.filterText, { color: filterMode === 'month' ? colors.white : mutedText }]}>
                  Bulan ini
                </Copy>
              </Pressable>
              <Pressable
                onPress={() => setFilterMode('all')}
                style={[styles.filterTab, filterMode === 'all' && { backgroundColor: colors.primary }]}
              >
                <Copy style={[styles.filterText, { color: filterMode === 'all' ? colors.white : mutedText }]}>
                  Semua
                </Copy>
              </Pressable>
            </View>
          </View>

          {!visibleEntries.length ? (
            <Copy style={{ color: mutedText, fontSize: 13 }}>
              {filterMode === 'all'
                ? 'Belum ada catatan tabungan tersimpan.'
                : `Belum ada tabungan untuk ${formatMonthLabel(selectedMonth)}.`}
            </Copy>
          ) : (
            <View style={styles.entryList}>
              {visibleEntries.map((entry) => {
                const bank = bankMap.get(entry.bank_id);
                return (
                  <View
                    key={entry.id}
                    style={[styles.entryRow, { borderColor: cardBorder }]}
                  >
                    <BankLogo name={bank?.name ?? ''} color={bank?.color ?? '#64748B'} width={36} height={22} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Copy style={[styles.entryBank, { color: inkText }]}>
                        {bank?.name ?? 'Bank terhapus'}
                      </Copy>
                      <Copy style={{ fontSize: 12, color: mutedText }} numberOfLines={1}>
                        {formatMonthLabel(entry.month_key)}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </Copy>
                    </View>
                    <Copy style={[styles.entryAmount, { color: dark ? '#34D399' : '#047857' }]}>
                      +{formatIDR(entry.amount)}
                    </Copy>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Hapus tabungan ${formatIDR(entry.amount)}`}
                      onPress={() => setPendingDeleteEntry(entry)}
                      style={styles.deleteBtn}
                    >
                      <Trash2 size={16} color={colors.dangerInk} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <AppAlert
        visible={Boolean(pendingDeleteBank)}
        title="Hapus bank?"
        message={`Bank "${pendingDeleteBank?.name ?? ''}" akan dihapus dari daftar. Catatan tabungan lama di bank ini tetap tersimpan.`}
        confirmLabel="Hapus"
        busy={busy}
        onCancel={() => setPendingDeleteBank(null)}
        onConfirm={() => void handleConfirmDeleteBank()}
      />

      <AppAlert
        visible={Boolean(pendingDeleteEntry)}
        title="Hapus catatan tabungan?"
        message={`Catatan tabungan sebesar ${pendingDeleteEntry ? formatIDR(pendingDeleteEntry.amount) : ''} pada ${pendingDeleteEntry ? formatMonthLabel(pendingDeleteEntry.month_key) : ''} akan dihapus.`}
        confirmLabel="Hapus"
        busy={busy}
        onCancel={() => setPendingDeleteEntry(null)}
        onConfirm={() => void handleConfirmDeleteEntry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: { fontFamily: font.bold, fontSize: 20 },
  scroll: { padding: spacing.lg, gap: spacing.md },
  hero: {
    width: '100%',
    aspectRatio: 1.58,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#0A3B7A',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
  },
  heroBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  heroInner: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.lg,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroLabel: { color: '#FDE68A', fontFamily: font.semibold, fontSize: 13 },
  heroAmount: {
    color: colors.white,
    fontFamily: font.bold,
    fontSize: 30,
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  heroDivider: { height: 1, backgroundColor: 'rgba(226,232,240,0.2)', marginVertical: spacing.xs },
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroSubLabel: { color: '#CBD5E1', fontSize: 13, fontFamily: font.regular },
  heroSubVal: { color: colors.white, fontSize: 14, fontFamily: font.bold },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { fontFamily: font.bold, fontSize: 16 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  inlineBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  inlineBtnText: { fontFamily: font.semibold, fontSize: 13 },
  targetBox: { gap: spacing.xs },
  targetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  progressTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  newBankRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  saveBankBtn: {
    minHeight: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    justifyContent: 'center',
  },
  bankGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  bankCard: {
    minWidth: '30%',
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    gap: 4,
  },
  bankCardTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bankName: { flex: 1, fontFamily: font.semibold, fontSize: 13 },
  bankAmount: { fontFamily: font.bold, fontSize: 13 },
  monthPicker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.xs,
    minHeight: 44,
  },
  monthArrow: { padding: 8 },
  monthText: { fontFamily: font.bold, fontSize: 15 },
  field: { gap: 6 },
  label: { fontFamily: font.semibold, fontSize: 13 },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
    fontFamily: font.regular,
    fontSize: 15,
    backgroundColor: colors.white,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 13, fontFamily: font.semibold },
  filterPill: { flexDirection: 'row', borderRadius: 14, padding: 2 },
  filterTab: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  filterText: { fontSize: 12, fontFamily: font.semibold },
  entryList: { gap: spacing.xs },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  entryDot: { width: 10, height: 10, borderRadius: 5 },
  entryBank: { fontFamily: font.semibold, fontSize: 14 },
  entryAmount: { fontFamily: font.bold, fontSize: 13 },
  deleteBtn: { padding: 6 },
});
