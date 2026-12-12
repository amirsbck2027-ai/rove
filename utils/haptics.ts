import * as Haptics from 'expo-haptics';

export function lightImpact() {
  try {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch {
    // Haptics may be unavailable in Expo Go or on some devices.
  }
}

export function mediumImpact() {
  try {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  } catch {
    // Haptics may be unavailable in Expo Go or on some devices.
  }
}
