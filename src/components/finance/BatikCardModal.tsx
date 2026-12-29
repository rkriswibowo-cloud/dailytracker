import { LinearGradient } from 'expo-linear-gradient';
import Landmark from 'lucide-react-native/icons/landmark';
import Wifi from 'lucide-react-native/icons/wifi';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { formatIDR } from '../../utils/money';
import { Button, Copy } from '../ui/ui';
import { getSavingsBatikGradient, SavingsBatikMotif } from './SavingsBatikCard';

export type BankBreakdownItem = {
  id: string;
  name: string;
  color: string;
  amount: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onManageSavings: () => void;
  ownerName: string;
  activeMonth: string;
  savingsTotal: number;
  savingsThisMonth: number;
  bankBreakdown: BankBreakdownItem[];
  dark: boolean;
};

export function BatikCardModal({
  visible,
  onClose,
  onManageSavings,
  ownerName,
  activeMonth,
  savingsTotal,
  savingsThisMonth,
  bankBreakdown,
  dark,
}: Props) {
  const gradientColors = getSavingsBatikGradient(dark);
  const modalBg = dark ? '#0F172A' : colors.white;
  const inkText = dark ? colors.white : colors.ink;
  const mutedText = dark ? '#94A3B8' : colors.muted;
  const borderColor = dark ? '#334155' : '#E2E8F0';
  const boxBg = dark ? '#1E293B' : '#F8FAFC';

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { backgroundColor: modalBg },
            dark && { borderColor: '#334155', borderWidth: 1 },
          ]}
        >
          <View style={styles.sheetHeader}>
            <Copy accessibilityRole="header" style={[styles.sheetTitle, { color: inkText }]}>
              Kartu Tabungan Abadi
            </Copy>
            <Copy style={{ color: mutedText, fontSize: 12 }}>Platinum Batik</Copy>
          </View>

          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            <SavingsBatikMotif id="modalSavingsKawung" />

            <View style={styles.cardTop}>
              <View style={styles.brandRow}>
                <View style={styles.brandIcon}>
                  <Landmark size={13} color="#F1F5F9" />
                </View>
                <Copy style={styles.brandName}>TABUNGAN ABADI</Copy>
              </View>
              <View style={styles.nfcWrap}>
                <Wifi size={18} color="rgba(241,245,249,0.85)" style={{ transform: [{ rotate: '90deg' }] }} />
              </View>
            </View>

            <View style={styles.cardMid}>
              <View style={styles.chipRow}>
                <LinearGradient
                  colors={['#E2E8F0', '#94A3B8']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.emvChip}
                >
                  <View style={styles.chipLineH} />
                  <View style={styles.chipLineV} />
                </LinearGradient>
                <Copy style={styles.cardNum}>••••  ••••  ••••  {activeMonth.slice(0, 4)}</Copy>
              </View>

              <View style={styles.amountBlock}>
                <Copy style={styles.amountLabel}>Total Tabungan Terkumpul</Copy>
                <Copy style={styles.amountValue}>{formatIDR(savingsTotal)}</Copy>
                <Copy style={styles.limitNote}>
                  Bulan ini +{formatIDR(savingsThisMonth)} · {bankBreakdown.length} Bank
                </Copy>
              </View>
            </View>

            <View style={styles.cardBottom}>
              <View style={{ flex: 1 }}>
                <Copy style={styles.metaLabel}>PEMILIK</Copy>
                <Copy style={styles.ownerText} numberOfLines={1}>
                  {ownerName}
                </Copy>
              </View>
              <View style={{ marginRight: spacing.md }}>
                <Copy style={styles.metaLabel}>PERIODE</Copy>
                <Copy style={styles.ownerText}>{activeMonth}</Copy>
              </View>
              <View style={styles.circles}>
                <View style={[styles.circleMark, { backgroundColor: 'rgba(226,232,240,0.45)' }]} />
                <View style={[styles.circleMark, { backgroundColor: 'rgba(248,250,252,0.82)', marginLeft: -10 }]} />
              </View>
            </View>
          </LinearGradient>

          <View style={[styles.bankBox, { backgroundColor: boxBg, borderColor }]}>
            <Copy style={[styles.bankBoxTitle, { color: mutedText }]}>Rincian per Bank</Copy>
            {bankBreakdown.length === 0 ? (
              <Copy style={{ color: mutedText, fontSize: 13 }}>Belum ada bank penyimpanan.</Copy>
            ) : (
              <View style={styles.bankList}>
                {bankBreakdown.map((bank) => (
                  <View key={bank.id} style={styles.bankRow}>
                    <View style={styles.bankNameRow}>
                      <View style={[styles.bankDot, { backgroundColor: bank.color }]} />
                      <Copy style={[styles.bankName, { color: inkText }]} numberOfLines={1}>
                        {bank.name}
                      </Copy>
                    </View>
                    <Copy style={[styles.bankAmount, { color: inkText }]}>{formatIDR(bank.amount)}</Copy>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.actions}>
            <Button
              label="Kelola Tabungan"
              onPress={() => {
                onClose();
                onManageSavings();
              }}
            />
            <Button label="Tutup" secondary onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
    elevation: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: { fontFamily: font.bold, fontSize: 18 },
  card: {
    borderRadius: 22,
    padding: spacing.lg,
    minHeight: 215,
    justifyContent: 'space-between',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.28)',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(226, 232, 240, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { color: '#F1F5F9', fontFamily: font.bold, fontSize: 12, letterSpacing: 1.2 },
  nfcWrap: { opacity: 0.9 },
  cardMid: { gap: spacing.sm, marginVertical: spacing.xs },
  chipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emvChip: {
    width: 38,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  chipLineH: { position: 'absolute', width: '100%', height: 1, backgroundColor: 'rgba(51, 65, 85, 0.45)' },
  chipLineV: { position: 'absolute', width: 1, height: '100%', backgroundColor: 'rgba(51, 65, 85, 0.45)' },
  cardNum: { color: 'rgba(241,245,249,0.85)', fontFamily: font.semibold, fontSize: 13, letterSpacing: 1.5 },
  amountBlock: { gap: 2 },
  amountLabel: { color: '#CBD5E1', fontSize: 11, fontFamily: font.semibold },
  amountValue: { color: colors.white, fontSize: 27, fontFamily: font.bold, letterSpacing: -0.5 },
  limitNote: { color: 'rgba(226,232,240,0.85)', fontSize: 11 },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end' },
  metaLabel: { color: 'rgba(203,213,225,0.75)', fontSize: 9, fontFamily: font.semibold, letterSpacing: 0.8 },
  ownerText: { color: colors.white, fontFamily: font.bold, fontSize: 13 },
  circles: { flexDirection: 'row', alignItems: 'center' },
  circleMark: { width: 22, height: 22, borderRadius: 11 },
  bankBox: {
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  bankBoxTitle: { fontSize: 11, fontFamily: font.semibold, letterSpacing: 0.4, textTransform: 'uppercase' },
  bankList: { gap: 8, marginTop: 2 },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  bankNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  bankDot: { width: 9, height: 9, borderRadius: 5 },
  bankName: { fontSize: 13, fontFamily: font.semibold, flexShrink: 1 },
  bankAmount: { fontSize: 13, fontFamily: font.bold },
  actions: { gap: spacing.xs },
});
