import { Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';

const BANK_LOGOS: Record<string, ImageSourcePropType> = {
  bri: require('../../../assets/banks/bri.png'),
  btn: require('../../../assets/banks/btn.png'),
  mandiri: require('../../../assets/banks/mandiri.png'),
};

export function getBankLogoSource(name: string): ImageSourcePropType | null {
  const key = name.trim().toLowerCase();
  if (key.includes('bri')) return BANK_LOGOS.bri;
  if (key.includes('btn')) return BANK_LOGOS.btn;
  if (key.includes('mandiri')) return BANK_LOGOS.mandiri;
  return null;
}

export function BankLogo({
  name,
  color = '#64748B',
  width = 36,
  height = 22,
}: {
  name: string;
  color?: string;
  width?: number;
  height?: number;
}) {
  const source = getBankLogoSource(name);
  if (!source) {
    return (
      <View
        style={[
          styles.fallback,
          {
            width: height,
            height,
            borderRadius: height / 2,
            backgroundColor: color,
          },
        ]}
      />
    );
  }

  return (
    <View style={[styles.badge, { width, height }]}>
      <Image
        source={source}
        resizeMode="contain"
        style={styles.img}
        accessibilityLabel={`Logo ${name}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    paddingHorizontal: 3,
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(15, 23, 42, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
});
