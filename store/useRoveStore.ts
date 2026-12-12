import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CITY_REGIONS, SEED_COLLECTIONS, SEED_SPOTS } from '../data/seed';
import type { Collection, MapsApp, Spot } from '../types';
import type { Coord } from '../utils/spots';

export interface UserProfile {
  name: string;
  handle: string;
  isGuest: boolean;
}

export interface Prefs {
  proximityRadar: boolean;
  islandAlerts: boolean;
  mapsApp: MapsApp;
}

interface FocusRequest {
  spotId: string;
  nonce: number;
}

interface RoveState {
  // persisted
  spots: Spot[];
  collections: Collection[];
  hasOnboarded: boolean;
  user: UserProfile;
  prefs: Prefs;
  isPro: boolean;
  shortlist: string[];
  // session only
  hydrated: boolean;
  userLocation: Coord | null;
  focusRequest: FocusRequest | null;
  collectionFilter: string | null;
  activeRouteId: string | null;
  city: keyof typeof CITY_REGIONS;

  completeOnboarding: (mode: 'apple' | 'guest') => void;
  resetOnboarding: () => void;
  resetData: () => void;
  addSpot: (spot: Omit<Spot, 'id' | 'savedAt'>) => { id: string; existed: boolean };
  addCollection: (name: string) => string;
  setPref: <K extends keyof Prefs>(key: K, value: Prefs[K]) => void;
  setPro: (value: boolean) => void;
  toggleShortlist: (id: string, on?: boolean) => void;
  clearShortlist: () => void;
  setUserLocation: (loc: Coord | null) => void;
  requestFocus: (spotId: string) => void;
  setCollectionFilter: (id: string | null) => void;
  setActiveRoute: (id: string | null) => void;
  setCity: (city: keyof typeof CITY_REGIONS) => void;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const useRoveStore = create<RoveState>()(
  persist(
    (set, get) => ({
      spots: SEED_SPOTS,
      collections: SEED_COLLECTIONS,
      hasOnboarded: false,
      user: { name: 'Alex Tan', handle: '@alextan', isGuest: false },
      prefs: { proximityRadar: true, islandAlerts: true, mapsApp: 'apple' },
      isPro: false,
      shortlist: [],
      hydrated: false,
      userLocation: null,
      focusRequest: null,
      collectionFilter: null,
      activeRouteId: null,
      city: 'Singapore',

      completeOnboarding: (mode) =>
        set({
          hasOnboarded: true,
          user:
            mode === 'apple'
              ? { name: 'Alex Tan', handle: '@alextan', isGuest: false }
              : { name: 'Guest', handle: '@guest', isGuest: true },
        }),
      resetOnboarding: () => set({ hasOnboarded: false }),
      resetData: () =>
        set({
          spots: SEED_SPOTS,
          collections: SEED_COLLECTIONS,
          shortlist: [],
          collectionFilter: null,
          focusRequest: null,
        }),

      addSpot: (input) => {
        const existing = get().spots.find(
          (s) => s.name.toLowerCase() === input.name.toLowerCase(),
        );
        if (existing) return { id: existing.id, existed: true };
        const baseId = slug(input.name) || 'spot';
        const id = get().spots.some((s) => s.id === baseId) ? `${baseId}-${Date.now()}` : baseId;
        const spot: Spot = { ...input, id, savedAt: Date.now() };
        set((s) => ({ spots: [spot, ...s.spots] }));
        return { id, existed: false };
      },

      addCollection: (name) => {
        const trimmed = name.trim();
        const found = get().collections.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
        if (found) return found.id;
        const base = slug(trimmed) || 'list';
        const id = get().collections.some((c) => c.id === base) ? `${base}-${Date.now()}` : base;
        set((s) => ({
          collections: [...s.collections, { id, name: trimmed, cover: '', friends: 0 }],
        }));
        return id;
      },

      setPref: (key, value) => set((s) => ({ prefs: { ...s.prefs, [key]: value } })),
      setPro: (value) => set({ isPro: value }),
      toggleShortlist: (id, on) =>
        set((s) => {
          const has = s.shortlist.includes(id);
          const want = on ?? !has;
          if (want === has) return s;
          return { shortlist: want ? [...s.shortlist, id] : s.shortlist.filter((x) => x !== id) };
        }),
      clearShortlist: () => set({ shortlist: [] }),
      setUserLocation: (loc) => set({ userLocation: loc }),
      requestFocus: (spotId) => set({ focusRequest: { spotId, nonce: Date.now() } }),
      setCollectionFilter: (id) => set({ collectionFilter: id }),
      setActiveRoute: (id) => set({ activeRouteId: id }),
      setCity: (city) => set({ city, userLocation: null }),
    }),
    {
      name: 'rove-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<RoveState>;
        if (version < 2) {
          const spotIds = new Set((state.spots ?? []).map((spot) => spot.id));
          const collectionIds = new Set((state.collections ?? []).map((collection) => collection.id));
          return {
            ...state,
            spots: [...(state.spots ?? []), ...SEED_SPOTS.filter((spot) => !spotIds.has(spot.id))],
            collections: [...(state.collections ?? []), ...SEED_COLLECTIONS.filter((collection) => !collectionIds.has(collection.id))],
            city: state.city ?? 'Singapore',
          } as RoveState;
        }
        return state as RoveState;
      },
      partialize: (s) => ({
        spots: s.spots,
        collections: s.collections,
        hasOnboarded: s.hasOnboarded,
        user: s.user,
        prefs: s.prefs,
        isPro: s.isPro,
        shortlist: s.shortlist,
        city: s.city,
      }),
      onRehydrateStorage: () => () => {
        useRoveStore.setState({ hydrated: true });
      },
    },
  ),
);

export function selectCollectionCover(c: Collection, spots: Spot[]): string {
  if (c.cover) return c.cover;
  return spots.find((s) => s.collections.includes(c.id))?.photo ?? '';
}
