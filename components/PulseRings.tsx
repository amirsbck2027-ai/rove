import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors } from '../theme/tokens';

interface PulseRingsProps {
  size: number;
  color?: string;
  count?: number;
  period?: number;
  style?: StyleProp<ViewStyle>;
}

function Ring({ size, color, delay, period }: { size: number; color: string; delay: number; period: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: period, easing: Easing.out(Easing.quad) }), -1, false),
    );
  }, [delay, period, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.7 * (1 - t.value),
    transform: [{ scale: 0.25 + 0.75 * t.value }],
  }));
  return (
    <Animated.View
      style={[
        styles.ring,
        { width: size, height: size, borderRadius: size / 2, borderColor: color, backgroundColor: 'rgba(124,196,255,0.06)' },
        style,
      ]}
    />
  );
}

/** Concentric radar rings (UI-thread animated). Centered in its box. */
export function PulseRings({ size, color = colors.accent, count = 3, period = 2600, style }: PulseRingsProps) {
  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, styles.box, style]}>
      {Array.from({ length: count }, (_, i) => (
        <Ring key={i} size={size} color={color} delay={(i * period) / count} period={period} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1.5 },
});
