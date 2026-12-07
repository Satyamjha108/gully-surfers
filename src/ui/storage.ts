import { MISSION_SETS, UPGRADES } from '../data/catalog';
import type { MissionDef, PowerUpType, SaveData } from '../types';

const STORAGE_KEY = 'gully_surfers_save_v1';

const DEFAULT_SAVE: SaveData = {
  highScore: 0,
  totalCoins: 100,
  keys: 3,
  hoverboards: 3,
  selectedCharacter: 'aarav',
  unlockedCharacters: ['aarav'],
  selectedBoard: 'gully-cruiser',
  unlockedBoards: ['gully-cruiser'],
  selectedSector: 'mumbai',
  upgrades: {
    magnet: 1,
    jetpack: 1,
    shoes: 1,
    multiplier: 1,
  },
  missionSetIndex: 0,
  missionProgress: {},
  completedMissionsInSet: [],
  baseMultiplier: 1,
  musicEnabled: true,
  sfxEnabled: true,
  totalRuns: 0,
  bestDistance: 0,
};

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      upgrades: {
        ...DEFAULT_SAVE.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      missionProgress: { ...(parsed.missionProgress ?? {}) },
      unlockedCharacters: Array.isArray(parsed.unlockedCharacters)
        ? parsed.unlockedCharacters
        : ['aarav'],
      unlockedBoards: Array.isArray(parsed.unlockedBoards)
        ? parsed.unlockedBoards
        : ['gully-cruiser'],
      completedMissionsInSet: Array.isArray(parsed.completedMissionsInSet)
        ? parsed.completedMissionsInSet
        : [],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveSaveData(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function getPowerUpDuration(save: SaveData, type: PowerUpType): number {
  const def = UPGRADES[type];
  const level = Math.max(1, Math.min(def.maxLevel, save.upgrades[type] ?? 1));
  return def.baseDuration + (level - 1) * def.perLevelBonus;
}

export function getActiveMissions(save: SaveData): MissionDef[] {
  const idx = save.missionSetIndex % MISSION_SETS.length;
  return MISSION_SETS[idx];
}

export function applyMissionProgress(
  save: SaveData,
  deltas: Partial<Record<MissionDef['metric'], number>>,
): { newlyCompleted: MissionDef[]; leveledUpSet: boolean } {
  const missions = getActiveMissions(save);
  const newlyCompleted: MissionDef[] = [];

  for (const m of missions) {
    if (save.completedMissionsInSet.includes(m.id)) continue;
    const add = deltas[m.metric] ?? 0;
    if (add <= 0) continue;
    const prev = save.missionProgress[m.id] ?? 0;
    const next = Math.min(m.target, prev + add);
    save.missionProgress[m.id] = next;
    if (next >= m.target) {
      save.completedMissionsInSet.push(m.id);
      newlyCompleted.push(m);
    }
  }

  let leveledUpSet = false;
  if (save.completedMissionsInSet.length >= missions.length) {
    save.baseMultiplier = Math.min(30, save.baseMultiplier + 1);
    save.keys += 1;
    save.missionSetIndex += 1;
    save.completedMissionsInSet = [];
    save.missionProgress = {};
    leveledUpSet = true;
  }

  return { newlyCompleted, leveledUpSet };
}
