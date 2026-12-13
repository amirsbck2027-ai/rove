import * as SplashScreen from 'expo-splash-screen';
import { Stack, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProximityBanner } from '../components/ProximityBanner';
import { useRoveStore } from '../store/useRoveStore';
import { colors } from '../theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

const modal = {
  presentation: 'transparentModal' as const,
  animation: 'none' as const,
  contentStyle: { backgroundColor: 'transparent' },
};

function TabBannerHost() {
  const hasOnboarded = useRoveStore((s) => s.hasOnboarded);
  const segments = useSegments();
  if (!hasOnboarded || segments[0] !== '(tabs)') return null;
  return <ProximityBanner />;
}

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
        <TabBannerHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={errorStyles.container}>
      <Text style={errorStyles.title}>Rove hit a snag</Text>
      <Text style={errorStyles.message}>{error.message || 'Something went wrong.'}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={errorStyles.button}>
        <Text style={errorStyles.buttonText}>Try again</Text>
      </Pressable>
    </View>
  );
}

const errorStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, backgroundColor: colors.canvas },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '700', marginBottom: 10 },
  message: { color: colors.textSecondary, textAlign: 'center', marginBottom: 24 },
  button: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 24, backgroundColor: colors.accent },
  buttonText: { color: colors.canvas, fontWeight: '700' },
});
