export type LaneIndex = -1 | 0 | 1;

export type GamePhase =
  | 'menu'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'revive_offer'
  | 'gameover';

export type SectorId = 'mumbai' | 'delhi' | 'jaipur';

export type PowerUpType = 'magnet' | 'jetpack' | 'shoes' | 'multiplier';

export type ObstacleKind =
  | 'low_barrier'
  | 'high_arch'
  | 'full_barrier'
  | 'parked_bus'
  | 'bus_ramp'
  | 'moving_auto'
  | 'moving_bus';

export interface CharacterDef {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  skinColor: number;
  shirtColor: number;
  pantsColor: number;
  accentColor: number;
  shoeColor: number;
  headgear: 'cap' | 'shades' | 'bandana' | 'visor';
}

export interface BoardDef {
  id: string;
  name: string;
  subtitle: string;
  cost: number;
  primaryColor: number;
  trimColor: number;
  glowColor: number;
}

export interface UpgradeDef {
  id: PowerUpType;
  name: string;
  hindiTag: string;
  description: string;
  icon: string;
  baseDuration: number;
  perLevelBonus: number;
  maxLevel: number;
  costs: number[];
}

export interface MissionDef {
  id: string;
  title: string;
  metric:
    | 'coins'
    | 'distance'
    | 'jumps'
    | 'rolls'
    | 'powerups'
    | 'boards'
    | 'nearMisses';
  target: number;
}

export interface SaveData {
  highScore: number;
  totalCoins: number;
  keys: number;
  hoverboards: number;
  selectedCharacter: string;
  unlockedCharacters: string[];
  selectedBoard: string;
  unlockedBoards: string[];
  selectedSector: SectorId;
  upgrades: Record<PowerUpType, number>;
  missionSetIndex: number;
  missionProgress: Record<string, number>;
  completedMissionsInSet: string[];
  baseMultiplier: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  totalRuns: number;
  bestDistance: number;
}

export interface ActivePowerUpState {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface RunHudState {
  phase: GamePhase;
  score: number;
  coins: number;
  distance: number;
  multiplier: number;
  sector: SectorId;
  sectorName: string;
  activePowerUps: ActivePowerUpState[];
  hoverboardRemaining: number;
  hoverboardDuration: number;
  stumbleTimer: number;
  keysRemaining: number;
  hoverboardsStock: number;
  reviveCountdown: number;
  revivesUsed: number;
  newHighScore: boolean;
  speedKmh: number;
  nearMisses: number;
  toastText: string | null;
}
