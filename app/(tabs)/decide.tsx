/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutated in UI worklets. */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
import {
  SquadMatchOverlay,
  SquadRoomBar,
  type SquadMemberVote,
} from '../../components/SquadMatchOverlay';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, spring, type } from '../../theme/tokens';
import type { Spot } from '../../types';
import { lightImpact, mediumImpact } from '../../utils/haptics';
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

type DecideMode = 'solo' | 'squad';

export default function DecideScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance(12);
  const { width: W } = useWindowDimensions();

  const spots = useRoveStore((s) => s.spots);
  const shortlist = useRoveStore((s) => s.shortlist);
  const toggleShortlist = useRoveStore((s) => s.toggleShortlist);
  const loc = useRoveStore((s) => s.userLocation);
  const city = useRoveStore((s) => s.city);
  const setActiveRoute = useRoveStore((s) => s.setActiveRoute);
  const setBannerMode = useRoveStore((s) => s.setBannerMode);
  const setSquadState = useRoveStore((s) => s.setSquadState);
  const requestFocus = useRoveStore((s) => s.requestFocus);

  const [mode, setMode] = useState<DecideMode>('solo');
  const [openOnly, setOpenOnly] = useState(true);
  const [index, setIndex] = useState(0);
  const [segWidth, setSegWidth] = useState(0);
  const [deckSize, setDeckSize] = useState({ width: 0, height: 0 });

  // Squad simulated voting state for the current card
  const [mayaYes, setMayaYes] = useState(false);
  const [jayYes, setJayYes] = useState(false);
  const [youYes, setYouYes] = useState(false);
  const [matchedSpot, setMatchedSpot] = useState<Spot | null>(null);

  const shuffleTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const anchor = useMemo(() => resolveAnchor(loc, city).coord, [loc, city]);
  const deck = useMemo(() => {
    const citySpots = spots.filter((s) => s.city === city);
    const base = citySpots.length > 0 ? citySpots : spots;
    return base
      .filter((s) => !openOnly || isOpen(s))
      .slice()
      .sort((a, b) => distanceMeters(anchor, a) - distanceMeters(anchor, b));
  }, [spots, city, openOnly, anchor]);

  const spot = deck.length > 0 ? deck[index % deck.length] : null;
  const nextSpot = deck.length > 1 ? deck[(index + 1) % deck.length] : null;
  const backSpot = deck.length > 2 ? deck[(index + 2) % deck.length] : null;

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const diceSpin = useSharedValue(0);
  const segX = useSharedValue(0);

  useEffect(() => {
    if (!segWidth) return;
    segX.value = withSpring(mode === 'solo' ? 0 : (segWidth - 8) / 2, spring);
  }, [mode, segWidth, segX]);

  useEffect(() => {
    tx.value = 0;
    ty.value = 0;
  }, [index, openOnly, mode, tx, ty]);

  useEffect(() => {
    const timersRef = shuffleTimers;
    return () => {
      for (const t of timersRef.current) clearTimeout(t);
    };
  }, []);

  // Simulated real-time Squad votes (Maya at 1.1s, Jay at 1.9s) per card
  useEffect(() => {
    if (mode !== 'squad' || !spot) return;
    const t0 = setTimeout(() => {
      setMayaYes(false);
      setJayYes(false);
      setYouYes(false);
    }, 0);
    const t1 = setTimeout(() => {
      setMayaYes(true);
      lightImpact();
    }, 1050);
    const t2 = setTimeout(() => {
      setJayYes(true);
      lightImpact();
    }, 1850);
    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [mode, spot]);

  const squadMembers: SquadMemberVote[] = useMemo(
    () => [
      { id: 'you', name: 'You', initial: 'A', tint: '#3B78B8', votedYes: youYes },
      { id: 'maya', name: 'Maya', initial: 'M', tint: '#7A6BB8', votedYes: mayaYes },
      { id: 'jay', name: 'Jay', initial: 'J', tint: '#5EB89B', votedYes: jayYes },
    ],
    [youYes, mayaYes, jayYes],
  );

  const switchMode = (next: DecideMode) => {
    if (next === mode) return;
    lightImpact();
    setMode(next);
    setMatchedSpot(null);
    if (next === 'squad') {
      setSquadState({ memberCount: 3, memberNames: ['You', 'Maya', 'Jay'], matchedSpotId: null });
    } else {
      setSquadState(null);
    }
  };

  const advance = useCallback(
    (save: boolean, targetId?: string) => {
      if (save && targetId) {
        toggleShortlist(targetId, true);
        if (mode === 'squad' && spot && spot.id === targetId) {
          setYouYes(true);
          // Match when everyone swipes yes (or fast-complete friend votes on right swipe).
          setMayaYes(true);
          setJayYes(true);
          setMatchedSpot(spot);
          setSquadState({
            memberCount: 3,
            memberNames: ['You', 'Maya', 'Jay'],
            matchedSpotId: spot.id,
          });
          setBannerMode('squad');
          mediumImpact();
          return;
        }
      }
      setIndex((i) => (deck.length > 0 ? (i + 1) % deck.length : 0));
    },
    [deck.length, mode, setBannerMode, setSquadState, spot, toggleShortlist],
  );

  const swipeOut = useCallback(
    (dir: 1 | -1) => {
      if (!spot) return;
      const targetId = spot.id;
      if (dir > 0) mediumImpact();
      else lightImpact();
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

  /** Rapid 3-tick dice shuffle with staggered medium haptics before landing on an open spot. */
  const shuffle = useCallback(() => {
    if (deck.length <= 1) return;
    for (const t of shuffleTimers.current) clearTimeout(t);
    shuffleTimers.current = [];

    diceSpin.value = withSequence(
      withTiming(360, { duration: 360 }),
      withTiming(0, { duration: 0 }),
    );

    const ticks = [0, 115, 230];
    ticks.forEach((delay) => {
      const id = setTimeout(() => {
        mediumImpact();
        setIndex((i) => (i + 1 + Math.floor(Math.random() * (deck.length - 1))) % deck.length);
      }, delay);
      shuffleTimers.current.push(id);
    });
  }, [deck.length, diceSpin]);

  const openDetail = useCallback(() => {
    if (!spot) return;
    lightImpact();
    router.push(`/spot/${spot.id}`);
  }, [spot]);

  const spotId = spot?.id;
  const cardGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .activeOffsetX([-10, 10])
      .onUpdate((e) => {
        tx.value = e.translationX;
        ty.value = e.translationY * 0.25;
      })
      .onEnd((e) => {
        if (Math.abs(e.translationX) > 105 || Math.abs(e.velocityX) > 750) {
          const dir = e.translationX >= 0 ? 1 : -1;
          tx.value = withSpring(
            dir * (W + 120),
            { ...spring, velocity: e.velocityX, overshootClamping: true },
            (finished) => {
              if (finished) scheduleOnRN(advance, dir > 0, spotId);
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

    return Gesture.Race(pan, tap);
  }, [W, advance, openDetail, spotId, tx, ty]);

  const cardAnimStyle = useAnimatedStyle(() => {
    const rotate = interpolate(tx.value, [-W * 0.6, W * 0.6], [-12, 12], Extrapolation.CLAMP);
    return {
      transform: [{ translateX: tx.value }, { translateY: ty.value }, { rotate: `${rotate}deg` }],
    };
  });

  const midCardStyle = useAnimatedStyle(() => {
    const progress = interpolate(Math.abs(tx.value), [0, W * 0.45], [0, 1], Extrapolation.CLAMP);
    return {
      transform: [{ scale: 0.93 + 0.07 * progress }, { translateY: -8 * (1 - progress) }],
      opacity: 0.72 + 0.28 * progress,
    };
  });

  const diceStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${diceSpin.value}deg` }],
  }));

  const segIndicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: segX.value }],
  }));

  const headerTop = insets.top + layout.headerTopGap;
  const cardWidth = deckSize.width > 0 ? deckSize.width : Math.min(W - space.md * 2, layout.maxContentWidth);
  const cardHeight = deckSize.height > 0 ? Math.min(480, Math.max(240, deckSize.height - 20)) : 360;

  const handleGoTogether = (picked: Spot) => {
    setMatchedSpot(null);
    setActiveRoute(picked.id);
    setBannerMode('squad');
    requestFocus(picked.id);
    router.navigate('/');
  };

  const handleKeepSwiping = () => {
    setMatchedSpot(null);
    setIndex((i) => (deck.length > 0 ? (i + 1) % deck.length : 0));
  };

  return (
    <ScreenBackground>
      <View style={[styles.root, { paddingTop: headerTop, paddingBottom: tabClearance }]}>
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

          {/* Solo | Squad glass segmented control */}
          <GlassSurface radius={radii.pill} style={styles.segmented}>
            <View
              style={styles.segmentedInner}
              onLayout={(e) => setSegWidth(e.nativeEvent.layout.width)}
            >
              {segWidth > 0 && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.segIndicator,
                    { width: (segWidth - 8) / 2 },
                    segIndicatorStyle,
                  ]}
                >
                  <GlassSurface variant="accent" radius={radii.pill} style={StyleSheet.absoluteFill} />
                </Animated.View>
              )}
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === 'solo' }}
                style={styles.segTab}
                onPress={() => switchMode('solo')}
              >
                <Text style={[styles.segLabel, mode === 'solo' && styles.segLabelActive]}>Solo</Text>
              </Pressable>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === 'squad' }}
                style={styles.segTab}
                onPress={() => switchMode('squad')}
              >
                <Text style={[styles.segLabel, mode === 'squad' && styles.segLabelActive]}>
                  Squad
                </Text>
              </Pressable>
            </View>
          </GlassSurface>

          {mode === 'squad' && <SquadRoomBar members={squadMembers} spotName={spot?.name} />}

          {!spot ? (
            <View style={styles.emptyWrap}>
              <GlassSurface radius={radii.lg} style={styles.emptyCard}>
                <Ionicons name="moon-outline" size={28} color={colors.accent} />
                <Text style={styles.emptyTitle}>Nothing open right now</Text>
                <Text style={styles.emptyBody}>
                  Switch to all saved spots to browse every place in {city}.
                </Text>
                <GlassButton
                  variant="accent"
                  label="Show all spots"
                  height={48}
                  onPress={() => setOpenOnly(false)}
                  style={{ marginTop: space.md }}
                />
              </GlassSurface>
            </View>
          ) : (
            <>
              <View
                style={styles.deckArea}
                onLayout={(e) => {
                  const { width: dw, height: dh } = e.nativeEvent.layout;
                  if (Math.abs(dw - deckSize.width) > 2 || Math.abs(dh - deckSize.height) > 2) {
                    setDeckSize({ width: dw, height: dh });
                  }
                }}
              >
                <View style={[styles.stack, { width: cardWidth, height: cardHeight }]}>
                  {backSpot && (
                    <View
                      pointerEvents="none"
                      style={[
                        StyleSheet.absoluteFill,
                        styles.backCard,
                        { transform: [{ scale: 0.89 }, { translateY: -16 }] },
                      ]}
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
                        colors={['rgba(7,11,18,0)', 'rgba(7,11,18,0.45)', 'rgba(7,11,18,0.92)']}
                        locations={[0.35, 0.68, 1]}
                        style={StyleSheet.absoluteFill}
                      />
                      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cardBorder]} />

                      {/* Anti-hype score badge */}
                      <GlassSurface variant="elevated" radius={radii.pill} style={styles.scoreBadge}>
                        <Ionicons name="shield-checkmark" size={13} color={colors.accent} />
                        <Text style={[styles.scoreBadgeText, type.tabular]}>
                          {spot.realScore ?? Math.round(spot.rating * 20)}% Worth It
                        </Text>
                      </GlassSurface>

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
                        <GlassSurface variant="elevated" radius={radii.pill} style={styles.sourcePill}>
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
                    size={52}
                    variant="elevated"
                    haptic="none"
                    accessibilityLabel="Skip spot"
                    onPress={() => swipeOut(-1)}
                    icon={<Ionicons name="close" size={22} color={colors.textPrimary} />}
                  />
                  <GlassButton
                    size={60}
                    variant="accent"
                    glow
                    haptic="none"
                    accessibilityLabel="Shuffle open spots"
                    onPress={shuffle}
                    icon={
                      <Animated.View style={diceStyle}>
                        <Ionicons name="dice-outline" size={25} color={colors.textPrimary} />
                      </Animated.View>
                    }
                  />
                  <GlassButton
                    size={52}
                    variant={shortlist.includes(spot.id) ? 'accent' : 'elevated'}
                    haptic="none"
                    accessibilityLabel="Shortlist spot"
                    onPress={() => swipeOut(1)}
                    icon={<Ionicons name="checkmark" size={22} color={colors.textPrimary} />}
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

      <SquadMatchOverlay
        visible={Boolean(matchedSpot)}
        spot={matchedSpot}
        members={squadMembers}
        onGoTogether={handleGoTogether}
        onKeepSwiping={handleKeepSwiping}
      />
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
  segmented: {
    marginTop: 10,
    height: 38,
    padding: 3,
  },
  segmentedInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  segIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  segTab: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segLabel: {
    color: colors.textSecondary,
    ...type.subhead,
    fontWeight: '600',
  },
  segLabelActive: {
    color: colors.textPrimary,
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
    paddingTop: 14,
  },
  stack: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  backCard: {
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceRaised,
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
    backgroundColor: 'rgba(7,11,18,0.45)',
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
  scoreBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    height: 28,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  scoreBadgeText: {
    color: colors.textPrimary,
    ...type.caption,
    fontWeight: '600',
  },
  cardOverlay: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    gap: 4,
  },
  cardTitle: {
    color: colors.textPrimary,
    ...type.title,
  },
  cardMeta: {
    color: colors.textSecondary,
    ...type.subhead,
  },
  sourcePill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    height: 32,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
    gap: 6,
    paddingTop: 12,
    paddingBottom: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  counter: {
    color: colors.textTertiary,
    ...type.caption,
  },
});
