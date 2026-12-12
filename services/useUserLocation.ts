import * as Location from 'expo-location';
import { useEffect } from 'react';
import { useRoveStore } from '../store/useRoveStore';

/**
 * Foreground location. Permission is requested once, in context (when the map
 * mounts). If denied the app falls back to the demo anchor in `resolveAnchor`.
 */
export function useUserLocation() {
  const setUserLocation = useRoveStore((s) => s.setUserLocation);
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || cancelled) return;
        const last = await Location.getLastKnownPositionAsync();
        if (last && !cancelled) setUserLocation(last.coords);
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Balanced, distanceInterval: 15 },
          (pos) => setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
        );
      } catch {
        // Location unavailable: the demo anchor keeps distances meaningful.
      }
    })();
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, [setUserLocation]);
}
