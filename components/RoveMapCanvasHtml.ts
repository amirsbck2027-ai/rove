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
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    * { box-sizing: border-box; }
    html, body, #map { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; background: #08121d; }
    body { font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif; }
    .leaflet-container { background: #08121d; outline: none; }
    .leaflet-control-attribution { margin: 0 4px 4px 0 !important; padding: 2px 5px !important; border: 1px solid rgba(255,255,255,.1); border-radius: 7px; background: rgba(8,13,21,.72) !important; color: rgba(210,225,242,.58) !important; font-size: 9px !important; }
    .leaflet-control-attribution a { color: rgba(210,225,242,.75) !important; }
    .leaflet-control-zoom { display: none; }
    .leaflet-marker-icon { background: none; border: 0; }
    .spot-pin { position: relative; width: 54px; height: 54px; padding: 3px; overflow: visible; border: 1px solid rgba(226,241,255,.82); border-radius: 50%; background: #0c1825; box-shadow: 0 4px 15px rgba(0,0,0,.56); }
    .spot-pin.active { border: 3px solid #a9ddff; box-shadow: 0 0 0 4px rgba(124,196,255,.16), 0 0 20px rgba(97,184,255,.72); }
    .spot-pin img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
    .wait-dot { position: absolute; top: -1px; right: -1px; width: 12px; height: 12px; border: 2px solid #09121c; border-radius: 50%; background: #34d399; }
    .wait-dot.busy { background: #fbbf24; }
    .friend-pin { text-align: center; }
    .friend-pin img { display: block; width: 44px; height: 44px; border: 2px solid #d9efff; border-radius: 50%; object-fit: cover; box-shadow: 0 3px 15px rgba(0,0,0,.6); }
    .friend-pin span { display: block; margin-top: 3px; color: #f5f8fc; font-size: 10px; font-weight: 700; text-shadow: 0 1px 5px #000; }
    .district-pin { width: max-content; padding: 7px 11px; border: 1px solid rgba(155,215,255,.55); border-radius: 18px; background: rgba(12,23,36,.94); color: #eaf6ff; font-size: 11px; font-weight: 700; box-shadow: 0 3px 12px rgba(0,0,0,.4); white-space: nowrap; }
    .flow-pin { display:flex; align-items:center; justify-content:center; width:32px; height:32px; border:2px solid #e4f5ff; border-radius:50%; background:#7cc4ff; color:#07111d; font-size:13px; font-weight:800; box-shadow:0 0 16px rgba(124,196,255,.72); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function() {
      const initial = ${boot};
      const native = !!(window.ReactNativeWebView && window.ReactNativeWebView.postMessage);
      const send = (message) => {
        const payload = JSON.stringify(message);
        if (native) window.ReactNativeWebView.postMessage(payload);
        else window.parent.postMessage({ source: 'rove-map', payload }, '*');
      };
      let spots = initial.spots || [];
      let friends = initial.friends || [];
      let city = initial.city || '';
      let selectedId = initial.selectedSpotId || null;
      let flowSpots = initial.flowSpots || [];
      let footprint = false;
      const spotLayer = L.layerGroup();
      const friendLayer = L.layerGroup();
      const districtLayer = L.layerGroup();
      const flowLayer = L.layerGroup();
      const heatLayer = L.layerGroup();
      const map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true, maxZoom: 19 }).setView([initial.center.latitude, initial.center.longitude], 14);
      L.tileLayer('https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd', maxZoom: 20, tileSize: 256, zoomOffset: 0,
      }).addTo(map);
      spotLayer.addTo(map); friendLayer.addTo(map); districtLayer.addTo(map); flowLayer.addTo(map); heatLayer.addTo(map);
      const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
      const icon = (html, width, height, className) => L.divIcon({ html, className, iconSize: [width, height], iconAnchor: [width / 2, height / 2] });
      function renderSpots() {
        spotLayer.clearLayers();
        if (footprint || flowSpots.length) return;
        spots.forEach((spot) => {
          const waiting = spot.waitStatus === 'short' || spot.waitStatus === 'busy' || (spot.liveWait || 0) > 0;
          const html = '<div class="spot-pin ' + (spot.id === selectedId ? 'active' : '') + '"><img alt="" src="' + esc(spot.photo) + '"><i class="wait-dot ' + (waiting ? 'busy' : '') + '"></i></div>';
          L.marker([spot.latitude, spot.longitude], { icon: icon(html, 54, 54, '') }).addTo(spotLayer)
            .on('click', () => send({ type: 'spotPress', spotId: spot.id }));
        });
      }
      function renderFriends() {
        friendLayer.clearLayers();
        friends.filter((friend) => friend.city === city).slice(0, 1).forEach((friend) => {
          const html = '<div class="friend-pin"><img alt="" src="' + esc(friend.avatar) + '"><span>' + esc(friend.name) + '</span></div>';
          L.marker([friend.latitude, friend.longitude], { icon: icon(html, 52, 62, '') }).addTo(friendLayer);
        });
      }
      function renderFootprint() {
        heatLayer.clearLayers(); districtLayer.clearLayers();
        if (!footprint) return;
        const groups = new Map();
        spots.forEach((spot) => {
          L.circle([spot.latitude, spot.longitude], { radius: 260, color: '#66bbff', weight: 1, opacity: .22, fillColor: '#66bbff', fillOpacity: .1 }).addTo(heatLayer);
          const name = spot.district || spot.city;
          const group = groups.get(name) || { count: 0, latitude: 0, longitude: 0 };
          group.count++; group.latitude += spot.latitude; group.longitude += spot.longitude; groups.set(name, group);
        });
        groups.forEach((group, name) => {
          const html = '<div class="district-pin">' + esc(name) + ' · ' + group.count + '</div>';
          L.marker([group.latitude / group.count, group.longitude / group.count], { icon: icon(html, 100, 30, '') }).addTo(districtLayer);
        });
      }
      function renderFlow() {
        flowLayer.clearLayers();
        if (flowSpots.length >= 2) L.polyline(flowSpots.map((spot) => [spot.latitude, spot.longitude]), { color: '#9dd7ff', weight: 4, opacity: .95, lineCap: 'round', lineJoin: 'round' }).addTo(flowLayer);
        flowSpots.slice(0, 3).forEach((spot, index) => {
          const html = '<div class="flow-pin">' + (index + 1) + '</div>';
          L.marker([spot.latitude, spot.longitude], { icon: icon(html, 32, 32, '') }).addTo(flowLayer)
            .on('click', () => send({ type: 'spotPress', spotId: spot.id }));
        });
        renderSpots();
        if (flowSpots.length > 1) map.fitBounds(flowSpots.map((spot) => [spot.latitude, spot.longitude]), { padding: [64, 48], maxZoom: 16 });
        else if (flowSpots.length === 1) map.flyTo([flowSpots[0].latitude, flowSpots[0].longitude], 16);
      }
      function setFootprint(next) {
        if (footprint === next) return;
        footprint = next; renderFootprint(); renderSpots(); send({ type: 'footprintChange', active: next });
      }
      function apply(command) {
        if (!command) return;
        if (command.type === 'update') {
          if (command.spots) spots = command.spots;
          if (command.friends) friends = command.friends;
          if (Object.prototype.hasOwnProperty.call(command, 'selectedSpotId')) selectedId = command.selectedSpotId;
          if (command.city) city = command.city;
          renderSpots(); renderFriends(); renderFootprint();
          if (Object.prototype.hasOwnProperty.call(command, 'flowSpots')) { flowSpots = command.flowSpots || []; renderFlow(); }
        }
        if (command.type === 'flyTo' && command.coordinate) map.flyTo([command.coordinate.latitude, command.coordinate.longitude], command.zoom || 16);
        if (command.type === 'resetCompass' && command.coordinate) map.panTo([command.coordinate.latitude, command.coordinate.longitude]);
        if (command.type === 'showFlow') { flowSpots = command.spots || []; renderFlow(); }
        if (command.type === 'clearFlow') { flowSpots = []; renderFlow(); }
      }
      window.addEventListener('message', (event) => {
        const wrapped = event.data;
        if (!native && wrapped && wrapped.source === 'rove-map') return;
        try { apply(typeof wrapped === 'string' ? JSON.parse(wrapped) : wrapped); } catch (_) {}
      });
      document.addEventListener('message', (event) => { try { apply(JSON.parse(event.data)); } catch (_) {} });
      window.addEventListener('rove-map-command', (event) => apply(event.detail));
      map.on('zoomend', () => setFootprint(map.getZoom() < 13));
      renderSpots(); renderFriends(); renderFlow();
      map.whenReady(() => send({ type: 'ready' }));
    })();
  </script>
</body>
</html>`;
}
