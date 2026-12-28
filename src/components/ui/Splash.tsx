import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Batik, ocean } from '../../features/auth/Batik';
import { font } from '../../theme/tokens';

export const INTRO_MS = 1050;

export function Splash({ reduced, fontsLoaded }: { reduced: boolean; fontsLoaded: boolean }) {
  const [progress] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1, duration: INTRO_MS, easing: Easing.linear, useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced]);

  const tween = (inputRange: number[], outputRange: number[]) =>
    progress.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

  return (
    <LinearGradient colors={ocean} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={styles.root}>
      <View style={styles.cloth}><Batik footer /></View>
      <View accessible accessibilityLabel="DailySpend, memuat aplikasi" style={styles.brand}>
        <Animated.View style={[styles.emblem, {
          opacity: tween([0, 0.16], [0, 1]),
          transform: [{ scale: tween([0, 0.2, 0.32, 0.51, 0.56, 0.67], [0.72, 1.04, 1, 1, 0.94, 1]) }],
        }]}>
          <View style={styles.halo} />
          <View style={styles.back} />
          <Animated.View style={[styles.coin, {
            opacity: tween([0.12, 0.23], [0, 1]),
            transform: [
              { translateY: tween([0.12, 0.24, 0.32, 0.4, 0.48, 0.56], [-38, -55, -58, -50, -28, 10]) },
              { rotate: progress.interpolate({ inputRange: [0.12, 0.55], outputRange: ['-35deg', '12deg'], extrapolate: 'clamp' }) },
            ],
          }]}>
            <Text allowFontScaling={false} style={styles.rupiah}>Rp</Text>
          </Animated.View>
          <LinearGradient colors={['#FAFFFF', '#A2F5E5']} style={styles.wallet}>
            <View style={styles.clasp}><View style={styles.stud} /></View>
          </LinearGradient>
        </Animated.View>
        <Animated.View style={{
          opacity: tween([0.42, 0.78], [0, 1]),
          transform: [{ translateY: tween([0.42, 0.65, 0.8], [14, 2, 0]) }],
        }}>
          <Text maxFontSizeMultiplier={1.4} style={[styles.title, fontsLoaded && { fontFamily: font.bold, fontWeight: 'normal' }]}>
            Daily<Text style={styles.accent}>Spend</Text>
          </Text>
        </Animated.View>
        <Animated.View style={{ opacity: tween([0.75, 1], [0, 1]) }}>
          {reduced ? <Text style={styles.accent}>Memuat…</Text> : <ActivityIndicator color="#99F6E4" />}
        </Animated.View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  cloth: { position: 'absolute', bottom: 0, width: '100%', opacity: 0.65 },
  brand: { alignItems: 'center', gap: 18 },
  emblem: { width: 136, height: 136, alignItems: 'center', justifyContent: 'center' },
  halo: { ...StyleSheet.absoluteFill, borderRadius: 68, backgroundColor: '#5EEAD412', borderWidth: 1, borderColor: '#99F6E430' },
  back: { position: 'absolute', width: 78, height: 52, top: 36, borderRadius: 12, backgroundColor: '#14B8A6', transform: [{ rotate: '-10deg' }] },
  coin: { position: 'absolute', top: 44, width: 38, height: 38, borderRadius: 19, backgroundColor: '#FFCB62', borderColor: '#FFE6A8', borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  rupiah: { color: '#864308', fontWeight: '900', fontSize: 16 },
  wallet: { width: 84, height: 58, marginTop: 16, borderRadius: 13, alignItems: 'flex-end', justifyContent: 'center' },
  clasp: { backgroundColor: '#105979', width: 31, height: 24, borderRadius: 9, marginRight: -3, justifyContent: 'center', paddingLeft: 8 },
  stud: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFDA95' },
  title: { fontSize: 36, fontWeight: 'bold', color: '#FFFFFF', letterSpacing: -1.4 },
  accent: { color: '#99F6E4' },
});
