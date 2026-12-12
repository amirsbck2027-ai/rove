import { router } from 'expo-router';

/** Dismiss a modal route; falls back to the tabs if there is no history (deep link). */
export function dismissModal() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
