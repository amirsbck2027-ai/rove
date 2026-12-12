import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, glass, layout, space, spring, TAB_BAR_HEIGHT } from '../theme/tokens';
import { GlassButton, GlassSurface } from './GlassSurface';

const TABS: { name: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { name: 'index', label: 'Map', icon: 'map' },
  { name: 'decide', label: 'Decide', icon: 'shuffle' },
  { name: 'lists', label: 'Lists', icon: 'bookmark' },
  { name: 'profile', label: 'Profile', icon: 'person' },
];

const GAP = 12;
const INDICATOR_INSET = 6;

function tabBarBottom(insetBottom: number) {
  return insetBottom > 0 ? Math.max(insetBottom - 4, space.md) : space.md;
}

/** Distance from screen bottom to the top edge of the floating tab bar. */
export function useTabBarOffset() {
  const insets = useSafeAreaInsets();
  return tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT;
}

/** Safe bottom padding for scroll/flex layouts so content clears the tab bar cleanly. */
export function useTabBarClearance(extra: number = space.md) {
  return useTabBarOffset() + extra;
}

type FloatingTabBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  navigateToTab?: (routeKey: string) => void;
};

/**
 * Floating Liquid Glass pill tab bar with a spring-driven active indicator
 * plus a detached circular "+" button that opens the quick-import sheet.
 */
export function FloatingTabBar({ state, navigateToTab }: FloatingTabBarProps) {
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const tabW = barWidth / TABS.length;
  const x = useSharedValue(0);
  const ready = useSharedValue(false);

  useEffect(() => {
    if (!tabW) return;
    const target = state.index * tabW;
    if (!ready.value) {
      x.value = target;
      ready.value = true;
    } else {
      x.value = withSpring(target, spring);
    }
  }, [state.index, tabW, x, ready]);

  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      pointerEvents="box-none"
      style={[styles.outer, { bottom: tabBarBottom(insets.bottom) }]}
    >
      <View pointerEvents="box-none" style={styles.inner}>
        <GlassSurface radius={TAB_BAR_HEIGHT / 2} style={styles.bar}>
          <View style={styles.tabs} onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
            {tabW > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.indicator,
                  { width: tabW - INDICATOR_INSET * 2, left: INDICATOR_INSET },
                  indicator,
                ]}
              >
                <GlassSurface
                  variant="ice"
                  radius={(TAB_BAR_HEIGHT - 12) / 2}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            )}
            {TABS.map((tab, i) => {
              const focused = state.index === i;
              const route = state.routes.find((r) => r.name === tab.name);
              const iconName =
                focused || tab.icon === 'shuffle'
                  ? tab.icon
                  : (`${tab.icon}-outline` as keyof typeof Ionicons.glyphMap);
              return (
                <Pressable
                  key={tab.name}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={tab.label}
                  style={styles.tab}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    if (!route || focused) return;
                    if (navigateToTab) {
                      navigateToTab(route.key);
                    } else {
                      router.navigate((route.name === 'index' ? '/' : '/' + route.name) as never);
                    }
                  }}
                >
                  <Ionicons
                    name={iconName}
                    size={21}
                    color={focused ? colors.accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.label,
                      { color: focused ? colors.accent : colors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </GlassSurface>

        <GlassButton
          size={TAB_BAR_HEIGHT}
          glow={false}
          accessibilityLabel="Import spot"
          style={styles.addBtn}
          onPress={() => router.push('/import')}
          icon={<Ionicons name="add" size={28} color={colors.textPrimary} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bar: { flex: 1, height: TAB_BAR_HEIGHT },
  tabs: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  tab: { flex: 1, height: TAB_BAR_HEIGHT, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '600' },
  indicator: { position: 'absolute', top: INDICATOR_INSET, bottom: INDICATOR_INSET },
  addBtn: { marginLeft: GAP },
});

export { glass };
