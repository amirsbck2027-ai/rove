import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useRoveStore } from '../store/useRoveStore';
import { colors } from '../theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

const modal = {
  presentation: 'transparentModal' as const,
  animation: 'none' as const,
  contentStyle: { backgroundColor: 'transparent' },
};

export default function RootLayout() {
  const hydrated = useRoveStore((s) => s.hydrated);
  const hasOnboarded = useRoveStore((s) => s.hasOnboarded);

  useEffect(() => {
    if (hydrated) SplashScreen.hideAsync().catch(() => {});
  }, [hydrated]);

  if (!hydrated) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.canvas },
            animation: 'fade',
          }}
        >
          <Stack.Protected guard={!hasOnboarded}>
            <Stack.Screen name="onboarding" />
          </Stack.Protected>
          <Stack.Protected guard={hasOnboarded}>
            <Stack.Screen name="(tabs)" options={{ presentation: 'card' }} />
            <Stack.Screen name="list/[id]" options={{ presentation: 'card', animation: 'slide_from_right' }} />
            <Stack.Screen name="import" options={modal} />
            <Stack.Screen name="spot/[id]" options={modal} />
            <Stack.Screen name="paywall" options={modal} />
          </Stack.Protected>
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
