import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';

export const SAVINGS_BATIK_GRADIENT = ['#052E2B', '#065F46', '#0F766E'] as const;

export function SavingsBatikMotif({ id = 'savingsKawung' }: { id?: string }) {
  const strokeColor = 'rgba(253, 224, 145, 0.16)';
  const innerColor = 'rgba(167, 243, 208, 0.12)';
  const dotColor = 'rgba(253, 224, 145, 0.24)';

  return (
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id={id} width="46" height="46" patternUnits="userSpaceOnUse">
            <Circle cx="23" cy="0" r="14.5" stroke={strokeColor} strokeWidth="1.15" fill="none" />
            <Circle cx="23" cy="46" r="14.5" stroke={strokeColor} strokeWidth="1.15" fill="none" />
            <Circle cx="0" cy="23" r="14.5" stroke={strokeColor} strokeWidth="1.15" fill="none" />
            <Circle cx="46" cy="23" r="14.5" stroke={strokeColor} strokeWidth="1.15" fill="none" />
            <Path
              d="M23 13 L28 23 L23 33 L18 23 Z"
              stroke={innerColor}
              strokeWidth="1"
              fill="none"
            />
            <Circle cx="23" cy="23" r="2.2" fill={dotColor} />
            <Circle cx="0" cy="0" r="1.9" fill={dotColor} />
            <Circle cx="46" cy="0" r="1.9" fill={dotColor} />
            <Circle cx="0" cy="46" r="1.9" fill={dotColor} />
            <Circle cx="46" cy="46" r="1.9" fill={dotColor} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
