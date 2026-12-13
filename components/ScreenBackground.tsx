import { LinearGradient } from 'expo-linear-gradient';
import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, layout, space, type } from '../theme/tokens';

/** Obsidian canvas with a quiet cool gradient wash at the top edge. */
export function ScreenBackground({ children }: { children: ReactNode }) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={['#0D1524', colors.canvas, colors.canvas]}
        locations={[0, 0.28, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

interface ScreenHeaderProps {
  title: string;
  right?: ReactNode;
  /** Apply top safe-area inset + header gap automatically (disable inside padded ScrollViews). */
  insetTop?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Standard tab header: clean iOS large-title scale, zero clutter, safe-area aware. */
export function ScreenHeader({ title, right, insetTop = false, style }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.header,
        insetTop && { paddingTop: insets.top + layout.headerTopGap },
        style,
      ]}
    >
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    minHeight: 40,
  },
  title: {
    color: colors.textPrimary,
    ...type.largeTitle,
    flexShrink: 1,
  },
  right: { flexShrink: 0 },
});
