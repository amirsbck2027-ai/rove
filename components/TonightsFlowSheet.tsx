import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, glass, layout, radii, space, type } from '../theme/tokens';
import type { Spot } from '../types';
import { lightImpact, mediumImpact } from '../utils/haptics';
import { distanceMeters, formatHour, walkMinutes } from '../utils/spots';
import { GlassButton, GlassSurface } from './GlassSurface';

const STOP_SLOTS = [
  { time: '7:30 PM', role: 'Dinner' },
  { time: '9:45 PM', role: 'Drinks' },
  { time: '11:30 PM', role: 'Dessert' },
] as const;

/** Pick 3 complementary nearby saved spots (Dinner -> Drinks -> Dessert) for the active city. */
export function buildTonightsFlow(spots: Spot[], city: string): Spot[] {
  const byId = new Map(spots.map((s) => [s.id, s]));
  const preferredIds =
    city === 'Tokyo'
      ? ['koma-izakaya', 'nighthawk-bar', 'kream-gelato']
      : ['neon-pigeon', 'jigger-and-pony', 'tiong-bahru-bakery'];

  const picked: Spot[] = [];
  const used = new Set<string>();
  for (const id of preferredIds) {
    const found = byId.get(id);
    if (found && !used.has(found.id)) {
      picked.push(found);
      used.add(found.id);
    }
  }

  const cityPool = spots.filter((s) => s.city === city && !used.has(s.id));
  for (const s of cityPool) {
    if (picked.length >= 3) break;
    picked.push(s);
    used.add(s.id);
  }
  for (const s of spots) {
    if (picked.length >= 3) break;
    if (!used.has(s.id)) {
      picked.push(s);
      used.add(s.id);
    }
  }
  return picked.slice(0, 3);
}

export interface TonightsFlowSheetProps {
  stops: Spot[];
  onClose: () => void;
  onSelectStop?: (spot: Spot) => void;
  onStartRoute: (stops: Spot[]) => void;
  bottomOffset?: number;
}

/**
 * Translucent Liquid Glass 3-stop timeline overlay (Dinner -> Drinks -> Dessert)
 * anchored cleanly above the tab bar so numbered 1-2-3 pins stay visible on the 3D map.
 */
export function TonightsFlowSheet({
  stops,
  onClose,
  onSelectStop,
  onStartRoute,
  bottomOffset = space.md,
}: TonightsFlowSheetProps) {
  const legMinutes = useMemo(() => {
    return stops.map((stop, idx) => {
      if (idx === 0) return 0;
      const d = distanceMeters(stops[idx - 1], stop);
      return Math.min(25, Math.max(3, walkMinutes(d)));
    });
  }, [stops]);

  const totalWalk = legMinutes.reduce((acc, m) => acc + m, 0);

  return (
    <View pointerEvents="box-none" style={[styles.outer, { bottom: bottomOffset }]}>
      <GlassSurface variant="elevated" radius={radii.xl} intensity={glass.sheetBlurIntensity} style={styles.card}>
        <View style={styles.grabber} />

        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Tonight&apos;s Flow</Text>
            <Text style={[styles.subtitle, type.tabular]}>
              {stops.length} stops {'\u2022'} {totalWalk} min walk total
            </Text>
          </View>
          <GlassButton
            size={38}
            accessibilityLabel="Close Tonight's Flow"
            onPress={() => {
              lightImpact();
              onClose();
            }}
            icon={<Ionicons name="close" size={19} color={colors.textPrimary} />}
          />
        </View>

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {stops.map((spot, idx) => {
            const slot = STOP_SLOTS[idx] ?? { time: 'Late', role: 'Stop' };
            const leg = legMinutes[idx];
            const noWait = spot.waitStatus === 'no-wait' || (spot.liveWait ?? 0) === 0;
            const waitLabel =
              idx === 2
                ? `Open till ${formatHour(spot.closesAt)}`
                : noWait
                  ? 'No wait'
                  : `${spot.liveWait ?? 10}m wait`;
            const dotColor = idx === 2 || noWait ? colors.success : colors.wait;

            return (
              <Pressable
                key={spot.id}
                accessibilityRole="button"
                accessibilityLabel={`Stop ${idx + 1}, ${spot.name}`}
                onPress={() => {
                  lightImpact();
                  onSelectStop?.(spot);
                }}
                style={styles.stopRow}
              >
                <View style={styles.railCol}>
                  <View style={styles.stepBadge}>
                    <Text style={[styles.stepNumber, type.tabular]}>{idx + 1}</Text>
                  </View>
                  {idx < stops.length - 1 && <View style={styles.railLine} />}
                </View>

                <View style={styles.stopInfo}>
                  <View style={styles.timeRow}>
                    <Text style={[styles.timeText, type.tabular]}>{slot.time}</Text>
                    <Text style={styles.roleText}>{'\u2022'} {slot.role}</Text>
                  </View>
                  <Text style={styles.spotName} numberOfLines={1}>
                    {spot.name}
                  </Text>
                  <View style={styles.metaRow}>
                    {leg > 0 && (
                      <Text style={[styles.legText, type.tabular]}>
                        {leg} min walk {'\u2022'}
                      </Text>
                    )}
                    <View style={[styles.statusDot, { backgroundColor: dotColor }]} />
                    <Text style={[styles.waitText, type.tabular]} numberOfLines={1}>
                      {waitLabel}
                    </Text>
                  </View>
                </View>

                <Image
                  source={{ uri: spot.photo }}
                  style={styles.thumb}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </Pressable>
            );
          })}
        </ScrollView>

        <GlassButton
          variant="accent"
          glow
          label="Start Live Route"
          height={52}
          haptic="none"
          icon={<Ionicons name="navigate" size={18} color={colors.textPrimary} />}
          onPress={() => {
            mediumImpact();
            onStartRoute(stops);
          }}
          style={styles.cta}
        />
      </GlassSurface>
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
  card: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    paddingHorizontal: space.md + 4,
    paddingTop: space.sm + 2,
    paddingBottom: space.md + 2,
    overflow: 'hidden',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginBottom: space.sm + 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: space.sm + 4,
  },
  headerCopy: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: colors.textPrimary, ...type.headline },
  subtitle: { color: colors.textSecondary, ...type.caption },
  list: { maxHeight: 248 },
  listContent: { gap: space.xs },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.sm + 4,
    paddingVertical: space.xs + 2,
  },
  railCol: { alignItems: 'center', width: 26, paddingTop: 2 },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: glass.iceFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.iceBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: { color: colors.accent, fontSize: 12, fontWeight: '700' },
  railLine: {
    width: 1.5,
    height: 40,
    backgroundColor: 'rgba(124,196,255,0.34)',
    marginTop: 4,
  },
  stopInfo: { flex: 1, minWidth: 0, gap: 2 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timeText: { color: colors.accent, ...type.caption, fontWeight: '600' },
  roleText: { color: colors.textTertiary, ...type.caption },
  spotName: { color: colors.textPrimary, ...type.callout, fontWeight: '600' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  legText: { color: colors.textSecondary, ...type.caption },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  waitText: { color: colors.textSecondary, ...type.caption, flexShrink: 1 },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    marginTop: 4,
  },
  cta: { marginTop: space.md, alignSelf: 'stretch' },
});
