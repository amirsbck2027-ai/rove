/* eslint-disable react-hooks/set-state-in-effect -- Map focus and footprint events mirror the map bridge state. */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RoveMapCanvas, type RoveMapCanvasHandle } from '../../components/RoveMapCanvas';
import { useTabBarOffset } from '../../components/FloatingTabBar';
import { GlassButton, GlassPill, GlassSurface } from '../../components/GlassSurface';
import { TonightsFlowSheet, buildTonightsFlow } from '../../components/TonightsFlowSheet';
import { CITY_REGIONS } from '../../data/seed';
import { useUserLocation } from '../../services/useUserLocation';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, glass, layout, radii, space, type } from '../../theme/tokens';
import type { Category, Spot } from '../../types';
import { lightImpact } from '../../utils/haptics';
import { distanceMeters, formatDistance, isOpen, openStatus } from '../../utils/spots';

const FILTERS: { label: string; category?: Category; open?: boolean; saved?: boolean }[] = [
  { label: 'Open Now', open: true },
  { label: 'Food', category: 'food' },
  { label: 'Coffee', category: 'coffee' },
  { label: 'Bars', category: 'bar' },
  { label: 'Saved', saved: true },
];

export default function MapScreen() {
  useUserLocation();
  const insets = useSafeAreaInsets();
  const tabBarOffset = useTabBarOffset();
  const mapRef = useRef<RoveMapCanvasHandle>(null);
  const handledNonce = useRef<number | null>(null);
  const spots = useRoveStore((state) => state.spots);
  const collections = useRoveStore((state) => state.collections);
  const city = useRoveStore((state) => state.city);
  const setCity = useRoveStore((state) => state.setCity);
  const prefs = useRoveStore((state) => state.prefs);
  const userLocation = useRoveStore((state) => state.userLocation);
  const focusRequest = useRoveStore((state) => state.focusRequest);
  const collectionFilter = useRoveStore((state) => state.collectionFilter);
  const setCollectionFilter = useRoveStore((state) => state.setCollectionFilter);
  const activeFlowIds = useRoveStore((state) => state.activeFlowIds);
  const setActiveFlowIds = useRoveStore((state) => state.setActiveFlowIds);
  const setBannerMode = useRoveStore((state) => state.setBannerMode);
  const [query, setQuery] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [footprint, setFootprint] = useState(false);
  const [flowOpen, setFlowOpen] = useState(false);
  const [flowIds, setFlowIds] = useState<string[]>(activeFlowIds);

  const citySpots = useMemo(() => spots.filter((spot) => spot.city === city), [spots, city]);
  const filtered = useMemo(() => {
    const now = new Date();
    const q = query.trim().toLowerCase();
    return citySpots.filter((spot) => {
      if (collectionFilter && !spot.collections.includes(collectionFilter)) return false;
      if (openOnly && !isOpen(spot, now)) return false;
      if (savedOnly && spot.visited) return false;
      if (categories.length && !categories.includes(spot.category)) return false;
      if (q && !`${spot.name} ${spot.cuisine} ${spot.note} ${spot.district ?? ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categories, citySpots, collectionFilter, openOnly, query, savedOnly]);
  const selected = filtered.find((spot) => spot.id === selectedId) ?? filtered[0] ?? null;
  const flowSpots = useMemo(
    () => flowIds.map((id) => spots.find((spot) => spot.id === id)).filter((spot): spot is Spot => Boolean(spot)),
    [flowIds, spots],
  );
  const visitedCount = citySpots.filter((spot) => spot.visited || spot.userVote != null).length;
  const exploredPercent = citySpots.length ? Math.round((visitedCount / citySpots.length) * 100) : 0;
  const anchor = CITY_REGIONS[city];
  const distanceOrigin = userLocation && distanceMeters(userLocation, anchor) < 50000 ? userLocation : anchor;
  const activeCollection = useMemo(
    () => (collectionFilter ? collections.find((c) => c.id === collectionFilter) ?? null : null),
    [collectionFilter, collections],
  );

  useEffect(() => {
    if (!focusRequest || handledNonce.current === focusRequest.nonce) return;
    handledNonce.current = focusRequest.nonce;
    const spot = spots.find((item) => item.id === focusRequest.spotId);
    if (!spot) return;
    if (spot.city in CITY_REGIONS && spot.city !== city) setCity(spot.city as keyof typeof CITY_REGIONS);
    setCollectionFilter(null);
    setQuery('');
    setOpenOnly(false);
    setSavedOnly(false);
    setCategories([]);
    setSelectedId(spot.id);
    mapRef.current?.flyTo({ latitude: spot.latitude, longitude: spot.longitude }, 17.2);
  }, [city, focusRequest, setCity, setCollectionFilter, spots]);

  useEffect(() => {
    if (!citySpots.some((spot) => spot.id === selectedId)) setSelectedId(citySpots[0]?.id ?? null);
  }, [citySpots, selectedId]);

  const toggleCategory = useCallback((category: Category) => {
    setCategories((current) => current.includes(category)
      ? current.filter((item) => item !== category)
      : [...current, category]);
  }, []);

  const openFlow = useCallback(() => {
    const next = buildTonightsFlow(citySpots, city);
    if (!next.length) return;
    setFlowIds(next.map((spot) => spot.id));
    setActiveFlowIds(next.map((spot) => spot.id));
    setBannerMode('flow');
    setFlowOpen(true);
    mapRef.current?.showFlow(next);
  }, [city, citySpots, setActiveFlowIds, setBannerMode]);

  const clearFlow = useCallback(() => {
    setFlowOpen(false);
    setFlowIds([]);
    setActiveFlowIds([]);
    setBannerMode('nearest');
    mapRef.current?.clearFlow();
  }, [setActiveFlowIds, setBannerMode]);

  const changeCity = (nextCity: keyof typeof CITY_REGIONS) => {
    if (nextCity === city) return;
    lightImpact();
    setCity(nextCity);
    setSelectedId(null);
    setFlowIds([]);
    setActiveFlowIds([]);
    setBannerMode('nearest');
    setFlowOpen(false);
    mapRef.current?.clearFlow();
    mapRef.current?.flyTo(CITY_REGIONS[nextCity], 14.0);
  };

  const startRoute = (stops: Spot[]) => {
    setFlowIds(stops.map((spot) => spot.id));
    setActiveFlowIds(stops.map((spot) => spot.id));
    setBannerMode('flow');
    mapRef.current?.showFlow(stops);
    setSelectedId(stops[0]?.id ?? null);
    setFlowOpen(false);
  };

  const activeFilter = (filter: (typeof FILTERS)[number]) => {
    if (filter.open) return openOnly;
    if (filter.saved) return savedOnly;
    return filter.category ? categories.includes(filter.category) : false;
  };

  return (
    <View style={styles.screen}>
      <RoveMapCanvas
        ref={mapRef}
        spots={filtered}
        selectedSpotId={selected?.id ?? null}
        flowSpots={flowSpots}
        city={city}
        initialCenter={anchor}
        onSpotPress={(spot) => {
          setSelectedId(spot.id);
          router.push(`/spot/${spot.id}`);
        }}
        onFootprintChange={setFootprint}
      />

      <View pointerEvents="box-none" style={[styles.topControls, { top: insets.top + (prefs.islandAlerts ? 56 : 0) + space.md }]}>
        <View style={styles.searchRow}>
          <GlassSurface variant="elevated" radius={radii.pill} style={styles.searchShell}>
            <Ionicons name="search" size={19} color={colors.textSecondary} />
            <TextInput
              accessibilityLabel="Search saved spots"
              placeholder="Rove  ·  Search saved spots"
              placeholderTextColor={colors.textTertiary}
              value={query}
              onChangeText={setQuery}
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')} hitSlop={10}>
                <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
              </Pressable>
            )}
          </GlassSurface>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {activeCollection && (
            <GlassPill
              label={activeCollection.name}
              active
              height={36}
              icon={<Ionicons name="close" size={14} color={colors.textPrimary} />}
              onPress={() => setCollectionFilter(null)}
            />
          )}
          {FILTERS.map((filter) => (
            <GlassPill
              key={filter.label}
              label={filter.label}
              active={activeFilter(filter)}
              height={36}
              onPress={() => {
                if (filter.open) setOpenOnly((value) => !value);
                else if (filter.saved) setSavedOnly((value) => !value);
                else if (filter.category) toggleCategory(filter.category);
              }}
            />
          ))}
          <View style={styles.cityToggle}>
            {(['Singapore', 'Tokyo'] as const).map((item) => (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: city === item }}
                onPress={() => changeCity(item)}
                style={[styles.cityOption, city === item && styles.cityOptionActive]}
              >
                <Text style={[styles.cityText, city === item && styles.cityTextActive]}>{item === 'Singapore' ? 'SG' : 'Tokyo'}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      <View pointerEvents="box-none" style={styles.mapControls}>
        <GlassSurface variant="elevated" radius={radii.pill} style={styles.mapControlPill}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Toggle 3D map"
            onPress={() => {
              lightImpact();
              mapRef.current?.toggle3D();
            }}
            style={styles.mapControl}
          >
            <Text style={styles.control3d}>3D</Text>
          </Pressable>
          <View style={styles.controlDivider} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset compass and recenter"
            onPress={() => {
              lightImpact();
              mapRef.current?.resetCompass(anchor);
            }}
            style={styles.mapControl}
          >
            <Ionicons name="compass-outline" size={21} color={colors.textPrimary} />
          </Pressable>
        </GlassSurface>
      </View>

      <View pointerEvents="box-none" style={[styles.bottomControls, { bottom: tabBarOffset + space.md }]}>
        {!flowOpen && flowIds.length === 0 && (
          <GlassButton
            variant="accent"
            glow
            height={44}
            label="Plan Tonight"
            icon={<Ionicons name="sparkles-outline" size={17} color={colors.textPrimary} />}
            style={styles.planButton}
            onPress={openFlow}
          />
        )}
        {!flowOpen && flowIds.length > 0 && (
          <View style={styles.activeFlowRow}>
            <GlassButton
              variant="accent"
              glow
              height={42}
              label={`Live Route · ${flowIds.length} stops`}
              icon={<Ionicons name="footsteps-outline" size={16} color={colors.textPrimary} />}
              onPress={() => setFlowOpen(true)}
            />
            <GlassButton
              variant="elevated"
              size={42}
              accessibilityLabel="End live route"
              icon={<Ionicons name="close" size={18} color={colors.textPrimary} />}
              onPress={clearFlow}
            />
          </View>
        )}

        {!flowOpen && (footprint ? (
          <GlassSurface variant="elevated" radius={radii.lg} style={styles.previewCard}>
            <View style={styles.footprintBody}>
              <View style={styles.footprintHeading}>
                <View style={styles.footprintIcon}><Ionicons name="compass" size={17} color={colors.accent} /></View>
                <View style={styles.footprintCopy}>
                  <Text style={styles.previewTitle}>{city} Footprint</Text>
                  <Text style={[styles.previewMeta, type.tabular]}>{citySpots.length} spots  ·  {visitedCount} visited</Text>
                </View>
                <Text style={[styles.percent, type.tabular]}>{exploredPercent}%</Text>
              </View>
              <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${exploredPercent}%` }]} /></View>
              <Text style={styles.exploredLabel}>Explored</Text>
            </View>
          </GlassSurface>
        ) : selected ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${selected.name}, open details`} onPress={() => router.push(`/spot/${selected.id}`)}>
            <GlassSurface variant="elevated" radius={radii.lg} style={styles.previewCard}>
              <Image source={{ uri: selected.photo }} style={styles.previewImage} contentFit="cover" cachePolicy="memory-disk" />
              <View style={styles.previewCopy}>
                <Text style={styles.previewTitle} numberOfLines={1}>{selected.name}</Text>
                <Text style={[styles.previewMeta, type.tabular]} numberOfLines={1}>
                  {formatDistance(distanceMeters(distanceOrigin, selected))}  ·  {openStatus(selected).short}  ·  ★ {selected.rating.toFixed(1)}
                </Text>
              </View>
              <View style={styles.previewChevron}><Ionicons name="chevron-forward" size={17} color={colors.textSecondary} /></View>
            </GlassSurface>
          </Pressable>
        ) : (
          <GlassSurface variant="elevated" radius={radii.lg} style={[styles.previewCard, styles.emptyCard]}>
            <Text style={styles.previewTitle}>No spots match</Text>
            <Text style={styles.previewMeta}>Try another filter or search.</Text>
          </GlassSurface>
        ))}
      </View>

      {flowOpen && (
        <TonightsFlowSheet
          stops={flowSpots}
          bottomOffset={tabBarOffset + space.md}
          onClose={clearFlow}
          onSelectStop={(spot) => {
            setSelectedId(spot.id);
            mapRef.current?.flyTo({ latitude: spot.latitude, longitude: spot.longitude }, 16.5);
          }}
          onStartRoute={startRoute}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  topControls: { position: 'absolute', left: 0, right: 0, zIndex: 10, alignItems: 'center' },
  searchRow: { width: '100%', maxWidth: layout.maxContentWidth, paddingHorizontal: space.md },
  searchShell: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md, gap: space.sm },
  searchInput: { flex: 1, minWidth: 0, color: colors.textPrimary, ...type.callout, paddingVertical: 0 },
  filterRow: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm, paddingBottom: 2 },
  cityToggle: { height: 36, flexDirection: 'row', padding: 3, borderRadius: radii.pill, backgroundColor: 'rgba(10,17,27,0.78)', borderWidth: StyleSheet.hairlineWidth, borderColor: glass.border },
  cityOption: { minWidth: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9, borderRadius: radii.pill },
  cityOptionActive: { backgroundColor: glass.iceFill },
  cityText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
  cityTextActive: { color: colors.textPrimary },
  mapControls: { position: 'absolute', right: space.md, top: '43%', zIndex: 8 },
  mapControlPill: { alignItems: 'center', paddingVertical: 5 },
  mapControl: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  control3d: { color: colors.textPrimary, fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },
  controlDivider: { width: 24, height: StyleSheet.hairlineWidth, backgroundColor: glass.border },
  bottomControls: { position: 'absolute', left: space.md, right: space.md, alignItems: 'center', zIndex: 9 },
  planButton: { alignSelf: 'center', marginBottom: space.md, minWidth: 154 },
  activeFlowRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.md },
  previewCard: { width: '100%', maxWidth: layout.maxContentWidth, minHeight: 92, padding: 12, flexDirection: 'row', alignItems: 'center', gap: space.md, overflow: 'hidden' },
  previewImage: { width: 64, height: 64, borderRadius: radii.md, backgroundColor: colors.surface },
  previewCopy: { flex: 1, minWidth: 0, gap: 5 },
  previewTitle: { color: colors.textPrimary, ...type.callout, fontWeight: '600' },
  previewMeta: { color: colors.textSecondary, ...type.caption },
  previewChevron: { width: 28, alignItems: 'center' },
  footprintBody: { flex: 1, justifyContent: 'center' },
  footprintHeading: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  footprintIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  footprintCopy: { flex: 1, gap: 3 },
  percent: { color: colors.accent, fontSize: 19, lineHeight: 24, fontWeight: '700' },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', marginTop: 10, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 2, backgroundColor: colors.accent },
  exploredLabel: { position: 'absolute', right: 0, bottom: -3, color: colors.textTertiary, ...type.caption, fontSize: 10 },
  emptyCard: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 3 },
});
