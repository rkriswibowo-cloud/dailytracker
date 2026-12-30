import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Tabs } from 'expo-router';
import ChartPie from 'lucide-react-native/icons/chart-pie';
import House from 'lucide-react-native/icons/house';
import List from 'lucide-react-native/icons/list';
import Plus from 'lucide-react-native/icons/plus';
import Settings from 'lucide-react-native/icons/settings';
import { useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLockGate } from '../../src/features/auth/AppLockGate';
import { TransactionSheet } from '../../src/features/transactions/TransactionSheet';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors } from '../../src/theme/tokens';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function FloatingPillTabBar({ state, descriptors }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const openAddSheet = useFinanceStore((s) => s.openAddSheet);
  const dark = usePreferences((s) => s.theme === 'dark');
  const [fabPressed, setFabPressed] = useState(false);

  const bottomOffset = Platform.OS === 'android' ? Math.max(bottom, 22) : Math.max(bottom, 14);
  const pillBg = dark ? 'rgba(28, 28, 30, 0.78)' : 'rgba(255, 255, 255, 0.80)';
  const ringBg = dark ? 'rgba(255,255,255,0.85)' : colors.background;
  const activeCircleBg = dark ? colors.primary : colors.ink;
  const inactiveColor = dark ? '#A1A1AA' : '#1E293B';

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: bottomOffset }]}>
      <View
        style={[
          styles.pill,
          {
            backgroundColor: Platform.OS === 'ios' ? 'transparent' : pillBg,
            borderColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.9)',
          },
        ]}
      >
        <View pointerEvents="none" style={styles.pillBlurClip}>
          <BlurView
            intensity={dark ? 55 : 65}
            tint={dark ? 'dark' : 'light'}
            style={[StyleSheet.absoluteFill, { backgroundColor: pillBg }]}
          />
        </View>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const isAdd = route.name === 'add';

          if (isAdd) {
            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityLabel="Tambah pengeluaran"
                onPress={openAddSheet}
                onPressIn={() => setFabPressed(true)}
                onPressOut={() => setFabPressed(false)}
                style={[
                  styles.centerFab,
                  { borderColor: ringBg },
                  fabPressed && styles.centerFabPressed,
                ]}
              >
                <LinearGradient
                  colors={['#2563EB', '#0A1E4D']}
                  start={{ x: 0.2, y: 0 }}
                  end={{ x: 0.8, y: 1 }}
                  style={styles.centerFabGradient}
                >
                  <Plus color={colors.white} size={27} strokeWidth={2.6} />
                </LinearGradient>
              </Pressable>
            );
          }

          const isFocused = state.index === index;
          const iconColor = isFocused ? colors.white : inactiveColor;

          const renderIcon = () => {
            if (route.name === 'index') return <House color={iconColor} size={21} />;
            if (route.name === 'history') return <List color={iconColor} size={21} />;
            if (route.name === 'statistics') return <ChartPie color={iconColor} size={21} />;
            return <Settings color={iconColor} size={21} />;
          };

          const onPress = () => {
            if (!isFocused) {
              router.navigate(
                route.name === 'index' ? '/(tabs)' : (`/(tabs)/${route.name}` as '/(tabs)/history'),
              );
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={label}
              onPress={onPress}
              style={[
                styles.circleBtn,
                isFocused && { backgroundColor: activeCircleBg },
              ]}
            >
              {renderIcon()}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const sheetOpen = useFinanceStore((s) => s.sheetOpen);

  return (
    <AppLockGate>
      <View style={styles.root}>
        <View style={styles.root} importantForAccessibility={sheetOpen ? 'no-hide-descendants' : 'auto'}>
          <Tabs
            tabBar={(props) => <FloatingPillTabBar {...props} />}
            screenOptions={{ headerShown: false }}
          >
            <Tabs.Screen name="index" options={{ title: 'Home' }} />
            <Tabs.Screen name="history" options={{ title: 'Riwayat' }} />
            <Tabs.Screen name="add" options={{ title: 'Tambah' }} />
            <Tabs.Screen name="statistics" options={{ title: 'Statistik' }} />
            <Tabs.Screen name="settings" options={{ title: 'Pengaturan' }} />
          </Tabs>
        </View>
        <TransactionSheet />
      </View>
    </AppLockGate>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  wrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    overflow: 'visible',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 370,
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 8,
    paddingVertical: 6,
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    overflow: 'visible',
  },
  pillBlurClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 34,
    overflow: 'hidden',
  },
  circleBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerFab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    marginTop: -22,
    marginBottom: -4,
    elevation: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 10,
    overflow: 'hidden',
  },
  centerFabPressed: {
    transform: [{ scale: 0.94 }],
  },
  centerFabGradient: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,255,255,0.45)',
  },
});
