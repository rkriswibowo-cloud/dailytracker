import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Calendar from 'lucide-react-native/icons/calendar';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { usePreferences } from '../../stores/preferences';
import { colors, font, radius, spacing } from '../../theme/tokens';
import { Copy } from './ui';

function parseYMD(ymd: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return new Date();
  const [, y, m, d] = match;
  return new Date(Number(y), Number(m) - 1, Number(d));
}

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(ymd: string): string {
  const date = parseYMD(ymd);
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return ymd;
  }
}

export function DateField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (nextYMD: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const dark = usePreferences((s) => s.theme === 'dark');

  function handleChange(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS !== 'ios') {
      setOpen(false);
    }
    if (event.type === 'set' && selected) {
      onChange(formatYMD(selected));
    }
  }

  return (
    <View style={styles.group}>
      <Copy style={[styles.label, dark && { color: colors.white }]}>{label}</Copy>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDisplayDate(value)}`}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          dark && { backgroundColor: '#0F172A', borderColor: '#334155' },
          disabled && styles.dimmed,
        ]}
      >
        <Calendar size={18} color={dark ? colors.secondary : colors.primary} />
        <Copy style={[styles.valueText, dark && { color: colors.white }]}>{formatDisplayDate(value)}</Copy>
        <Copy style={[styles.ymdText, dark && { color: '#94A3B8' }]}>{value}</Copy>
      </Pressable>

      {open && (
        <DateTimePicker
          value={parseYMD(value)}
          mode="date"
          display={Platform.OS === 'android' ? 'calendar' : 'inline'}
          onChange={handleChange}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  label: { fontFamily: font.semibold, fontSize: 13 },
  trigger: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.white,
  },
  dimmed: { opacity: 0.6 },
  valueText: { flex: 1, fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  ymdText: { fontSize: 12, color: colors.muted },
});
