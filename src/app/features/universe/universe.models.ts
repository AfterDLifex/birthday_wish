export interface UniverseProgress {
  version: number;
  firstVisit: string;
  totalVisits: number;
  visitDates: string[];
  discoveredStars: string[];
  readLetters: string[];
  collectedFlowers: string[];
  viewedSurprises: string[];
  openedMemories: string[];
  skyWishes: SkyWish[];
  gardenWishes: GardenWish[];
}

export interface SkyWish {
  id: string;
  text: string;
  date: string;
}

export interface GardenWish {
  id: string;
  text: string;
  date: string;
}

export interface Constellation {
  id: string;
  name: string;
  message: string;
}

export interface StarDiscovery {
  id: string;
  title: string;
  description: string;
  reward: string;
  constellationId: string;
  x: number; // percent position on map
  y: number;
  size: number;
  unlockDate?: string;
  lockedHint?: string;
}

export interface DailyLetter {
  id: string;
  kind: 'reminder' | 'smile' | 'compliment' | 'poem' | 'motivation' | 'memory' | 'surprise' | 'happiness' | 'comfort' | 'romantic';
  title: string;
  message: string;
}

export interface Memory {
  id: string;
  title: string;
  date?: string;
  description: string;
  category: string;
  featured?: boolean;
}

export interface Flower {
  id: string;
  name: string;
  meaning: string;
  message: string;
  rarity: 'common' | 'rare' | 'special';
  unlockVisits?: number;
  unlockDate?: string;
}

export interface Book {
  id: string;
  shelf: string;
  title: string;
  excerpt: string;
  body: string;
}

export interface Surprise {
  id: string;
  title: string;
  description: string;
  body: string;
  requiresStars?: number;
}

export interface OpenWhenLetter {
  title: string;
  text: string;
}

export interface TimeCapsule {
  id: string;
  title: string;
  hint: string;
  message: string;
  unlockDate?: string;
  unlockDays?: number;
}

export interface Planet {
  id: string;
  name: string;
  symbol: string;
  message: string;
}

export interface TimelineEntry {
  date: string;
  title: string;
  text: string;
}
