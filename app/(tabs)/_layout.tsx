import { LinearGradient } from 'expo-linear-gradient';
import { router, Tabs } from 'expo-router';
import ChartNoAxesCombined from 'lucide-react-native/icons/chart-no-axes-combined';
import House from 'lucide-react-native/icons/house';
import List from 'lucide-react-native/icons/list';
import Plus from 'lucide-react-native/icons/plus';
import Settings from 'lucide-react-native/icons/settings';
import { useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLockGate } from '../../src/features/auth/AppLockGate';
import { TransactionSheet } from '../../src/features/transactions/TransactionSheet';
import { useFinanceStore } from '../../src/stores/finance';
import { usePreferences } from '../../src/stores/preferences';
import { colors, font } from '../../src/theme/tokens';

type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function CenterTabBar({ state, descriptors }: BottomTabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const openAddSheet = useFinanceStore((s) => s.openAddSheet);
  const dark = usePreferences((s) => s.theme === 'dark');
  const [fabPressed, setFabPressed] = useState(false);

  const barBg = dark ? '#1E293B' : colors.white;
  const barBorder = dark ? '#334155' : '#E2E8F0';
  const activeColor = dark ? colors.secondary : colors.primary;
  const inactiveColor = dark ? '#94A3B8' : colors.muted;

  const bottomPad = Platform.OS === 'android' ? Math.max(bottom, 28) : Math.max(bottom, 14);

  return (
    <View
      style={[
        styles.barOuter,
        {
          backgroundColor: barBg,
          borderTopColor: barBorder,
          paddingBottom: bottomPad,
        },
      ]}
    >
      <View style={styles.barRow}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const isFocused = state.index === index;

          if (route.name === 'add') {
            return (
              <View key={route.key} style={styles.centerSlot}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Tambah pengeluaran"
                  onPress={openAddSheet}
                  onPressIn={() => setFabPressed(true)}
                  onPressOut={() => setFabPressed(false)}
                  style={[
                    styles.fabWrap,
                    { borderColor: barBg },
                    fabPressed && styles.fabPressed,
                  ]}
                >
                  <LinearGradient
                    colors={['#10B981', '#064E3B']}
                    start={{ x: 0.2, y: 0 }}
                    end={{ x: 0.8, y: 1 }}
                    style={styles.fabGradient}
                  >
                    <Plus color={colors.white} size={26} strokeWidth={2.6} />
                  </LinearGradient>
                </Pressable>
                <Text style={[styles.tabLabel, { color: activeColor, fontFamily: font.bold }]} numberOfLines={1}>
                  Tambah
                </Text>
              </View>
            );
          }

          const iconColor = isFocused ? activeColor : inactiveColor;
          const renderIcon = () => {
            if (route.name === 'index') return <House color={iconColor} size={20} />;
            if (route.name === 'history') return <List color={iconColor} size={20} />;
            if (route.name === 'statistics') return <ChartNoAxesCombined color={iconColor} size={20} />;
            return <Settings color={iconColor} size={20} />;
          };

          const onPress = () => {
            if (!isFocused) {
              router.navigate(route.name === 'index' ? '/(tabs)' : (`/(tabs)/${route.name}` as '/(tabs)/history'));
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={label}
              onPress={onPress}
              style={styles.tabItem}
            >
              <View
                style={[
                  styles.iconPill,
                  isFocused && { backgroundColor: dark ? 'rgba(16, 185, 129, 0.16)' : colors.mint },
                ]}
              >
                {renderIcon()}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: iconColor, fontFamily: isFocused ? font.bold : font.semibold },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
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
            tabBar={(props) => <CenterTabBar {...props} />}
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
  root: {
    flex: 1,
  },
  barOuter: {
    flexGrow: 0,
    flexShrink: 0,
    borderTopWidth: 1,
    paddingTop: 6,
    overflow: 'visible',
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 6,
    minHeight: 60,
    overflow: 'visible',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    minHeight: 54,
    paddingBottom: 2,
  },
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 11,
  },
  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    minHeight: 54,
    paddingBottom: 2,
    overflow: 'visible',
  },
  fabWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    marginTop: -26,
    elevation: 8,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  fabPressed: {
    transform: [{ scale: 0.94 }],
  },
  fabGradient: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,255,255,0.45)',
  },
});
