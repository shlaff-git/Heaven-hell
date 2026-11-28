import { SaveManager } from '../core/SaveManager';
import { BLESSING_MAP, CREATURES, CREATURE_MAP, SEED_COSTS } from '../data/meta';

/** Purchases and achievement unlocks for the Sanctum. All functions save immediately. */
export const Progression = {
  get essence() { return SaveManager.data.essence; },

  hasCreature(id: string) { return SaveManager.data.meta.creatures.includes(id); },

  /** Grants any creatures whose achievement condition is now met. Returns newly unlocked names. */
  checkAchievements(): string[] {
    const meta = SaveManager.data.meta;
    const fresh: string[] = [];
    for (const c of CREATURES) {
      if (!meta.creatures.includes(c.id) && c.achievement?.test(SaveManager.data)) { meta.creatures.push(c.id); fresh.push(c.name); }
    }
    if (fresh.length) SaveManager.save();
    return fresh;
  },

  buyCreature(id: string): boolean {
    const c = CREATURE_MAP[id];
    if (!c || this.hasCreature(id) || SaveManager.data.essence < c.cost) return false;
    SaveManager.data.essence -= c.cost;
    SaveManager.data.meta.creatures.push(id);
    SaveManager.save();
    return true;
  },

  blessingRank(id: string) { return SaveManager.data.meta.blessings[id] ?? 0; },

  nextBlessingCost(id: string): number | null {
    const b = BLESSING_MAP[id];
    const r = this.blessingRank(id);
    return r < b.costs.length ? b.costs[r] : null;
  },

  buyBlessing(id: string): boolean {
    const cost = this.nextBlessingCost(id);
    if (cost === null || SaveManager.data.essence < cost) return false;
    SaveManager.data.essence -= cost;
    SaveManager.data.meta.blessings[id] = this.blessingRank(id) + 1;
    SaveManager.save();
    return true;
  },

  hasSeed(id: string) { return SaveManager.data.meta.seeds.includes(id); },

  buySeed(id: string): boolean {
    const cost = SEED_COSTS[id];
    if (cost === undefined || this.hasSeed(id) || SaveManager.data.essence < cost) return false;
    SaveManager.data.essence -= cost;
    SaveManager.data.meta.seeds.push(id);
    SaveManager.save();
    return true;
  },
};
