import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import * as Updates from 'expo-updates';
import { deleteUser, updateProfile as updateFirebaseProfile } from 'firebase/auth';
import BadgeCheck from 'lucide-react-native/icons/badge-check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Cloud from 'lucide-react-native/icons/cloud';
import LogOut from 'lucide-react-native/icons/log-out';
import Moon from 'lucide-react-native/icons/moon';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Shield from 'lucide-react-native/icons/shield';
import Sun from 'lucide-react-native/icons/sun';
import Trash2 from 'lucide-react-native/icons/trash-2';
import Wallet from 'lucide-react-native/icons/wallet';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Image, Pressable, ScrollView, StyleSheet, TextInput, View, type ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppAlert } from '../../src/components/ui/AppAlert';
import { notify } from '../../src/components/ui/AppToast';
import { DateField } from '../../src/components/ui/DateField';
import { Button, Copy } from '../../src/components/ui/ui';
import { authMessage, logout } from '../../src/features/auth/actions';
import { authenticateBiometric, useBiometrics } from '../../src/features/auth/biometrics';
import { useSession } from '../../src/features/auth/session';
import { monthRange, periodDateRange } from '../../src/features/budgets/budget-calc';
import { toggleDailyReminder } from '../../src/services/notifications';
import type { BudgetRecord } from '../../src/db/repositories';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR, localDateInJakarta, parsePositiveIDR } from '../../src/utils/money';

type SectionKey = 'sync' | 'budget' | 'security' | 'update';
type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'uptodate' | 'error';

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
  const { user, verified } = useSession();
  const {
    budgets,
    saveBudget,
    removeBudget,
    pendingCount,
    lastSyncAt,
    syncing,
    syncNow,
    updateProfile,
    deleteAccount,
    conflicts,
    resolveConflict,
  } = useFinanceStore();
  const {
    theme,
    setTheme,
    appLockEnabled,
    biometricEnabled,
    setAppLockEnabled,
    dailyReminderEnabled,
    setDailyReminderEnabled,
    loginWallpaperUri,
    setLoginWallpaperUri,
  } = usePreferences();
  const dark = theme === 'dark';
  const today = localDateInJakarta();

  const [openSection, setOpenSection] = useState<SectionKey | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [defaultAmount, setDefaultAmount] = useState('');
  const [defaultEffectiveDate, setDefaultEffectiveDate] = useState(today);
  const [overrideDate, setOverrideDate] = useState(today);
  const [overrideAmount, setOverrideAmount] = useState('');
  const [weeklyAmount, setWeeklyAmount] = useState('');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const biometricStatus = useBiometrics();
  const [savingLock, setSavingLock] = useState(false);
  const [savingBudget, setSavingBudget] = useState(false);
  const [pendingDeleteBudget, setPendingDeleteBudget] = useState<BudgetRecord | null>(null);
  const [deletingBudget, setDeletingBudget] = useState(false);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>('idle');
  const [updateMessage, setUpdateMessage] = useState('');
  const appVersion = Constants.expoConfig?.version ?? '0.1.0';

  const [visible, setVisible] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const trigger = useRef<ViewInstance>(null);

  const initials = useMemo(() => {
    const src = (user?.displayName || user?.email || 'DS').trim();
    const parts = src.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 2).toUpperCase();
  }, [user]);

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
      setEditingProfile(false);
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

  function formatBudgetLabel(b: BudgetRecord): string {
    if (b.period === 'daily_default') return `Default (${b.period_start})`;
    if (b.period === 'daily') return `Override (${b.period_start})`;
    if (b.period === 'weekly') return `Mingguan (${b.period_start})`;
    return `Bulanan (${b.period_start.slice(0, 7)})`;
  }

  async function handleConfirmDeleteBudget() {
    if (!pendingDeleteBudget || deletingBudget) return;
    setDeletingBudget(true);
    try {
      const label = formatBudgetLabel(pendingDeleteBudget);
      await removeBudget(pendingDeleteBudget.id);
      setPendingDeleteBudget(null);
      notify('success', 'Batas dihapus', `${label} telah dihapus.`);
    } catch (failure) {
      notify('error', 'Gagal menghapus batas', failure instanceof Error ? failure.message : 'Coba lagi.');
    } finally {
      setDeletingBudget(false);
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

  async function handleToggleBiometricLock() {
    if (savingLock) return;
    if (biometricEnabled) {
      setSavingLock(true);
      try {
        await setAppLockEnabled(false);
        notify('info', 'Kunci biometrik dimatikan', 'Aplikasi tidak lagi meminta biometrik saat dibuka.');
      } catch {
        notify('error', 'Pengaturan gagal', 'Coba lagi.');
      } finally {
        setSavingLock(false);
      }
      return;
    }
    if (biometricStatus !== 'ready') {
      notify('error', 'Biometrik belum siap', 'Daftarkan sidik jari atau wajah di pengaturan HP terlebih dahulu.');
      return;
    }
    setSavingLock(true);
    try {
      if (!(await authenticateBiometric('Aktifkan kunci biometrik DailySpend'))) {
        notify('error', 'Biometrik belum aktif', 'Verifikasi dibatalkan atau gagal.');
        return;
      }
      await setAppLockEnabled(true);
      notify('success', 'Kunci biometrik aktif', 'Jika biometrik gagal, masuk dengan email dan kata sandi.');
    } catch {
      notify('error', 'Pengaturan gagal', 'Periksa pengaturan keamanan HP dan coba lagi.');
    } finally {
      setSavingLock(false);
    }
  }

  async function handleCheckForUpdate() {
    if (updateBusy) return;
    if (!Updates.isEnabled) {
      setUpdateStatus('error');
      setUpdateMessage('Pembaruan OTA hanya tersedia pada aplikasi hasil build EAS, bukan Expo Go atau mode pengembangan.');
      return;
    }
    setUpdateBusy(true);
    setUpdateStatus('checking');
    setUpdateMessage('Memeriksa pembaruan...');
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable && !check.isRollBackToEmbedded) {
        setUpdateStatus('uptodate');
        setUpdateMessage('Aplikasi sudah menggunakan versi terbaru.');
        notify('info', 'Aplikasi sudah terbaru');
        return;
      }
      setUpdateStatus('downloading');
      setUpdateMessage('Pembaruan ditemukan. Mengunduh...');
      const fetched = await Updates.fetchUpdateAsync();
      if (!fetched.isNew && !fetched.isRollBackToEmbedded) {
        setUpdateStatus('error');
        setUpdateMessage('Pembaruan tidak dapat diunduh. Coba lagi.');
        notify('error', 'Gagal mengunduh pembaruan');
        return;
      }
      setUpdateStatus('ready');
      setUpdateMessage('Pembaruan siap dipasang. Tekan tombol di bawah untuk memuat ulang aplikasi.');
      notify('success', 'Pembaruan siap dipasang', 'Muat ulang aplikasi untuk menggunakan versi terbaru.');
    } catch (failure) {
      setUpdateStatus('error');
      setUpdateMessage(
        failure instanceof Error
          ? `Gagal memeriksa pembaruan: ${failure.message}`
          : 'Gagal memeriksa pembaruan. Periksa koneksi internet lalu coba lagi.',
      );
      notify('error', 'Gagal memeriksa pembaruan', 'Periksa koneksi internet lalu coba lagi.');
    } finally {
      setUpdateBusy(false);
    }
  }

  async function handleApplyUpdate() {
    if (updateBusy) return;
    setUpdateBusy(true);
    try {
      await Updates.reloadAsync();
    } catch {
      setUpdateBusy(false);
      setUpdateStatus('error');
      setUpdateMessage('Gagal memuat ulang aplikasi. Tutup lalu buka kembali aplikasi secara manual.');
      notify('error', 'Gagal memasang pembaruan', 'Tutup lalu buka kembali aplikasi secara manual.');
    }
  }

  async function handleToggleReminder() {
    try {
      const next = await toggleDailyReminder(!dailyReminderEnabled);
      await setDailyReminderEnabled(next);
      notify('info', next ? 'Pengingat harian aktif (20:00)' : 'Pengingat harian dimatikan');
    } catch (failure) {
      notify('error', 'Izin notifikasi ditolak', failure instanceof Error ? failure.message : 'Aktifkan izin notifikasi.');
    }
  }

  async function handlePickWallpaper() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const uri = asset.base64
        ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
        : asset.uri;
      await setLoginWallpaperUri(uri);
      notify('success', 'Wallpaper login disimpan', 'Akan tampil di halaman depan saat login.');
    } catch {
      notify('error', 'Gagal memilih gambar', 'Periksa izin galeri pada perangkat Anda.');
    }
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

  const inkText = dark ? colors.white : colors.ink;
  const mutedText = dark ? '#94A3B8' : colors.muted;
  const inputStyle = [
    styles.input,
    dark && { backgroundColor: '#0F172A', borderColor: '#334155', color: colors.white },
  ];

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, dark && { backgroundColor: '#000000' }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.topHeader}>
          <Copy accessibilityRole="header" style={[styles.pageTitle, { color: inkText }]}>
            Akun & Pengaturan
          </Copy>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
            onPress={() => void setTheme(dark ? 'light' : 'dark')}
            style={[styles.themeToggle, dark && styles.themeToggleDark]}
          >
            {dark ? <Sun size={19} color="#FBBF24" /> : <Moon size={19} color={colors.ink} />}
          </Pressable>
        </View>

        <View style={styles.profileHero}>
          <View style={[styles.avatarRing, dark && { borderColor: colors.secondary }]}>
            <View style={styles.avatarInner}>
              <Copy style={styles.avatarText}>{initials}</Copy>
            </View>
          </View>

          <View style={styles.nameRow}>
            <Copy style={[styles.profileName, { color: inkText }]}>
              {user?.displayName?.trim() || 'Pengguna DailySpend'}
            </Copy>
            {verified ? <BadgeCheck size={20} color={colors.secondary} /> : null}
          </View>
          <Copy style={[styles.profileEmail, { color: mutedText }]}>{user?.email}</Copy>

          <View style={[styles.editBanner, dark && styles.rowCardDark]}>
            <View style={{ flex: 1 }}>
              <Copy style={[styles.editBannerTitle, { color: inkText }]}>Profil akun</Copy>
              <Copy style={{ fontSize: 12, color: mutedText }}>
                {user?.displayName ? 'Nama tampilan sudah diatur' : 'Lengkapi nama tampilan Anda'}
              </Copy>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setEditingProfile((v) => !v)}
              style={[styles.editPillBtn, dark && { borderColor: '#475569' }]}
            >
              <Copy style={[styles.editPillText, { color: inkText }]}>
                {editingProfile ? 'Tutup' : 'Edit Profil'}
              </Copy>
            </Pressable>
          </View>

          {editingProfile ? (
            <View style={[styles.editProfileBox, dark && styles.rowCardDark]}>
              <Copy style={[styles.label, { color: inkText }]}>Nama tampilan</Copy>
              <TextInput
                placeholder="Masukkan nama Anda"
                placeholderTextColor={mutedText}
                value={displayName}
                onChangeText={setDisplayName}
                style={inputStyle}
              />
              <Button label="Simpan profil" busy={savingBudget} onPress={() => void handleSaveProfile()} />
            </View>
          ) : null}
        </View>

        <View style={styles.listGroup}>
          <SettingsRow
            icon={<Cloud size={19} color={dark ? colors.secondary : colors.primary} />}
            title="Sinkronisasi & Backup Cloud"
            subtitle={syncSummary}
            subtitleColor={syncColor}
            subtitleBold
            open={openSection === 'sync'}
            onPress={() => toggle('sync')}
            dark={dark}
          >
            <View style={styles.syncStatusRow}>
              <Copy style={{ color: mutedText, fontSize: 13 }}>Status:</Copy>
              <Copy style={[styles.syncStatusText, { color: syncColor }]}>
                {pendingCount > 0 ? `${pendingCount} tersimpan di perangkat` : 'Tersinkronisasi'}
              </Copy>
            </View>
            {lastSyncAt ? (
              <Copy style={{ color: mutedText, fontSize: 13 }}>
                Sinkron terakhir: {lastSyncAt.slice(0, 19).replace('T', ' ')}
              </Copy>
            ) : null}
            <Button label="Sinkronkan sekarang" busy={syncing} onPress={() => void handleSync()} />

            {conflicts.map((conflict) => (
              <View key={conflict.id} style={styles.conflictBox}>
                <Copy style={[styles.label, { color: inkText }]}>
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
            icon={<Wallet size={19} color={dark ? colors.secondary : colors.primary} />}
            title="Batas Pengeluaran (Budget)"
            subtitle={budgets.length > 0 ? `${budgets.length} aturan batas aktif` : 'Belum diatur'}
            open={openSection === 'budget'}
            onPress={() => toggle('budget')}
            dark={dark}
          >
            <Copy style={[styles.sectionHeading, { color: inkText }]}>Batas harian default</Copy>
            <TextInput
              keyboardType="number-pad"
              placeholder="Nominal batas harian (Rp)"
              placeholderTextColor={mutedText}
              value={defaultAmount}
              onChangeText={setDefaultAmount}
              style={inputStyle}
            />
            <DateField
              label="Berlaku mulai tanggal"
              value={defaultEffectiveDate}
              onChange={setDefaultEffectiveDate}
              disabled={savingBudget}
            />
            <Button label="Simpan batas default" busy={savingBudget} onPress={() => void handleSaveDefault()} />

            <View style={[styles.divider, dark && { backgroundColor: '#334155' }]} />
            <Copy style={[styles.sectionHeading, { color: inkText }]}>Override tanggal tertentu</Copy>
            <DateField label="Tanggal" value={overrideDate} onChange={setOverrideDate} disabled={savingBudget} />
            <TextInput
              keyboardType="number-pad"
              placeholder="Nominal khusus (Rp)"
              placeholderTextColor={mutedText}
              value={overrideAmount}
              onChangeText={setOverrideAmount}
              style={inputStyle}
            />
            <Button label="Simpan override tanggal" secondary busy={savingBudget} onPress={() => void handleSaveOverride()} />

            <View style={[styles.divider, dark && { backgroundColor: '#334155' }]} />
            <Copy style={[styles.sectionHeading, { color: inkText }]}>Batas mingguan & bulanan (opsional)</Copy>
            <TextInput
              keyboardType="number-pad"
              placeholder="Batas minggu ini (Rp)"
              placeholderTextColor={mutedText}
              value={weeklyAmount}
              onChangeText={setWeeklyAmount}
              style={inputStyle}
            />
            <Button label="Simpan batas mingguan" secondary busy={savingBudget} onPress={() => void handleSavePeriod('weekly', weeklyAmount)} />
            <TextInput
              keyboardType="number-pad"
              placeholder="Batas bulan ini (Rp)"
              placeholderTextColor={mutedText}
              value={monthlyAmount}
              onChangeText={setMonthlyAmount}
              style={inputStyle}
            />
            <Button label="Simpan batas bulanan" secondary busy={savingBudget} onPress={() => void handleSavePeriod('monthly', monthlyAmount)} />

            {budgets.length > 0 && (
              <>
                <View style={[styles.divider, dark && { backgroundColor: '#334155' }]} />
                <Copy style={[styles.sectionHeading, { color: inkText }]}>Daftar batas aktif</Copy>
                {budgets.map((b) => (
                  <View key={b.id} style={[styles.budgetItem, dark && { borderBottomColor: '#334155' }]}>
                    <Copy style={{ color: mutedText, fontSize: 13, flex: 1 }}>
                      {formatBudgetLabel(b)}
                    </Copy>
                    <View style={styles.budgetRight}>
                      <Copy style={[styles.budgetAmount, { color: inkText }]}>{formatIDR(b.amount)}</Copy>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Hapus batas ${formatBudgetLabel(b)}`}
                        disabled={deletingBudget || savingBudget}
                        onPress={() => setPendingDeleteBudget(b)}
                        style={styles.budgetDeleteBtn}
                      >
                        <Trash2 size={16} color={colors.dangerInk} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </>
            )}
          </SettingsRow>

          <SettingsRow
            icon={<Shield size={19} color={dark ? colors.secondary : colors.primary} />}
            title="Keamanan & Pengingat"
            subtitle={`${appLockEnabled ? 'Kunci biometrik aktif' : 'Tanpa kunci'} · ${dailyReminderEnabled ? 'Pengingat 20:00' : 'Pengingat mati'}`}
            open={openSection === 'security'}
            onPress={() => toggle('security')}
            dark={dark}
          >
            <Copy style={{ color: mutedText }}>Sidik jari / Biometrik</Copy>
            <Copy style={{ color: mutedText }}>
              {biometricStatus === 'ready'
                ? biometricEnabled
                  ? 'Kunci biometrik aktif. Gunakan sidik jari atau wajah saat membuka aplikasi. Tidak ada PIN; jika biometrik gagal, masuk dengan email dan kata sandi.'
                  : 'Kunci aplikasi dengan sidik jari atau wajah. Tidak ada PIN cadangan; jika biometrik gagal, masuk dengan email dan kata sandi.'
                : biometricStatus === 'unenrolled'
                  ? biometricEnabled
                    ? 'Biometrik belum terdaftar di HP ini. Daftarkan sidik jari atau wajah, atau masuk ulang dengan email dan kata sandi saat aplikasi terkunci.'
                    : 'Daftarkan sidik jari atau wajah di pengaturan HP untuk mengaktifkan kunci biometrik.'
                  : biometricStatus === 'checking'
                    ? 'Memeriksa sensor biometrik...'
                    : biometricEnabled
                      ? 'Biometrik tidak tersedia di HP ini. Saat terkunci, masuk ulang dengan email dan kata sandi.'
                      : 'Biometrik tidak tersedia di HP ini.'}
            </Copy>
            {(biometricStatus === 'ready' || biometricEnabled) && (
              <Button
                label={biometricEnabled ? 'Nonaktifkan Kunci Biometrik' : 'Aktifkan Kunci Biometrik'}
                busy={savingLock}
                onPress={() => void handleToggleBiometricLock()}
              />
            )}
            <Button
              label={dailyReminderEnabled ? 'Pengingat Harian 20:00: Aktif' : 'Aktifkan Pengingat Harian 20:00'}
              secondary
              onPress={() => void handleToggleReminder()}
            />
            <View style={[styles.divider, dark && { backgroundColor: '#334155' }]} />
            <Copy style={[styles.sectionHeading, { color: inkText }]}>Wallpaper Halaman Login</Copy>
            {loginWallpaperUri ? (
              <Image source={{ uri: loginWallpaperUri }} style={styles.wallpaperPreview} resizeMode="cover" />
            ) : (
              <Copy style={{ color: mutedText, fontSize: 13 }}>Menggunakan latar biru royal bawaan.</Copy>
            )}
            <Button label="Pilih Wallpaper Login" secondary onPress={() => void handlePickWallpaper()} />
            {loginWallpaperUri ? (
              <Button
                label="Reset Wallpaper Bawaan"
                secondary
                onPress={() => {
                  void setLoginWallpaperUri(null);
                  notify('info', 'Wallpaper login dikembalikan ke bawaan');
                }}
              />
            ) : null}
          </SettingsRow>

          <SettingsRow
            icon={<RefreshCw size={19} color={dark ? colors.secondary : colors.primary} />}
            title="Pembaruan Aplikasi"
            subtitle={
              updateStatus === 'ready'
                ? 'Pembaruan siap dipasang'
                : `Versi ${appVersion} · Pembaruan OTA`
            }
            subtitleColor={updateStatus === 'ready' ? (dark ? colors.secondary : '#059669') : undefined}
            subtitleBold={updateStatus === 'ready'}
            open={openSection === 'update'}
            onPress={() => toggle('update')}
            dark={dark}
          >
            <Copy style={{ color: mutedText }}>
              Versi saat ini: {appVersion}
              {Updates.channel ? ` · Kanal ${Updates.channel}` : ''}
            </Copy>
            <Copy style={{ color: mutedText, fontSize: 13 }}>
              {Updates.isEnabled
                ? 'Periksa dan pasang pembaruan aplikasi tanpa mengunduh ulang APK.'
                : 'Pembaruan OTA hanya aktif pada aplikasi hasil build EAS, bukan Expo Go atau mode pengembangan.'}
            </Copy>
            {updateMessage ? (
              <Copy
                accessibilityLiveRegion="polite"
                style={{
                  color: updateStatus === 'error' ? colors.dangerInk : mutedText,
                  fontSize: 13,
                }}
              >
                {updateMessage}
              </Copy>
            ) : null}
            {updateStatus === 'ready' ? (
              <Button
                label="Pasang & Muat Ulang"
                busy={updateBusy}
                onPress={() => void handleApplyUpdate()}
              />
            ) : (
              <Button
                label="Periksa Pembaruan"
                busy={updateBusy}
                onPress={() => void handleCheckForUpdate()}
              />
            )}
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
            style={[styles.logoutBtn, { backgroundColor: dark ? '#52647D' : colors.muted }]}
          >
            <LogOut size={18} color={colors.white} />
            <Copy style={styles.logoutBtnText} numberOfLines={1}>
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

      <AppAlert
        visible={Boolean(pendingDeleteBudget)}
        title="Hapus batas pengeluaran?"
        message={
          pendingDeleteBudget
            ? `Aturan ${formatBudgetLabel(pendingDeleteBudget)} sebesar ${formatIDR(pendingDeleteBudget.amount)} akan dihapus.`
            : ''
        }
        confirmLabel="Hapus"
        busy={deletingBudget}
        onConfirm={() => void handleConfirmDeleteBudget()}
        onCancel={() => setPendingDeleteBudget(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F2F2F7' },
  scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.xl },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  pageTitle: { fontFamily: font.bold, fontSize: 32, letterSpacing: -0.7 },
  themeToggle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 60, 67, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  themeToggleDark: {
    backgroundColor: '#1C1C1E',
    borderColor: 'rgba(255, 255, 255, 0.12)',
    shadowOpacity: 0,
    elevation: 0,
  },
  profileHero: { alignItems: 'center', gap: spacing.sm },
  avatarRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2.5,
    borderColor: colors.primary,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 38,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontFamily: font.bold, fontSize: 26 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  profileName: { fontFamily: font.bold, fontSize: 21, letterSpacing: -0.3 },
  profileEmail: { fontSize: 13 },
  editBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 60, 67, 0.14)',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  editBannerTitle: { fontFamily: font.semibold, fontSize: 14 },
  editPillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.ink,
  },
  editPillText: { fontFamily: font.semibold, fontSize: 12 },
  editProfileBox: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 60, 67, 0.14)',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  listGroup: { gap: spacing.sm },
  rowCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(60, 60, 67, 0.14)',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  rowCardDark: {
    backgroundColor: '#1C1C1E',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowOpacity: 0,
    elevation: 0,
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
    backgroundColor: '#0F172A',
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
  syncStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  syncStatusText: { fontFamily: font.bold, fontSize: 13 },
  wallpaperPreview: { width: '100%', height: 140, borderRadius: radius.sm, backgroundColor: '#0F172A' },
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
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  budgetRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  budgetAmount: { fontFamily: font.bold, fontSize: 14 },
  budgetDeleteBtn: { padding: 6, borderRadius: 8 },
  pinnedFooter: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: 96,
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
    borderRadius: radius.sm,
    minHeight: 52,
    paddingHorizontal: spacing.md,
  },
  logoutBtnText: { fontFamily: font.bold, fontSize: 15, color: colors.white },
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
