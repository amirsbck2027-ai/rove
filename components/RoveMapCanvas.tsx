import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Circle, Marker, Polyline, type Camera, type Region } from 'react-native-maps';
import { CITY_REGIONS, SEED_FRIENDS } from '../data/seed';
import { getWalkingRoute } from '../services/routing';
import type { Friend, Spot } from '../types';
import type { Coord } from '../utils/spots';
import type { MapCenter } from './RoveMapCanvasHtml';

export interface RoveMapCanvasHandle {
  flyTo: (coordinate: MapCenter, zoom?: number) => void;
  toggle3D: () => void;
  resetCompass: (coordinate?: MapCenter) => void;
  showFlow: (spots: Spot[]) => void;
  clearFlow: () => void;
}

export interface RoveMapCanvasProps {
  spots: Spot[];
  selectedSpotId?: string | null;
  flowSpots?: Spot[];
  friends?: Friend[];
  city?: keyof typeof CITY_REGIONS;
  initialCenter?: MapCenter;
  onSpotPress?: (spot: Spot) => void;
  onFootprintChange?: (active: boolean) => void;
  onReady?: () => void;
  style?: StyleProp<ViewStyle>;
}

const DARK = '#08121d';
const MAP_HEIGHT_DELTA = 0.032;

function isWaiting(spot: Spot) {
  return spot.waitStatus === 'short' || spot.waitStatus === 'busy' || (spot.liveWait ?? 0) > 0;
}

export const RoveMapCanvas = forwardRef<RoveMapCanvasHandle, RoveMapCanvasProps>(function RoveMapCanvas(
  {
    spots,
    selectedSpotId = null,
    flowSpots = [],
    friends = SEED_FRIENDS,
    city = 'Singapore',
    initialCenter,
    onSpotPress,
    onFootprintChange,
    onReady,
    style,
  },
  ref,
) {
  const mapRef = useRef<MapView>(null);
  const cameraRef = useRef<Camera>({ center: initialCenter ?? CITY_REGIONS[city], pitch: 55, heading: -18, altitude: 1800 });
  const [flowOverride, setFlowOverride] = useState<Spot[] | null>(null);
  const activeFlowSpots = flowOverride ?? flowSpots;
  const [routeCoordinates, setRouteCoordinates] = useState<Coord[]>([]);
  const [is3D, setIs3D] = useState(true);
  const [isFootprint, setIsFootprint] = useState(false);
  const spotsByDistrict = useMemo(() => {
    const groups = new Map<string, { latitude: number; longitude: number; count: number }>();
    spots.forEach((spot) => {
      const district = spot.district || spot.city;
      const group = groups.get(district) ?? { latitude: 0, longitude: 0, count: 0 };
      group.latitude += spot.latitude;
      group.longitude += spot.longitude;
      group.count += 1;
      groups.set(district, group);
    });
    return [...groups.entries()].map(([name, group]) => ({
      name,
      count: group.count,
      latitude: group.latitude / group.count,
      longitude: group.longitude / group.count,
    }));
  }, [spots]);

  useEffect(() => {
    let cancelled = false;
    const makeRoute = async () => {
      if (activeFlowSpots.length < 2) {
        setRouteCoordinates([]);
        return;
      }
      const legs = await Promise.all(activeFlowSpots.slice(0, 3).slice(0, -1).map((spot, index) =>
        getWalkingRoute(spot, activeFlowSpots[index + 1]),
      ));
      if (cancelled) return;
      const joined = legs.flatMap((leg, index) => index === 0 ? leg : leg.slice(1));
      setRouteCoordinates(joined.length >= 2 ? joined : activeFlowSpots.map(({ latitude, longitude }) => ({ latitude, longitude })));
    };
    void makeRoute();
    return () => { cancelled = true; };
  }, [activeFlowSpots]);

  const animateCamera = useCallback((camera: Partial<Camera>, duration = 700) => {
    cameraRef.current = { ...cameraRef.current, ...camera };
    mapRef.current?.animateCamera(cameraRef.current, { duration });
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo: (coordinate, zoom = 16.5) => animateCamera({ center: coordinate, zoom, pitch: is3D ? 55 : 0 }),
    toggle3D: () => {
      const nextIs3D = !is3D;
      setIs3D(nextIs3D);
      animateCamera({ pitch: nextIs3D ? 55 : 0 });
    },
    resetCompass: (coordinate) => animateCamera({ center: coordinate ?? cameraRef.current.center, heading: 0 }),
    showFlow: (nextSpots) => setFlowOverride(nextSpots.slice(0, 3)),
    clearFlow: () => setFlowOverride([]),
  }), [animateCamera, is3D]);

  const handleRegionChangeComplete = useCallback((region: Region) => {
    const next = region.latitudeDelta > MAP_HEIGHT_DELTA;
    setIsFootprint((current) => {
      if (current !== next) onFootprintChange?.(next);
      return next;
    });
  }, [onFootprintChange]);

  const handleMapReady = useCallback(() => {
    onReady?.();
  }, [onReady]);

  const visibleFriends = friends.filter((friend) => friend.city === city).slice(0, 1);
  const flowIds = new Set(activeFlowSpots.map((spot) => spot.id));

  return (
    <View style={[styles.container, style]}>
      <MapView
        ref={mapRef}
        style={styles.map}
        userInterfaceStyle="dark"
        mapType="mutedStandard"
        showsBuildings
        showsPointsOfInterests={false}
        showsTraffic={false}
        showsCompass={false}
        showsScale={false}
        pitchEnabled
        rotateEnabled
        initialCamera={{ center: initialCenter ?? CITY_REGIONS[city], pitch: 55, heading: -18, altitude: 1800 }}
        onMapReady={handleMapReady}
        onRegionChangeComplete={handleRegionChangeComplete}
      >
        {isFootprint && spots.map((spot) => (
          <Circle
            key={`halo-${spot.id}`}
            center={{ latitude: spot.latitude, longitude: spot.longitude }}
            radius={260}
            strokeColor="rgba(102,187,255,0.18)"
            fillColor="rgba(102,187,255,0.09)"
            strokeWidth={1}
          />
        ))}

        {isFootprint && spotsByDistrict.map((district) => (
          <Marker key={`district-${district.name}`} coordinate={district} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={styles.districtPill}>
              <Text style={styles.districtText}>{district.name} · {district.count}</Text>
            </View>
          </Marker>
        ))}

        {visibleFriends.map((friend) => <FriendMarker key={friend.id} friend={friend} />)}

        {activeFlowSpots.map((spot, index) => (
          <Marker
            key={`flow-${spot.id}`}
            coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            onPress={() => onSpotPress?.(spot)}
          >
            <View style={styles.flowPin}><Text style={styles.flowPinText}>{index + 1}</Text></View>
          </Marker>
        ))}

        {routeCoordinates.length >= 2 && <Polyline coordinates={routeCoordinates} strokeColor="#9dd7ff" strokeWidth={4} lineCap="round" lineJoin="round" />}

        {spots.map((spot) => flowIds.has(spot.id) ? null : (
          <Marker
            key={spot.id}
            coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            tracksViewChanges={false}
            onPress={() => onSpotPress?.(spot)}
            zIndex={spot.id === selectedSpotId ? 10 : 1}
          >
            <SpotOrb spot={spot} active={spot.id === selectedSpotId} />
          </Marker>
        ))}
      </MapView>
    </View>
  );
});

function SpotOrb({ spot, active }: { spot: Spot; active: boolean }) {
  return (
    <View style={[styles.orbOuter, active && styles.orbOuterActive]}>
      <View style={styles.orbImageClip}><Image source={{ uri: spot.photo }} style={styles.orbImage} resizeMode="cover" /></View>
      <View style={[styles.waitDot, isWaiting(spot) && styles.waitDotBusy]} />
    </View>
  );
}

function FriendMarker({ friend }: { friend: Friend }) {
  return (
    <Marker coordinate={{ latitude: friend.latitude, longitude: friend.longitude }} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
      <View style={styles.friendWrap}>
        <View style={styles.friendImageClip}><Image source={{ uri: friend.avatar }} style={styles.friendImage} resizeMode="cover" /></View>
        <Text style={styles.friendName}>{friend.name}</Text>
      </View>
    </Marker>
  );
}

export default RoveMapCanvas;

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden', backgroundColor: DARK },
  map: { flex: 1, backgroundColor: DARK },
  orbOuter: { width: 54, height: 54, borderRadius: 27, padding: 3, borderWidth: 1, borderColor: 'rgba(226,241,255,0.8)', backgroundColor: 'rgba(12,24,37,0.94)', shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  orbOuterActive: { borderWidth: 3, borderColor: '#a9ddff', shadowColor: '#61b8ff', shadowOpacity: 0.8, shadowRadius: 13, elevation: 12 },
  orbImageClip: { flex: 1, overflow: 'hidden', borderRadius: 24, backgroundColor: '#172536' },
  orbImage: { width: '100%', height: '100%' },
  waitDot: { position: 'absolute', width: 12, height: 12, top: -1, right: -1, borderRadius: 6, borderWidth: 2, borderColor: '#09121c', backgroundColor: '#34d399' },
  waitDotBusy: { backgroundColor: '#fbbf24' },
  friendWrap: { alignItems: 'center' },
  friendImageClip: { width: 46, height: 46, overflow: 'hidden', borderRadius: 23, borderWidth: 2, borderColor: '#d9efff', backgroundColor: '#172536', elevation: 8 },
  friendImage: { width: '100%', height: '100%' },
  friendName: { marginTop: 3, color: '#f5f8fc', fontSize: 10, fontWeight: '700', textShadowColor: '#000', textShadowRadius: 4 },
  districtPill: { paddingHorizontal: 11, paddingVertical: 7, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(155,215,255,0.55)', backgroundColor: 'rgba(12,23,36,0.94)', elevation: 5 },
  districtText: { color: '#eaf6ff', fontSize: 11, fontWeight: '700' },
  flowPin: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 2, borderColor: '#e4f5ff', backgroundColor: '#7cc4ff', elevation: 8 },
  flowPinText: { color: '#07111d', fontSize: 13, fontWeight: '800' },
});
