import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type TextProps, type ViewInstance } from 'react-native';
import { colors, font, radius, spacing } from '../../theme/tokens';

export function Copy({ style, ...props }: TextProps) {
  return <Text {...props} style={[styles.copy, style]} />;
}

export function Button({ label, onPress, busy, disabled, secondary, danger, icon, focusRef }: {
  label: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean; danger?: boolean;
  icon?: ReactNode;
  focusRef?: React.Ref<ViewInstance>;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable ref={focusRef} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ disabled: busy || disabled, busy }} disabled={busy || disabled}
      onPress={onPress} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
      style={[
        styles.button, secondary && styles.secondary, danger && styles.danger,
        (pressed || busy || disabled) && styles.dimmed,
      ]}>
      {busy ? <ActivityIndicator color={secondary ? colors.primary : colors.white} /> : <>
        {icon}
        <Copy style={[styles.buttonText, secondary && { color: colors.primary }]}>{label}</Copy>
      </>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.ink, fontFamily: font.regular, fontSize: 15 },
  button: { width: '100%', minHeight: 52, flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center', padding: spacing.md,
    backgroundColor: colors.primary, borderRadius: radius.sm },
  secondary: { backgroundColor: colors.mint, borderWidth: 1, borderColor: '#BFDBFE' },
  danger: { backgroundColor: colors.dangerInk },
  dimmed: { opacity: 0.72 },
  buttonText: { color: colors.white, fontFamily: font.bold, textAlign: 'center' },
});
