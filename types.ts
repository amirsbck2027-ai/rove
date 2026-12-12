export type Category = 'food' | 'coffee' | 'bar';
export type Source = 'tiktok' | 'instagram' | 'maps';
export type PriceTier = 1 | 2 | 3;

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
}

export interface Collection {
  id: string;
  name: string;
  cover: string;
  friends: number;
}

export type MapsApp = 'apple' | 'google';
