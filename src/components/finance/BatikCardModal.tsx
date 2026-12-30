import { LinearGradient } from 'expo-linear-gradient';
import Landmark from 'lucide-react-native/icons/landmark';
import Wifi from 'lucide-react-native/icons/wifi';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { formatIDR } from '../../utils/money';
import { Button, Copy } from '../ui/ui';
import { BankLogo } from './BankLogo';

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
            <Copy style={{ color: mutedText, fontSize: 12 }}>Batik Nusantara Edition</Copy>
          </View>

          <View style={styles.card}>
            <Image
              source={require('../../../assets/tabungan-card-bg.jpg')}
              style={styles.cardBg}
              resizeMode="stretch"
            />
            <LinearGradient
              colors={['rgba(3, 19, 48, 0.28)', 'rgba(3, 19, 48, 0.08)', 'rgba(3, 19, 48, 0.56)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.cardBg}
            />

            <View style={styles.cardInner}>
            <View style={styles.cardTop}>
              <View style={styles.brandRow}>
                <View style={styles.brandIcon}>
                  <Landmark size={13} color="#FDE68A" />
                </View>
                <Copy style={styles.brandName}>TABUNGAN ABADI</Copy>
              </View>
              <View style={styles.nfcWrap}>
                <Wifi size={18} color="rgba(255,255,255,0.9)" style={{ transform: [{ rotate: '90deg' }] }} />
              </View>
            </View>

            <View style={styles.cardMid}>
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
              <View style={{ marginRight: spacing.lg, alignItems: 'flex-end' }}>
                <Copy style={styles.metaLabel}>PERIODE</Copy>
                <Copy style={styles.ownerText}>{activeMonth}</Copy>
              </View>
              <View style={styles.circles}>
                <View style={[styles.circleMark, { backgroundColor: 'rgba(253,230,138,0.5)' }]} />
                <View style={[styles.circleMark, { backgroundColor: 'rgba(255,255,255,0.88)', marginLeft: -10 }]} />
              </View>
            </View>
            </View>
          </View>

          <View style={[styles.bankBox, { backgroundColor: boxBg, borderColor }]}>
            <Copy style={[styles.bankBoxTitle, { color: mutedText }]}>Rincian per Bank</Copy>
            {bankBreakdown.length === 0 ? (
              <Copy style={{ color: mutedText, fontSize: 13 }}>Belum ada bank penyimpanan.</Copy>
            ) : (
              <View style={styles.bankList}>
                {bankBreakdown.map((bank) => (
                  <View key={bank.id} style={styles.bankRow}>
                    <View style={styles.bankNameRow}>
                      <BankLogo name={bank.name} color={bank.color} width={38} height={22} />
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
    borderRadius: 20,
    aspectRatio: 1.58,
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.35)',
    backgroundColor: '#0A3B7A',
    elevation: 8,
    shadowColor: '#071A4B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
  cardBg: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  cardInner: {
    flex: 1,
    padding: spacing.lg,
    justifyContent: 'space-between',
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
    backgroundColor: 'rgba(3, 19, 48, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(253, 230, 138, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    color: '#FFFFFF',
    fontFamily: font.bold,
    fontSize: 12,
    letterSpacing: 1.2,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  nfcWrap: { opacity: 0.95 },
  cardMid: { alignItems: 'flex-end', justifyContent: 'center' },
  amountBlock: {
    alignItems: 'flex-end',
    gap: 1,
    backgroundColor: 'rgba(3, 19, 48, 0.42)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  amountLabel: { color: '#E0F2FE', fontSize: 10, fontFamily: font.semibold },
  amountValue: {
    color: colors.white,
    fontSize: 22,
    fontFamily: font.bold,
    letterSpacing: -0.4,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  limitNote: { color: 'rgba(241,245,249,0.92)', fontSize: 10, fontFamily: font.semibold },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end' },
  metaLabel: {
    color: 'rgba(224,242,254,0.85)',
    fontSize: 9,
    fontFamily: font.semibold,
    letterSpacing: 0.8,
  },
  ownerText: {
    color: colors.white,
    fontFamily: font.bold,
    fontSize: 13,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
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
