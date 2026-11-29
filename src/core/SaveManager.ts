/** Persistent save data (localStorage). Every access is guarded so private mode / blocked storage never breaks the game. */
export type QualitySetting = 'auto' | 'high' | 'low';

export interface Settings {
  autoAttack: boolean;
  sound: boolean;
  music: boolean;
  shake: boolean;
  vibration: boolean;
  numbers: boolean;
  quality: QualitySetting;
}

export interface SaveData {
  version: 1;
  settings: Settings;
  essence: number;
  stats: {
    runs: number;
    victories: number;
    bestTime: number;
    bestLevel: number;
    totalKills: number;
    totalEaten: number;
  };
  discovered: string[];
  /** permanent progression */
  meta: {
    creatures: string[];               // unlocked starting creatures
    blessings: Record<string, number>; // blessing id → rank
    seeds: string[];                   // unlocked (purchased) evolutions
    descentUnlocked: number;           // highest Descent tier available
    selected: { creature: string; descent: number };
    bosses: Record<string, number>;    // boss id → times defeated
    abyssAwakened: boolean;
    bestDescentWon: number;            // -1 = never won
    endings: Record<string, number>;   // ending id → times reached
    cleared: number[];                 // Descent tiers won at least once (first-clear rewards paid)
    mastery: Record<string, number>;   // creature id → mastery points
    looks: Record<string, { skin: string; variant: boolean }>; // creature id → chosen skin / start
    daily: { key: string; best: number; bestText: string; attempts: number };
    boons: string[];                   // constellation / trophy boons owned
    trophies: string[];                // trophies whose reward has been claimed
    biomes: string[];                  // biomes ever visited (Codex world section)
  };
}

const KEY = 'heavenhell_save_v1';

const fresh = (): SaveData => ({
  version: 1,
  settings: { autoAttack: true, sound: true, music: true, shake: true, vibration: true, numbers: true, quality: 'auto' },
  essence: 0,
  stats: { runs: 0, victories: 0, bestTime: 0, bestLevel: 0, totalKills: 0, totalEaten: 0 },
  discovered: [],
  meta: {
    creatures: ['hatchling'], blessings: {}, seeds: [], descentUnlocked: 0,
    selected: { creature: 'hatchling', descent: 0 }, bosses: {}, abyssAwakened: false, bestDescentWon: -1,
    endings: {}, cleared: [], mastery: {}, looks: {}, daily: { key: '', best: -1, bestText: '', attempts: 0 },
    boons: [], trophies: [], biomes: [],
  },
});

class SaveManagerImpl {
  data: SaveData = fresh();

  load(): SaveData {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = fresh();
        this.data = {
          ...base,
          ...parsed,
          settings: { ...base.settings, ...(parsed.settings || {}) },
          stats: { ...base.stats, ...(parsed.stats || {}) },
          discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
          meta: { ...base.meta, ...(parsed.meta || {}), selected: { ...base.meta.selected, ...(parsed.meta?.selected || {}) } },
        };
        const m = this.data.meta;
        // older saves: every tier up to the best win counts as cleared
        if (!parsed.meta?.cleared) m.cleared = Array.from({ length: Math.max(0, m.bestDescentWon + 1) }, (_, i) => i);
      }
    } catch {
      this.data = fresh();
    }
    return this.data;
  }

  save(): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* storage unavailable: progress lives for this session only */
    }
  }

  discover(id: string): boolean {
    if (this.data.discovered.includes(id)) return false;
    this.data.discovered.push(id);
    this.save();
    return true;
  }

  get settings(): Settings {
    return this.data.settings;
  }
}

export const SaveManager = new SaveManagerImpl();
