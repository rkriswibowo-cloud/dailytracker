import Search from 'lucide-react-native/icons/search';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { AppAlert } from '../../src/components/ui/AppAlert';
import { notify } from '../../src/components/ui/AppToast';
import { Card, Page } from '../../src/components/ui/Page';
import { Button, Copy } from '../../src/components/ui/ui';
import type { TransactionRecord } from '../../src/features/transactions/calculations';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font, radius, spacing } from '../../src/theme/tokens';
import { formatIDR } from '../../src/utils/money';

export default function History() {
  const { transactions, categories, openAddSheet, openEditSheet, removeExpense } = useFinanceStore();
  const dark = usePreferences((s) => s.theme === 'dark');
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [deleting, setDeleting] = useState<TransactionRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const categoryMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (selectedCategory !== 'all' && tx.category_id !== selectedCategory) return false;
      if (!q) return true;
      const catName = categoryMap.get(tx.category_id)?.name.toLowerCase() ?? '';
      return catName.includes(q) || (tx.note?.toLowerCase().includes(q) ?? false) || tx.local_date.includes(q);
    });
  }, [transactions, selectedCategory, query, categoryMap]);

  const grouped = useMemo(() => {
    const groups = new Map<string, TransactionRecord[]>();
    for (const tx of filtered) {
      const list = groups.get(tx.local_date) ?? [];
      list.push(tx);
      groups.set(tx.local_date, list);
    }
    return [...groups.entries()];
  }, [filtered]);

  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await removeExpense(deleting.id);
      notify('success', 'Pengeluaran dihapus', 'Total pengeluaran telah diperbarui.');
      setDeleting(null);
    } catch (failure) {
      notify('error', 'Gagal menghapus', failure instanceof Error ? failure.message : 'Coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  const surfaceDark = dark ? { backgroundColor: '#1E293B', borderColor: '#334155' } : null;
  const inkText = dark ? colors.white : colors.ink;
  const mutedText = dark ? '#94A3B8' : colors.muted;

  return (
    <Page title="Riwayat" subtitle="Ketuk transaksi untuk mengubah">
      <View style={[styles.searchShell, surfaceDark]}>
        <Search size={18} color={mutedText} />
        <TextInput
          accessibilityLabel="Cari transaksi"
          placeholder="Cari catatan, kategori, atau tanggal…"
          placeholderTextColor={mutedText}
          value={query}
          onChangeText={setQuery}
          style={[styles.searchInput, { color: inkText }]}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSelectedCategory('all')}
          style={[styles.chip, surfaceDark, selectedCategory === 'all' && styles.chipActive]}
        >
          <Copy style={[styles.chipText, { color: inkText }, selectedCategory === 'all' && styles.chipTextActive]}>
            Semua
          </Copy>
        </Pressable>
        {categories
          .filter((c) => !c.archived)
          .map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="button"
                onPress={() => setSelectedCategory(cat.id)}
                style={[styles.chip, surfaceDark, active && styles.chipActive]}
              >
                <Copy style={[styles.chipText, { color: inkText }, active && styles.chipTextActive]}>
                  {cat.name}
                </Copy>
              </Pressable>
            );
          })}
      </ScrollView>

      {!grouped.length ? (
        <Card title="Transaksi">
          <View style={{ gap: spacing.md }}>
            <Copy style={{ color: mutedText }}>
              {transactions.length ? 'Tidak ada transaksi yang cocok dengan filter.' : 'Belum ada transaksi.'}
            </Copy>
            {!transactions.length && <Button label="Tambah pengeluaran" onPress={openAddSheet} />}
          </View>
        </Card>
      ) : (
        grouped.map(([date, list]) => {
          const dayTotal = list.reduce((acc, item) => acc + item.amount, 0);
          return (
            <Card key={date} title={`${date} · ${formatIDR(dayTotal)}`}>
              <View style={styles.groupList}>
                {list.map((tx) => {
                  const cat = categoryMap.get(tx.category_id);
                  return (
                    <View key={tx.id} style={[styles.row, dark && { borderBottomColor: '#334155' }]}>
                      <Pressable accessibilityRole="button" onPress={() => openEditSheet(tx)} style={styles.rowMain}>
                        <View style={[styles.dot, { backgroundColor: cat?.color ?? mutedText }]} />
                        <View style={styles.rowMeta}>
                          <Copy style={[styles.rowCat, { color: inkText }]}>{cat?.name ?? 'Lainnya'}</Copy>
                          {tx.note ? (
                            <Copy style={[styles.rowNote, { color: mutedText }]} numberOfLines={1}>
                              {tx.note}
                            </Copy>
                          ) : null}
                        </View>
                        <Copy style={[styles.rowAmount, { color: inkText }]}>{formatIDR(tx.amount)}</Copy>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Hapus ${cat?.name ?? 'transaksi'}`}
                        onPress={() => setDeleting(tx)}
                        style={styles.deleteBtn}
                      >
                        <Trash2 size={18} color={colors.dangerInk} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </Card>
          );
        })
      )}

      <AppAlert
        visible={!!deleting}
        busy={busy}
        title="Hapus pengeluaran?"
        message={deleting ? `${formatIDR(deleting.amount)} pada ${deleting.local_date} akan dihapus.` : ''}
        confirmLabel="Hapus"
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  searchShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  searchInput: { flex: 1, color: colors.ink, fontFamily: font.regular, fontSize: 15 },
  chips: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontFamily: font.semibold },
  chipTextActive: { color: colors.white },
  groupList: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowMeta: { flex: 1, gap: 2 },
  rowCat: { fontFamily: font.semibold, fontSize: 15 },
  rowNote: { color: colors.muted, fontSize: 12 },
  rowAmount: { fontFamily: font.bold, fontSize: 15 },
  deleteBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
