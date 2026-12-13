import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CITY_REGIONS } from '../data/seed';
import { useRoveStore } from '../store/useRoveStore';
import { colors, radii, space, type } from '../theme/tokens';
import { GlassSurface } from './GlassSurface';

function distanceSquared(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const longitudeScale = Math.cos((a.latitude * Math.PI) / 180);
  const latitudeDistance = a.latitude - b.latitude;
  const longitudeDistance = (a.longitude - b.longitude) * longitudeScale;
  return latitudeDistance * latitudeDistance + longitudeDistance * longitudeDistance;
}

/** Compact, in-app stand-in for an ActivityKit Live Activity. */
export function ProximityBanner() {
  const insets = useSafeAreaInsets();
  const enabled = useRoveStore((state) => state.prefs.islandAlerts);
  const spots = useRoveStore((state) => state.spots);
  const city = useRoveStore((state) => state.city);
  const userLocation = useRoveStore((state) => state.userLocation);
  const activeFlowIds = useRoveStore((state) => state.activeFlowIds);
  const bannerMode = useRoveStore((state) => state.bannerMode);
  const squadState = useRoveStore((state) => state.squadState);

  if (!enabled) return null;

  const citySpots = spots.filter((spot) => spot.city === city);
  const origin = userLocation ?? CITY_REGIONS[city];
  const nearest = citySpots.reduce<typeof citySpots[number] | null>(
    (closest, spot) => !closest || distanceSquared(origin, spot) < distanceSquared(origin, closest) ? spot : closest,
    null,
  );
  const flowSpots = activeFlowIds
    .map((id) => spots.find((spot) => spot.id === id))
    .filter((spot): spot is (typeof spots)[number] => Boolean(spot));

  let icon: keyof typeof Ionicons.glyphMap = 'navigate-outline';
  let eyebrow = 'NEAR YOU';
  let message = nearest?.name ?? 'No saved spots nearby';
  const nearestWait = nearest
    ? nearest.waitStatus === 'no-wait' || (nearest.liveWait ?? 0) <= 0
      ? 'No wait'
      : `${nearest.liveWait} min wait`
    : 'Save a place to start';
  let detail = nearestWait;

  if (bannerMode === 'flow' && flowSpots.length > 0) {
    icon = 'footsteps-outline';
    eyebrow = "TONIGHT'S FLOW";
    message = `${flowSpots.length} stops · ${flowSpots[0].name}`;
    detail = flowSpots.map((spot) => spot.name).join('  →  ');
  } else if (bannerMode === 'squad' && squadState) {
    icon = squadState.matchedSpotId ? 'people' : 'people-outline';
    eyebrow = squadState.matchedSpotId ? 'SQUAD MATCH' : 'SQUAD';
    message = squadState.matchedSpotId
      ? spots.find((spot) => spot.id === squadState.matchedSpotId)?.name ?? 'You found a match'
      : `${squadState.memberCount} in the room`;
    detail = squadState.matchedSpotId ? 'Everyone swiped yes' : squadState.memberNames.join(' · ');
  }

  return (
    <View pointerEvents="none" style={[styles.position, { top: insets.top + space.xs }]}>
      <GlassSurface variant="elevated" radius={radii.pill} style={styles.pill}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={16} color={colors.accent} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.eyebrow}>{eyebrow}</Text>
          <Text numberOfLines={1} style={styles.message}>{message}</Text>
        </View>
        <Text numberOfLines={1} style={styles.detail}>{detail}</Text>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  position: {
    position: 'absolute',
    zIndex: 40,
    left: 0,
    right: 0,
    paddingHorizontal: space.lg,
    alignItems: 'center',
  },
  pill: {
    width: '100%',
    maxWidth: 420,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: space.sm,
    backgroundColor: 'rgba(124,196,255,0.12)',
  },
  copy: { flex: 1, minWidth: 92 },
  eyebrow: { color: colors.textTertiary, ...type.overline, fontSize: 9, lineHeight: 12 },
  message: { color: colors.textPrimary, ...type.caption, fontWeight: '600' },
  detail: { color: colors.textSecondary, ...type.caption, ...type.tabular, marginLeft: space.md, flexShrink: 1, maxWidth: '45%' },
});
