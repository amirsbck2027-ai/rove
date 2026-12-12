/* eslint-disable react-hooks/set-state-in-effect -- Map marker tracking and explicit focus requests synchronize state with the native map. */
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import MapView, { Circle, Marker, Polyline } from 'react-native-maps';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTabBarOffset } from '../../components/FloatingTabBar';
import { GlassButton, GlassPill, GlassSurface } from '../../components/GlassSurface';
import { ACTIVE_PIN, INACTIVE_PIN, MapPin } from '../../components/MapPin';
import { getWalkingRoute } from '../../services/routing';
import { CITY_REGIONS } from '../../data/seed';
import { useUserLocation } from '../../services/useUserLocation';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, glass, radii, space } from '../../theme/tokens';
import type { Category, Spot } from '../../types';
import {
  distanceMeters,
  formatDistance,
  isOpen,
  openStatus,
  resolveAnchor,
} from '../../utils/spots';

interface Filters {
  open: boolean;
  saved: boolean;
  cats: Category[];
}
const NO_FILTERS: Filters = { open: false, saved: false, cats: [] };

function SpotMarker({ spot, active, onPress }: { spot: Spot; active: boolean; onPress: () => void }) {
  const [tracks, setTracks] = useState(true);
  useEffect(() => {
    setTracks(true);
    const t = setTimeout(() => setTracks(false), 300);
    return () => clearTimeout(t);
  }, [active]);

  const dims = active ? ACTIVE_PIN : INACTIVE_PIN;
  return (
    <Marker
      coordinate={spot}
      anchor={dims.anchor}
      onPress={onPress}
      tracksViewChanges={tracks}
      zIndex={active ? 10 : 1}
    >
      <MapPin category={spot.category} active={active} label={active ? spot.name : undefined} />
    </Marker>
  );
}

export default function MapScreen() {
  useUserLocation();
  const insets = useSafeAreaInsets();
  const tabBarOffset = useTabBarOffset();
  const spots = useRoveStore((s) => s.spots);
  const collections = useRoveStore((s) => s.collections);
  const prefs = useRoveStore((s) => s.prefs);
  const userLocation = useRoveStore((s) => s.userLocation);
  const city = useRoveStore((s) => s.city);
  const setCity = useRoveStore((s) => s.setCity);
  const focusRequest = useRoveStore((s) => s.focusRequest);
  const activeRouteId = useRoveStore((s) => s.activeRouteId);
  const setActiveRoute = useRoveStore((s) => s.setActiveRoute);
  const collectionFilter = useRoveStore((s) => s.collectionFilter);
  const setCollectionFilter = useRoveStore((s) => s.setCollectionFilter);

  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [scanNearby, setScanNearby] = useState(false);
  const [scanning, setScanning] = useState(false);
  const handledNonce = useRef<number | null>(null);
  const routeOrigin = useRef(userLocation ?? CITY_REGIONS[city]);
  const [routeCoordinates, setRouteCoordinates] = useState<{ latitude: number; longitude: number }[]>([]);

  const anchor = useMemo(() => resolveAnchor(scanNearby ? userLocation : null, city), [scanNearby, userLocation, city]);

  const filtered = useMemo(() => {
    const now = new Date();
    const q = query.trim().toLowerCase();
    return spots.filter((s) => {
      if (s.city !== city && s.id !== selectedId && s.id !== activeRouteId && !collectionFilter) return false;
      if (scanNearby && userLocation && distanceMeters(userLocation, s) > 2000) return false;
      if (collectionFilter && !s.collections.includes(collectionFilter)) return false;
      if (filters.open && !isOpen(s, now)) return false;
      if (filters.saved && s.visited) return false;
      if (filters.cats.length && !filters.cats.includes(s.category)) return false;
      if (q && !`${s.name} ${s.cuisine} ${s.note}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [spots, filters, query, collectionFilter, scanNearby, userLocation, city, selectedId, activeRouteId]);

  const nearest = useMemo(() => {
    let best: Spot | null = null;
    let bestD = Infinity;
    for (const s of filtered) {
      const d = distanceMeters(anchor.coord, s);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }, [filtered, anchor]);

  const routeSpot = spots.find((s) => s.id === activeRouteId) ?? null;
  const selected = routeSpot ?? filtered.find((s) => s.id === selectedId) ?? nearest;

  useEffect(() => {
    if (!mapReady || routeSpot) return;
    const coords = useRoveStore.getState().spots
      .filter((spot) => spot.city === city)
      .map(({ latitude, longitude }) => ({ latitude, longitude }));
    if (coords.length > 1) {
      mapRef.current?.fitToCoordinates(coords, {
        edgePadding: { top: insets.top + 200, right: 52, bottom: 280, left: 52 },
        animated: true,
      });
    } else {
      mapRef.current?.animateCamera({ center: CITY_REGIONS[city], pitch: 50, altitude: 1400, zoom: 16 }, { duration: 450 });
    }
  }, [city, insets.top, mapReady, routeSpot]);

  const flyTo = useCallback((spot: Spot, tight = false) => {
    mapRef.current?.animateCamera(
      {
        center: { latitude: spot.latitude, longitude: spot.longitude },
        pitch: 55,
        altitude: tight ? 650 : 900,
        zoom: tight ? 18 : 17,
      },
      { duration: tight ? 1100 : 700 },
    );
  }, []);

  const frameRoute = useCallback(() => {
    if (!routeSpot) return;
    mapRef.current?.fitToCoordinates(
      [routeOrigin.current, { latitude: routeSpot.latitude, longitude: routeSpot.longitude }],
      { edgePadding: { top: insets.top + space.sm + 110, right: 56, bottom: 260, left: 56 }, animated: true },
    );
  }, [routeSpot, insets.top]);

  useEffect(() => {
    if (!activeRouteId) { routeOrigin.current = useRoveStore.getState().userLocation ?? CITY_REGIONS[city]; setRouteCoordinates([]); return; }
    routeOrigin.current = useRoveStore.getState().userLocation ?? CITY_REGIONS[city];
  }, [activeRouteId, city]);

  useEffect(() => {
    if (!routeSpot) { setRouteCoordinates([]); return; }
    let cancelled = false;
    const from = routeOrigin.current;
    const to = { latitude: routeSpot.latitude, longitude: routeSpot.longitude };
    void getWalkingRoute(from, to).then((coords) => { if (!cancelled) setRouteCoordinates(coords); });
    return () => { cancelled = true; };
  }, [routeSpot]);

  useEffect(() => {
    if (mapReady && routeSpot) {
      const timer = setTimeout(frameRoute, 180);
      return () => clearTimeout(timer);
    }
  }, [mapReady, routeSpot, frameRoute]);

  // "Save to Map" and detail-sheet "View on map" fly here.
  useEffect(() => {
    if (!focusRequest || handledNonce.current === focusRequest.nonce) return;
    handledNonce.current = focusRequest.nonce;
    const spot = spots.find((s) => s.id === focusRequest.spotId);
    if (!spot) return;
    if (spot.city in CITY_REGIONS) setCity(spot.city as keyof typeof CITY_REGIONS);
    setFilters(NO_FILTERS);
    setQuery('');
    setCollectionFilter(null);
    setSelectedId(spot.id);
    const t = setTimeout(() => flyTo(spot, true), mapReady ? 150 : 600);
    return () => clearTimeout(t);
  }, [focusRequest, spots, mapReady, flyTo, setCollectionFilter, setCity]);

  // "View on Map" from a list fits that list's pins.
  useEffect(() => {
    if (!collectionFilter || !mapReady) return;
    const coords = spots
      .filter((s) => s.collections.includes(collectionFilter))
      .map((s) => ({ latitude: s.latitude, longitude: s.longitude }));
    if (!coords.length) return;
    setSelectedId(null);
    const t = setTimeout(
      () =>
        mapRef.current?.fitToCoordinates(coords, {
          edgePadding: { top: 220, right: 64, bottom: 340, left: 64 },
          animated: true,
        }),
      150,
    );
    return () => clearTimeout(t);
  }, [collectionFilter, mapReady, spots]);

  const onPinPress = (spot: Spot) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (activeRouteId && spot.id !== activeRouteId) setActiveRoute(null);
    setSelectedId(spot.id);
    flyTo(spot);
  };

  const toggleCat = (c: Category) =>
    setFilters((f) => ({
      ...f,
      cats: f.cats.includes(c) ? f.cats.filter((x) => x !== c) : [...f.cats, c],
    }));

  const scanAroundMe = async () => {
    setScanning(true);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted') permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        Alert.alert('Location is off', 'Allow Rove to use your location to find saved spots within 2 km.');
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      useRoveStore.getState().setUserLocation(point);
      setScanNearby(true);
      setFilters(NO_FILTERS);
      setQuery('');
      mapRef.current?.animateCamera({ center: point, pitch: 45, altitude: 850, zoom: 16 }, { duration: 650 });
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      Alert.alert('Could not get your location', 'Check that Location Services are available, then try again.');
    } finally {
      setScanning(false);
    }
  };

  const activeCollection = collections.find((c) => c.id === collectionFilter);
  const topBar = insets.top + space.sm;

  return (
    <View style={styles.root}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        userInterfaceStyle="dark"
        mapType="standard"
        pitchEnabled
        rotateEnabled
        showsBuildings
        showsCompass={false}
        showsPointsOfInterests={false}
        showsUserLocation={anchor.isReal}
        onMapReady={() => setMapReady(true)}
        initialCamera={{
          center: anchor.coord,
          pitch: 50,
          heading: 20,
          altitude: 1400,
          zoom: 16,
        }}
        onPress={() => undefined}
      >
        {!anchor.isReal && (
          <Marker coordinate={anchor.coord} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={styles.userHalo}>
              <View style={styles.userDot} />
            </View>
          </Marker>
        )}
        {prefs.proximityRadar && (
          <Circle
            center={anchor.coord}
            radius={300}
            strokeColor="rgba(124,196,255,0.45)"
            fillColor="rgba(124,196,255,0.07)"
            strokeWidth={1}
          />
        )}
        {selected && <Circle center={{ latitude: selected.latitude, longitude: selected.longitude }} radius={90} strokeColor="rgba(124,196,255,0.55)" fillColor="rgba(124,196,255,0.1)" strokeWidth={1} />}
        {selected && (
          <Polyline
            coordinates={activeRouteId && routeCoordinates.length ? routeCoordinates : [anchor.coord, { latitude: selected.latitude, longitude: selected.longitude }]}
            strokeColor={colors.accent}
            strokeWidth={activeRouteId ? 5 : 3}
            lineCap="round"
            lineDashPattern={activeRouteId ? undefined : [1, 8]}
          />
        )}
        {filtered.map((s) => (
          <SpotMarker key={s.id} spot={s} active={s.id === selected?.id} onPress={() => onPinPress(s)} />
        ))}
      </MapView>

      <View pointerEvents="box-none" style={[styles.top, { top: topBar }]}>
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
              selectionColor={colors.accent}
            />
            {query.length > 0 && (
              <Pressable hitSlop={12} onPress={() => setQuery('')} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={colors.textTertiary} />
              </Pressable>
            )}
          </View>
          <Pressable
            hitSlop={10}
            accessibilityLabel="Profile and settings"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.navigate('/profile');
            }}
          >
            <Ionicons name="person-circle-outline" size={28} color={colors.textPrimary} />
          </Pressable>
        </GlassSurface>

        <View style={styles.citySwitch}>
          {(['Singapore', 'Tokyo'] as const).map((option) => <GlassPill key={option} label={option} active={city === option} onPress={() => { setCity(option); setSelectedId(null); setCollectionFilter(null); }} />)}
        </View>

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
              icon={<Ionicons name="close" size={16} color="#fff" />}
              onPress={() => setCollectionFilter(null)}
            />
          )}
          <GlassPill
            label="Open Now"
            active={filters.open}
            icon={<Ionicons name="time-outline" size={18} color={filters.open ? '#fff' : colors.textPrimary} />}
            onPress={() => setFilters((f) => ({ ...f, open: !f.open }))}
          />
          <GlassPill
            label="Food"
            active={filters.cats.includes('food')}
            icon={<Ionicons name="restaurant-outline" size={18} color={filters.cats.includes('food') ? '#fff' : colors.textPrimary} />}
            onPress={() => toggleCat('food')}
          />
          <GlassPill
            label="Coffee"
            active={filters.cats.includes('coffee')}
            icon={<Ionicons name="cafe-outline" size={18} color={filters.cats.includes('coffee') ? '#fff' : colors.textPrimary} />}
            onPress={() => toggleCat('coffee')}
          />
          <GlassPill
            label="Bars"
            active={filters.cats.includes('bar')}
            icon={<Ionicons name="wine-outline" size={18} color={filters.cats.includes('bar') ? '#fff' : colors.textPrimary} />}
            onPress={() => toggleCat('bar')}
          />
          <GlassPill
            label="Saved"
            active={filters.saved}
            icon={<Ionicons name="bookmark-outline" size={18} color={filters.saved ? '#fff' : colors.textPrimary} />}
            onPress={() => setFilters((f) => ({ ...f, saved: !f.saved }))}
          />
        </ScrollView>
      </View>

      <View style={[styles.scanButton, { top: topBar + 136 }]}>
        <GlassButton
          size={48}
          accessibilityLabel="Scan saved spots around me"
          disabled={scanning}
          onPress={scanAroundMe}
          icon={<Ionicons name={scanning ? 'sync' : 'locate'} size={21} color={colors.accent} />}
        />
      </View>

      <View pointerEvents="box-none" style={[styles.previewWrap, { bottom: tabBarOffset + space.md - 4 }]}>
        {routeSpot ? (
          <GlassSurface radius={radii.lg} style={styles.routeCard}>
            <View style={styles.routeHeading}>
              <View style={styles.routeIcon}><Ionicons name="walk" size={19} color={colors.accent} /></View>
              <View style={styles.routeCopy}>
                <Text style={styles.routeName} numberOfLines={1}>{routeSpot.name}</Text>
                <Text style={styles.previewMeta}>{distanceMeters(anchor.coord, routeSpot) < 100 ? 'Arrived' : `${Math.max(1, Math.round(distanceMeters(anchor.coord, routeSpot) / 80))} min walk  ·  ${formatDistance(distanceMeters(anchor.coord, routeSpot))}`}</Text>
              </View>
              <Pressable accessibilityLabel="Clear route" hitSlop={10} onPress={() => setActiveRoute(null)} style={styles.routeControl}>
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </Pressable>
              <Pressable accessibilityLabel="Recenter route" hitSlop={10} onPress={frameRoute} style={styles.routeControl}>
                <Ionicons name="scan-outline" size={19} color={colors.textPrimary} />
              </Pressable>
            </View>
            <Text style={styles.routeFootnote}>Walking route preview · follow the highlighted line</Text>
          </GlassSurface>
        ) : selected ? (
          <Animated.View key={selected.id} entering={FadeInDown.springify().damping(18).stiffness(220).mass(0.9)}>
            <PreviewCard spot={selected} distance={distanceMeters(anchor.coord, selected)} />
          </Animated.View>
        ) : (
          <GlassSurface radius={radii.lg} style={styles.empty}>
            <Text style={styles.emptyTitle}>No spots match</Text>
            <Text style={styles.emptyBody}>Try a different filter or search.</Text>
            <GlassButton
              label="Clear filters"
              height={44}
              style={{ marginTop: space.md }}
              onPress={() => {
                setFilters(NO_FILTERS);
                setQuery('');
                setCollectionFilter(null);
              }}
            />
          </GlassSurface>
        )}
      </View>
    </View>
  );
}

function PreviewCard({ spot, distance }: { spot: Spot; distance: number }) {
  const status = openStatus(spot);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${spot.name}, open details`}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        router.push(`/spot/${spot.id}`);
      }}
    >
      <GlassSurface radius={radii.lg} style={styles.preview}>
        <Image source={{ uri: spot.photo }} style={styles.thumb} contentFit="cover" transition={200} cachePolicy="memory-disk" />
        <View style={styles.previewText}>
          <Text style={styles.previewName} numberOfLines={1}>
            {spot.name}
          </Text>
          <Text style={styles.previewMeta} numberOfLines={1}>
            <Text style={styles.tabular}>{formatDistance(distance)}</Text>
            {'  \u2022  '}
            {status.short}
          </Text>
          <View style={styles.rating}>
            <Ionicons name="star" size={13} color={colors.accent} />
            <Text style={[styles.ratingText, styles.tabular]}>{spot.rating.toFixed(1)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textPrimary} />
      </GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  top: { position: 'absolute', left: 0, right: 0 },
  scanButton: { position: 'absolute', right: space.md },
  searchBar: {
    marginHorizontal: space.md,
    minWidth: 0,
    height: 64,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.md,
    gap: 12,
  },
  wordmark: { color: colors.textPrimary, fontSize: 24, fontWeight: '700', letterSpacing: 0.3 },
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
  input: { flex: 1, minWidth: 0, color: colors.textPrimary, fontSize: 16, paddingVertical: 0 },
  pillScroll: { marginTop: space.sm, flexGrow: 0 },
  pills: { paddingHorizontal: space.md, paddingVertical: space.sm, gap: space.sm },
  citySwitch: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.md, paddingTop: 2 },
  previewWrap: { position: 'absolute', left: space.md, right: space.md },
  preview: { minWidth: 0, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 16 },
  routeCard: { padding: space.md, gap: 10 },
  routeHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  routeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: glass.iceFill, alignItems: 'center', justifyContent: 'center' },
  routeCopy: { flex: 1, minWidth: 0, gap: 3 },
  routeName: { color: colors.textPrimary, fontSize: 17, fontWeight: '600' },
  routeControl: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: StyleSheet.hairlineWidth, borderColor: glass.border },
  routeFootnote: { color: colors.textTertiary, fontSize: 12, paddingLeft: 50 },
  thumb: { width: 80, height: 80, borderRadius: 16, backgroundColor: colors.surface },
  previewText: { flex: 1, minWidth: 0, gap: 4 },
  previewName: { color: colors.textPrimary, fontSize: 20, fontWeight: '600' },
  previewMeta: { color: colors.textSecondary, fontSize: 15 },
  tabular: { fontVariant: ['tabular-nums'] },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    backgroundColor: glass.iceFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: glass.iceBorder,
  },
  ratingText: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  userHalo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(10,132,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#0A84FF',
    borderWidth: 3,
    borderColor: '#fff',
  },
  empty: { padding: space.lg, alignItems: 'center' },
  emptyTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '600' },
  emptyBody: { color: colors.textSecondary, fontSize: 15, marginTop: 4 },
});


