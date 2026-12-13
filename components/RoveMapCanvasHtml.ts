import type { Friend, Spot } from '../types';

export interface MapCenter {
  latitude: number;
  longitude: number;
}

export interface MapInitData {
  spots: Spot[];
  friends: Friend[];
  selectedSpotId: string | null;
  flowSpots: Spot[];
  center: MapCenter;
  city: string;
}

export function createRoveMapHtml(data: MapInitData): string {
  const boot = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: #060B12; }
    body { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif; }
    .maplibregl-ctrl-logo, .maplibregl-ctrl-bottom-left { display: none !important; }
    .maplibregl-ctrl-attrib { display:block !important; margin:0 5px 5px 0 !important; padding:2px 5px !important; border:1px solid rgba(255,255,255,.1); border-radius:7px; background:rgba(8,13,21,.7) !important; color:rgba(210,225,242,.55) !important; font-size:9px !important; }
    .maplibregl-ctrl-attrib a { color:rgba(210,225,242,.7) !important; }
    .maplibregl-canvas { outline: none; }
    .rove-marker { position: relative; width: 62px; height: 68px; cursor: pointer; transition: opacity 380ms ease, transform 240ms ease; }
    .rove-orb { position: absolute; left: 7px; top: 2px; width: 48px; height: 48px; border-radius: 50%; border: 1px solid rgba(220,240,255,.76); box-shadow: 0 3px 16px rgba(0,0,0,.55), inset 0 0 0 3px rgba(255,255,255,.16); background: rgba(17,28,42,.76); overflow: hidden; }
    .rove-orb img { width: 100%; height: 100%; object-fit: cover; opacity: .94; }
    .rove-marker::after { content: ""; position: absolute; left: 27px; top: 48px; width: 10px; height: 10px; background: #7CC4FF; border: 2px solid #E9F6FF; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); box-shadow: 0 0 12px rgba(124,196,255,.8); }
    .rove-wait { position: absolute; z-index: 2; right: 2px; top: 0; width: 12px; height: 12px; border-radius: 50%; background: #34D399; border: 2px solid #09111B; box-shadow: 0 0 9px rgba(52,211,153,.68); }
    .rove-wait.is-wait { background: #FBBF24; box-shadow: 0 0 9px rgba(251,191,36,.68); }
    .rove-marker.is-active { z-index: 4; transform: scale(1.13); }
    .rove-marker.is-active .rove-orb { border: 2px solid #B8E2FF; box-shadow: 0 0 0 5px rgba(124,196,255,.15), 0 0 24px rgba(124,196,255,.68), inset 0 0 0 3px rgba(255,255,255,.2); }
    .rove-marker.is-active .rove-orb::after { content: ""; position: absolute; inset: -5px; border: 1px solid rgba(124,196,255,.8); border-radius: 50%; animation: radar 2.4s ease-out infinite; }
    @keyframes radar { from { transform: scale(.9); opacity: .85; } to { transform: scale(1.42); opacity: 0; } }
    .rove-friend { width: 48px; height: 48px; border: 2px solid rgba(210,235,255,.86); border-radius: 50%; box-shadow: 0 3px 18px rgba(0,0,0,.6), 0 0 12px rgba(124,196,255,.26); overflow: hidden; background: #172231; }
    .rove-friend img { width: 100%; height: 100%; object-fit: cover; }
    .rove-friend-name { position: absolute; top: 51px; left: 50%; transform: translateX(-50%); color: #F5F8FC; font-size: 10px; font-weight: 600; white-space: nowrap; text-shadow: 0 1px 5px #000; }
    .rove-cluster { opacity: 0; transition: opacity 380ms ease; padding: 7px 11px; border-radius: 18px; background: rgba(14,24,37,.9); border: 1px solid rgba(155,215,255,.5); box-shadow: 0 0 16px rgba(124,196,255,.18); color: #EAF6FF; font-size: 11px; font-weight: 600; white-space: nowrap; backdrop-filter: blur(14px); }
    .rove-flow-pin { width: 30px; height: 30px; cursor: pointer; display:flex; align-items:center; justify-content:center; color:#07111D; font-size:13px; font-weight:700; border:2px solid #E4F5FF; border-radius:50%; background:#7CC4FF; box-shadow:0 0 18px rgba(124,196,255,.82); }
    .rove-loading { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, #111C2A 0%, #0B111A 52%, #060B12 100%); pointer-events:none; transition:opacity .35s ease; }
    .rove-error { position:absolute; left:16px; right:16px; bottom:24px; padding:10px 12px; border:1px solid rgba(255,255,255,.12); border-radius:12px; background:rgba(9,15,23,.86); color:rgba(230,238,248,.65); font-size:11px; display:none; }
  </style>
</head>
<body>
  <div id="map"></div><div id="loading" class="rove-loading"></div><div id="error" class="rove-error">Map tiles could not load. Check your connection and try again.</div>
  <script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
  <script>
    (function() {
      const initial = ${boot};
      const isNative = !!(window.ReactNativeWebView && window.ReactNativeWebView.postMessage);
      const send = (message) => {
        const payload = JSON.stringify(message);
        if (isNative) window.ReactNativeWebView.postMessage(payload);
        else window.parent.postMessage({ source: 'rove-map', payload }, '*');
      };
      let map;
      let spots = initial.spots || [];
      let friends = initial.friends || [];
      let selectedId = initial.selectedSpotId || null;
      let flowSpots = initial.flowSpots || [];
      let city = initial.city || '';
      let activeCenter = initial.center;
      let footprint = false;
      const spotMarkers = new Map();
      const friendMarkers = [];
      const clusterMarkers = [];
      const flowMarkers = [];

      function safeImage(url) { return typeof url === 'string' ? url.replace(/["<>]/g, '') : ''; }
      function setLayerPaint(style, layer, property, value) {
        if (layer.paint && Object.prototype.hasOwnProperty.call(layer.paint, property)) layer.paint[property] = value;
      }
      function transformStyle(style) {
        style.layers = style.layers.filter((layer) => {
          const sourceLayer = layer['source-layer'] || '';
          if (layer.type === 'symbol' && (sourceLayer === 'poi' || sourceLayer === 'aerodrome_label' || sourceLayer === 'transportation_name' && /shield/.test(layer.id))) return false;
          if (layer.id === 'natural_earth') return false;
          return true;
        });
        style.layers.forEach((layer) => {
          const id = layer.id;
          if (id === 'background') setLayerPaint(style, layer, 'background-color', '#0B111A');
          if (id === 'water') setLayerPaint(style, layer, 'fill-color', '#060B12');
          if (id.startsWith('waterway_')) setLayerPaint(style, layer, 'line-color', '#101C2A');
          if (id.startsWith('park') || id.startsWith('landcover_')) {
            setLayerPaint(style, layer, 'fill-color', '#0D1720');
            setLayerPaint(style, layer, 'line-color', '#142332');
          }
          if (id.startsWith('landuse_')) setLayerPaint(style, layer, 'fill-color', '#0C141E');
          if (id.startsWith('road_') || id.startsWith('bridge_') || id.startsWith('tunnel_')) {
            if (id.includes('casing')) setLayerPaint(style, layer, 'line-color', '#101B29');
            else if (id.includes('rail')) setLayerPaint(style, layer, 'line-color', '#1A2737');
            else setLayerPaint(style, layer, 'line-color', id.includes('motorway') || id.includes('trunk') || id.includes('primary') ? '#334866' : '#223047');
          }
          if (id === 'building') setLayerPaint(style, layer, 'fill-color', '#111A25');
          if (id === 'building-3d') {
            layer.paint = layer.paint || {};
            layer.paint['fill-extrusion-color'] = '#141C27';
            layer.paint['fill-extrusion-height'] = ['coalesce', ['get', 'render_height'], ['get', 'height'], 0];
            layer.paint['fill-extrusion-base'] = ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0];
            layer.paint['fill-extrusion-opacity'] = 0.88;
          }
          if (layer.type === 'symbol' && layer.layout && layer.layout['text-field']) {
            const layerId = layer.id;
            if (!layerId.startsWith('label_city') && !layerId.startsWith('label_state') && !layerId.startsWith('label_country')) {
              layer.layout.visibility = 'none';
            } else {
              layer.paint = layer.paint || {};
              layer.paint['text-color'] = '#72849B';
              layer.paint['text-halo-color'] = '#0B111A';
              layer.paint['text-halo-width'] = 1;
            }
          }
        });
        return style;
      }
      function createSpotElement(spot) {
        const root = document.createElement('div');
        root.className = 'rove-marker';
        root.setAttribute('role', 'button');
        root.setAttribute('aria-label', spot.name);
        const hasWait = spot.waitStatus === 'short' || spot.waitStatus === 'busy' || (spot.liveWait || 0) > 0;
        const waitClass = hasWait ? 'rove-wait is-wait' : 'rove-wait';
        root.innerHTML = '<span class="' + waitClass + '"></span><span class="rove-orb"><img alt="" loading="lazy" src="' + safeImage(spot.photo) + '"></span>';
        root.addEventListener('click', (event) => { event.stopPropagation(); send({ type: 'spotPress', spotId: spot.id }); });
        return root;
      }
      function renderSpotMarkers() {
        const keep = new Set(spots.map((spot) => spot.id));
        for (const [id, marker] of spotMarkers) if (!keep.has(id)) { marker.remove(); spotMarkers.delete(id); }
        spots.forEach((spot) => {
          let marker = spotMarkers.get(spot.id);
          if (!marker) {
            const element = createSpotElement(spot);
            marker = new maplibregl.Marker({ element, anchor: 'bottom' }).setLngLat([spot.longitude, spot.latitude]).addTo(map);
            spotMarkers.set(spot.id, marker);
          }
          const el = marker.getElement();
          el.classList.toggle('is-active', spot.id === selectedId);
          el.style.opacity = footprint || flowSpots.length ? '0' : '1';
          el.style.pointerEvents = footprint || flowSpots.length ? 'none' : 'auto';
        });
        renderClusters();
      }
      function renderFriends() {
        friendMarkers.forEach((marker) => marker.remove());
        friendMarkers.length = 0;
        friends.filter((friend) => friend.city === city).slice(0, 1).forEach((friend) => {
          const element = document.createElement('div');
          element.style.position = 'relative';
          element.innerHTML = '<div class="rove-friend"><img alt="" src="' + safeImage(friend.avatar) + '"></div><span class="rove-friend-name">' + String(friend.name).replace(/[<>]/g, '') + '</span>';
          friendMarkers.push(new maplibregl.Marker({ element, anchor: 'center' }).setLngLat([friend.longitude, friend.latitude]).addTo(map));
        });
      }
      function renderClusters() {
        clusterMarkers.forEach((marker) => marker.remove());
        clusterMarkers.length = 0;
        if (!footprint) return;
        const groups = new Map();
        spots.forEach((spot) => {
          const name = spot.district || spot.city;
          const group = groups.get(name) || { count: 0, latitude: 0, longitude: 0 };
          group.count += 1; group.latitude += spot.latitude; group.longitude += spot.longitude;
          groups.set(name, group);
        });
        groups.forEach((group, name) => {
          const element = document.createElement('div');
          element.className = 'rove-cluster';
          element.textContent = name + ' · ' + group.count;
          clusterMarkers.push(new maplibregl.Marker({ element, anchor: 'center' }).setLngLat([group.longitude / group.count, group.latitude / group.count]).addTo(map));
          requestAnimationFrame(() => { element.style.opacity = '1'; });
        });
      }
      function clearFlowMarkers() { flowMarkers.forEach((marker) => marker.remove()); flowMarkers.length = 0; }
      function drawFlow() {
        clearFlowMarkers();
        if (map.getLayer('rove-route-glow')) map.removeLayer('rove-route-glow');
        if (map.getLayer('rove-route-line')) map.removeLayer('rove-route-line');
        if (map.getSource('rove-route')) map.removeSource('rove-route');
        if (!flowSpots.length) { renderSpotMarkers(); return; }
        const coordinates = flowSpots.map((spot) => [spot.longitude, spot.latitude]);
        map.addSource('rove-route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } } });
        map.addLayer({ id: 'rove-route-glow', type: 'line', source: 'rove-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#7CC4FF', 'line-width': 12, 'line-opacity': 0.22, 'line-blur': 3 } });
        map.addLayer({ id: 'rove-route-line', type: 'line', source: 'rove-route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#9DD7FF', 'line-width': 3, 'line-opacity': 0.94 } });
        flowSpots.forEach((spot, index) => {
          const element = document.createElement('div');
          element.className = 'rove-flow-pin';
          element.setAttribute('role', 'button');
          element.setAttribute('aria-label', spot.name);
          element.textContent = String(index + 1);
          element.addEventListener('click', (event) => { event.stopPropagation(); send({ type: 'spotPress', spotId: spot.id }); });
          flowMarkers.push(new maplibregl.Marker({ element, anchor: 'center' }).setLngLat([spot.longitude, spot.latitude]).addTo(map));
        });
        renderSpotMarkers();
        if (coordinates.length > 1) {
          const bounds = coordinates.reduce((bounds, coordinate) => bounds.extend(coordinate), new maplibregl.LngLatBounds(coordinates[0], coordinates[0]));
          map.fitBounds(bounds, { padding: { top: 100, right: 56, bottom: 130, left: 56 }, duration: 850, maxZoom: 16.5 });
        } else if (coordinates[0]) map.flyTo({ center: coordinates[0], zoom: 16.5, pitch: 55, bearing: -18, duration: 700 });
      }
      function setFootprint(value) {
        if (footprint === value) return;
        footprint = value;
        if (map.getLayer('rove-footprint-heat')) map.setPaintProperty('rove-footprint-heat', 'heatmap-opacity', value ? 0.55 : 0);
        renderSpotMarkers();
        send({ type: 'footprintChange', active: value });
      }
      function setSpots(next) {
        spots = Array.isArray(next) ? next : [];
        const features = spots.map((spot) => ({ type: 'Feature', properties: { weight: 1 }, geometry: { type: 'Point', coordinates: [spot.longitude, spot.latitude] } }));
        const source = map.getSource('rove-footprint');
        if (source) source.setData({ type: 'FeatureCollection', features });
        renderSpotMarkers();
      }
      function applyCommand(command) {
        if (!map || !command) return;
        if (command.type === 'update') {
          if (command.spots) setSpots(command.spots);
          if (command.friends) friends = command.friends;
          if (Object.prototype.hasOwnProperty.call(command, 'selectedSpotId')) { selectedId = command.selectedSpotId; renderSpotMarkers(); }
          if (Object.prototype.hasOwnProperty.call(command, 'flowSpots')) { flowSpots = command.flowSpots || []; drawFlow(); }
          if (command.city) { city = command.city; renderFriends(); }
        }
        if (command.type === 'flyTo' && command.coordinate) {
          activeCenter = command.coordinate;
          map.flyTo({ center: [command.coordinate.longitude, command.coordinate.latitude], zoom: command.zoom || 16.5, pitch: 55, duration: command.duration || 750 });
        }
        if (command.type === 'toggle3D') map.easeTo({ pitch: map.getPitch() > 20 ? 0 : 55, duration: 450 });
        if (command.type === 'resetCompass') {
          const target = command.coordinate || activeCenter;
          map.easeTo({
            center: target ? [target.longitude, target.latitude] : map.getCenter(),
            bearing: 0,
            duration: 500,
          });
        }
        if (command.type === 'showFlow') { flowSpots = command.spots || []; drawFlow(); }
        if (command.type === 'clearFlow') { flowSpots = []; drawFlow(); }
      }
      window.addEventListener('message', (event) => { try { applyCommand(typeof event.data === 'string' ? JSON.parse(event.data) : event.data); } catch (_) {} });
      document.addEventListener('message', (event) => { try { applyCommand(JSON.parse(event.data)); } catch (_) {} });

      if (!window.maplibregl) { document.getElementById('error').style.display = 'block'; return; }
      fetch('https://tiles.openfreemap.org/styles/liberty')
        .then((response) => { if (!response.ok) throw new Error('style'); return response.json(); })
        .then((rawStyle) => {
          map = new maplibregl.Map({ container: 'map', style: transformStyle(rawStyle), center: [initial.center.longitude, initial.center.latitude], zoom: 13.8, pitch: 55, bearing: -18, attributionControl: true, antialias: true, maxPitch: 65, cooperativeGestures: false });
          map.on('load', () => {
            map.addSource('rove-footprint', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            map.addLayer({ id: 'rove-footprint-heat', type: 'heatmap', source: 'rove-footprint', paint: { 'heatmap-weight': ['get', 'weight'], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 14, 1.35], 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 34, 14, 48], 'heatmap-opacity': 0, 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(124,196,255,0)', 0.2, 'rgba(91,174,255,0.16)', 0.55, 'rgba(91,174,255,0.38)', 1, 'rgba(124,196,255,0.67)'] } });
            if (map.getLayer('building-3d')) map.setLayoutProperty('building-3d', 'visibility', 'visible');
            setSpots(spots);
            renderFriends();
            renderSpotMarkers();
            if (flowSpots.length) drawFlow();
            document.getElementById('loading').style.opacity = '0';
            setTimeout(() => { const loading = document.getElementById('loading'); if (loading) loading.remove(); }, 400);
            send({ type: 'ready' });
          });
          map.on('zoomend', () => setFootprint(map.getZoom() < 13.5));
          map.on('error', () => { const error = document.getElementById('error'); if (error) error.style.display = 'block'; });
        })
        .catch(() => { document.getElementById('error').style.display = 'block'; });
      window.addEventListener('rove-map-command', (event) => applyCommand(event.detail));
    })();
  </script>
</body>
</html>`;
}
