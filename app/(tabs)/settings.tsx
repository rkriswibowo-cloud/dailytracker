import { deleteUser, updateProfile as updateFirebaseProfile } from 'firebase/auth';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Cloud from 'lucide-react-native/icons/cloud';
import LogOut from 'lucide-react-native/icons/log-out';
import Shield from 'lucide-react-native/icons/shield';
import Trash2 from 'lucide-react-native/icons/trash-2';
import UserIcon from 'lucide-react-native/icons/user';
import Wallet from 'lucide-react-native/icons/wallet';
import { useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppAlert } from '../../src/components/ui/AppAlert';
import { notify } from '../../src/components/ui/AppToast';
import { DateField } from '../../src/components/ui/DateField';
import { Button, Copy } from '../../src/components/ui/ui';
import { authMessage, logout } from '../../src/features/auth/actions';
import { saveAppPin } from '../../src/features/auth/AppLockGate';
import { useSession } from '../../src/features/auth/session';
import { monthRange, periodDateRange } from '../../src/features/budgets/budget-calc';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR, localDateInJakarta, parsePositiveIDR } from '../../src/utils/money';

type SectionKey = 'profile' | 'sync' | 'budget' | 'security';

function SettingsRow({
  icon,
  title,
  subtitle,
  subtitleColor,
  subtitleBold,
  open,
  onPress,
  dark,
  children,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  subtitleColor?: string;
  subtitleBold?: boolean;
  open: boolean;
  onPress: () => void;
  dark: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.rowCard, dark && styles.rowCardDark]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={onPress}
        style={styles.rowHeader}
      >
        <View style={[styles.rowIcon, dark && styles.rowIconDark]}>{icon}</View>
        <View style={styles.rowText}>
          <Copy style={[styles.rowTitle, dark && { color: colors.white }]}>{title}</Copy>
          <Copy
            style={[
              styles.rowSub,
              dark && { color: '#94A3B8' },
              subtitleBold && { fontFamily: font.bold },
              subtitleColor ? { color: subtitleColor } : null,
            ]}
            numberOfLines={1}
          >
            {subtitle}
          </Copy>
        </View>
        {open ? (
          <ChevronDown size={18} color={dark ? '#94A3B8' : colors.muted} />
        ) : (
          <ChevronRight size={18} color={dark ? '#94A3B8' : colors.muted} />
        )}
      </Pressable>
      {open ? <View style={[styles.rowBody, dark && styles.rowBodyDark]}>{children}</View> : null}
    </View>
  );
}

export default function Settings() {
  const { user } = useSession();
  const {
    budgets,
    saveBudget,
    pendingCount,
    lastSyncAt,
    syncing,
    syncNow,
    updateProfile,
    deleteAccount,
    conflicts,
    resolveConflict,
  } = useFinanceStore();
  const { theme, setTheme, appLockEnabled, setAppLockEnabled } = usePreferences();
  const dark = theme === 'dark';
  const today = localDateInJakarta();

  const [openSection, setOpenSection] = useState<SectionKey | null>(null);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [defaultAmount, setDefaultAmount] = useState('');
  const [defaultEffectiveDate, setDefaultEffectiveDate] = useState(today);
  const [overrideDate, setOverrideDate] = useState(today);
  const [overrideAmount, setOverrideAmount] = useState('');
  const [weeklyAmount, setWeeklyAmount] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [pinDraft, setPinDraft] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  const [visible, setVisible] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const trigger = useRef<ViewInstance>(null);

  const toggle = (key: SectionKey) => setOpenSection((prev) => (prev === key ? null : key));

  function cancel() {
    setVisible(false);
    requestAnimationFrame(() => {
      if (trigger.current) AccessibilityInfo.sendAccessibilityEvent(trigger.current, 'focus');
    });
  }

  async function confirm(syncFirst = false) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      if (syncFirst && user && process.env.EXPO_PUBLIC_APPS_SCRIPT_URL) {
        const token = await user.getIdToken();
        await syncNow(token);
      }
      await logout();
    } catch (failure) {
      cancel();
      notify('error', 'Keluar gagal', failure instanceof Error ? failure.message : authMessage(failure));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function handleSaveProfile() {
    if (!user) return;
    const trimmed = displayName.trim();
    if (!trimmed) {
      notify('error', 'Nama kosong', 'Masukkan nama tampilan Anda.');
      return;
    }
    setSavingBudget(true);
    try {
      await updateFirebaseProfile(user, { displayName: trimmed });
      const token = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL ? await user.getIdToken() : undefined;
      await updateProfile(trimmed, token);
      notify('success', 'Profil diperbarui');
    } catch (failure) {
      notify('error', 'Gagal memperbarui profil', failure instanceof Error ? failure.message : 'Coba lagi.');
    } finally {
      setSavingBudget(false);
    }
  }

  async function confirmDeleteAccount() {
    if (!user || running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const token = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL ? await user.getIdToken() : undefined;
      await deleteAccount(token);
      await deleteUser(user);
      setDeleteOpen(false);
      notify('info', 'Akun dihapus', 'Akun dan data Anda telah dihapus.');
    } catch (failure) {
      setDeleteOpen(false);
      notify('error', 'Hapus akun gagal', authMessage(failure));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function handleSaveDefault() {
    const amount = parsePositiveIDR(defaultAmount);
    if (!amount) {
      notify('error', 'Nominal tidak valid', 'Masukkan batas harian berupa rupiah positif.');
      return;
    }
    setSavingBudget(true);
    try {
      await saveBudget({ period: 'daily_default', periodStart: defaultEffectiveDate, amount });
      setDefaultAmount('');
      notify('success', 'Batas harian disimpan', `${formatIDR(amount)} mulai ${defaultEffectiveDate}.`);
    } catch (failure) {
      notify('error', 'Gagal menyimpan', failure instanceof Error ? failure.message : 'Coba lagi.');
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleSaveOverride() {
    const amount = parsePositiveIDR(overrideAmount);
    if (!amount) {
      notify('error', 'Nominal tidak valid', 'Masukkan batas khusus berupa rupiah positif.');
      return;
    }
    setSavingBudget(true);
    try {
      await saveBudget({ period: 'daily', periodStart: overrideDate, amount });
      setOverrideAmount('');
      notify('success', 'Override tanggal disimpan', `${formatIDR(amount)} untuk ${overrideDate}.`);
    } catch (failure) {
      notify('error', 'Gagal menyimpan', failure instanceof Error ? failure.message : 'Coba lagi.');
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleSavePeriod(kind: 'weekly' | 'monthly', raw: string) {
    const amount = parsePositiveIDR(raw);
    if (!amount) {
      notify('error', 'Nominal tidak valid', 'Masukkan batas berupa rupiah positif.');
      return;
    }
    const periodStart = kind === 'weekly' ? periodDateRange('weekly', today).periodStart : monthRange(today).start;
    setSavingBudget(true);
    try {
      await saveBudget({ period: kind, periodStart, amount });
      if (kind === 'weekly') setWeeklyAmount('');
      else setMonthlyAmount('');
      notify('success', 'Batas periode disimpan', formatIDR(amount));
    } catch (failure) {
      notify('error', 'Gagal menyimpan', failure instanceof Error ? failure.message : 'Coba lagi.');
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleSync() {
    if (!user) return;
    try {
      const token = await user.getIdToken();
      await syncNow(token);
      notify('success', 'Tersinkronisasi', 'Data perangkat dan cloud sudah selaras.');
    } catch (failure) {
      notify('error', 'Sinkronisasi tertunda', failure instanceof Error ? failure.message : 'Periksa koneksi Anda.');
    }
  }

  async function handleToggleAppLock() {
    if (appLockEnabled) {
      await setAppLockEnabled(false);
      notify('info', 'Kunci aplikasi dimatikan');
      return;
    }
    const cleanPin = pinDraft.trim();
    if (!/^\d{4,6}$/.test(cleanPin)) {
      notify('error', 'PIN tidak valid', 'Masukkan 4–6 digit PIN cadangan terlebih dahulu.');
      return;
    }
    await saveAppPin(cleanPin);
    await setAppLockEnabled(true);
    setPinDraft('');
    notify('success', 'Kunci aplikasi aktif', 'Biometrik & PIN siap melindungi aplikasi.');
  }

  const syncSummary =
    conflicts.length > 0
      ? `${conflicts.length} konflik perlu dipilih`
      : pendingCount > 0
        ? `${pendingCount} data menunggu sinkron`
        : 'Tersinkronisasi';

  const syncColor =
    conflicts.length > 0
      ? (dark ? colors.danger : colors.dangerInk)
      : pendingCount > 0
        ? colors.warning
        : (dark ? colors.secondary : '#059669');

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, dark && { backgroundColor: colors.ink }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Copy accessibilityRole="header" style={[styles.pageTitle, dark && { color: colors.white }]}>
          Pengaturan
        </Copy>
        <Copy style={{ color: dark ? '#94A3B8' : colors.muted }}>
          Ketuk menu untuk membuka pengaturan
        </Copy>
        <View style={styles.listGroup}>
        <SettingsRow
          icon={<UserIcon size={19} color={colors.primary} />}
          title="Akun & Profil"
          subtitle={user?.email ?? 'Profil pengguna'}
          open={openSection === 'profile'}
          onPress={() => toggle('profile')}
          dark={dark}
        >
          <Copy style={styles.label}>Email</Copy>
          <Copy selectable style={styles.hint}>
            {user?.email}
          </Copy>
          <Copy style={styles.label}>Nama tampilan</Copy>
          <TextInput
            placeholder="Nama Anda"
            placeholderTextColor={colors.muted}
            value={displayName}
            onChangeText={setDisplayName}
            style={styles.input}
          />
          <Button label="Simpan profil" secondary busy={savingBudget} onPress={() => void handleSaveProfile()} />
        </SettingsRow>

        <SettingsRow
          icon={<Cloud size={19} color={colors.primary} />}
          title="Sinkronisasi & Backup Cloud"
          subtitle={syncSummary}
          subtitleColor={syncColor}
          subtitleBold
          open={openSection === 'sync'}
          onPress={() => toggle('sync')}
          dark={dark}
        >
          <View style={styles.syncStatusRow}>
            <Copy style={styles.hint}>Status:</Copy>
            <Copy style={[styles.syncStatusText, { color: syncColor }]}>
              {pendingCount > 0 ? `${pendingCount} tersimpan di perangkat` : 'Tersinkronisasi'}
            </Copy>
          </View>
          {lastSyncAt ? (
            <Copy style={styles.hint}>Sinkron terakhir: {lastSyncAt.slice(0, 19).replace('T', ' ')}</Copy>
          ) : null}
          <Button label="Sinkronkan sekarang" busy={syncing} onPress={() => void handleSync()} />

          {conflicts.map((conflict) => (
            <View key={conflict.id} style={styles.conflictBox}>
              <Copy style={styles.label}>
                Konflik: {conflict.entity} · {conflict.entity_id.slice(0, 8)}
              </Copy>
              <View style={styles.conflictActions}>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Pakai perangkat"
                    secondary
                    onPress={() =>
                      void (user
                        ? user.getIdToken().then((t) => resolveConflict(conflict.id, 'local', t))
                        : resolveConflict(conflict.id, 'local'))
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Button
                    label="Pakai cloud"
                    secondary
                    onPress={() => void resolveConflict(conflict.id, 'remote')}
                  />
                </View>
              </View>
            </View>
          ))}
        </SettingsRow>

        <SettingsRow
          icon={<Wallet size={19} color={colors.primary} />}
          title="Batas Pengeluaran (Budget)"
          subtitle={budgets.length > 0 ? `${budgets.length} aturan batas aktif` : 'Belum diatur'}
          open={openSection === 'budget'}
          onPress={() => toggle('budget')}
          dark={dark}
        >
          <Copy style={styles.sectionHeading}>Batas harian default</Copy>
          <TextInput
            keyboardType="number-pad"
            placeholder="Nominal batas harian (Rp)"
            placeholderTextColor={colors.muted}
            value={defaultAmount}
            onChangeText={setDefaultAmount}
            style={styles.input}
          />
          <DateField
            label="Berlaku mulai tanggal"
            value={defaultEffectiveDate}
            onChange={setDefaultEffectiveDate}
            disabled={savingBudget}
          />
          <Button label="Simpan batas default" busy={savingBudget} onPress={() => void handleSaveDefault()} />

          <View style={styles.divider} />
          <Copy style={styles.sectionHeading}>Override tanggal tertentu</Copy>
          <DateField label="Tanggal" value={overrideDate} onChange={setOverrideDate} disabled={savingBudget} />
          <TextInput
            keyboardType="number-pad"
            placeholder="Nominal khusus (Rp)"
            placeholderTextColor={colors.muted}
            value={overrideAmount}
            onChangeText={setOverrideAmount}
            style={styles.input}
          />
          <Button label="Simpan override tanggal" secondary busy={savingBudget} onPress={() => void handleSaveOverride()} />

          <View style={styles.divider} />
          <Copy style={styles.sectionHeading}>Batas mingguan & bulanan (opsional)</Copy>
          <TextInput
            keyboardType="number-pad"
            placeholder="Batas minggu ini (Rp)"
            placeholderTextColor={colors.muted}
            value={weeklyAmount}
            onChangeText={setWeeklyAmount}
            style={styles.input}
          />
          <Button label="Simpan batas mingguan" secondary busy={savingBudget} onPress={() => void handleSavePeriod('weekly', weeklyAmount)} />
          <TextInput
            keyboardType="number-pad"
            placeholder="Batas bulan ini (Rp)"
            placeholderTextColor={colors.muted}
            value={monthlyAmount}
            onChangeText={setMonthlyAmount}
            style={styles.input}
          />
          <Button label="Simpan batas bulanan" secondary busy={savingBudget} onPress={() => void handleSavePeriod('monthly', monthlyAmount)} />

          {budgets.length > 0 && (
            <>
              <View style={styles.divider} />
              <Copy style={styles.sectionHeading}>Daftar batas aktif</Copy>
              {budgets.map((b) => (
                <View key={b.id} style={styles.budgetItem}>
                  <Copy style={styles.budgetPeriod}>
                    {b.period === 'daily_default'
                      ? `Default (${b.period_start})`
                      : b.period === 'daily'
                        ? `Override (${b.period_start})`
                        : b.period === 'weekly'
                          ? `Mingguan (${b.period_start})`
                          : `Bulanan (${b.period_start.slice(0, 7)})`}
                  </Copy>
                  <Copy style={styles.budgetAmount}>{formatIDR(b.amount)}</Copy>
                </View>
              ))}
            </>
          )}
        </SettingsRow>

        <SettingsRow
          icon={<Shield size={19} color={colors.primary} />}
          title="Tampilan & Keamanan"
          subtitle={`${dark ? 'Tema Gelap' : 'Tema Terang'} · ${appLockEnabled ? 'Kunci aktif' : 'Tanpa kunci'}`}
          open={openSection === 'security'}
          onPress={() => toggle('security')}
          dark={dark}
        >
          <Button
            label={dark ? 'Ubah ke Tema Terang' : 'Ubah ke Tema Gelap'}
            secondary
            onPress={() => void setTheme(dark ? 'light' : 'dark')}
          />
          {!appLockEnabled && (
            <TextInput
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              placeholder="PIN cadangan (4–6 digit)"
              placeholderTextColor={colors.muted}
              value={pinDraft}
              onChangeText={setPinDraft}
              style={styles.input}
            />
          )}
          <Button
            label={appLockEnabled ? 'Nonaktifkan Kunci Aplikasi' : 'Aktifkan Kunci (Biometrik / PIN)'}
            secondary
            onPress={() => void handleToggleAppLock()}
          />
        </SettingsRow>
        </View>
      </ScrollView>

      <View style={[styles.pinnedFooter, dark && styles.pinnedFooterDark]}>
        <View style={styles.bottomActionGrid}>
          <Pressable
            ref={trigger}
            accessibilityRole="button"
            accessibilityLabel="Keluar dari akun"
            onPress={() => setVisible(true)}
            style={[styles.logoutBtn, dark && styles.rowCardDark]}
          >
            <LogOut size={18} color={dark ? colors.secondary : colors.primary} />
            <Copy style={[styles.logoutBtnText, dark && { color: colors.secondary }]} numberOfLines={1}>
              Keluar
            </Copy>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hapus akun permanen"
            onPress={() => setDeleteOpen(true)}
            style={styles.deleteBtn}
          >
            <Trash2 size={17} color={colors.white} />
            <Copy style={styles.deleteBtnText} numberOfLines={1}>
              Hapus
            </Copy>
          </Pressable>
        </View>
      </View>

      <AppAlert
        visible={visible}
        busy={busy}
        title="Keluar dari DailySpend?"
        message={
          pendingCount > 0
            ? `Ada ${pendingCount} perubahan yang belum tersinkron ke cloud. Anda tetap bisa masuk kembali nanti.`
            : 'Anda dapat masuk kembali dengan email dan kata sandi Anda.'
        }
        confirmLabel="Keluar"
        onConfirm={() => void confirm(false)}
        onCancel={cancel}
      />

      <AppAlert
        visible={deleteOpen}
        busy={busy}
        title="Hapus akun permanen?"
        message="Seluruh data cloud dan akun Firebase Anda akan dihapus permanen. Aksi ini membutuhkan login terbaru."
        confirmLabel="Hapus permanen"
        onConfirm={() => void confirmDeleteAccount()}
        onCancel={() => setDeleteOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { padding: spacing.xl, gap: spacing.lg, paddingBottom: spacing.xl },
  pageTitle: { fontFamily: font.bold, fontSize: 28 },
  listGroup: { gap: spacing.sm },
  rowCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  rowCardDark: {
    backgroundColor: '#1E293B',
    borderColor: '#334155',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 62,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconDark: {
    backgroundColor: '#064E3B',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  rowSub: { fontSize: 12, color: colors.muted },
  rowBody: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    gap: spacing.sm,
  },
  rowBodyDark: {
    borderTopColor: '#334155',
  },
  sectionHeading: { fontFamily: font.bold, fontSize: 14, marginTop: spacing.xs },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: spacing.xs },
  label: { fontFamily: font.semibold, fontSize: 13 },
  hint: { color: colors.muted, fontSize: 13 },
  syncStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  syncStatusText: { fontFamily: font.bold, fontSize: 13 },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    color: colors.ink,
    fontFamily: font.regular,
    fontSize: 15,
    backgroundColor: colors.white,
  },
  conflictBox: { gap: spacing.xs, paddingVertical: spacing.xs },
  conflictActions: { flexDirection: 'row', gap: spacing.sm },
  budgetItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  budgetPeriod: { color: colors.muted, fontSize: 13 },
  budgetAmount: { fontFamily: font.bold, fontSize: 14 },
  pinnedFooter: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  pinnedFooterDark: {
    backgroundColor: colors.ink,
    borderTopColor: '#334155',
  },
  bottomActionGrid: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  logoutBtn: {
    flex: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.mint,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  logoutBtnText: { fontFamily: font.bold, fontSize: 15, color: colors.primary },
  deleteBtn: {
    flex: 3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.dangerInk,
    borderRadius: radius.sm,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
  },
  deleteBtnText: { fontFamily: font.bold, fontSize: 14, color: colors.white },
});
