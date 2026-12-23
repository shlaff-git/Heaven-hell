import { L } from '../core/i18n';
import { SaveManager } from '../core/SaveManager';
import { BLESSING_MAP, CREATURES, CREATURE_MAP, SEED_COSTS } from '../data/meta';
import { MILESTONES, NEIGHBOURS, STARS, STAR_MAP, TROPHIES, type StarDef } from '../data/constellation';

export type StarState = 'owned' | 'available' | 'locked' | 'hidden';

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

  // ── constellation ──
  starOwned(st: StarDef): boolean {
    const m = SaveManager.data.meta;
    switch (st.kind) {
      case 'heart': return true;
      case 'blessing': return (m.blessings[st.ref] ?? 0) >= (st.rank ?? 1);
      case 'seed': return m.seeds.includes(st.ref);
      case 'creature': return m.creatures.includes(st.ref);
      case 'boon': return m.boons.includes(st.ref);
    }
  },

  /** why a star cannot be bought yet (null when it can be, given enough essence) */
  starBlocker(st: StarDef): string | null {
    const d = SaveManager.data;
    if (this.starOwned(st)) return 'Already lit';
    if (st.rank && st.rank > 1 && (d.meta.blessings[st.ref] ?? 0) < st.rank - 1) return L`Needs rank ${st.rank - 1} first`;
    if (!NEIGHBOURS[st.id].some((n) => this.starOwned(STAR_MAP[n]))) return 'Light a linked star first';
    if (st.milestone && !MILESTONES[st.milestone].test(d)) return MILESTONES[st.milestone].label;
    return null;
  },

  starState(st: StarDef): StarState {
    if (this.starOwned(st)) return 'owned';
    if (st.branch === 'abyss' && !SaveManager.data.meta.abyssAwakened) return 'hidden';
    return this.starBlocker(st) === null ? 'available' : 'locked';
  },

  buyStar(id: string): boolean {
    const st = STAR_MAP[id];
    const d = SaveManager.data;
    if (!st || this.starState(st) !== 'available' || d.essence < st.cost) return false;
    d.essence -= st.cost;
    if (st.kind === 'blessing') d.meta.blessings[st.ref] = st.rank ?? 1;
    else if (st.kind === 'seed') d.meta.seeds.push(st.ref);
    else if (st.kind === 'creature') d.meta.creatures.push(st.ref);
    else if (st.kind === 'boon') d.meta.boons.push(st.ref);
    SaveManager.save();
    return true;
  },

  /** the cheapest star you can buy now, else the cheapest one you can work toward */
  featuredStar(): StarDef | null {
    const open = STARS.filter((s) => this.starState(s) === 'available').sort((a, b) => a.cost - b.cost);
    return open[0] ?? null;
  },

  // ── trophies ──
  trophyEarned(id: string) { const t = TROPHIES.find((x) => x.id === id)!; return t.test(SaveManager.data); },
  trophyClaimed(id: string) { return SaveManager.data.meta.trophies.includes(id); },
  claimableTrophies() { return TROPHIES.filter((t) => !this.trophyClaimed(t.id) && t.test(SaveManager.data)); },

  claimTrophy(id: string): boolean {
    const t = TROPHIES.find((x) => x.id === id);
    const d = SaveManager.data;
    if (!t || this.trophyClaimed(id) || !t.test(d)) return false;
    d.meta.trophies.push(id);
    if (t.reward.essence) d.essence += t.reward.essence;
    if (t.reward.boon && !d.meta.boons.includes(t.reward.boon)) d.meta.boons.push(t.reward.boon);
    if (t.reward.creature) {
      // already bought its star: pay essence instead
      if (d.meta.creatures.includes(t.reward.creature)) d.essence += 100;
      else d.meta.creatures.push(t.reward.creature);
    }
    SaveManager.save();
    return true;
  },

  buySeed(id: string): boolean {
    const cost = SEED_COSTS[id];
    if (cost === undefined || this.hasSeed(id) || SaveManager.data.essence < cost) return false;
    SaveManager.data.essence -= cost;
    SaveManager.data.meta.seeds.push(id);
    SaveManager.save();
    return true;
  },
};
