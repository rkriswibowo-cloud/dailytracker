import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  BottomSheetTextInput,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import Check from 'lucide-react-native/icons/check';
import Plus from 'lucide-react-native/icons/plus';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppAlert } from '../../components/ui/AppAlert';
import { notify } from '../../components/ui/AppToast';
import { DateField } from '../../components/ui/DateField';
import { Button, Copy } from '../../components/ui/ui';
import type { CategoryRecord } from '../../db/repositories';
import type { TransactionRecord } from './calculations';
import { useFinanceStore } from '../../stores/finance';
import { usePreferences } from '../../stores/preferences';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { localDateInJakarta, parsePositiveIDR } from '../../utils/money';

type FormProps = {
  editingTx: TransactionRecord | null;
  categories: CategoryRecord[];
  bottomInset: number;
  onAddExpense: (input: { amount: number; categoryId: string; localDate: string; note?: string | null }) => Promise<void>;
  onEditExpense: (id: string, input: { amount: number; categoryId: string; localDate: string; note?: string | null }) => Promise<void>;
  onAddCategory: (input: { name: string }) => Promise<CategoryRecord>;
  onDeleteCategory: (id: string) => Promise<void>;
  onClose: () => void;
};

function TransactionSheetForm({
  editingTx,
  categories,
  bottomInset,
  onAddExpense,
  onEditExpense,
  onAddCategory,
  onDeleteCategory,
  onClose,
}: FormProps) {
  const [amountText, setAmountText] = useState(() => (editingTx ? String(editingTx.amount) : ''));
  const [categoryId, setCategoryId] = useState(
    () => editingTx?.category_id ?? categories.find((c) => !c.archived)?.id ?? '',
  );
  const [localDate, setLocalDate] = useState(() => editingTx?.local_date ?? localDateInJakarta());
  const [note, setNote] = useState(() => editingTx?.note ?? '');
  const [newCategory, setNewCategory] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [managingCats, setManagingCats] = useState(false);
  const [pendingDeleteCat, setPendingDeleteCat] = useState<CategoryRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dark = usePreferences((s) => s.theme === 'dark');
  const inkText = dark ? colors.white : colors.ink;
  const mutedText = dark ? '#94A3B8' : colors.muted;
  const inputDark = dark ? { backgroundColor: '#0F172A', borderColor: '#334155', color: colors.white } : null;

  const activeCategories = categories.filter((c) => !c.archived);

  async function handleAddCategory() {
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      const created = await onAddCategory({ name: trimmed });
      setCategoryId(created.id);
      setNewCategory('');
      setAddingCat(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menambah kategori.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDeleteCategory() {
    if (!pendingDeleteCat) return;
    setBusy(true);
    setError('');
    try {
      const targetId = pendingDeleteCat.id;
      const targetName = pendingDeleteCat.name;
      await onDeleteCategory(targetId);
      const remaining = activeCategories.filter((c) => c.id !== targetId);
      if (categoryId === targetId) {
        setCategoryId(remaining[0]?.id ?? '');
      }
      if (remaining.length <= 1) {
        setManagingCats(false);
      }
      setPendingDeleteCat(null);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Kategori dihapus', `"${targetName}" dihapus dari daftar kategori.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menghapus kategori.');
      setPendingDeleteCat(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    const amount = parsePositiveIDR(amountText);
    if (!amount) {
      setError('Masukkan nominal pengeluaran dalam rupiah yang valid (lebih dari 0).');
      return;
    }
    if (!categoryId) {
      setError('Pilih kategori pengeluaran.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate.trim())) {
      setError('Format tanggal harus YYYY-MM-DD (contoh: 2026-12-15).');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const payload = { amount, categoryId, localDate: localDate.trim(), note };
      if (editingTx) {
        await onEditExpense(editingTx.id, payload);
      } else {
        await onAddExpense(payload);
      }
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      notify('success', 'Tersimpan di perangkat', editingTx ? 'Pengeluaran diperbarui.' : 'Pengeluaran dicatat.');
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Gagal menyimpan pengeluaran.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheetScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset + spacing.xl }]}
    >
      <Copy accessibilityRole="header" style={[styles.title, { color: inkText }]}>
        {editingTx ? 'Ubah pengeluaran' : 'Tambah pengeluaran'}
      </Copy>

      <View style={styles.group}>
        <Copy style={[styles.label, { color: inkText }]}>Nominal (Rp)</Copy>
        <BottomSheetTextInput
          accessibilityLabel="Nominal pengeluaran"
          keyboardType="number-pad"
          placeholder="Contoh: 25000"
          placeholderTextColor={mutedText}
          value={amountText}
          onChangeText={setAmountText}
          editable={!busy}
          style={[styles.input, inputDark]}
        />
      </View>

      <View style={styles.group}>
        <View style={styles.catHeader}>
          <Copy style={[styles.label, { color: inkText }]}>Kategori</Copy>
          <View style={styles.catActions}>
            {activeCategories.length > 1 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={managingCats ? 'Selesai hapus kategori' : 'Hapus kategori'}
                onPress={() => {
                  setManagingCats((v) => !v);
                  setAddingCat(false);
                }}
                style={styles.addCatBtn}
              >
                <Trash2 size={14} color={managingCats ? (dark ? colors.secondary : colors.primary) : colors.dangerInk} />
                <Copy
                  style={[
                    styles.addCatText,
                    managingCats
                      ? dark && { color: colors.secondary }
                      : { color: colors.dangerInk },
                  ]}
                >
                  {managingCats ? 'Selesai' : 'Hapus'}
                </Copy>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setAddingCat((v) => !v);
                setManagingCats(false);
              }}
              style={styles.addCatBtn}
            >
              <Plus size={14} color={dark ? colors.secondary : colors.primary} />
              <Copy style={[styles.addCatText, dark && { color: colors.secondary }]}>
                {addingCat ? 'Batal' : 'Kategori baru'}
              </Copy>
            </Pressable>
          </View>
        </View>
        {managingCats && (
          <Copy style={[styles.hintText, { color: mutedText }]}>
            Ketuk kategori yang ingin dihapus.
          </Copy>
        )}
        {addingCat && (
          <View style={styles.newCatRow}>
            <BottomSheetTextInput
              placeholder="Nama kategori baru"
              placeholderTextColor={mutedText}
              value={newCategory}
              onChangeText={setNewCategory}
              style={[styles.input, inputDark, { flex: 1 }]}
            />
            <Pressable accessibilityRole="button" onPress={() => void handleAddCategory()} style={styles.saveCatBtn}>
              <Copy style={{ color: colors.white, fontFamily: font.bold }}>Tambah</Copy>
            </Pressable>
          </View>
        )}
        <View style={styles.chips}>
          {activeCategories.map((cat) => {
            const selected = !managingCats && cat.id === categoryId;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                accessibilityLabel={managingCats ? `Hapus kategori ${cat.name}` : cat.name}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (managingCats) {
                    setPendingDeleteCat(cat);
                  } else {
                    setCategoryId(cat.id);
                  }
                }}
                style={[
                  styles.chip,
                  dark && { backgroundColor: '#0F172A', borderColor: '#334155' },
                  selected && { backgroundColor: colors.primary, borderColor: colors.primary },
                  managingCats && { borderColor: colors.dangerInk },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: selected ? colors.mint : cat.color }]} />
                <Copy style={[styles.chipText, { color: inkText }, selected && { color: colors.white }]}>
                  {cat.name}
                </Copy>
                {managingCats && <X size={14} color={colors.dangerInk} strokeWidth={2.4} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      <DateField label="Tanggal" value={localDate} onChange={setLocalDate} disabled={busy} />

      <View style={styles.group}>
        <Copy style={[styles.label, { color: inkText }]}>Catatan (opsional)</Copy>
        <BottomSheetTextInput
          accessibilityLabel="Catatan pengeluaran"
          placeholder="Contoh: Makan siang"
          placeholderTextColor={mutedText}
          value={note}
          onChangeText={setNote}
          editable={!busy}
          style={[styles.input, inputDark]}
        />
      </View>

      {error ? (
        <Copy accessibilityLiveRegion="polite" style={{ color: colors.dangerInk }}>
          {error}
        </Copy>
      ) : null}

      <Button
        label={editingTx ? 'Simpan perubahan' : 'Simpan pengeluaran'}
        icon={<Check size={18} color={colors.white} strokeWidth={2.4} />}
        busy={busy}
        onPress={() => void handleSave()}
      />
      <Button
        label="Batal"
        icon={<X size={18} color={colors.primary} strokeWidth={2.2} />}
        secondary
        disabled={busy}
        onPress={onClose}
      />

      <AppAlert
        visible={Boolean(pendingDeleteCat)}
        title="Hapus kategori?"
        message={`Kategori "${pendingDeleteCat?.name ?? ''}" akan dihapus dari daftar. Transaksi lama yang memakai kategori ini tetap tersimpan dan tampil sebagai "Lainnya".`}
        confirmLabel="Hapus"
        busy={busy}
        onCancel={() => setPendingDeleteCat(null)}
        onConfirm={() => void handleConfirmDeleteCategory()}
      />
    </BottomSheetScrollView>
  );
}

export function TransactionSheet() {
  const sheetOpen = useFinanceStore((s) => s.sheetOpen);
  if (!sheetOpen) return null;
  return <OpenTransactionSheet />;
}

function OpenTransactionSheet() {
  const sheet = useRef<BottomSheet>(null);
  const { bottom } = useSafeAreaInsets();
  const { editingTx, categories, addExpense, editExpense, addCategory, removeCategory, closeSheet } = useFinanceStore();
  const dark = usePreferences((s) => s.theme === 'dark');

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeSheet();
      return true;
    });
    return () => subscription.remove();
  }, [closeSheet]);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" />
    ),
    [],
  );

  return (
    <BottomSheet
      ref={sheet}
      index={0}
      snapPoints={['82%']}
      enablePanDownToClose
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      backgroundStyle={dark ? { backgroundColor: '#1E293B' } : undefined}
      handleIndicatorStyle={dark ? { backgroundColor: '#64748B' } : undefined}
      backdropComponent={backdrop}
      onClose={closeSheet}
    >
      <TransactionSheetForm
        key={editingTx?.id ?? 'new'}
        editingTx={editingTx}
        categories={categories}
        bottomInset={bottom}
        onAddExpense={addExpense}
        onEditExpense={editExpense}
        onAddCategory={addCategory}
        onDeleteCategory={removeCategory}
        onClose={closeSheet}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.md },
  title: { fontFamily: font.bold, fontSize: 22 },
  group: { gap: spacing.xs },
  label: { fontFamily: font.semibold, fontSize: 14 },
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
  catHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hintText: { fontSize: 12, fontFamily: font.regular },
  addCatBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  addCatText: { color: colors.primary, fontFamily: font.semibold, fontSize: 13 },
  newCatRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  saveCatBtn: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    justifyContent: 'center',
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
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontSize: 13, fontFamily: font.semibold },
});
