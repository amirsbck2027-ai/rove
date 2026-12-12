import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import React from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useRoveStore } from '../store/useRoveStore';
import { colors, glass, radii, space } from '../theme/tokens';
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

export function SpotDetailSheet({ spotId, onClose }: { spotId: string; onClose: () => void }) {
  const spot = useRoveStore((s) => s.spots.find((x) => x.id === spotId));
  const userLocation = useRoveStore((s) => s.userLocation);
  const setActiveRoute = useRoveStore((s) => s.setActiveRoute);

  if (!spot) {
    return (
      <BottomSheet onClose={onClose}>
        {(close) => (
          <View style={{ padding: space.lg, gap: space.md }}>
            <Text style={styles.title}>Spot not found</Text>
            <GlassButton label="Close" onPress={close} />
          </View>
        )}
      </BottomSheet>
    );
  }

  const anchor = resolveAnchor(userLocation);
  const meters = distanceMeters(anchor.coord, spot);
  const status = openStatus(spot);

  const share = () =>
    Share.share({
      message: `${spot.name} \u2014 ${spot.cuisine}. ${spot.note}\nhttps://maps.apple.com/?ll=${spot.latitude},${spot.longitude}&q=${encodeURIComponent(spot.name)}`,
    }).catch(() => undefined);

  return (
    <BottomSheet onClose={onClose}>
      {(close) => (
        <View style={styles.body}>
          <View style={styles.closeWrap}>
            <GlassButton
              size={44}
              accessibilityLabel="Close"
              onPress={close}
              icon={<Ionicons name="close" size={22} color={colors.textPrimary} />}
            />
          </View>

          <View style={styles.photoWrap}>
            <Image source={{ uri: spot.photo }} style={styles.photo} contentFit="cover" transition={250} cachePolicy="memory-disk" />
            <GlassSurface radius={radii.pill} style={styles.badge}>
              <View style={[styles.dot, { backgroundColor: status.open ? colors.success : colors.danger }]} />
              <Text style={styles.badgeText}>{status.badge}</Text>
            </GlassSurface>
          </View>

          <Text style={styles.title}>{spot.name}</Text>
          <Text style={styles.meta}>
            {spot.cuisine}
            {'  \u2022  '}
            <Text style={styles.tabular}>{priceLabel(spot.price)}</Text>
            {'  \u2022  '}
            <Text style={styles.tabular}>{walkMinutes(meters)} min walk</Text>
          </Text>

          <GlassSurface radius={radii.md} style={styles.noteCard}>
            <View style={styles.noteHeader}>
              <Ionicons name={SOURCE_ICON[spot.source]} size={16} color={colors.textSecondary} />
              <Text style={styles.noteOverline}>SAVED FROM {SOURCE_LABEL[spot.source].toUpperCase()}</Text>
            </View>
            <Text style={styles.noteBody}>{spot.note || `A ${CATEGORY_LABEL[spot.category].toLowerCase()} spot you saved.`}</Text>
          </GlassSurface>

          {spot.savedBy.length > 0 && (
            <GlassSurface radius={radii.md} style={styles.alsoRow}>
              <Text style={styles.alsoLabel}>Also saved by</Text>
              <View style={styles.alsoRight}>
                <View style={styles.avatars}>
                  {spot.savedBy.slice(0, 2).map((n, i) => (
                    <View
                      key={n}
                      style={[styles.avatar, { backgroundColor: AVATAR_TINTS[i % 4], marginLeft: i === 0 ? 0 : -10 }]}
                    >
                      <Text style={styles.avatarText}>{n[0]}</Text>
                    </View>
                  ))}
                </View>
                <Text style={styles.alsoNames}>
                  {spot.savedBy[0]}
                  {spot.savedBy.length > 1 ? ` & ${spot.savedBy.length - 1} other${spot.savedBy.length > 2 ? 's' : ''}` : ''}
                </Text>
              </View>
            </GlassSurface>
          )}

          <View style={styles.actions}>
            <GlassButton
              variant="ice"
              label="Directions"
              style={{ flex: 1 }}
              icon={<Ionicons name="navigate" size={20} color={colors.textPrimary} />}
              onPress={() => {
                setActiveRoute(spot.id);
                close();
                setTimeout(() => router.navigate('/'), 120);
              }}
            />
            <GlassButton
              variant="dark"
              label="Share"
              style={{ flex: 1 }}
              icon={<Ionicons name="share-outline" size={22} color={colors.textPrimary} />}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                share();
              }}
            />
          </View>
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.lg },
  closeWrap: { position: 'absolute', right: space.lg, top: -space.xs, zIndex: 5 },
  photoWrap: { marginTop: 48, borderRadius: radii.md, overflow: 'hidden', height: 210 },
  photo: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface },
  badge: {
    position: 'absolute',
    top: 16,
    right: 16,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { color: colors.textPrimary, fontSize: 15, fontWeight: '500' },
  title: { color: colors.textPrimary, fontSize: 30, fontWeight: '700', marginTop: space.md },
  meta: { color: colors.textSecondary, fontSize: 17, marginTop: 4 },
  tabular: { fontVariant: ['tabular-nums'] },
  noteCard: { marginTop: space.md, padding: space.md },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  noteOverline: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', letterSpacing: 0.8 },
  noteBody: { color: colors.textPrimary, fontSize: 19, lineHeight: 26 },
  alsoRow: {
    marginTop: space.sm + 4,
    paddingHorizontal: space.md,
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  alsoLabel: { color: colors.textSecondary, fontSize: 17 },
  alsoRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatars: { flexDirection: 'row' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(19,27,38,0.9)',
  },
  avatarText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  alsoNames: { color: colors.textPrimary, fontSize: 17 },
  actions: { flexDirection: 'row', gap: space.sm + 4, marginTop: space.md },
});

export { glass };

