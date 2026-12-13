import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton, GlassSurface } from '../../components/GlassSurface';
import { ScreenBackground } from '../../components/ScreenBackground';
import { selectCollectionCover, useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, type } from '../../theme/tokens';
import { lightImpact } from '../../utils/haptics';
import { dismissModal } from '../../utils/nav';
import { openStatus } from '../../utils/spots';

export default function ListDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const collection = useRoveStore((s) => s.collections.find((x) => x.id === id));
  const allSpots = useRoveStore((s) => s.spots);
  const setFilter = useRoveStore((s) => s.setCollectionFilter);

  const spots = useMemo(
    () => allSpots.filter((x) => x.collections.includes(id ?? '')),
    [allSpots, id],
  );

  if (!collection) {
    return (
      <ScreenBackground>
        <View style={[styles.emptyWrap, { paddingTop: insets.top + space.md }]}>
          <GlassButton
            size={42}
            accessibilityLabel="Go back"
            onPress={dismissModal}
            icon={<Ionicons name="chevron-back" size={22} color={colors.textPrimary} />}
            style={{ alignSelf: 'flex-start' }}
          />
          <View style={styles.emptyCenter}>
            <Text style={styles.title}>List not found</Text>
            <GlassButton label="Back to Lists" height={48} onPress={dismissModal} style={{ marginTop: space.md }} />
          </View>
        </View>
      </ScreenBackground>
    );
  }

  const heroUri = selectCollectionCover(collection, allSpots);

  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: insets.top + space.sm,
            paddingBottom: Math.max(insets.bottom, space.lg) + space.md,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.heroWrap}>
            {heroUri ? (
              <Image
                source={{ uri: heroUri }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
            ) : null}
            <LinearGradient
              colors={['rgba(10,15,23,0.35)', 'rgba(10,15,23,0.1)', 'rgba(10,15,23,0.55)']}
              style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.heroBorder]} />
            <GlassButton
              size={42}
              variant="elevated"
              accessibilityLabel="Back"
              onPress={dismissModal}
              style={styles.backBtn}
              icon={<Ionicons name="chevron-back" size={22} color={colors.textPrimary} />}
            />
          </View>

          <Text style={styles.title}>{collection.name}</Text>
          <Text style={[styles.meta, type.tabular]}>
            {spots.length} {spots.length === 1 ? 'spot' : 'spots'}
            {collection.friends > 0
              ? `  \u2022  Shared with ${collection.friends} ${collection.friends === 1 ? 'friend' : 'friends'}`
              : ''}
          </Text>

          <GlassButton
            variant="accent"
            glow
            label="View on Map"
            height={52}
            icon={<Ionicons name="map-outline" size={20} color={colors.textPrimary} />}
            onPress={() => {
              setFilter(collection.id);
              router.replace('/');
            }}
            style={styles.mapBtn}
          />

          {spots.length > 0 ? (
            <GlassSurface radius={radii.lg} style={styles.listCard}>
              {spots.map((s, idx) => {
                const status = openStatus(s);
                return (
                  <React.Fragment key={s.id}>
                    {idx > 0 && <View style={styles.divider} />}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${s.name}, view details`}
                      style={styles.row}
                      onPress={() => {
                        lightImpact();
                        router.push(`/spot/${s.id}`);
                      }}
                    >
                      <Image
                        source={{ uri: s.photo }}
                        style={styles.thumb}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                      />
                      <View style={styles.rowBody}>
                        <Text style={styles.rowTitle} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <View style={styles.rowMetaRow}>
                          <View
                            style={[
                              styles.dot,
                              { backgroundColor: status.open ? colors.success : colors.danger },
                            ]}
                          />
                          <Text style={[styles.rowMeta, type.tabular]} numberOfLines={1}>
                            {s.cuisine}  {'\u2022'}  {s.realScore ?? Math.round(s.rating * 20)}% Worth It  {'\u2022'}  {'\u2605'} {s.rating.toFixed(1)}
                          </Text>
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
                    </Pressable>
                  </React.Fragment>
                );
              })}
            </GlassSurface>
          ) : (
            <GlassSurface radius={radii.lg} style={styles.emptyList}>
              <Text style={styles.rowMeta}>No spots saved to this list yet.</Text>
            </GlassSurface>
          )}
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
  emptyWrap: {
    flex: 1,
    paddingHorizontal: layout.screenX,
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWrap: {
    height: 224,
    borderRadius: radii.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    marginBottom: space.md,
  },
  heroBorder: {
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.border,
  },
  backBtn: {
    position: 'absolute',
    top: space.sm + 4,
    left: space.sm + 4,
  },
  title: {
    color: colors.textPrimary,
    ...type.largeTitle,
  },
  meta: {
    color: colors.textSecondary,
    ...type.subhead,
    marginTop: space.xs,
  },
  mapBtn: {
    marginTop: space.md,
    alignSelf: 'stretch',
  },
  listCard: {
    marginTop: space.lg,
    paddingHorizontal: space.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 4,
    paddingVertical: space.sm + 4,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairline,
    marginLeft: 68,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
  },
  rowBody: {
    flex: 1,
    gap: space.xs,
  },
  rowTitle: {
    color: colors.textPrimary,
    ...type.callout,
    fontWeight: '600',
  },
  rowMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  rowMeta: {
    color: colors.textSecondary,
    ...type.subhead,
  },
  emptyList: {
    marginTop: space.lg,
    padding: space.lg,
    alignItems: 'center',
  },
});
