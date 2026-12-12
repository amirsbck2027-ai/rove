/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutated in UI worklets. */
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import React, { type ReactNode, useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, glass, layout, radii, sheetSpring, space, spring } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

interface BottomSheetProps {
  onClose: () => void;
  /** Floating card with margins (detail / paywall) vs bottom-docked (import). */
  floating?: boolean;
  /** Fill available safe-area height (paywall). */
  fullHeight?: boolean;
  /** Wrap content in a safe ScrollView so compact phones never clip (default true). */
  scrollable?: boolean;
  children: (close: (onDone?: () => void) => void) => ReactNode;
}

/**
 * Liquid Glass bottom sheet. Spring entrance and handle drag-to-dismiss
 * run on the UI thread; content scrolls cleanly on compact phone viewports.
 */
export function BottomSheet({
  onClose,
  floating = true,
  fullHeight = false,
  scrollable = true,
  children,
}: BottomSheetProps) {
  const { height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const translateY = useSharedValue(H);
  const startY = useSharedValue(0);
  const keyboard = useAnimatedKeyboard();
  useEffect(() => {
    translateY.value = withSpring(0, sheetSpring);
  }, [translateY]);

  const close = React.useCallback((onDone?: () => void) => {
    translateY.value = withSpring(H, { ...spring, overshootClamping: true }, (finished) => {
      if (finished) scheduleOnRN(() => {
        onClose();
        if (onDone) setTimeout(onDone, 0);
      });
    });
  }, [H, onClose, translateY]);

  const pan = Gesture.Pan()
    .minDistance(6)
    .onStart(() => {
      startY.value = translateY.value;
    })
    .onUpdate((e) => {
      const next = startY.value + e.translationY;
      translateY.value = next < 0 ? next / 6 : next;
    })
    .onEnd((e) => {
      if (e.translationY > 100 || e.velocityY > 850) {
        translateY.value = withSpring(
          H,
          { ...spring, overshootClamping: true, velocity: e.velocityY },
          (finished) => {
            if (finished) scheduleOnRN(() => {
              onClose();
            });
          },
        );
      } else {
        translateY.value = withSpring(0, sheetSpring);
      }
    });

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateY.value, [0, H * 0.6], [1, 0], 'clamp'),
  }));

  const margin = floating ? space.md : 0;
  const bottomMargin = floating ? Math.max(insets.bottom, space.md) : 0;
  const topLimit = insets.top + space.sm;
  const innerBottom = floating ? space.lg : Math.max(insets.bottom, space.md) + space.md;
  const baseMaxHeight = Math.max(240, H - topLimit - bottomMargin);

  // Keep bottom above the keyboard while capping height cleanly below the Dynamic Island.
  const sheetStyle = useAnimatedStyle(() => {
    const kb = keyboard.height.value;
    const lift = Math.max(0, kb - bottomMargin);
    const maxHeight = Math.max(220, H - topLimit - Math.max(bottomMargin, kb));
    return {
      maxHeight,
      transform: [{ translateY: translateY.value - lift }],
    };
  });

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Close"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            close();
          }}
        >
          <BlurView tint="systemChromeMaterialDark" intensity={28} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
        </Pressable>
      </Animated.View>

      <View
        pointerEvents="box-none"
        style={[styles.positioner, { left: margin, right: margin, bottom: bottomMargin }]}
      >
        <Animated.View
          style={[
            styles.sheet,
            { maxHeight: baseMaxHeight },
            fullHeight && { height: baseMaxHeight },
            sheetStyle,
          ]}
        >
          <GlassSurface
            radius={radii.xl}
            intensity={glass.sheetBlurIntensity}
            style={[
              styles.surface,
              fullHeight && styles.surfaceFull,
              !floating && styles.dockedSurface,
            ]}
          >
            <GestureDetector gesture={pan}>
              <View style={styles.grabberArea}>
                <View style={styles.grabber} />
              </View>
            </GestureDetector>

            {scrollable ? (
              <ScrollView
                style={fullHeight ? styles.scrollFull : styles.scroll}
                contentContainerStyle={[
                  { paddingBottom: innerBottom },
                  fullHeight && styles.scrollContentFull,
                ]}
                showsVerticalScrollIndicator={false}
                bounces={false}
                keyboardShouldPersistTaps="handled"
              >
                {children(close)}
              </ScrollView>
            ) : (
              <View style={[{ paddingBottom: innerBottom }, fullHeight && styles.scrollContentFull]}>
                {children(close)}
              </View>
            )}
          </GlassSurface>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  positioner: { position: 'absolute', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: layout.maxSheetWidth },
  surface: { overflow: 'hidden' },
  surfaceFull: { flex: 1 },
  dockedSurface: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  grabberArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: space.sm + 2,
    paddingBottom: space.sm + 2,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.32)',
  },
  scroll: { flexGrow: 0 },
  scrollFull: { flex: 1 },
  scrollContentFull: { flexGrow: 1 },
});

export { colors };
