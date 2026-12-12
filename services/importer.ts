import { Platform } from 'react-native';
import type { Category, PriceTier, Source } from '../types';
import type { Coord } from '../utils/spots';

/** Default geocoding bias: central Singapore (Tanjong Pagar / Chinatown). */
export const SINGAPORE_BIAS: Coord = { latitude: 1.2834, longitude: 103.8442 };

const FALLBACK_PHOTOS: Record<Category, string> = {
  food: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
  coffee: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80',
  bar: 'https://images.unsplash.com/photo-1470337458703-46ad1756a187?auto=format&fit=crop&w=900&q=80',
};

export interface ParsedLink {
  valid: boolean;
  source: Source;
  /** Extracted URL even when pasted inside TikTok/IG share text. */
  url: string;
  /** Non-URL text accompanying a pasted share snippet. */
  extraText: string;
}

export interface PlaceCandidate {
  id: string;
  name: string;
  address: string;
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  category: Category;
  cuisine: string;
  price: PriceTier;
}

export interface LinkExtraction {
  source: Source;
  resolvedUrl: string;
  videoTitle: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  detectedQuery: string;
  /** Matched real geocoded place, or null if user should pick via live search. */
  matchedPlace: PlaceCandidate | null;
  /** Additional real geocoded matches to offer as 1-tap picks. */
  suggestions: PlaceCandidate[];
  /** Human-readable status hint for the UI. */
  statusNote: string;
}

const HOSTS: { test: RegExp; source: Source }[] = [
  { test: /(^|\.)tiktok\.com$/i, source: 'tiktok' },
  { test: /(^|\.)instagram\.com$/i, source: 'instagram' },
  { test: /(^|\.)instagr\.am$/i, source: 'instagram' },
  { test: /(^|\.)maps\.app\.goo\.gl$/i, source: 'maps' },
  { test: /(^|\.)maps\.apple\.com$/i, source: 'maps' },
  { test: /(^|\.)google\.[a-z.]+$/i, source: 'maps' },
  { test: /(^|\.)goo\.gl$/i, source: 'maps' },
];

const CITY_HINTS: { test: RegExp; city: string; coord: Coord }[] = [
  { test: /\b(singapore|sg|sgfood|sgfoodie|sgcafe|tiong bahru|tanjong pagar|joo chiat|bugis|orchard|chinatown|keong saik|haji lane|dempsey|katong|somerset|clarke quay|holland village)\b/i, city: 'Singapore', coord: SINGAPORE_BIAS },
  { test: /\b(tokyo|shibuya|shinjuku|ginza|ebisu|daikanyama|harajuku|roppongi|shimokitazawa|nakameguro|asakusa)\b/i, city: 'Tokyo', coord: { latitude: 35.6595, longitude: 139.7005 } },
  { test: /\b(seoul|hongdae|seongsu|itaewon|gangnam|myeongdong)\b/i, city: 'Seoul', coord: { latitude: 37.5665, longitude: 126.978 } },
  { test: /\b(bangkok|bkk|thonglor|sukhumvit|ari)\b/i, city: 'Bangkok', coord: { latitude: 13.7563, longitude: 100.5018 } },
  { test: /\b(kuala lumpur|kl|klfoodie|bukit bintang|bangsar|petaling)\b/i, city: 'Kuala Lumpur', coord: { latitude: 3.139, longitude: 101.6869 } },
  { test: /\b(london|soho|shoreditch|covent garden)\b/i, city: 'London', coord: { latitude: 51.5072, longitude: -0.1276 } },
  { test: /\b(new york|nyc|manhattan|brooklyn|soho nyc)\b/i, city: 'New York', coord: { latitude: 40.7128, longitude: -74.006 } },
];

function extractUrlFromText(raw: string): { url: string; extraText: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  if (match) {
    const url = match[0].replace(/[),.!?;:]+$/, '');
    const extraText = trimmed.replace(match[0], ' ').replace(/\s+/g, ' ').trim();
    return { url, extraText };
  }
  const bare = trimmed.match(/\b((?:vt\.|vm\.|www\.|m\.)?(?:tiktok\.com|instagram\.com|instagr\.am|maps\.app\.goo\.gl|maps\.apple\.com|google\.[a-z.]+\/maps|goo\.gl\/maps)\/[^\s]*)/i);
  if (bare) {
    const url = `https://${bare[1].replace(/[),.!?;:]+$/, '')}`;
    const extraText = trimmed.replace(bare[0], ' ').replace(/\s+/g, ' ').trim();
    return { url, extraText };
  }
  return { url: trimmed, extraText: '' };
}

function hostOf(url: string): { host: string; path: string } | null {
  if (!url || /\s/.test(url)) return null;
  const withProto = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const m = withProto.match(/^https?:\/\/([^/?#]+)([^#]*)/i);
  if (!m || !m[1].includes('.')) return null;
  return { host: m[1].toLowerCase(), path: m[2] ?? '' };
}

export function parseLink(raw: string): ParsedLink {
  const { url, extraText } = extractUrlFromText(raw);
  const h = hostOf(url);
  if (!h) return { valid: false, source: 'tiktok', url: '', extraText };
  for (const entry of HOSTS) {
    if (entry.test.test(h.host)) {
      if (/google\./i.test(h.host) && !/\/maps/i.test(h.path)) {
        return { valid: false, source: 'maps', url: '', extraText };
      }
      const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      return { valid: true, source: entry.source, url: normalized, extraText };
    }
  }
  return { valid: false, source: 'tiktok', url: '', extraText };
}

export function shortenUrl(raw: string): string {
  const { url } = extractUrlFromText(raw);
  return url.trim().replace(/^https?:\/\/(www\.)?/i, '');
}

export function fallbackPhotoForCategory(category: Category): string {
  return FALLBACK_PHOTOS[category];
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .trim();
}

function inferCategoryAndCuisine(name: string, osmKey?: string, osmValue?: string, hint = ''): {
  category: Category;
  cuisine: string;
  price: PriceTier;
} {
  const joined = `${name} ${osmValue ?? ''} ${hint}`.toLowerCase();
  if (
    osmValue === 'cafe' ||
    osmValue === 'bakery' ||
    osmValue === 'coffee_shop' ||
    /\b(coffee|roaster|roasters|cafe|café|espresso|matcha|hojicha|bakery|patisserie|tea house|kissaten)\b/i.test(joined)
  ) {
    const cuisine = /bakery|patisserie/i.test(joined) ? 'Bakery' : 'Cafe';
    return { category: 'coffee', cuisine, price: 1 };
  }
  if (
    osmValue === 'bar' ||
    osmValue === 'pub' ||
    osmValue === 'nightclub' ||
    osmValue === 'biergarten' ||
    /\b(bar|pub|cocktail|speakeasy|wine|lounge|highball|brewery|taproom)\b/i.test(joined)
  ) {
    return { category: 'bar', cuisine: 'Cocktail Bar', price: 3 };
  }
  if (/\b(ramen)\b/i.test(joined)) return { category: 'food', cuisine: 'Ramen', price: 2 };
  if (/\b(izakaya|yakitori|sushi|omakase|japanese)\b/i.test(joined)) {
    return { category: 'food', cuisine: 'Japanese', price: 2 };
  }
  if (/\b(hawker|chicken rice|laksa|kopitiam|dim sum|zi char|bak kut teh|nasi lemak)\b/i.test(joined)) {
    return { category: 'food', cuisine: 'Local', price: 1 };
  }
  if (/\b(steak|grill|bbq|smokehouse|burnt ends)\b/i.test(joined)) {
    return { category: 'food', cuisine: 'Grill', price: 3 };
  }
  if (/\b(italian|pasta|pizza|trattoria|osteria)\b/i.test(joined)) {
    return { category: 'food', cuisine: 'Italian', price: 2 };
  }
  if (osmKey === 'amenity' && osmValue && osmValue !== 'restaurant') {
    const pretty = osmValue.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    return { category: 'food', cuisine: pretty, price: 2 };
  }
  return { category: 'food', cuisine: 'Restaurant', price: 2 };
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    locality?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

function photonFeatureToCandidate(f: PhotonFeature, idx: number, hint = ''): PlaceCandidate | null {
  const coords = f.geometry?.coordinates;
  const p = f.properties;
  if (!coords || coords.length < 2 || !p) return null;
  const [longitude, latitude] = coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const name = p.name?.trim() || [p.housenumber, p.street].filter(Boolean).join(' ').trim();
  if (!name) return null;
  const city = p.city || p.state || p.district || p.country || 'Singapore';
  const addressParts = [
    [p.housenumber, p.street].filter(Boolean).join(' '),
    p.locality && p.locality !== city ? p.locality : '',
    city,
  ].filter(Boolean);
  const { category, cuisine, price } = inferCategoryAndCuisine(name, p.osm_key, p.osm_value, hint);
  return {
    id: `${p.osm_type ?? 'p'}-${p.osm_id ?? idx}-${latitude.toFixed(4)}`,
    name,
    address: addressParts.join(', ') || city,
    city,
    country: p.country ?? '',
    latitude,
    longitude,
    category,
    cuisine,
    price,
  };
}

/** Live OpenStreetMap Photon place search (CORS-friendly on both iOS and Web). */
export async function searchPlaces(
  query: string,
  bias?: Coord | null,
  limit = 6,
): Promise<PlaceCandidate[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const params = new URLSearchParams({ q: trimmed, limit: String(limit) });
  const center = bias ?? SINGAPORE_BIAS;
  params.set('lat', center.latitude.toFixed(5));
  params.set('lon', center.longitude.toFixed(5));

  try {
    const res = await fetchWithTimeout(`https://photon.komoot.io/api/?${params.toString()}`, {}, 4500);
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const seen = new Set<string>();
    const results: PlaceCandidate[] = [];
    for (let i = 0; i < (data.features ?? []).length; i++) {
      const candidate = photonFeatureToCandidate(data.features![i], i, trimmed);
      if (!candidate) continue;
      const key = `${candidate.name.toLowerCase()}|${candidate.city.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(candidate);
    }
    return results;
  } catch {
    return [];
  }
}

async function reverseGeocode(coord: Coord): Promise<PlaceCandidate | null> {
  // Prefer Photon reverse (CORS-safe everywhere) and fall back to Nominatim on native.
  try {
    const res = await fetchWithTimeout(
      `https://photon.komoot.io/reverse?lat=${coord.latitude}&lon=${coord.longitude}`,
      {},
      4000,
    );
    if (res.ok) {
      const data = (await res.json()) as { features?: PhotonFeature[] };
      const first = data.features?.[0];
      const mapped = first ? photonFeatureToCandidate(first, 0) : null;
      if (mapped) return { ...mapped, latitude: coord.latitude, longitude: coord.longitude };
    }
  } catch {
    // try fallback
  }

  if (Platform.OS === 'web') return null;
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coord.latitude}&lon=${coord.longitude}`,
      { headers: { 'User-Agent': 'RoveApp/1.0' } },
      4000,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: { city?: string; town?: string; state?: string; country?: string; road?: string };
    };
    const name = data.name?.trim() || data.display_name?.split(',')[0]?.trim();
    if (!name) return null;
    const city =
      data.address?.city ||
      data.address?.town ||
      data.address?.state ||
      data.address?.country ||
      'Singapore';
    const { category, cuisine, price } = inferCategoryAndCuisine(name);
    return {
      id: `rev-${coord.latitude.toFixed(5)}-${coord.longitude.toFixed(5)}`,
      name,
      address: [data.address?.road, city].filter(Boolean).join(', ') || city,
      city,
      country: data.address?.country ?? '',
      latitude: coord.latitude,
      longitude: coord.longitude,
      category,
      cuisine,
      price,
    };
  } catch {
    return null;
  }
}

function parseMapsCoordsAndName(url: string): { coord: Coord | null; name: string | null } {
  const coordMatch =
    url.match(/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/) ??
    url.match(/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/) ??
    url.match(/[?&](?:ll|sll|daddr|center|q)=(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/);
  const coord: Coord | null = coordMatch
    ? { latitude: parseFloat(coordMatch[1]), longitude: parseFloat(coordMatch[2]) }
    : null;

  let name: string | null = null;
  const placeMatch = url.match(/\/place\/([^/@?]+)/);
  if (placeMatch) {
    try {
      name = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
    } catch {
      name = placeMatch[1].replace(/\+/g, ' ').trim();
    }
  } else {
    const qMatch = url.match(/[?&]q=([^&]+)/);
    if (qMatch) {
      const decoded = decodeURIComponent(qMatch[1].replace(/\+/g, ' ')).trim();
      if (!/^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(decoded)) {
        name = decoded;
      }
    }
  }
  return { coord, name };
}

async function resolveRedirect(url: string): Promise<string> {
  if (Platform.OS === 'web') return url;
  try {
    const res = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
        },
      },
      4500,
    );
    return res.url || url;
  } catch {
    return url;
  }
}

async function fetchTikTokMeta(url: string): Promise<{
  title: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  resolvedUrl: string;
}> {
  const isShort = /(^https?:\/\/)?(vt\.|vm\.)?tiktok\.com\/t\//i.test(url) || /(vt|vm)\.tiktok\.com/i.test(url);
  const resolvedUrl = isShort ? await resolveRedirect(url) : url;

  const tryOembed = async (endpoint: string) => {
    try {
      const res = await fetchWithTimeout(endpoint, {}, 4500);
      if (!res.ok) return null;
      const json = (await res.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      if (json.title || json.author_name || json.thumbnail_url) {
        return {
          title: json.title?.trim() || null,
          authorName: json.author_name?.trim() || null,
          thumbnailUrl: json.thumbnail_url?.trim() || null,
        };
      }
    } catch {
      return null;
    }
    return null;
  };

  const primary = await tryOembed(`https://www.tiktok.com/oembed?url=${encodeURIComponent(resolvedUrl)}`);
  if (primary?.title) {
    return { ...primary, resolvedUrl };
  }

  const secondary = await tryOembed(`https://noembed.com/embed?url=${encodeURIComponent(resolvedUrl)}`);
  if (secondary?.title || secondary?.thumbnailUrl) {
    return {
      title: primary?.title ?? secondary.title,
      authorName: primary?.authorName ?? secondary.authorName,
      thumbnailUrl: primary?.thumbnailUrl ?? secondary.thumbnailUrl,
      resolvedUrl,
    };
  }

  // Native fallback: inspect OpenGraph tags directly if oEmbed returned minimal fields.
  if (Platform.OS !== 'web') {
    try {
      const htmlRes = await fetchWithTimeout(
        resolvedUrl,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
          },
        },
        4500,
      );
      if (htmlRes.ok) {
        const html = (await htmlRes.text()).slice(0, 60000);
        const ogTitle =
          html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
          html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
          null;
        const ogImage =
          html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
          null;
        return {
          title: primary?.title ?? (ogTitle ? decodeHtmlEntities(ogTitle) : null),
          authorName: primary?.authorName ?? null,
          thumbnailUrl: primary?.thumbnailUrl ?? (ogImage ? decodeHtmlEntities(ogImage) : null),
          resolvedUrl,
        };
      }
    } catch {
      // ignore
    }
  }

  return {
    title: primary?.title ?? null,
    authorName: primary?.authorName ?? null,
    thumbnailUrl: primary?.thumbnailUrl ?? null,
    resolvedUrl,
  };
}

async function fetchInstagramMeta(url: string): Promise<{
  title: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  resolvedUrl: string;
}> {
  if (Platform.OS !== 'web') {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          redirect: 'follow',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
          },
        },
        4500,
      );
      const resolvedUrl = res.url || url;
      if (res.ok) {
        const html = (await res.text()).slice(0, 60000);
        const rawTitle =
          html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
          html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
          null;
        const rawImage =
          html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ??
          null;
        const cleaned = rawTitle ? decodeHtmlEntities(rawTitle).replace(/^Instagram\s*$/i, '').trim() : null;
        return {
          title: cleaned || null,
          authorName: null,
          thumbnailUrl: rawImage ? decodeHtmlEntities(rawImage) : null,
          resolvedUrl,
        };
      }
      return { title: null, authorName: null, thumbnailUrl: null, resolvedUrl };
    } catch {
      // ignore
    }
  }
  return { title: null, authorName: null, thumbnailUrl: null, resolvedUrl: url };
}

function detectCityHint(text: string): { city: string; coord: Coord } | null {
  for (const h of CITY_HINTS) {
    if (h.test.test(text)) return { city: h.city, coord: h.coord };
  }
  return null;
}

/** Pull likely venue names out of a TikTok/IG caption without fabricating names. */
function extractPlaceQueriesFromCaption(caption: string): string[] {
  const candidates: string[] = [];
  const push = (raw?: string) => {
    if (!raw) return;
    const cleaned = raw
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/#[a-z0-9_]+/gi, ' ')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/\b(pov|tiktok|reel|video|must try|best|hidden gem|viral|food review|foodie|check out|on tiktok)\b/gi, ' ')
      .replace(/[|•·—–]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '');
    if (cleaned.length >= 3 && cleaned.length <= 56 && !candidates.includes(cleaned)) {
      candidates.push(cleaned);
    }
  };

  // 1. Explicit pin emoji (e.g. "📍 Nylon Coffee Roasters" or "📍Burnt Ends, Singapore")
  const pinMatches = caption.matchAll(/📍\s*([^#\n\r]+)/g);
  for (const m of pinMatches) {
    push(m[1].split(/[|•\n]/)[0]);
  }

  // 2. Explicit "at <Place>" or "Location: <Place>" patterns
  const locMatch = caption.match(/(?:location|address|spot|venue)\s*[:\-]\s*([^#\n\r|•]+)/i);
  if (locMatch) push(locMatch[1]);

  const atMatch = caption.match(/\b(?:at|@)\s+([A-Z][A-Za-z0-9&'’\- ]{2,42})/);
  if (atMatch) push(atMatch[1]);

  // 3. Lead phrase before first hashtag if short and specific
  const beforeTags = caption.split('#')[0]?.split(/[\n\r|•]/)[0]?.trim();
  if (beforeTags && beforeTags.split(/\s+/).length <= 7) {
    push(beforeTags);
  }

  return candidates;
}

/**
 * Real link extraction pipeline:
 * - Maps links: resolves short URLs, extracts exact coordinates / place name, geocodes.
 * - TikTok / IG links: resolves short URLs, fetches real oEmbed / OG metadata,
 *   extracts candidate place names from caption, geocodes via Photon/Nominatim.
 * Never fabricates a random hardcoded venue when the link does not identify one.
 */
export async function extractFromLink(raw: string, userLocation?: Coord | null): Promise<LinkExtraction> {
  const parsed = parseLink(raw);
  const defaultBias = userLocation ?? SINGAPORE_BIAS;

  if (!parsed.valid) {
    return {
      source: 'tiktok',
      resolvedUrl: raw.trim(),
      videoTitle: null,
      authorName: null,
      thumbnailUrl: null,
      detectedQuery: '',
      matchedPlace: null,
      suggestions: [],
      statusNote: 'Paste a TikTok, Instagram, or Maps link, or search a place directly.',
    };
  }

  if (parsed.source === 'maps') {
    const resolvedUrl = /(maps\.app\.goo\.gl|goo\.gl)/i.test(parsed.url)
      ? await resolveRedirect(parsed.url)
      : parsed.url;
    const { coord, name } = parseMapsCoordsAndName(resolvedUrl);

    if (name) {
      const results = await searchPlaces(name, coord ?? defaultBias, 5);
      const top = results[0] ?? null;
      if (coord && top) {
        const matched: PlaceCandidate = { ...top, latitude: coord.latitude, longitude: coord.longitude };
        return {
          source: 'maps',
          resolvedUrl,
          videoTitle: name,
          authorName: null,
          thumbnailUrl: null,
          detectedQuery: name,
          matchedPlace: matched,
          suggestions: results.slice(1, 4),
          statusNote: 'Matched exact place from Maps link.',
        };
      }
      if (top) {
        return {
          source: 'maps',
          resolvedUrl,
          videoTitle: name,
          authorName: null,
          thumbnailUrl: null,
          detectedQuery: name,
          matchedPlace: top,
          suggestions: results.slice(1, 4),
          statusNote: 'Matched place from Maps link.',
        };
      }
      if (coord) {
        const rev = await reverseGeocode(coord);
        const { category, cuisine, price } = inferCategoryAndCuisine(name);
        const matched: PlaceCandidate = {
          id: `maps-${coord.latitude.toFixed(5)}-${coord.longitude.toFixed(5)}`,
          name,
          address: rev?.address ?? `${coord.latitude.toFixed(4)}, ${coord.longitude.toFixed(4)}`,
          city: rev?.city ?? 'Singapore',
          country: rev?.country ?? '',
          latitude: coord.latitude,
          longitude: coord.longitude,
          category,
          cuisine,
          price,
        };
        return {
          source: 'maps',
          resolvedUrl,
          videoTitle: name,
          authorName: null,
          thumbnailUrl: null,
          detectedQuery: name,
          matchedPlace: matched,
          suggestions: [],
          statusNote: 'Extracted exact coordinates from Maps link.',
        };
      }
    }

    if (coord) {
      const rev = await reverseGeocode(coord);
      if (rev) {
        return {
          source: 'maps',
          resolvedUrl,
          videoTitle: rev.name,
          authorName: null,
          thumbnailUrl: null,
          detectedQuery: rev.name,
          matchedPlace: rev,
          suggestions: [],
          statusNote: 'Reverse-geocoded exact coordinates from Maps link.',
        };
      }
    }

    return {
      source: 'maps',
      resolvedUrl,
      videoTitle: null,
      authorName: null,
      thumbnailUrl: null,
      detectedQuery: '',
      matchedPlace: null,
      suggestions: [],
      statusNote: 'Could not read coordinates from this short link — search the place below to pin it.',
    };
  }

  // TikTok or Instagram
  const meta =
    parsed.source === 'tiktok'
      ? await fetchTikTokMeta(parsed.url)
      : await fetchInstagramMeta(parsed.url);

  const combinedText = [meta.title, parsed.extraText].filter(Boolean).join(' ').trim();
  const cityHint = detectCityHint(combinedText);
  const bias = cityHint?.coord ?? defaultBias;
  const queries = combinedText ? extractPlaceQueriesFromCaption(combinedText) : [];

  for (const q of queries) {
    const queryWithCity =
      cityHint && !q.toLowerCase().includes(cityHint.city.toLowerCase())
        ? `${q} ${cityHint.city}`
        : q;
    const matches = await searchPlaces(queryWithCity, bias, 5);
    if (matches.length > 0) {
      // Only auto-select when the match name overlaps meaningfully with the extracted phrase.
      const qLower = q.toLowerCase();
      const top = matches[0];
      const topWords = top.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
      const confident =
        top.name.toLowerCase().includes(qLower) ||
        qLower.includes(top.name.toLowerCase()) ||
        topWords.some((w) => qLower.includes(w));

      return {
        source: parsed.source,
        resolvedUrl: meta.resolvedUrl,
        videoTitle: meta.title,
        authorName: meta.authorName,
        thumbnailUrl: meta.thumbnailUrl,
        detectedQuery: q,
        matchedPlace: confident ? top : null,
        suggestions: confident ? matches.slice(1, 4) : matches.slice(0, 4),
        statusNote: confident
          ? `Found "${top.name}" from video caption.`
          : 'Pick the exact place below or search by name.',
      };
    }
  }

  const statusNote = meta.title
    ? 'Caption read, but no exact venue name was tagged — search the place below to pin it accurately.'
    : parsed.source === 'instagram'
      ? 'Instagram hides captions without login — search the spot name below to pin it.'
      : 'Video metadata unavailable (private, short link on web, or blocked) — search the spot name below.';

  return {
    source: parsed.source,
    resolvedUrl: meta.resolvedUrl,
    videoTitle: meta.title,
    authorName: meta.authorName,
    thumbnailUrl: meta.thumbnailUrl,
    detectedQuery: queries[0] ?? '',
    matchedPlace: null,
    suggestions: [],
    statusNote,
  };
}
