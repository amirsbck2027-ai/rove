import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton, GlassSurface } from '../components/GlassSurface';
import { PulseRings } from '../components/PulseRings';
import { useRoveStore } from '../store/useRoveStore';
import { colors, layout, radii, type } from '../theme/tokens';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const complete = useRoveStore((s) => s.completeOnboarding);

  const enter = (mode: 'apple' | 'guest') => {
    complete(mode);
    router.replace('/');
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#0D1626', colors.canvas, '#05080F']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + 20,
            paddingBottom: Math.max(insets.bottom, 20) + 8,
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Minimal link-to-pin visual */}
        <View style={styles.heroScene}>
          <GlassSurface variant="elevated" radius={radii.pill} style={styles.linkPill}>
            <Ionicons name="logo-tiktok" size={14} color={colors.textPrimary} />
            <Text style={styles.linkText}>tiktok.com/t/Z6f...</Text>
          </GlassSurface>

          <View style={styles.connector}>
            <View style={styles.dash} />
            <View style={styles.dash} />
            <View style={styles.dash} />
          </View>

          <View style={styles.pinCluster}>
            <PulseRings size={104} color="rgba(124,196,255,0.55)" />
            <GlassSurface variant="accent" glow radius={radii.pill} style={styles.pinBadge}>
              <Ionicons name="location" size={22} color={colors.accent} />
            </GlassSurface>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.brandRow}>
            <GlassSurface variant="accent" radius={radii.sm} style={styles.mark}>
              <Ionicons name="compass-outline" size={22} color={colors.accent} />
            </GlassSurface>
            <Text style={styles.brand}>Rove</Text>
          </View>

          <Text style={styles.title}>Turn saved videos into real places.</Text>
          <Text style={styles.subtitle}>
            Share any TikTok, Reel, or Maps link. Rove pins it cleanly for when you walk nearby.
          </Text>

          <GlassButton
            variant="accent"
            glow
            label="Continue with Apple"
            height={52}
            icon={<Ionicons name="logo-apple" size={19} color={colors.textPrimary} />}
            onPress={() => enter('apple')}
            style={styles.primaryBtn}
          />

          <Pressable
            accessibilityRole="button"
            onPress={() => enter('guest')}
            style={styles.guestBtn}
            hitSlop={8}
          >
            <Text style={styles.guestText}>Continue as Guest</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  scroll: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  heroScene: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    flex: 1,
    minHeight: 180,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  linkPill: {
    height: 36,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  linkText: {
    color: colors.textPrimary,
    ...type.subhead,
    fontWeight: '500',
  },
  connector: {
    alignItems: 'center',
    gap: 5,
  },
  dash: {
    width: 2,
    height: 5,
    borderRadius: 1,
    backgroundColor: 'rgba(124,196,255,0.45)',
  },
  pinCluster: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBadge: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    paddingTop: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  mark: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: colors.textPrimary,
    ...type.title,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 31,
    lineHeight: 37,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    color: colors.textSecondary,
    ...type.body,
    marginTop: 10,
    marginBottom: 24,
  },
  primaryBtn: {
    alignSelf: 'stretch',
  },
  guestBtn: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  guestText: {
    color: colors.textSecondary,
    ...type.callout,
  },
});
