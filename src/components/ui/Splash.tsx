import { LinearGradient } from 'expo-linear-gradient';
import Wallet from 'lucide-react-native/icons/wallet';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { Copy } from './ui';

export function Splash() {
  return <LinearGradient colors={[colors.ink, colors.primary]} style={styles.root}>
    <Animated.View entering={FadeInDown.duration(280).reduceMotion(ReduceMotion.System)} style={styles.brand}>
      <View style={styles.icon}><Wallet size={36} color={colors.primary} /></View>
      <Copy accessibilityRole="header" style={styles.title}>DailySpend</Copy>
      <Copy style={{ color: colors.mint }}>Track smarter. Spend better.</Copy>
      <ActivityIndicator accessibilityLabel="Memuat sesi" color={colors.white} />
    </Animated.View>
  </LinearGradient>;
}
const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  brand: { alignItems: 'center', gap: spacing.lg, padding: spacing.xl },
  icon: { width: 72, height: 72, borderRadius: radius.lg, backgroundColor: colors.mint,
    alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.white, fontFamily: font.bold, fontSize: 34 },
});
