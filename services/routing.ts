import type { Coord } from '../utils/spots';

type OsrmResponse = {
  code?: string;
  routes?: { geometry?: { coordinates?: [number, number][] } }[];
};

/** Fetch a walking route from OSRM, with a straight line when routing is unavailable. */
export async function getWalkingRoute(start: Coord, end: Coord): Promise<Coord[]> {
  const fallback = [start, end];
  try {
    const url = `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?overview=full&geometries=geojson`;
    const response = await fetch(url);
    if (!response.ok) return fallback;
    const data = (await response.json()) as OsrmResponse;
    const points = data.routes?.[0]?.geometry?.coordinates;
    if (data.code !== 'Ok' || !points?.length) return fallback;
    return points.map(([longitude, latitude]) => ({ latitude, longitude }));
  } catch {
    return fallback;
  }
}
