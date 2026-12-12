import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassButton, GlassPill, GlassSurface } from '../../components/GlassSurface';
import { useUserLocation } from '../../services/useUserLocation';
import { useRoveStore } from '../../store/useRoveStore';
import { colors, radii, space } from '../../theme/tokens';
import { distanceMeters, formatDistance, openStatus, resolveAnchor } from '../../utils/spots';

// react-native-maps is native-only. Keep the web preview useful without loading its native codegen components.
export default function MapWebScreen() {
  useUserLocation();
  const insets = useSafeAreaInsets();
  const spots = useRoveStore((s) => s.spots);
  const loc = useRoveStore((s) => s.userLocation);
  const activeRouteId = useRoveStore((s) => s.activeRouteId);
  const setActiveRoute = useRoveStore((s) => s.setActiveRoute);
  const setLocation = useRoveStore((s) => s.setUserLocation);
  const [query, setQuery] = useState('');
  const [nearbyOnly, setNearbyOnly] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [routeRecenter, setRouteRecenter] = useState(0);
  const anchor = resolveAnchor(loc).coord;
  const nearby = useMemo(() => spots.filter((s) => !nearbyOnly || (loc && distanceMeters(loc, s) <= 2000)), [spots, loc, nearbyOnly]);
  const spot = useMemo(() => nearby.find((s) => `${s.name} ${s.cuisine}`.toLowerCase().includes(query.toLowerCase())) ?? (nearbyOnly ? undefined : nearby[0]), [nearby, query, nearbyOnly]);
  const routeSpot = spots.find((s) => s.id === activeRouteId) ?? null;
  const routeDistance = routeSpot ? distanceMeters(anchor, routeSpot) : 0;
  const scan = async () => {
    setScanning(true);
    try {
      let permission = await Location.getForegroundPermissionsAsync();
      if (permission.status !== 'granted') permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') { Alert.alert('Location is off', 'Allow location access to find saved spots within 2 km.'); return; }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setLocation({ latitude: position.coords.latitude, longitude: position.coords.longitude });
      setNearbyOnly(true);
    } catch { Alert.alert('Could not get your location', 'Check your browser location permission and try again.'); }
    finally { setScanning(false); }
  };
  return <View style={styles.root}>
    <View style={styles.map}>
      <View style={styles.grid} />
      <View style={[styles.road, styles.roadA]} /><View style={[styles.road, styles.roadB]} /><View style={[styles.road, styles.roadC]} />
      {routeSpot && <><View key={routeRecenter} pointerEvents="none" style={styles.routeLine}/><View style={styles.routeLabel}><Ionicons name="walk" size={14} color={colors.accent}/><Text style={styles.routeLabelText}>{Math.max(1, Math.round(routeDistance / 80))} MIN WALK</Text></View></>}
      <View style={styles.neighborhood}><Text style={styles.area}>SHIBUYA</Text><Text style={styles.areaSmall}>Ebisu · Daikanyama</Text></View>
      {nearby.slice(0, 7).map((s, i) => <Pressable key={s.id} onPress={() => router.push(`/spot/${s.id}`)} style={[styles.pin, { left: `${22 + (i * 31) % 61}%`, top: `${26 + (i * 19) % 42}%` }]}><Ionicons name={i === 0 ? 'location' : 'restaurant'} size={i === 0 ? 23 : 15} color={i === 0 ? colors.accent : 'white'} /></Pressable>)}
      <View style={styles.you}><View style={styles.youDot}/></View>
      <View style={[styles.top, { top: insets.top + 12 }]}><GlassSurface radius={radii.xl} style={styles.search}><Text style={styles.brand}>Rove</Text><Ionicons name="search" size={17} color={colors.textSecondary}/><TextInput value={query} onChangeText={setQuery} placeholder="Search saved spots..." placeholderTextColor={colors.textSecondary} style={styles.input}/><Pressable onPress={() => router.push('/profile')}><Ionicons name="person-circle-outline" size={26} color="white"/></Pressable></GlassSurface>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}><GlassPill label={nearbyOnly ? 'Around me' : 'Scan nearby'} active={nearbyOnly} icon={<Ionicons name="locate" size={16} color={nearbyOnly ? 'white' : colors.textPrimary}/>} onPress={scan}/><GlassPill label="Open now"/><GlassPill label="Food"/><GlassPill label="Coffee"/><GlassPill label="Saved"/></ScrollView></View>
      <View style={styles.mapLabel}><Ionicons name="navigate-circle" size={16} color={colors.accent}/><Text style={styles.labelText}>SAVED PLACES · SHIBUYA</Text></View>
    </View>
    <View style={[styles.bottom, { bottom: insets.bottom + 82 }]}>
      <GlassButton variant="dark" size={48} accessibilityLabel="Scan around me" disabled={scanning} icon={<Ionicons name={scanning ? 'sync' : 'locate'} size={21} color={colors.accent}/>} onPress={scan} />
      {routeSpot ? <GlassSurface radius={radii.lg} style={[styles.card, { flex: 1 }]}><View style={{flex:1,minWidth:0}}><Text style={styles.name} numberOfLines={1}>{routeSpot.name}</Text><Text style={styles.meta}>{Math.max(1, Math.round(routeDistance / 80))} min walk / {formatDistance(routeDistance)}</Text></View><Pressable accessibilityLabel="Recenter route" onPress={() => setRouteRecenter((v) => v + 1)}><Ionicons name="scan-outline" size={22} color="white"/></Pressable><Pressable accessibilityLabel="Clear route" onPress={() => setActiveRoute(null)}><Ionicons name="close-circle" size={26} color="white"/></Pressable></GlassSurface> : spot ? <Pressable style={{ flex: 1 }} onPress={() => router.push(`/spot/${spot.id}`)}><GlassSurface radius={radii.lg} style={styles.card}><Image source={{ uri: spot.photo }} style={styles.photo} contentFit="cover"/><View style={{ flex: 1 }}><Text style={styles.name}>{spot.name}</Text><Text style={styles.meta}>{formatDistance(distanceMeters(anchor, spot))} · {openStatus(spot).short} · ★ {spot.rating.toFixed(1)}</Text></View><Ionicons name="chevron-forward" size={18} color="white"/></GlassSurface></Pressable> : <GlassSurface radius={radii.lg} style={[styles.card,{flex:1}]}><View style={{flex:1}}><Text style={styles.name}>Nothing saved nearby yet</Text><Text style={styles.meta}>Your saved spots within 2 km will appear here.</Text></View></GlassSurface>}
    </View>
  </View>;
}
const styles = StyleSheet.create({root:{flex:1,backgroundColor:colors.canvas},map:{...StyleSheet.absoluteFill,overflow:'hidden',backgroundColor:'#111B26'},grid:{...StyleSheet.absoluteFill,opacity:.24,backgroundColor:'#1A2A36'},road:{position:'absolute',backgroundColor:'#253443',borderWidth:1,borderColor:'#34495D'},roadA:{width:'140%',height:46,top:'31%',left:'-15%',transform:[{rotate:'-23deg'}]},roadB:{width:'130%',height:36,top:'59%',left:'-12%',transform:[{rotate:'18deg'}]},roadC:{width:28,height:'120%',left:'66%',top:'-10%',transform:[{rotate:'21deg'}]},neighborhood:{position:'absolute',top:'48%',left:'12%'},area:{color:'rgba(255,255,255,.38)',fontSize:24,fontWeight:'800',letterSpacing:5},areaSmall:{color:'rgba(255,255,255,.28)',fontSize:12,letterSpacing:1,marginTop:4},pin:{position:'absolute',width:38,height:38,borderRadius:20,backgroundColor:'rgba(12,22,32,.92)',borderColor:'rgba(124,196,255,.55)',borderWidth:1,alignItems:'center',justifyContent:'center'},routeLine:{position:'absolute',width:'58%',height:4,top:'47%',left:'22%',backgroundColor:colors.accent,borderRadius:3,transform:[{rotate:'-24deg'}]},routeLabel:{position:'absolute',top:'39%',left:'36%',flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:10,paddingVertical:6,borderRadius:14,backgroundColor:'rgba(7,13,20,.88)'},routeLabelText:{fontSize:10,fontWeight:'700',letterSpacing:.6,color:'white'},you:{position:'absolute',top:'52%',left:'46%',width:28,height:28,borderRadius:15,backgroundColor:'rgba(10,132,255,.2)',alignItems:'center',justifyContent:'center'},youDot:{width:12,height:12,borderRadius:8,backgroundColor:'#0A84FF',borderColor:'white',borderWidth:2},top:{position:'absolute',left:0,right:0},search:{minWidth:0,marginHorizontal:space.md,height:58,flexDirection:'row',alignItems:'center',paddingHorizontal:14,gap:12},brand:{fontSize:21,fontWeight:'700',color:'white'},input:{flex:1,minWidth:0,color:'white',fontSize:15},filters:{paddingHorizontal:space.md,paddingVertical:12,gap:8},mapLabel:{position:'absolute',left:18,bottom:'23%',flexDirection:'row',alignItems:'center',gap:7,backgroundColor:'rgba(7,13,20,.72)',padding:10,borderRadius:20},labelText:{color:'rgba(255,255,255,.72)',fontSize:10,fontWeight:'700',letterSpacing:1},bottom:{position:'absolute',left:space.md,right:space.md,flexDirection:'row',alignItems:'center',gap:10},card:{minWidth:0,minHeight:78,flexDirection:'row',alignItems:'center',padding:10,gap:12},photo:{height:58,width:58,borderRadius:14,backgroundColor:colors.surface},cardText:{flex:1,minWidth:0},name:{color:'white',fontSize:17,fontWeight:'700'},meta:{color:colors.textSecondary,fontSize:12,marginTop:5}});
