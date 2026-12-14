import { Pressable, StyleSheet, View } from 'react-native';
import Toast, { type ToastConfigParams } from 'react-native-toast-message';
import X from 'lucide-react-native/icons/x';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { Copy } from './ui';

const variants = { success: colors.primary, error: colors.dangerInk, info: colors.accent, warning: colors.warning };
type Variant = keyof typeof variants;

export function notify(type: Variant, title: string, message?: string) {
  Toast.show({ type, text1: title, text2: message, visibilityTime: 4500 });
}

function ToastCard({ text1, text2, type }: ToastConfigParams<unknown> & { type: Variant }) {
  return (
    <View style={[styles.card, { borderLeftColor: variants[type] }]}>
      <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
        <Copy style={{ fontFamily: font.bold }}>{text1}</Copy>
        {text2 ? <Copy style={{ color: colors.muted }}>{text2}</Copy> : null}
      </View>
      <Pressable style={styles.close} accessibilityRole="button" accessibilityLabel="Tutup notifikasi"
        onPress={() => Toast.hide()}><X size={18} color={colors.ink} /></Pressable>
    </View>
  );
}

export function AppToast({ topOffset }: { topOffset: number }) {
  return <Toast topOffset={topOffset} config={{
    success: (props) => <ToastCard {...props} type="success" />,
    error: (props) => <ToastCard {...props} type="error" />,
    info: (props) => <ToastCard {...props} type="info" />,
    warning: (props) => <ToastCard {...props} type="warning" />,
  }} />;
}

const styles = StyleSheet.create({
  card: { width: '92%', maxWidth: 480, backgroundColor: colors.white, borderLeftWidth: 5,
    borderRadius: radius.md, paddingLeft: spacing.md, paddingVertical: spacing.sm, elevation: 5,
    flexDirection: 'row', alignItems: 'center' },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
