/* eslint-disable react-hooks/immutability -- Reanimated shared values are intentionally mutated in UI event handlers. */
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { colors, glass, pressScale, radii, shadows, space, spring, type } from '../theme/tokens';

export type GlassVariant = 'default' | 'ice' | 'dark';

interface GlassSurfaceProps {
  variant?: GlassVariant;
  radius?: number;
  intensity?: number;
  /** Adds a restrained ice-blue edge shadow (only applies to `ice` variant). */
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * iOS Liquid Glass container:
 * blur + translucent tint + subtle diagonal specular highlight + hairline border.
 */
export function GlassSurface({
  variant = 'default',
  radius = radii.lg,
  intensity = glass.blurIntensity,
  glow = false,
  style,
  children,
}: GlassSurfaceProps) {
  const ice = variant === 'ice';
  const dark = variant === 'dark';
  return (
    <View style={[{ borderRadius: radius }, glow && ice && shadows.ice, style]}>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
      >
        <BlurView tint={glass.blurTint} intensity={intensity} style={StyleSheet.absoluteFill} />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: ice ? glass.iceFill : dark ? glass.darkFill : glass.fill },
          ]}
        />
        <LinearGradient
          colors={[glass.highlightFrom, glass.highlightTo]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: radius,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: ice ? glass.iceBorder : glass.border,
          },
        ]}
      />
      {children}
    </View>
  );
}

interface GlassButtonProps {
  onPress?: () => void;
  variant?: GlassVariant;
  label?: string;
  icon?: ReactNode;
  /** Square/circle button when set (diameter). */
  size?: number;
  height?: number;
  radius?: number;
  glow?: boolean;
  haptic?: 'light' | 'medium' | 'none';
  labelStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children?: ReactNode;
  disabled?: boolean;
  accessibilityLabel?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Liquid Glass button with UI-thread spring press scale and subtle haptics. */
export function GlassButton({
  onPress,
  variant = 'default',
  label,
  icon,
  size,
  height = 56,
  radius,
  glow = false,
  haptic = 'light',
  labelStyle,
  style,
  contentStyle,
  children,
  disabled,
  accessibilityLabel,
}: GlassButtonProps) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const round = size != null;
  const r = radius ?? (round ? size / 2 : radii.pill);
  const ice = variant === 'ice';

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPressIn={() => {
        scale.value = withSpring(pressScale, spring);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, spring);
      }}
      onPress={() => {
        if (haptic === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        else if (haptic === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.();
      }}
      style={[anim, round && { width: size }, disabled && styles.disabled, style]}
    >
      <GlassSurface
        variant={variant}
        radius={r}
        glow={glow}
        style={[
          styles.center,
          round ? { width: size, height: size } : [{ height }, styles.row],
          contentStyle,
        ]}
      >
        {children ?? (
          <>
            {icon}
            {label ? (
              <Text
                style={[
                  styles.label,
                  icon ? styles.labelSpaced : null,
                  ice && styles.iceLabel,
                  labelStyle,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            ) : null}
          </>
        )}
      </GlassSurface>
    </AnimatedPressable>
  );
}

interface GlassPillProps {
  label: string;
  icon?: ReactNode;
  active?: boolean;
  onPress?: () => void;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/** Compact selectable pill used for filters and list chips. */
export function GlassPill({ label, icon, active, onPress, height = 40, style }: GlassPillProps) {
  return (
    <GlassButton
      variant={active ? 'ice' : 'default'}
      glow={false}
      height={height}
      onPress={onPress}
      contentStyle={styles.pillContent}
      style={[styles.pillWrap, style]}
    >
      <View style={styles.pillInner}>
        {icon}
        <Text
          style={[styles.pillLabel, icon ? styles.pillLabelSpaced : null, active && styles.iceLabel]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </GlassButton>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.45 },
  center: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', paddingHorizontal: space.lg },
  label: { color: colors.textPrimary, ...type.callout, fontWeight: '600', flexShrink: 1 },
  labelSpaced: { marginLeft: space.sm },
  iceLabel: { color: colors.textPrimary },
  pillWrap: { alignSelf: 'flex-start' },
  pillContent: { paddingHorizontal: space.md },
  pillInner: { flexDirection: 'row', alignItems: 'center' },
  pillLabel: { color: colors.textPrimary, ...type.subhead, fontWeight: '500', flexShrink: 1 },
  pillLabelSpaced: { marginLeft: space.sm },
});
