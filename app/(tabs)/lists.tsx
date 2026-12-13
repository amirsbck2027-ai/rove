import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarClearance } from '../../components/FloatingTabBar';
import { GlassPill, GlassSurface } from '../../components/GlassSurface';
import { ScreenBackground, ScreenHeader } from '../../components/ScreenBackground';
import { selectCollectionCover, useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, type } from '../../theme/tokens';
import { lightImpact } from '../../utils/haptics';

export default function ListsScreen() {
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance(space.md);
  const { width } = useWindowDimensions();

  const collections = useRoveStore((s) => s.collections);
  const spots = useRoveStore((s) => s.spots);
  const islandAlerts = useRoveStore((s) => s.prefs.islandAlerts);
  const setFilter = useRoveStore((s) => s.setCollectionFilter);

  const [sharedOnly, setSharedOnly] = useState(false);

  const visible = useMemo(
    () => (sharedOnly ? collections.filter((c) => c.friends > 0) : collections),
    [collections, sharedOnly],
  );

  const contentW = Math.min(width, layout.maxContentWidth) - layout.screenX * 2;
  const cardW = Math.floor((contentW - space.md) / 2);

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + layout.headerTopGap + (islandAlerts ? 56 : 0),
            paddingBottom: tabClearance,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <ScreenHeader
            title="Lists"
            right={
              <GlassPill
                label="Shared"
                active={sharedOnly}
                height={38}
                icon={
                  <Ionicons
                    name="people-outline"
                    size={16}
                    color={colors.textPrimary}
                  />
                }
                onPress={() => setSharedOnly((v) => !v)}
              />
            }
          />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Paste TikTok or IG link to save a spot"
            onPress={() => {
              lightImpact();
              router.push('/import');
            }}
            style={styles.importPressable}
          >
            <GlassSurface radius={radii.pill} style={styles.importBar}>
              <Ionicons name="link-outline" size={18} color={colors.textSecondary} />
              <Text style={styles.importPlaceholder} numberOfLines={1}>
                Paste TikTok or IG link to save a spot
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </GlassSurface>
          </Pressable>

          <View style={styles.grid}>
            {visible.map((c, i) => {
              const count = spots.filter((s) => s.collections.includes(c.id)).length;
              const cover =
                selectCollectionCover(c, spots) || spots[i % Math.max(spots.length, 1)]?.photo || '';

              return (
                <Pressable
                  key={c.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${c.name}, ${count} spots`}
                  style={[styles.card, { width: cardW }]}
                  onPress={() => {
                    lightImpact();
                    setFilter(c.id);
                    router.push(`/list/${c.id}`);
                  }}
                >
                  {cover ? (
                    <Image
                      source={{ uri: cover }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      transition={200}
                      cachePolicy="memory-disk"
                    />
                  ) : null}
                  <LinearGradient
                    colors={['rgba(7,11,18,0.04)', 'rgba(7,11,18,0.52)']}
                    style={StyleSheet.absoluteFill}
                  />
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cardBorder]} />

                  {c.friends > 0 && (
                    <GlassSurface variant="elevated" radius={radii.pill} style={styles.sharedBadge}>
                      <Ionicons name="people" size={13} color={colors.textPrimary} />
                    </GlassSurface>
                  )}

                  <GlassSurface variant="elevated" radius={radii.md} style={styles.cardLabel}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Text style={[styles.cardMeta, type.tabular]} numberOfLines={1}>
                      {count} {count === 1 ? 'spot' : 'spots'}
                      {c.friends > 0 ? `  \u2022  ${c.friends} ${c.friends === 1 ? 'friend' : 'friends'}` : ''}
                    </Text>
                  </GlassSurface>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: layout.screenX,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
  },
  importPressable: {
    marginTop: space.md,
  },
  importBar: {
    height: 52,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
  },
  importPlaceholder: {
    flex: 1,
    color: colors.textSecondary,
    ...type.subhead,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.md,
    marginTop: space.md,
  },
  card: {
    aspectRatio: 0.78,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    justifyContent: 'flex-end',
    padding: space.sm,
  },
  cardBorder: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.border,
  },
  sharedBadge: {
    position: 'absolute',
    top: space.sm + 2,
    right: space.sm + 2,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardLabel: {
    paddingHorizontal: space.sm + 4,
    paddingVertical: space.sm + 2,
  },
  cardTitle: {
    color: colors.textPrimary,
    ...type.callout,
    fontWeight: '600',
  },
  cardMeta: {
    color: colors.textSecondary,
    ...type.caption,
    marginTop: 2,
  },
});
