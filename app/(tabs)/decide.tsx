/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutated in UI worklets. */
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { useTabBarClearance } from '../../components/FloatingTabBar';
import { GlassButton, GlassPill, GlassSurface } from '../../components/GlassSurface';
import { ScreenBackground, ScreenHeader } from '../../components/ScreenBackground';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, spring, type } from '../../theme/tokens';
import {
  SOURCE_LABEL,
  distanceMeters,
  isOpen,
  priceLabel,
  resolveAnchor,
  walkMinutes,
} from '../../utils/spots';

const SOURCE_ICON = {
  tiktok: 'logo-tiktok',
  instagram: 'logo-instagram',
  maps: 'map-outline',
} as const;

export default function DecideScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance(space.md);
  const { width: W, height: H } = useWindowDimensions();

  const spots = useRoveStore((s) => s.spots);
  const shortlist = useRoveStore((s) => s.shortlist);
  const toggleShortlist = useRoveStore((s) => s.toggleShortlist);
  const loc = useRoveStore((s) => s.userLocation);

  const [openOnly, setOpenOnly] = useState(true);
  const [index, setIndex] = useState(0);

  const anchor = useMemo(() => resolveAnchor(loc).coord, [loc]);
  const deck = useMemo(
    () =>
      spots
        .filter((s) => !openOnly || isOpen(s))
        .slice()
        .sort((a, b) => distanceMeters(anchor, a) - distanceMeters(anchor, b)),
    [spots, openOnly, anchor],
  );

  const spot = deck.length > 0 ? deck[index % deck.length] : null;
  const nextSpot = deck.length > 1 ? deck[(index + 1) % deck.length] : null;
  const backSpot = deck.length > 2 ? deck[(index + 2) % deck.length] : null;

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const diceSpin = useSharedValue(0);

  useEffect(() => {
    tx.value = 0;
    ty.value = 0;
  }, [index, openOnly, tx, ty]);

  const advance = useCallback(
    (save: boolean, targetId?: string) => {
      if (save && targetId) {
        toggleShortlist(targetId, true);
      }
      setIndex((i) => (deck.length > 0 ? (i + 1) % deck.length : 0));
    },
    [deck.length, toggleShortlist],
  );

  const swipeOut = useCallback(
    (dir: 1 | -1) => {
      if (!spot) return;
      const targetId = spot.id;
      Haptics.impactAsync(
        dir > 0 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
      );
      tx.value = withSpring(
        dir * (W + 120),
        { ...spring, overshootClamping: true },
        (finished) => {
          if (finished) scheduleOnRN(advance, dir > 0, targetId);
        },
      );
    },
    [W, advance, spot, tx],
  );

  const shuffle = useCallback(() => {
    if (deck.length <= 1) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    diceSpin.value = withSequence(
      withTiming(360, { duration: 280 }),
      withTiming(0, { duration: 0 }),
    );
    setIndex((i) => (i + 1 + Math.floor(Math.random() * (deck.length - 1))) % deck.length);
  }, [deck.length, diceSpin]);

  const openDetail = useCallback(() => {
    if (!spot) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(`/spot/${spot.id}`);
  }, [spot]);

  const pan = Gesture.Pan()
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY * 0.25;
    })
    .onEnd((e) => {
      if (Math.abs(e.translationX) > 105 || Math.abs(e.velocityX) > 750) {
        const dir = e.translationX >= 0 ? 1 : -1;
        const targetId = spot?.id;
        tx.value = withSpring(
          dir * (W + 120),
          { ...spring, velocity: e.velocityX, overshootClamping: true },
          (finished) => {
            if (finished) scheduleOnRN(advance, dir > 0, targetId);
          },
        );
      } else {
        tx.value = withSpring(0, spring);
        ty.value = withSpring(0, spring);
      }
    });

  const tap = Gesture.Tap().onEnd((_e, success) => {
    if (success) scheduleOnRN(openDetail);
  });

  const cardGesture = Gesture.Race(pan, tap);

  const cardAnimStyle = useAnimatedStyle(() => {
    const rotate = interpolate(tx.value, [-W * 0.6, W * 0.6], [-10, 10], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: tx.value }, { translateY: ty.value }, { rotate: `${rotate}deg` }],
    };
  });

  const midCardStyle = useAnimatedStyle(() => {
    const progress = interpolate(Math.abs(tx.value), [0, W * 0.45], [0, 1], Extrapolation.CLAMP);
    return {
      transform: [
        { scale: 0.95 + 0.05 * progress },
        { translateY: -8 * (1 - progress) },
      ],
      opacity: 0.72 + 0.28 * progress,
    };
  });

  const diceStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${diceSpin.value}deg` }],
  }));

  const headerTop = insets.top + layout.headerTopGap;
  // Keep deck proportional on every iPhone viewport so buttons never collide with FloatingTabBar.
  const availableDeckSpace = Math.max(240, H - headerTop - 60 - tabClearance - 104);
  const cardHeight = Math.min(440, Math.max(236, availableDeckSpace - space.lg));
  const cardWidth = Math.min(W - space.md * 2, layout.maxContentWidth);

  return (
    <ScreenBackground>
      <View
        style={[
          styles.root,
          { paddingTop: headerTop, paddingBottom: tabClearance },
        ]}
      >
        <View style={styles.container}>
          <ScreenHeader
            title="Decide"
            right={
              <GlassPill
                label={openOnly ? 'Open \u2022 < 2km' : 'All spots'}
                active={openOnly}
                height={38}
                onPress={() => setOpenOnly((v) => !v)}
              />
            }
          />

          {!spot ? (
            <View style={styles.emptyWrap}>
              <GlassSurface radius={radii.lg} style={styles.emptyCard}>
                <Ionicons name="moon-outline" size={28} color={colors.accent} />
                <Text style={styles.emptyTitle}>Nothing open right now</Text>
                <Text style={styles.emptyBody}>
                  Switch to all saved spots to browse every place in your map.
                </Text>
                <GlassButton
                  variant="ice"
                  label="Show all spots"
                  height={48}
                  onPress={() => setOpenOnly(false)}
                  style={{ marginTop: space.md }}
                />
              </GlassSurface>
            </View>
          ) : (
            <>
              <View style={styles.deckArea}>
                <View style={[styles.stack, { width: cardWidth, height: cardHeight }]}>
                  {backSpot && (
                    <View
                      pointerEvents="none"
                      style={[StyleSheet.absoluteFill, styles.backCard, { transform: [{ scale: 0.91 }, { translateY: -16 }] }]}
                    />
                  )}
                  {nextSpot && (
                    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.midCard, midCardStyle]}>
                      <Image
                        source={{ uri: nextSpot.photo }}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                      <View style={[StyleSheet.absoluteFill, styles.backScrim]} />
                    </Animated.View>
                  )}

                  <GestureDetector gesture={cardGesture}>
                    <Animated.View style={[StyleSheet.absoluteFill, styles.frontCard, cardAnimStyle]}>
                      <Image
                        source={{ uri: spot.photo }}
                        style={StyleSheet.absoluteFill}
                        contentFit="cover"
                        transition={200}
                        cachePolicy="memory-disk"
                      />
                      <LinearGradient
                        colors={['rgba(10,15,23,0)', 'rgba(10,15,23,0.45)', 'rgba(8,12,19,0.92)']}
                        locations={[0.35, 0.68, 1]}
                        style={StyleSheet.absoluteFill}
                      />
                      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cardBorder]} />

                      <View style={styles.cardOverlay}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {spot.name}
                        </Text>
                        <Text style={[styles.cardMeta, type.tabular]} numberOfLines={1}>
                          {spot.cuisine}
                          {'  \u2022  '}
                          {priceLabel(spot.price)}
                          {'  \u2022  '}
                          {walkMinutes(distanceMeters(anchor, spot))} min walk
                        </Text>
                        <GlassSurface variant="dark" radius={radii.pill} style={styles.sourcePill}>
                          <Ionicons
                            name={SOURCE_ICON[spot.source]}
                            size={14}
                            color={colors.textSecondary}
                          />
                          <Text style={styles.sourceText} numberOfLines={1}>
                            Saved from {SOURCE_LABEL[spot.source]}
                            {spot.note ? ` \u2022 ${spot.note}` : ''}
                          </Text>
                        </GlassSurface>
                      </View>
                    </Animated.View>
                  </GestureDetector>
                </View>
              </View>

              <View style={styles.footer}>
                <View style={styles.actions}>
                  <GlassButton
                    size={56}
                    variant="dark"
                    haptic="none"
                    accessibilityLabel="Skip spot"
                    onPress={() => swipeOut(-1)}
                    icon={<Ionicons name="close" size={24} color={colors.textPrimary} />}
                  />
                  <GlassButton
                    size={68}
                    variant="ice"
                    glow
                    haptic="none"
                    accessibilityLabel="Shuffle open spots"
                    onPress={shuffle}
                    icon={
                      <Animated.View style={diceStyle}>
                        <Ionicons name="dice-outline" size={28} color={colors.textPrimary} />
                      </Animated.View>
                    }
                  />
                  <GlassButton
                    size={56}
                    variant={shortlist.includes(spot.id) ? 'ice' : 'default'}
                    haptic="none"
                    accessibilityLabel="Shortlist spot"
                    onPress={() => swipeOut(1)}
                    icon={<Ionicons name="checkmark" size={24} color={colors.textPrimary} />}
                  />
                </View>
                <Text style={[styles.counter, type.tabular]}>
                  {(index % deck.length) + 1} of {deck.length}
                  {shortlist.length > 0 ? `  \u2022  ${shortlist.length} shortlisted` : ''}
                </Text>
              </View>
            </>
          )}
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: layout.screenX,
    alignItems: 'center',
  },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  emptyCard: {
    padding: space.lg,
    alignItems: 'center',
    gap: space.sm,
  },
  emptyTitle: {
    color: colors.textPrimary,
    ...type.headline,
    marginTop: space.xs,
  },
  emptyBody: {
    color: colors.textSecondary,
    ...type.subhead,
    textAlign: 'center',
  },
  deckArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: space.sm,
  },
  stack: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  backCard: {
    borderRadius: radii.lg,
    backgroundColor: '#172231',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.border,
    opacity: 0.45,
  },
  midCard: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.border,
  },
  backScrim: {
    backgroundColor: 'rgba(10,15,23,0.45)',
  },
  frontCard: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
  },
  cardBorder: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.border,
  },
  cardOverlay: {
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
    gap: space.xs + 2,
  },
  cardTitle: {
    color: colors.textPrimary,
    ...type.title,
  },
  cardMeta: {
    color: colors.textSecondary,
    ...type.callout,
  },
  sourcePill: {
    alignSelf: 'flex-start',
    marginTop: space.sm,
    height: 34,
    paddingHorizontal: space.md - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    maxWidth: '100%',
  },
  sourceText: {
    color: colors.textPrimary,
    ...type.caption,
    fontWeight: '500',
    flexShrink: 1,
  },
  footer: {
    alignItems: 'center',
    gap: space.sm,
    paddingTop: space.sm,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
  },
  counter: {
    color: colors.textTertiary,
    ...type.caption,
  },
});
