import { EVOLUTIONS, EVOLUTION_MAP, type EvolutionDef } from '../data/evolutions';
import { baseStats, clampStats, type Stats } from '../core/Stats';
import type { Rarity } from '../core/types';
import type { BuildInfo } from '../gfx/PlayerVisual';

export const RARITY_WEIGHT: Record<Rarity, number> = { common: 100, rare: 48, epic: 20, legendary: 6 };

/** A card offered on level-up. Filler cards appear when the evolution pool runs dry. */
export interface Offer {
  id: string;
  def?: EvolutionDef;
  nextLevel: number;
  filler?: 'feast' | 'essence';
}

export const FILLERS: Record<string, { name: string; desc: string; icon: string }> = {
  feast: { name: 'Gorge', desc: 'Restore 40% of your health', icon: 'ic_feast' },
  essence: { name: 'Soul Shard', desc: '+4 Essence (kept after the run)', icon: 'ic_essence' },
};

export class EvolutionSystem {
  levels: Record<string, number> = {};
  /** order in which evolutions were first taken */
  order: string[] = [];
  heaven = 0;
  hell = 0;
  abyss = 0;

  level(id: string) { return this.levels[id] || 0; }

  owned(): EvolutionDef[] { return this.order.map((id) => EVOLUTION_MAP[id]); }

  canOffer(def: EvolutionDef, playerLevel: number): boolean {
    const lvl = this.level(def.id);
    if (lvl >= def.maxLevel) return false;
    if (def.minPlayerLevel && playerLevel < def.minPlayerLevel) return false;
    if (def.requires && !def.requires.every((r) => this.level(r) > 0)) return false;
    if (def.excludes && def.excludes.some((x) => this.level(x) > 0)) return false;
    // only one ultimate per run (it occupies the single ultimate button)
    if (def.category === 'ultimate' && lvl === 0 && this.order.some((id) => EVOLUTION_MAP[id].category === 'ultimate')) return false;
    return true;
  }

  /** Build-dependent weighting: owned evolutions and matching affinities are favoured, hybrids stay possible. */
  weight(def: EvolutionDef): number {
    let w = RARITY_WEIGHT[def.rarity] * (def.weight ?? 1);
    if (this.level(def.id) > 0) w *= 1.6;
    const same = def.affinity === 'heaven' ? this.heaven : def.affinity === 'hell' ? this.hell : def.affinity === 'abyss' ? this.abyss : 0;
    const other = def.affinity === 'heaven' ? this.hell : def.affinity === 'hell' ? this.heaven : 0;
    if (def.affinity !== 'neutral') w *= Math.max(0.65, 1 + 0.12 * Math.min(same, 10) - 0.03 * Math.min(other, 10));
    if (def.requires) w *= 1.5; // combinations you've unlocked should show up
    return w;
  }

  rollOffers(playerLevel: number, count = 3, rng: () => number = Math.random): Offer[] {
    const pool = EVOLUTIONS.filter((d) => this.canOffer(d, playerLevel));
    const offers: Offer[] = [];
    const weights = pool.map((d) => this.weight(d));
    // guarantee at least one brand-new evolution while early, so builds broaden
    const wantNew = playerLevel <= 12 && this.order.length < 8;
    while (offers.length < count && pool.length) {
      let total = 0;
      for (let i = 0; i < pool.length; i++) total += weights[i];
      let r = rng() * total;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { idx = i; break; } }
      if (wantNew && offers.length === count - 1 && !offers.some((o) => o.nextLevel === 1)) {
        const fresh = pool.findIndex((d) => this.level(d.id) === 0);
        if (fresh >= 0) idx = fresh;
      }
      const def = pool[idx];
      offers.push({ id: def.id, def, nextLevel: this.level(def.id) + 1 });
      pool.splice(idx, 1);
      weights.splice(idx, 1);
    }
    const fillers: Offer['filler'][] = ['feast', 'essence'];
    while (offers.length < count && fillers.length) {
      const f = fillers.shift()!;
      offers.push({ id: f, filler: f, nextLevel: 1 });
    }
    return offers;
  }

  /** Applies a chosen evolution. Returns true if it was newly acquired. */
  choose(id: string): boolean {
    const def = EVOLUTION_MAP[id];
    if (!def) return false;
    const isNew = !this.levels[id];
    this.levels[id] = Math.min(def.maxLevel, (this.levels[id] || 0) + 1);
    if (isNew) this.order.push(id);
    if (def.affinity === 'heaven') this.heaven++;
    else if (def.affinity === 'hell') this.hell++;
    else if (def.affinity === 'abyss') this.abyss++;
    return isNew;
  }

  computeStats(): Stats {
    const s = baseStats();
    for (const id of this.order) {
      const def = EVOLUTION_MAP[id];
      def.apply?.(s, this.levels[id]);
    }
    // creatures physically grow as they evolve
    const totalLevels = Object.values(this.levels).reduce((a, b) => a + b, 0);
    s.size += Math.min(0.45, totalLevels * 0.012);
    return clampStats(s);
  }

  buildInfo(): BuildInfo {
    return { levels: { ...this.levels }, heaven: this.heaven, hell: this.hell, abyss: this.abyss };
  }
}
