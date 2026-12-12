import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton, GlassSurface } from '../components/GlassSurface';
import { PulseRings } from '../components/PulseRings';
import { useRoveStore } from '../store/useRoveStore';
import { colors, layout, radii, space, type } from '../theme/tokens';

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
        colors={['#111C2D', colors.canvas, '#070A10']}
        locations={[0, 0.55, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle architectural map grid in upper backdrop */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.backdrop]}>
        <View style={[styles.gridLine, styles.roadA]} />
        <View style={[styles.gridLine, styles.roadB]} />
        <View style={[styles.gridLine, styles.roadC]} />
        <LinearGradient
          colors={['rgba(10,15,23,0)', colors.canvas]}
          locations={[0.25, 0.92]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + space.lg,
            paddingBottom: Math.max(insets.bottom, space.lg) + space.sm,
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Minimal link-to-pin visual */}
        <View style={[styles.heroScene, { marginTop: space.md }]}>
          <GlassSurface radius={radii.pill} style={styles.linkPill}>
            <Ionicons name="logo-tiktok" size={14} color={colors.textPrimary} />
            <Text style={styles.linkText}>tiktok.com/t/Z6f...</Text>
          </GlassSurface>

          <View style={styles.connector}>
            <View style={styles.dash} />
            <View style={styles.dash} />
            <View style={styles.dash} />
          </View>

          <View style={styles.pinCluster}>
            <PulseRings size={112} color="rgba(124,196,255,0.65)" />
            <GlassSurface variant="ice" radius={radii.pill} style={styles.pinBadge}>
              <Ionicons name="location" size={24} color={colors.accent} />
            </GlassSurface>
            <Text style={styles.savedTag}>Saved</Text>
          </View>
        </View>

        <Animated.View
          entering={FadeInDown.springify().damping(20).stiffness(220)}
          style={styles.content}
        >
          <View style={styles.brandRow}>
            <GlassSurface variant="ice" radius={radii.md} style={styles.mark}>
              <Ionicons name="compass-outline" size={24} color={colors.accent} />
            </GlassSurface>
            <Text style={styles.brand}>Rove</Text>
          </View>

          <Text style={styles.title}>Turn saved videos into real places.</Text>
          <Text style={styles.subtitle}>
            Share any TikTok, Reel, or Maps link. Rove pins it cleanly for when you walk nearby.
          </Text>

          <GlassButton
            variant="ice"
            label="Continue with Apple"
            height={56}
            icon={<Ionicons name="logo-apple" size={20} color={colors.textPrimary} />}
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
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  backdrop: {
    opacity: 0.72,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(130, 165, 210, 0.08)',
    borderColor: 'rgba(130, 165, 210, 0.14)',
    borderWidth: StyleSheet.hairlineWidth,
  },
  roadA: {
    width: '150%',
    height: 36,
    top: '22%',
    left: '-15%',
    transform: [{ rotate: '-24deg' }],
  },
  roadB: {
    width: '140%',
    height: 24,
    top: '38%',
    left: '-10%',
    transform: [{ rotate: '16deg' }],
  },
  roadC: {
    width: 24,
    height: '75%',
    top: '4%',
    left: '64%',
    transform: [{ rotate: '20deg' }],
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    alignItems: 'center',
  },
  heroScene: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    minHeight: 196,
    justifyContent: 'center',
    alignItems: 'center',
  },
  linkPill: {
    alignSelf: 'flex-start',
    height: 38,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  linkText: {
    color: colors.textPrimary,
    ...type.subhead,
    fontWeight: '500',
  },
  connector: {
    flexDirection: 'row',
    gap: 6,
    marginVertical: space.sm,
    transform: [{ rotate: '26deg' }],
  },
  dash: {
    width: 6,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(124,196,255,0.55)',
  },
  pinCluster: {
    alignSelf: 'flex-end',
    marginRight: space.xl,
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinBadge: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedTag: {
    position: 'absolute',
    right: -12,
    top: 46,
    color: colors.textPrimary,
    ...type.caption,
    fontWeight: '600',
  },
  content: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    marginTop: space.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
    marginBottom: space.md,
  },
  mark: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    color: colors.textPrimary,
    ...type.title,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.textSecondary,
    ...type.body,
    marginTop: space.sm + 4,
    marginBottom: space.xl,
  },
  primaryBtn: {
    alignSelf: 'stretch',
  },
  guestBtn: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.sm,
  },
  guestText: {
    color: colors.textSecondary,
    ...type.callout,
  },
});
