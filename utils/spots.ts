import { CITY_REGIONS } from '../data/seed';
import type { PriceTier, Spot } from '../types';

export interface Coord {
  latitude: number;
  longitude: number;
}

/** Great-circle distance in metres. */
export function distanceMeters(a: Coord, b: Coord): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  const km = meters / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
}

/** Walking at ~4.8 km/h. */
export function walkMinutes(meters: number): number {
  return Math.max(1, Math.round(meters / 80));
}

export function priceLabel(tier: PriceTier): string {
  return '$'.repeat(tier);
}

export function formatHour(hour24: number): string {
  const h = Math.floor(hour24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

function currentHour(now: Date): number {
  return now.getHours() + now.getMinutes() / 60;
}

/** Handles venues that close after midnight (closesAt > 24). */
export function isOpen(spot: Spot, now: Date = new Date()): boolean {
  const h = currentHour(now);
  const within = (x: number) => x >= spot.opensAt && x < spot.closesAt;
  return within(h) || within(h + 24);
}

export function openStatus(spot: Spot, now: Date = new Date()) {
  const open = isOpen(spot, now);
  return {
    open,
    short: open ? `Open until ${formatHour(spot.closesAt)}` : `Opens ${formatHour(spot.opensAt)}`,
    badge: open ? `Open \u2022 Closes ${formatHour(spot.closesAt)}` : `Closed \u2022 Opens ${formatHour(spot.opensAt)}`,
  };
}

export const SOURCE_LABEL = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  maps: 'Maps',
} as const;

export const CATEGORY_LABEL = { food: 'Food', coffee: 'Coffee', bar: 'Bars' } as const;

/** Use actual GPS whenever available. The fixed Tokyo anchor is only for the demo before permission. */
export function resolveAnchor(userLocation: Coord | null, city: keyof typeof CITY_REGIONS = 'Singapore'): { coord: Coord; isReal: boolean } {
  if (userLocation) return { coord: userLocation, isReal: true };
  return { coord: CITY_REGIONS[city], isReal: false };
}

export function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(h);
}
