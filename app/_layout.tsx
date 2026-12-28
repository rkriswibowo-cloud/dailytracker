import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '../global.css';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import Motion, { FadeOut, useReducedMotion } from 'react-native-reanimated';
import { StatusBar, StyleSheet } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppToast } from '../src/components/ui/AppToast';
import { INTRO_MS, Splash } from '../src/components/ui/Splash';
import { SessionProvider, useSession } from '../src/features/auth/session';
import { sessionRoute } from '../src/features/auth/session-route';
import { usePreferences } from '../src/stores/preferences';

function Routes() {
  const route = sessionRoute(useSession());
  const insets = useSafeAreaInsets();
  const hydrate = usePreferences((s) => s.hydrate);
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  const [fontsLoaded, fontError] = useFonts({
    JakartaRegular: PlusJakartaSans_400Regular,
    JakartaSemibold: PlusJakartaSans_600SemiBold,
    JakartaBold: PlusJakartaSans_700Bold,
  });

  const reduced = useReducedMotion();
  const [introDone, setIntroDone] = useState(reduced);
  useEffect(() => {
    if (reduced) return;
    const timer = setTimeout(() => setIntroDone(true), INTRO_MS);
    return () => clearTimeout(timer);
  }, [reduced]);

  if (!introDone || route === 'splash' || (!fontsLoaded && !fontError)) {
    return <>
      <StatusBar barStyle="light-content" />
      <Motion.View style={[StyleSheet.absoluteFill, { zIndex: 10 }]} exiting={reduced ? undefined : FadeOut.duration(200)}>
        <Splash reduced={reduced} fontsLoaded={fontsLoaded} />
      </Motion.View>
    </>;
  }

  const destination = route === 'auth' ? '(auth)' : route === 'verify' ? 'verify-email' : '(tabs)';

  return <>
    <StatusBar barStyle={route === 'tabs' ? 'dark-content' : 'light-content'} />
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Protected guard={route === 'auth'} redirectTo={destination}><Stack.Screen name="(auth)" /></Stack.Protected>
      <Stack.Protected guard={route === 'verify'} redirectTo={destination}><Stack.Screen name="verify-email" /></Stack.Protected>
      <Stack.Protected guard={route === 'tabs'} redirectTo={destination}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="savings" options={{ animation: 'slide_from_right' }} />
      </Stack.Protected>
    </Stack>
    <AppToast topOffset={insets.top + 8} />
  </>;
}

export default function RootLayout() {
  return <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider>
      <SessionProvider><Routes /></SessionProvider>
    </SafeAreaProvider>
  </GestureHandlerRootView>;
}
