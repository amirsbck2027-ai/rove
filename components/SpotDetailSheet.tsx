import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Linking, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { useRoveStore } from '../store/useRoveStore';
import { colors, glass, layout, radii, space, type } from '../theme/tokens';
import type { MapsApp, Spot, SpotVote } from '../types';
import { lightImpact, mediumImpact } from '../utils/haptics';
import {
  CATEGORY_LABEL,
  SOURCE_LABEL,
  distanceMeters,
  openStatus,
  priceLabel,
  resolveAnchor,
  walkMinutes,
} from '../utils/spots';
import { BottomSheet } from './BottomSheet';
import { GlassButton, GlassSurface } from './GlassSurface';

const SOURCE_ICON = {
  tiktok: 'logo-tiktok',
  instagram: 'logo-instagram',
  maps: 'map-outline',
} as const;

const AVATAR_TINTS = ['#5E8FB8', '#B8845E', '#7A6BB8', '#5EB89B'];

async function openExternalDirections(spot: Spot, app: MapsApp) {
  const { latitude, longitude } = spot;
  const urls =
    app === 'apple'
      ? [
          `maps://?daddr=${latitude},${longitude}&dirflg=w`,
          `https://maps.apple.com/?daddr=${latitude},${longitude}&dirflg=w`,
        ]
      : [
          `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`,
        ];

  for (const url of urls) {
    try {
      await Linking.openURL(url);
      return;
    } catch {
      // Fall through to browser URL.
    }
  }
}

export function SpotDetailSheet({ spotId, onClose }: { spotId: string; onClose: () => void }) {
  const spot = useRoveStore((s) => s.spots.find((x) => x.id === spotId));
  const userLocation = useRoveStore((s) => s.userLocation);
  const city = useRoveStore((s) => s.city);
  const mapsApp = useRoveStore((s) => s.prefs.mapsApp);
  const voteSpot = useRoveStore((s) => s.voteSpot);
  const setActiveRoute = useRoveStore((s) => s.setActiveRoute);

  if (!spot) {
    return (
      <BottomSheet onClose={onClose}>
        {(close) => (
          <View style={{ padding: space.lg, gap: space.md }}>
            <Text style={styles.title}>Spot not found</Text>
            <GlassButton label="Close" onPress={() => close()} />
          </View>
        )}
      </BottomSheet>
    );
  }

  const anchor = resolveAnchor(userLocation, city);
  const meters = distanceMeters(anchor.coord, spot);
  const status = openStatus(spot);

  const baseScore = spot.realScore ?? Math.round(spot.rating * 20);
  const displayScore =
    spot.userVote === 'worth-it'
      ? Math.min(99, baseScore + 2)
      : spot.userVote === 'overhyped'
        ? Math.max(50, baseScore - 4)
        : baseScore;

  const waitText =
    spot.waitStatus === 'no-wait' || (spot.liveWait ?? 0) === 0
      ? 'No wait'
      : `${spot.liveWait ?? 10}m wait`;
  const waitColor = spot.waitStatus === 'no-wait' || (spot.liveWait ?? 0) === 0 ? colors.success : colors.wait;

  const handleVote = (next: SpotVote) => {
    lightImpact();
    voteSpot(spot.id, spot.userVote === next ? null : next);
  };

  const handleDirections = () => {
    mediumImpact();
    setActiveRoute(spot.id);
    void openExternalDirections(spot, mapsApp);
  };

  const handleShare = () => {
    lightImpact();
    void Share.share({
      message: `${spot.name} — ${spot.cuisine} (${displayScore}% Worth the Hype). ${spot.note}\nhttps://maps.apple.com/?ll=${spot.latitude},${spot.longitude}&q=${encodeURIComponent(spot.name)}`,
    }).catch(() => undefined);
  };

  return (
    <BottomSheet onClose={onClose}>
      {(close) => (
        <View style={styles.body}>
          <View style={styles.photoWrap}>
            <Image
              source={{ uri: spot.photo }}
              style={styles.photo}
              contentFit="cover"
              transition={220}
              cachePolicy="memory-disk"
            />
            <GlassSurface variant="elevated" radius={radii.pill} style={styles.openBadge}>
              <View style={[styles.dot, { backgroundColor: status.open ? colors.success : colors.danger }]} />
              <Text style={styles.badgeText}>{status.badge}</Text>
            </GlassSurface>
            <View style={styles.closeWrap}>
              <GlassButton
                size={36}
                variant="elevated"
                accessibilityLabel="Close"
                onPress={() => close()}
                icon={<Ionicons name="close" size={18} color={colors.textPrimary} />}
              />
            </View>
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {spot.name}
          </Text>
          <Text style={[styles.meta, type.tabular]} numberOfLines={1}>
            {spot.cuisine}
            {'  \u2022  '}
            {priceLabel(spot.price)}
            {'  \u2022  '}
            {walkMinutes(meters)} min walk
          </Text>

          {/* Anti-Hype Reality Check & Live Wait */}
          <View style={styles.hypeRow}>
            <GlassSurface variant="accent" radius={radii.pill} style={styles.hypePill}>
              <Ionicons name="shield-checkmark" size={15} color={colors.accent} />
              <Text style={[styles.hypeText, type.tabular]}>{displayScore}% Worth the Hype</Text>
            </GlassSurface>
            <GlassSurface variant="default" radius={radii.pill} style={styles.waitPill}>
              <View style={[styles.dot, { backgroundColor: waitColor }]} />
              <Text style={[styles.waitText, type.tabular]}>{waitText}</Text>
            </GlassSurface>
          </View>

          {/* Saved-from note card */}
          <GlassSurface radius={radii.md} style={styles.noteCard}>
            <View style={styles.noteHeader}>
              <Ionicons name={SOURCE_ICON[spot.source]} size={15} color={colors.textSecondary} />
              <Text style={styles.noteOverline}>SAVED FROM {SOURCE_LABEL[spot.source].toUpperCase()}</Text>
            </View>
            <Text style={styles.noteBody}>
              {spot.note || spot.insiderTip || `A ${CATEGORY_LABEL[spot.category].toLowerCase()} spot you saved.`}
            </Text>
          </GlassSurface>

          {/* Also saved by */}
          {spot.savedBy.length > 0 && (
            <GlassSurface radius={radii.md} style={styles.alsoRow}>
              <Text style={styles.alsoLabel}>Also saved by</Text>
              <View style={styles.alsoRight}>
                <View style={styles.avatars}>
                  {spot.savedBy.slice(0, 2).map((n, i) => (
                    <View
                      key={n}
                      style={[
                        styles.avatar,
                        { backgroundColor: AVATAR_TINTS[i % AVATAR_TINTS.length], marginLeft: i === 0 ? 0 : -8 },
                      ]}
                    >
                      <Text style={styles.avatarText}>{n[0]}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.alsoNames} numberOfLines={1}>
                  {spot.savedBy[0]}
                  {spot.savedBy.length > 1
                    ? ` & ${spot.savedBy.length - 1} other${spot.savedBy.length > 2 ? 's' : ''}`
                    : ''}
                </Text>
              </View>
            </GlassSurface>
          )}

          {/* 1-tap Been Here? Anti-Hype vote */}
          <GlassSurface radius={radii.md} style={styles.voteRow}>
            <Text style={styles.voteLabel}>Been Here?</Text>
            <View style={styles.voteButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: spot.userVote === 'worth-it' }}
                onPress={() => handleVote('worth-it')}
              >
                <GlassSurface
                  variant={spot.userVote === 'worth-it' ? 'accent' : 'elevated'}
                  radius={radii.pill}
                  style={styles.votePill}
                >
                  <Ionicons
                    name="thumbs-up-outline"
                    size={14}
                    color={spot.userVote === 'worth-it' ? colors.success : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.votePillText,
                      spot.userVote === 'worth-it' && styles.votePillTextActive,
                    ]}
                  >
                    Worth It
                  </Text>
                </GlassSurface>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: spot.userVote === 'overhyped' }}
                onPress={() => handleVote('overhyped')}
              >
                <GlassSurface
                  variant={spot.userVote === 'overhyped' ? 'accent' : 'elevated'}
                  radius={radii.pill}
                  style={styles.votePill}
                >
                  <Ionicons
                    name="thumbs-down-outline"
                    size={14}
                    color={spot.userVote === 'overhyped' ? colors.wait : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.votePillText,
                      spot.userVote === 'overhyped' && styles.votePillTextActive,
                    ]}
                  >
                    Overhyped
                  </Text>
                </GlassSurface>
              </Pressable>
            </View>
          </GlassSurface>

          {/* Primary Actions */}
          <View style={styles.actions}>
            <GlassButton
              variant="accent"
              glow
              label="Directions"
              height={50}
              style={{ flex: 1 }}
              icon={<Ionicons name="navigate" size={18} color={colors.textPrimary} />}
              onPress={handleDirections}
            />
            <GlassButton
              variant="elevated"
              label="Share"
              height={50}
              style={{ flex: 1 }}
              icon={<Ionicons name="share-outline" size={19} color={colors.textPrimary} />}
              onPress={handleShare}
            />
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.sheetX },
  closeWrap: { position: 'absolute', right: 10, top: 10, zIndex: 5 },
  photoWrap: {
    marginTop: 4,
    borderRadius: radii.md,
    overflow: 'hidden',
    height: 184,
    backgroundColor: colors.surface,
  },
  photo: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface },
  openBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 6,
  },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  badgeText: { color: colors.textPrimary, ...type.caption, fontWeight: '600' },
  title: { color: colors.textPrimary, ...type.title, marginTop: 14 },
  meta: { color: colors.textSecondary, ...type.subhead, marginTop: 4 },
  hypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  hypePill: {
    height: 32,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hypeText: { color: colors.textPrimary, ...type.caption, fontWeight: '600' },
  waitPill: {
    height: 32,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  waitText: { color: colors.textSecondary, ...type.caption, fontWeight: '600' },
  noteCard: { marginTop: 12, padding: 14 },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  noteOverline: { color: colors.textSecondary, ...type.overline },
  noteBody: { color: colors.textPrimary, ...type.body },
  alsoRow: {
    marginTop: 10,
    paddingHorizontal: 14,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  alsoLabel: { color: colors.textSecondary, ...type.subhead },
  alsoRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  avatars: { flexDirection: 'row' },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  avatarText: { color: colors.textPrimary, fontSize: 11, fontWeight: '700' },
  alsoNames: { color: colors.textPrimary, ...type.subhead, fontWeight: '500', flexShrink: 1 },
  voteRow: {
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  voteLabel: { color: colors.textSecondary, ...type.subhead, fontWeight: '500' },
  voteButtons: { flexDirection: 'row', gap: 8 },
  votePill: {
    height: 32,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  votePillText: { color: colors.textSecondary, ...type.caption, fontWeight: '600' },
  votePillTextActive: { color: colors.textPrimary },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});

export { glass };
