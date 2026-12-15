import { LinearGradient } from 'expo-linear-gradient';
import Wifi from 'lucide-react-native/icons/wifi';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { formatIDR } from '../../utils/money';
import { Button, Copy } from '../ui/ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  ownerName: string;
  periodLabel: string;
  activeMonth: string;
  headlineLabel: string;
  headlineAmount: number;
  limitAmount: number | null;
  todayTotal: number;
  weekTotal: number;
  monthTotal: number;
  dark: boolean;
};

function BatikMotifOverlay({ dark }: { dark: boolean }) {
  const strokeColor = dark ? 'rgba(250, 204, 21, 0.14)' : 'rgba(255, 255, 255, 0.14)';
  const dotColor = dark ? 'rgba(147, 197, 253, 0.16)' : 'rgba(255, 255, 255, 0.18)';

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="batikKawung" width="44" height="44" patternUnits="userSpaceOnUse">
            <Circle cx="22" cy="0" r="14" stroke={strokeColor} strokeWidth="1.2" fill="none" />
            <Circle cx="22" cy="44" r="14" stroke={strokeColor} strokeWidth="1.2" fill="none" />
            <Circle cx="0" cy="22" r="14" stroke={strokeColor} strokeWidth="1.2" fill="none" />
            <Circle cx="44" cy="22" r="14" stroke={strokeColor} strokeWidth="1.2" fill="none" />
            <Path
              d="M22 14 L26 22 L22 30 L18 22 Z"
              stroke={strokeColor}
              strokeWidth="1"
              fill="none"
            />
            <Circle cx="22" cy="22" r="2.2" fill={dotColor} />
            <Circle cx="0" cy="0" r="2" fill={dotColor} />
            <Circle cx="44" cy="0" r="2" fill={dotColor} />
            <Circle cx="0" cy="44" r="2" fill={dotColor} />
            <Circle cx="44" cy="44" r="2" fill={dotColor} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#batikKawung)" />
      </Svg>
    </View>
  );
}

export function BatikCardModal({
  visible,
  onClose,
  ownerName,
  periodLabel,
  activeMonth,
  headlineLabel,
  headlineAmount,
  limitAmount,
  todayTotal,
  weekTotal,
  monthTotal,
  dark,
}: Props) {
  const gradientColors: [string, string, string] = dark
    ? ['#070B14', '#111C33', '#1E293B']
    : ['#071A4B', '#1254C2', '#3B82F6'];

  const modalBg = dark ? '#0F172A' : colors.white;
  const inkText = dark ? colors.white : colors.ink;
  const mutedText = dark ? '#94A3B8' : colors.muted;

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
              Kartu DailySpend
            </Copy>
            <Copy style={{ color: mutedText, fontSize: 12 }}>Batik Edition</Copy>
          </View>

          <LinearGradient
            colors={gradientColors}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.card}
          >
            <BatikMotifOverlay dark={dark} />

            <View style={styles.cardTop}>
              <View style={styles.brandRow}>
                <View style={styles.brandMark} />
                <Copy style={styles.brandName}>DailySpend</Copy>
              </View>
              <View style={styles.nfcWrap}>
                <Wifi size={18} color="rgba(255,255,255,0.85)" style={{ transform: [{ rotate: '90deg' }] }} />
              </View>
            </View>

            <View style={styles.cardMid}>
              <View style={styles.chipRow}>
                <LinearGradient
                  colors={['#FDE047', '#CA8A04']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.emvChip}
                >
                  <View style={styles.chipLineH} />
                  <View style={styles.chipLineV} />
                </LinearGradient>
                <Copy style={styles.cardNum}>••••  ••••  ••••  2026</Copy>
              </View>

              <View style={styles.amountBlock}>
                <Copy style={styles.amountLabel}>{headlineLabel}</Copy>
                <Copy style={styles.amountValue}>{formatIDR(headlineAmount)}</Copy>
                {limitAmount !== null ? (
                  <Copy style={styles.limitNote}>Batas aktif: {formatIDR(limitAmount)}</Copy>
                ) : null}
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
                <Copy style={styles.metaLabel}>{periodLabel.toUpperCase()}</Copy>
                <Copy style={styles.ownerText}>{activeMonth}</Copy>
              </View>
              <View style={styles.circles}>
                <View style={[styles.circleMark, { backgroundColor: 'rgba(255,255,255,0.45)' }]} />
                <View style={[styles.circleMark, { backgroundColor: 'rgba(255,255,255,0.78)', marginLeft: -10 }]} />
              </View>
            </View>
          </LinearGradient>

          <View style={[styles.summaryGrid, dark && { backgroundColor: '#1E293B', borderColor: '#334155' }]}>
            <View style={styles.summaryCol}>
              <Copy style={[styles.summaryLabel, { color: mutedText }]}>Hari ini</Copy>
              <Copy style={[styles.summaryVal, { color: inkText }]}>{formatIDR(todayTotal)}</Copy>
            </View>
            <View style={[styles.summaryCol, styles.summaryBorder, dark && { borderColor: '#334155' }]}>
              <Copy style={[styles.summaryLabel, { color: mutedText }]}>Minggu ini</Copy>
              <Copy style={[styles.summaryVal, { color: inkText }]}>{formatIDR(weekTotal)}</Copy>
            </View>
            <View style={styles.summaryCol}>
              <Copy style={[styles.summaryLabel, { color: mutedText }]}>Bulan ini</Copy>
              <Copy style={[styles.summaryVal, { color: inkText }]}>{formatIDR(monthTotal)}</Copy>
            </View>
          </View>

          <Button label="Tutup" secondary onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.7)',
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
    borderColor: 'rgba(255,255,255,0.22)',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 14,
    height: 14,
    borderRadius: 4,
    backgroundColor: colors.white,
    transform: [{ rotate: '45deg' }],
  },
  brandName: { color: colors.white, fontFamily: font.bold, fontSize: 16, letterSpacing: 0.3 },
  nfcWrap: { opacity: 0.9 },
  cardMid: { gap: spacing.sm, marginVertical: spacing.xs },
  chipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  emvChip: {
    width: 38,
    height: 28,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  chipLineH: { position: 'absolute', width: '100%', height: 1, backgroundColor: 'rgba(120, 53, 15, 0.45)' },
  chipLineV: { position: 'absolute', width: 1, height: '100%', backgroundColor: 'rgba(120, 53, 15, 0.45)' },
  cardNum: { color: 'rgba(255,255,255,0.85)', fontFamily: font.semibold, fontSize: 13, letterSpacing: 1.5 },
  amountBlock: { gap: 2 },
  amountLabel: { color: '#BFDBFE', fontSize: 11, fontFamily: font.semibold },
  amountValue: { color: colors.white, fontSize: 27, fontFamily: font.bold, letterSpacing: -0.5 },
  limitNote: { color: 'rgba(255,255,255,0.8)', fontSize: 11 },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end' },
  metaLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 9, fontFamily: font.semibold, letterSpacing: 0.8 },
  ownerText: { color: colors.white, fontFamily: font.bold, fontSize: 13 },
  circles: { flexDirection: 'row', alignItems: 'center' },
  circleMark: { width: 22, height: 22, borderRadius: 11 },
  summaryGrid: {
    flexDirection: 'row',
    backgroundColor: '#F8FAFC',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: spacing.sm,
  },
  summaryCol: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  summaryBorder: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2E8F0' },
  summaryLabel: { fontSize: 11, fontFamily: font.semibold },
  summaryVal: { fontSize: 13, fontFamily: font.bold },
});
