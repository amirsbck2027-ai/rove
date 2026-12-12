/**
 * Live Activity / Dynamic Island bridge.
 *
 * Real Dynamic Island content requires ActivityKit, which needs a custom native
 * module (an EAS development build with a Widget Extension). Expo Go cannot ship
 * one, and Rove deliberately does NOT draw a fake island in-app: the system
 * island is the only island. These functions are therefore safe no-ops that
 * report `supported: false`, and the rest of the app only calls them through
 * this file so the swap is a single-file change.
 *
 * When ejecting to EAS Build, replace the bodies with calls to an ActivityKit
 * module (e.g. expo-live-activity / a local Expo module) such as:
 *   Activity.request({ attributes: { spotName }, content: { distance } })
 */
export interface ProximityActivityState {
  spotId: string;
  spotName: string;
  distanceMeters: number;
}

export const liveActivitySupported = false;

export async function startProximityActivity(_state: ProximityActivityState): Promise<boolean> {
  return false;
}

export async function updateProximityActivity(_state: ProximityActivityState): Promise<boolean> {
  return false;
}

export async function endProximityActivity(): Promise<void> {
  return;
}
