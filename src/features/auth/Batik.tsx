import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

// Four almond-shaped petals and their inner seeds form a kawung rosette.
function kawung() {
  const lines: string[] = [];
  for (let x = 0; x <= 432; x += 72) {
    for (let y = 0; y <= 360; y += 72) {
      for (const i of [-1, 1]) {
        for (const j of [-1, 1]) {
          const p = (a: number, b: number) => [x + i * a, y + j * b].join(' ');
          lines.push(
            'M' + p(4,4) + ' Q' + p(34,1) + ' ' + p(33,33) + ' Q' + p(1,34) + ' ' + p(4,4) + 'Z',
            'M' + p(9,9) + ' Q' + p(25,10) + ' ' + p(28,28) + ' Q' + p(10,25) + ' ' + p(9,9) + 'Z',
            'M' + p(15,15) + 'l' + i*2 + ' ' + j*2 + 'm' + i*4 + ' ' + j*4 + 'l' + i + ' ' + j,
            'M' + p(0,24) + 'Q' + p(2,32) + ' ' + p(12,36),
          );
        }
      }
      lines.push('M' + x + ' ' + (y-3) + 'l3 3 -3 3 -3 -3Z');
    }
  }
  return lines.join(' ');
}

const tiles = kawung();
const curve = 'M0 122 C125 180 211 32 432 52';
const wave = curve + ' L432 360 H0Z';
export const ocean = ['#071633', '#103A77', '#087C96'] as const;

export function Batik({ footer = false }: { footer?: boolean }) {
  return (
    <View pointerEvents="none" accessible={false} style={[styles.art, footer && styles.footer]}>
      <Svg width="100%" height="100%" viewBox="0 0 432 360" preserveAspectRatio="xMidYMin slice">
        <Defs>
          <ClipPath id="cloth"><Path d={wave} /></ClipPath>
          <LinearGradient id="silk" x1="0%" y1="0%" x2="85%" y2="100%">
            <Stop offset="0" stopColor="#18B7B1" />
            <Stop offset=".52" stopColor="#0C628A" />
            <Stop offset="1" stopColor="#081B46" />
          </LinearGradient>
          <LinearGradient id="thread" x1="0%" y1="0%" x2="20%" y2="100%">
            <Stop offset="0" stopColor="#FFE0A0" />
            <Stop offset=".45" stopColor="#ACF4E4" stopOpacity=".68" />
            <Stop offset="1" stopColor="#5FA4DA" stopOpacity=".1" />
          </LinearGradient>
        </Defs>
        <Path d="M0 72 C180 25 242 174 432 26 V360 H0Z" fill="#38D7CE" opacity=".18" />
        <Path d={wave} fill="url(#silk)" />
        <G clipPath="url(#cloth)">
          <Path d={tiles} fill="none" stroke="url(#thread)" strokeWidth="1.4" strokeLinecap="round" />
        </G>
        <Path d={curve} fill="none" stroke="#FFDA95" strokeWidth="1.3" />
        <Path d={curve} transform="translate(0 -6)" fill="none" stroke="#FFDA95" opacity=".65" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', bottom: 0, width: '100%', height: '48%', alignSelf: 'center' },
  footer: { position: 'relative', height: 210 },
});
