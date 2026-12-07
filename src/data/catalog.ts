import type {
  BoardDef,
  CharacterDef,
  MissionDef,
  PowerUpType,
  SectorId,
  UpgradeDef,
} from '../types';

export interface SectorTheme {
  id: SectorId;
  name: string;
  hindiSub: string;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  ambientColor: number;
  sunColor: number;
  roadColor: number;
  curbColor: number;
  buildingPalette: number[];
  trimPalette: number[];
  busColor: number;
  busStripe: number;
  bannerText: string;
}

export const SECTORS: Record<SectorId, SectorTheme> = {
  mumbai: {
    id: 'mumbai',
    name: 'Mumbai Bazaar',
    hindiSub: 'Marine Drive & Colaba Market',
    skyTop: 0x1d4ed8,
    skyBottom: 0xfdba74,
    fogColor: 0xfed7aa,
    ambientColor: 0xffe8c2,
    sunColor: 0xfff3d1,
    roadColor: 0x262b38,
    curbColor: 0xfacc15,
    buildingPalette: [0xfef3c7, 0xfde68a, 0xbae6fd, 0xfecdd3, 0xe2e8f0],
    trimPalette: [0xea580c, 0x0284c7, 0x16a34a, 0xd97706],
    busColor: 0xdc2626,
    busStripe: 0xfef08a,
    bannerText: 'MUMBAI CHAI & SNACKS',
  },
  delhi: {
    id: 'delhi',
    name: 'Old Delhi Chowk',
    hindiSub: 'Chandni Chowk & Red Fort',
    skyTop: 0x7c2d12,
    skyBottom: 0xfb923c,
    fogColor: 0xfdba74,
    ambientColor: 0xffd7b5,
    sunColor: 0xffb347,
    roadColor: 0x2a2426,
    curbColor: 0xf97316,
    buildingPalette: [0xb91c1c, 0xc2410c, 0xfef3c7, 0xd97706, 0x9a3412],
    trimPalette: [0xfbbf24, 0x15803d, 0xfef08a, 0xec4899],
    busColor: 0x16a34a,
    busStripe: 0xfacc15,
    bannerText: 'CHANDNI CHOWK JALEBI',
  },
  jaipur: {
    id: 'jaipur',
    name: 'Jaipur Cyber-Chowk',
    hindiSub: 'Pink City & Metro Boulevard',
    skyTop: 0x1e1b4b,
    skyBottom: 0xec4899,
    fogColor: 0x3b1d5e,
    ambientColor: 0xe9d5ff,
    sunColor: 0xf9a8d4,
    roadColor: 0x1e2030,
    curbColor: 0x38bdf8,
    buildingPalette: [0xf472b6, 0xfb7185, 0xfda4af, 0x334155, 0x475569],
    trimPalette: [0x22d3ee, 0xfde047, 0xa855f7, 0xf97316],
    busColor: 0x2563eb,
    busStripe: 0x38bdf8,
    bannerText: 'PINK CITY METRO LINE',
  },
};

export const SECTOR_ORDER: SectorId[] = ['mumbai', 'delhi', 'jaipur'];

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'aarav',
    name: 'Aarav',
    subtitle: 'Colaba Street Kid',
    cost: 0,
    skinColor: 0xc68652,
    shirtColor: 0xf97316,
    pantsColor: 0x1e3a8a,
    accentColor: 0xfacc15,
    shoeColor: 0xffffff,
    headgear: 'cap',
  },
  {
    id: 'meera',
    name: 'Meera',
    subtitle: 'Bollywood Groove',
    cost: 250,
    skinColor: 0xd09260,
    shirtColor: 0xec4899,
    pantsColor: 0x0f172a,
    accentColor: 0x22d3ee,
    shoeColor: 0xf472b6,
    headgear: 'shades',
  },
  {
    id: 'raju',
    name: 'Raju',
    subtitle: 'Chai-Tapri Sprinter',
    cost: 600,
    skinColor: 0xb97745,
    shirtColor: 0x16a34a,
    pantsColor: 0x334155,
    accentColor: 0xef4444,
    shoeColor: 0xfacc15,
    headgear: 'bandana',
  },
  {
    id: 'vikram',
    name: 'Vikram',
    subtitle: 'Bengaluru Cyber-Dash',
    cost: 1200,
    skinColor: 0xc88a58,
    shirtColor: 0x1e293b,
    pantsColor: 0x090d16,
    accentColor: 0x38bdf8,
    shoeColor: 0x22d3ee,
    headgear: 'visor',
  },
];

export const BOARDS: BoardDef[] = [
  {
    id: 'gully-cruiser',
    name: 'Gully Cruiser',
    subtitle: 'Classic Saffron & Teal Patla',
    cost: 0,
    primaryColor: 0xf97316,
    trimColor: 0xfacc15,
    glowColor: 0x38bdf8,
  },
  {
    id: 'auto-turbo',
    name: 'Auto-Turbo',
    subtitle: 'Kaali-Peeli Street Thruster',
    cost: 300,
    primaryColor: 0xfacc15,
    trimColor: 0x111827,
    glowColor: 0x22c55e,
  },
  {
    id: 'lotus-neon',
    name: 'Lotus Glide',
    subtitle: 'Jaipur Pink Neon Board',
    cost: 800,
    primaryColor: 0xec4899,
    trimColor: 0xfef08a,
    glowColor: 0xa855f7,
  },
];

export const UPGRADES: Record<PowerUpType, UpgradeDef> = {
  magnet: {
    id: 'magnet',
    name: 'Chumbak Magnet',
    hindiTag: 'Coin Magnet',
    description: 'Pulls all nearby ₹ Coins across all 3 lanes.',
    icon: '🧲',
    baseDuration: 10,
    perLevelBonus: 2.5,
    maxLevel: 5,
    costs: [150, 350, 650, 1100],
  },
  jetpack: {
    id: 'jetpack',
    name: 'Chai-Jetpack',
    hindiTag: 'Skyline Thruster',
    description: 'Soar above traffic through golden sky coin trails.',
    icon: '🚀',
    baseDuration: 8,
    perLevelBonus: 2,
    maxLevel: 5,
    costs: [200, 450, 800, 1300],
  },
  shoes: {
    id: 'shoes',
    name: 'Jadoo Shoes',
    hindiTag: 'Super Sneakers',
    description: 'Spring-loaded leaps straight onto bus rooftops.',
    icon: '👟',
    baseDuration: 11,
    perLevelBonus: 2.5,
    maxLevel: 5,
    costs: [150, 350, 650, 1100],
  },
  multiplier: {
    id: 'multiplier',
    name: '2× Masala Boost',
    hindiTag: 'Score Multiplier',
    description: 'Doubles your live score multiplier while active.',
    icon: '⚡',
    baseDuration: 12,
    perLevelBonus: 2.5,
    maxLevel: 5,
    costs: [180, 400, 750, 1200],
  },
};

export const MISSION_SETS: MissionDef[][] = [
  [
    { id: 'm1_coins', title: 'Collect 60 ₹ Coins', metric: 'coins', target: 60 },
    { id: 'm1_jumps', title: 'Jump 15 times', metric: 'jumps', target: 15 },
    { id: 'm1_dist', title: 'Run 450 meters', metric: 'distance', target: 450 },
  ],
  [
    { id: 'm2_rolls', title: 'Roll under 10 obstacles', metric: 'rolls', target: 10 },
    { id: 'm2_power', title: 'Grab 3 Power-Ups', metric: 'powerups', target: 3 },
    { id: 'm2_coins', title: 'Collect 140 ₹ Coins', metric: 'coins', target: 140 },
  ],
  [
    { id: 'm3_boards', title: 'Ride 2 Hoverboards', metric: 'boards', target: 2 },
    { id: 'm3_near', title: 'Score 4 Near-Misses', metric: 'nearMisses', target: 4 },
    { id: 'm3_dist', title: 'Run 1,000 meters', metric: 'distance', target: 1000 },
  ],
  [
    { id: 'm4_coins', title: 'Collect 260 ₹ Coins', metric: 'coins', target: 260 },
    { id: 'm4_power', title: 'Grab 6 Power-Ups', metric: 'powerups', target: 6 },
    { id: 'm4_jumps', title: 'Jump 40 times', metric: 'jumps', target: 40 },
  ],
];

export const HOVERBOARD_PACK_COST = 60;
export const HOVERBOARD_DURATION = 25;
export const LANE_WIDTH = 2.85;
export const BUS_ROOF_Y = 3.05;
