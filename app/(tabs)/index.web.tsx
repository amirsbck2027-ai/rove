/* eslint-disable react-hooks/set-state-in-effect -- Explicit focus requests synchronize selected spot state after modal imports. */
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarOffset } from '../../components/FloatingTabBar';
import { GlassButton, GlassPill, GlassSurface } from '../../components/GlassSurface';
import { CITY_REGIONS } from '../../data/seed';
import { useUserLocation } from '../../services/useUserLocation';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, type } from '../../theme/tokens';
import type { Category, Spot } from '../../types';
import {
  distanceMeters,
  formatDistance,
  isOpen,
  openStatus,
  resolveAnchor,
  walkMinutes,
} from '../../utils/spots';

interface Filters {
  open: boolean;
  saved: boolean;
  cats: Category[];
}
const NO_FILTERS: Filters = { open: false, saved: false, cats: [] };

const CATEGORY_ICON: Record<Category, keyof typeof Ionicons.glyphMap> = {
  food: 'restaurant',
  coffee: 'cafe',
  bar: 'wine',
};

/** Web fallback for react-native-maps with full filter, pin, route HUD, and search parity. */
export default function MapWebScreen() {
  useUserLocation();
  const insets = useSafeAreaInsets();
  const tabBarOffset = useTabBarOffset();

  const spots = useRoveStore((s) => s.spots);
  const collections = useRoveStore((s) => s.collections);
  const prefs = useRoveStore((s) => s.prefs);
  const city = useRoveStore((s) => s.city);
  const setCity = useRoveStore((s) => s.setCity);
  const loc = useRoveStore((s) => s.userLocation);
  const focusRequest = useRoveStore((s) => s.focusRequest);
  const activeRouteId = useRoveStore((s) => s.activeRouteId);
  const setActiveRoute = useRoveStore((s) => s.setActiveRoute);
  const collectionFilter = useRoveStore((s) => s.collectionFilter);
  const setCollectionFilter = useRoveStore((s) => s.setCollectionFilter);
  const setLocation = useRoveStore((s) => s.setUserLocation);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [scanning, setScanning] = useState(false);
  const handledNonce = useRef<number | null>(null);

  useEffect(() => {
    if (!focusRequest || handledNonce.current === focusRequest.nonce) return;
    handledNonce.current = focusRequest.nonce;
    const spot = spots.find((s) => s.id === focusRequest.spotId);
    if (!spot) return;
    if (spot.city in CITY_REGIONS) setCity(spot.city as keyof typeof CITY_REGIONS);
    setFilters(NO_FILTERS);
    setQuery('');
    setNearbyOnly(false);
    setCollectionFilter(null);
    setSelectedId(spot.id);
  }, [focusRequest, spots, setCity, setCollectionFilter]);

  const anchor = useMemo(() => resolveAnchor(null, city).coord, [city]);

  const filtered = useMemo(() => {
    const now = new Date();
    const q = query.trim().toLowerCase();
    return spots.filter((s) => {
      if (s.city !== city && s.id !== selectedId && s.id !== activeRouteId && !collectionFilter) return false;
      if (nearbyOnly && loc && distanceMeters(loc, s) > 2000) return false;
      if (collectionFilter && !s.collections.includes(collectionFilter)) return false;
      if (filters.open && !isOpen(s, now)) return false;
      if (filters.saved && s.visited) return false;
      if (filters.cats.length && !filters.cats.includes(s.category)) return false;
      if (q && !`${s.name} ${s.cuisine} ${s.note}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [spots, filters, query, collectionFilter, nearbyOnly, loc, city, selectedId, activeRouteId]);

  const routeSpot = spots.find((s) => s.id === activeRouteId) ?? null;
  const selected = routeSpot ?? filtered.find((s) => s.id === selectedId) ?? filtered[0] ?? null;

  const toggleCat = (c: Category) =>
    setFilters((f) => ({
      ...f,
      cats: f.cats.includes(c) ? f.cats.filter((x) => x !== c) : [...f.cats, c],
    }));

  const scan = async () => {
    setScanning(true);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        permission = await Location.requestForegroundPermissionsAsync();
      }
      if (permission.status !== 'granted') {
        Alert.alert('Location is off', 'Allow location access to find saved spots within 2 km.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      setNearbyOnly(true);
    } catch {
      Alert.alert('Could not get your location', 'Check browser location permissions and try again.');
    } finally {
      setScanning(false);
    }
  };

  const activeCollection = collections.find((c) => c.id === collectionFilter);
  const topBar = insets.top + space.sm;
  const routeDistance = routeSpot ? distanceMeters(anchor, routeSpot) : 0;

  // Map spot coordinates smoothly into the viewport canvas.
  const pinPosition = (s: Spot) => {
    const x = 50 + (s.longitude - anchor.longitude) * 2600;
    const y = 50 - (s.latitude - anchor.latitude) * 2600;
    return {
      left: `${Math.min(82, Math.max(14, x))}%` as const,
      top: `${Math.min(64, Math.max(28, y))}%` as const,
    };
  };

  return (
    <View style={styles.root}>
      <View style={styles.map}>
        <View style={styles.grid} />
        <View style={[styles.road, styles.roadA]} />
        <View style={[styles.road, styles.roadB]} />
        <View style={[styles.road, styles.roadC]} />

        {prefs.proximityRadar && <View pointerEvents="none" style={styles.radarRing} />}

        {routeSpot && (
          <View pointerEvents="none" style={styles.routeLine} />
        )}

        <View style={styles.you}>
          <View style={styles.youDot} />
        </View>

        <View style={styles.citySwitch}>
          {(['Singapore', 'Tokyo'] as const).map((option) => <GlassPill key={option} label={option} active={city === option} onPress={() => { setCity(option); setSelectedId(null); setCollectionFilter(null); }} />)}
        </View>

        {filtered.map((s) => {
          const isSelected = s.id === selected?.id;
          const pos = pinPosition(s);
          return (
            <Pressable
              key={s.id}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                if (activeRouteId && s.id !== activeRouteId) setActiveRoute(null);
                setSelectedId(s.id);
              }}
              style={[
                styles.pin,
                pos,
                isSelected && styles.pinActive,
              ]}
            >
              <Ionicons
                name={isSelected ? 'pin' : CATEGORY_ICON[s.category]}
                size={isSelected ? 18 : 15}
                color={colors.textPrimary}
              />
            </Pressable>
          );
        })}
      </View>

      <View pointerEvents="box-none" style={[styles.top, { top: topBar }]}>
        <View style={styles.topCenter}>
          <GlassSurface radius={radii.xl} style={styles.searchBar}>
            <Text style={styles.wordmark}>Rove</Text>
            <View style={styles.searchField}>
              <Ionicons name="search" size={18} color={colors.textSecondary} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search saved spots..."
                placeholderTextColor={colors.textSecondary}
                returnKeyType="search"
                autoCorrect={false}
                style={styles.input}
              />
              {query.length > 0 && (
                <Pressable hitSlop={10} onPress={() => setQuery('')} accessibilityLabel="Clear search">
                  <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
                </Pressable>
              )}
            </View>
            <Pressable
              hitSlop={10}
              accessibilityLabel="Profile"
              onPress={() => router.navigate('/profile')}
            >
              <Ionicons name="person-circle-outline" size={28} color={colors.textPrimary} />
            </Pressable>
          </GlassSurface>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.pillScroll}
            contentContainerStyle={styles.pills}
          >
            {activeCollection && (
              <GlassPill
                active
                label={activeCollection.name}
                icon={<Ionicons name="close" size={16} color={colors.textPrimary} />}
                onPress={() => setCollectionFilter(null)}
              />
            )}
            <GlassPill
              label="Open Now"
              active={filters.open}
              icon={<Ionicons name="time-outline" size={17} color={colors.textPrimary} />}
              onPress={() => setFilters((f) => ({ ...f, open: !f.open }))}
            />
            <GlassPill
              label="Food"
              active={filters.cats.includes('food')}
              icon={<Ionicons name="restaurant-outline" size={17} color={colors.textPrimary} />}
              onPress={() => toggleCat('food')}
            />
            <GlassPill
              label="Coffee"
              active={filters.cats.includes('coffee')}
              icon={<Ionicons name="cafe-outline" size={17} color={colors.textPrimary} />}
              onPress={() => toggleCat('coffee')}
            />
            <GlassPill
              label="Bars"
              active={filters.cats.includes('bar')}
              icon={<Ionicons name="wine-outline" size={17} color={colors.textPrimary} />}
              onPress={() => toggleCat('bar')}
            />
            <GlassPill
              label="Saved"
              active={filters.saved}
              icon={<Ionicons name="bookmark-outline" size={17} color={colors.textPrimary} />}
              onPress={() => setFilters((f) => ({ ...f, saved: !f.saved }))}
            />
          </ScrollView>
        </View>
      </View>

      <View style={[styles.scanButton, { top: topBar + 136 }]}>
        <GlassButton
          size={44}
          accessibilityLabel="Scan nearby spots"
          disabled={scanning}
          onPress={scan}
          icon={<Ionicons name={scanning ? 'sync' : 'locate'} size={20} color={colors.accent} />}
        />
      </View>

      <View pointerEvents="box-none" style={[styles.bottomWrap, { bottom: tabBarOffset + space.md - 4 }]}>
        <View style={styles.bottomCenter}>
          {routeSpot ? (
            <GlassSurface radius={radii.lg} style={styles.routeCard}>
              <View style={styles.routeHeading}>
                <View style={styles.routeIcon}>
                  <Ionicons name="walk" size={19} color={colors.accent} />
                </View>
                <View style={styles.routeCopy}>
                  <Text style={styles.routeName} numberOfLines={1}>
                    {routeSpot.name}
                  </Text>
                  <Text style={[styles.meta, type.tabular]} numberOfLines={1}>
                    {routeDistance < 100
                      ? 'Arrived'
                      : `${walkMinutes(routeDistance)} min walk  \u2022  ${formatDistance(routeDistance)}`}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel="Clear route"
                  hitSlop={10}
                  onPress={() => setActiveRoute(null)}
                  style={styles.routeControl}
                >
                  <Ionicons name="close" size={19} color={colors.textPrimary} />
                </Pressable>
              </View>
              <Text style={styles.routeFootnote}>
                In-map walking route active
              </Text>
            </GlassSurface>
          ) : selected ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${selected.name}, open details`} onPress={() => router.push(`/spot/${selected.id}`)}>
              <GlassSurface radius={radii.lg} style={styles.preview}>
                <Image
                  source={{ uri: selected.photo }}
                  style={styles.thumb}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
                <View style={styles.previewText}>
                  <Text style={styles.previewName} numberOfLines={1}>
                    {selected.name}
                  </Text>
                  <Text style={[styles.meta, type.tabular]} numberOfLines={1}>
                    {formatDistance(distanceMeters(anchor, selected))}
                    {'  \u2022  '}
                    {openStatus(selected).short}
                  </Text>
                  <View style={styles.rating}>
                    <Ionicons name="star" size={12} color={colors.accent} />
                    <Text style={[styles.ratingText, type.tabular]}>
                      {selected.rating.toFixed(1)}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textPrimary} />
              </GlassSurface>
            </Pressable>
          ) : (
            <GlassSurface radius={radii.lg} style={styles.empty}>
              <Text style={styles.emptyTitle}>No spots match</Text>
              <Text style={styles.emptyBody}>Try clearing a filter or search.</Text>
              <GlassButton
                label="Clear filters"
                height={44}
                style={{ marginTop: space.md }}
                onPress={() => {
                  setFilters(NO_FILTERS);
                  setQuery('');
                  setNearbyOnly(false);
                  setCollectionFilter(null);
                }}
              />
            </GlassSurface>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  map: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    backgroundColor: '#0E1622',
  },
  grid: {
    ...StyleSheet.absoluteFill,
    opacity: 0.16,
    backgroundColor: '#162230',
  },
  road: {
    position: 'absolute',
    backgroundColor: '#1B2838',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#2B3E54',
  },
  roadA: { width: '140%', height: 40, top: '32%', left: '-15%', transform: [{ rotate: '-22deg' }] },
  roadB: { width: '130%', height: 30, top: '58%', left: '-12%', transform: [{ rotate: '16deg' }] },
  roadC: { width: 24, height: '120%', left: '64%', top: '-10%', transform: [{ rotate: '20deg' }] },
  radarRing: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 220,
    height: 220,
    marginLeft: -110,
    marginTop: -110,
    borderRadius: 110,
    borderWidth: 1,
    borderColor: 'rgba(124,196,255,0.32)',
    backgroundColor: 'rgba(124,196,255,0.05)',
  },
  routeLine: {
    position: 'absolute',
    width: '44%',
    height: 4,
    top: '48%',
    left: '28%',
    backgroundColor: colors.accent,
    borderRadius: 2,
    transform: [{ rotate: '-20deg' }],
  },
  you: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 30,
    height: 30,
    marginLeft: -15,
    marginTop: -15,
    borderRadius: 15,
    backgroundColor: 'rgba(10,132,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  youDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#0A84FF',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pin: {
    position: 'absolute',
    width: 36,
    height: 36,
    marginLeft: -18,
    marginTop: -18,
    borderRadius: 18,
    backgroundColor: 'rgba(22,32,46,0.9)',
    borderColor: glass.border,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinActive: {
    width: 42,
    height: 42,
    marginLeft: -21,
    marginTop: -21,
    borderRadius: 21,
    backgroundColor: 'rgba(94,170,240,0.92)',
    borderColor: glass.iceBorder,
  },
  top: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  topCenter: { width: '100%', maxWidth: layout.maxContentWidth },
  scanButton: { position: 'absolute', right: space.md },
  searchBar: {
    marginHorizontal: space.md,
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    gap: 12,
  },
  wordmark: { color: colors.textPrimary, fontSize: 22, fontWeight: '700', letterSpacing: 0.2 },
  searchField: {
    flex: 1,
    minWidth: 0,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.28)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  input: { flex: 1, minWidth: 0, color: colors.textPrimary, ...type.callout, paddingVertical: 0 },
  pillScroll: { marginTop: space.sm, flexGrow: 0 },
  pills: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.sm },
  citySwitch: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: 2 },
  bottomWrap: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center' },
  bottomCenter: { width: '100%', maxWidth: layout.maxContentWidth },
  preview: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: space.md },
  thumb: { width: 76, height: 76, borderRadius: radii.md, backgroundColor: colors.surface },
  previewText: { flex: 1, minWidth: 0, gap: 4 },
  previewName: { color: colors.textPrimary, ...type.headline },
  meta: { color: colors.textSecondary, ...type.subhead },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: space.sm + 2,
    height: 24,
    borderRadius: 12,
    backgroundColor: glass.iceFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.iceBorder,
  },
  ratingText: { color: colors.accent, ...type.caption, fontWeight: '600' },
  routeCard: { padding: space.md, gap: 8 },
  routeHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  routeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: glass.iceFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeCopy: { flex: 1, minWidth: 0, gap: 2 },
  routeName: { color: colors.textPrimary, ...type.callout, fontWeight: '600' },
  routeControl: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.border,
  },
  routeFootnote: { color: colors.textTertiary, ...type.caption, paddingLeft: 50 },
  empty: { padding: space.lg, alignItems: 'center' },
  emptyTitle: { color: colors.textPrimary, ...type.headline },
  emptyBody: { color: colors.textSecondary, ...type.subhead, marginTop: 4 },
});
