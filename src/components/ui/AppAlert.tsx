import CircleAlert from 'lucide-react-native/icons/circle-alert';
import { useRef } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { usePreferences } from '../../stores/preferences';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { Button, Copy } from './ui';

export function AppAlert({ visible, title, message, confirmLabel, busy, onCancel, onConfirm }: {
  visible: boolean; title: string; message: string; confirmLabel: string; busy?: boolean;
  onCancel: () => void; onConfirm: () => void;
}) {
  const cancelRef = useRef<ViewInstance>(null);
  const dark = usePreferences((s) => s.theme === 'dark');
  const cancel = () => { if (!busy) onCancel(); };

  return (
    <Modal transparent visible={visible} animationType="none" onRequestClose={cancel}
      onShow={() => {
        if (cancelRef.current) AccessibilityInfo.sendAccessibilityEvent(cancelRef.current, 'focus');
      }}>
      <View style={styles.center} accessibilityViewIsModal>
        <Animated.View entering={FadeIn.duration(220).reduceMotion(ReduceMotion.System)}
          style={StyleSheet.absoluteFill}>
          <Pressable style={styles.backdrop} onPress={cancel} accessible={false} />
        </Animated.View>
        <Animated.View
          entering={FadeInDown.duration(260).reduceMotion(ReduceMotion.System)}
          style={[styles.card, dark && { backgroundColor: '#1E293B', borderColor: '#334155', borderWidth: 1 }]}
        >
          <View style={styles.icon}><CircleAlert color={colors.dangerInk} size={26} /></View>
          <Copy accessibilityRole="header" style={[styles.title, dark && { color: colors.white }]}>{title}</Copy>
          <Copy style={[styles.message, dark && { color: '#94A3B8' }]}>{message}</Copy>
          <Button label={confirmLabel} busy={busy} danger onPress={onConfirm} />
          <Button label="Batal" secondary disabled={busy} onPress={cancel} focusRef={cancelRef} />
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  backdrop: { flex: 1, backgroundColor: '#0F172AB3' },
  card: { width: '100%', maxWidth: 400, backgroundColor: colors.white, borderRadius: radius.lg,
    padding: spacing.xl, gap: spacing.md },
  icon: { backgroundColor: '#FEF2F2', borderRadius: radius.md, width: 52, height: 52,
    alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.bold, fontSize: 23 },
  message: { color: colors.muted, marginBottom: spacing.sm },
});
