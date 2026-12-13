export type Category = 'food' | 'coffee' | 'bar';
export type Source = 'tiktok' | 'instagram' | 'maps';
export type PriceTier = 1 | 2 | 3;
export type WaitStatus = 'no-wait' | 'short' | 'busy';
export type SpotVote = 'worth-it' | 'overhyped';

export interface Spot {
  id: string;
  name: string;
  category: Category;
  cuisine: string;
  price: PriceTier;
  latitude: number;
  longitude: number;
  city: string;
  photo: string;
  rating: number;
  /** Hours 0-24. `closesAt` may exceed 24 for after-midnight closing (25 = 1 AM). */
  opensAt: number;
  closesAt: number;
  source: Source;
  note: string;
  collections: string[];
  savedBy: string[];
  visited: boolean;
  savedAt: number;
  realScore?: number;
  liveWait?: number;
  waitStatus?: WaitStatus;
  insiderTip?: string;
  district?: string;
  userVote?: SpotVote | null;
}

export interface Friend {
  id: string;
  name: string;
  avatar: string;
  latitude: number;
  longitude: number;
  city: string;
}

export interface Collection {
  id: string;
  name: string;
  cover: string;
  friends: number;
}

export type MapsApp = 'apple' | 'google';
