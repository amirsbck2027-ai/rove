import { IMPORT_TEMPLATES, DEMO_TIKTOK_URL } from '../data/seed';
import type { Category, PriceTier, Source } from '../types';
import { hashString } from '../utils/spots';

export interface ParsedLink {
  valid: boolean;
  source: Source;
}

export interface ExtractedSpot {
  name: string;
  category: Category;
  cuisine: string;
  price: PriceTier;
  photo: string;
  note: string;
  latitude: number;
  longitude: number;
  source: Source;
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

function hostOf(raw: string): { host: string; path: string } | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const m = withProto.match(/^https?:\/\/([^/?#]+)([^#]*)/i);
  if (!m || !m[1].includes('.')) return null;
  return { host: m[1].toLowerCase(), path: m[2] ?? '' };
}

export function parseLink(raw: string): ParsedLink {
  const h = hostOf(raw);
  if (!h) return { valid: false, source: 'tiktok' };
  for (const entry of HOSTS) {
    if (entry.test.test(h.host)) {
      // Google hosts only count when they are Maps links.
      if (/google\./i.test(h.host) && !/\/maps/i.test(h.path)) return { valid: false, source: 'maps' };
      return { valid: true, source: entry.source };
    }
  }
  return { valid: false, source: 'tiktok' };
}

export function shortenUrl(raw: string): string {
  return raw.trim().replace(/^https?:\/\/(www\.)?/i, '');
}

/**
 * Simulated 400 ms extraction. A real build would call a resolver service that
 * reads the video caption / geotag; here the result is deterministic per link,
 * and Maps links contribute their real coordinates and place name.
 */
export function extractSpot(raw: string): Promise<ExtractedSpot> {
  const { source } = parseLink(raw);
  const index = raw.trim() === DEMO_TIKTOK_URL ? 0 : hashString(raw) % IMPORT_TEMPLATES.length;
  const tpl = IMPORT_TEMPLATES[index];
  const draft: ExtractedSpot = { ...tpl, source };

  const coord =
    raw.match(/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/) ??
    raw.match(/[?&](?:ll|q|daddr|center)=(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/);
  if (coord) {
    draft.latitude = parseFloat(coord[1]);
    draft.longitude = parseFloat(coord[2]);
  }
  const place = raw.match(/\/place\/([^/@?]+)/);
  if (place) {
    try {
      draft.name = decodeURIComponent(place[1].replace(/\+/g, ' '));
    } catch {
      draft.name = place[1].replace(/\+/g, ' ');
    }
  }
  return new Promise((resolve) => setTimeout(() => resolve(draft), 400));
}
