import { EVOLUTIONS, EVOLUTION_MAP, type EvolutionDef } from '../data/evolutions';
import type { BranchKey, EvoHooks } from '../data/evoTypes';
import { baseStats, clampStats, type Stats } from '../core/Stats';
import type { Rarity } from '../core/types';
import type { BuildInfo } from '../gfx/PlayerVisual';
import { SaveManager } from '../core/SaveManager';
import { SEED_COSTS } from '../data/meta';

export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 100, rare: 48, epic: 20, legendary: 7 };
/** Potency gained when a level is taken at a given rarity. Potency scales that evolution's effects. */
export const RARITY_POTENCY: Record<Rarity, number> = { common: 0, rare: 0.08, epic: 0.16, legendary: 0.3 };
/** Heaven and Hell picks needed (each) before the Abyss awakens. */
export const ABYSS_THRESHOLD = 4;

export interface Offer {
  id: string;
  def?: EvolutionDef;
  nextLevel: number;
  /** rolled rarity for this card (never below the evolution's base rarity) */
  rarity: Rarity;
  /** this pick asks the player to choose a specialisation */
  branchPick?: boolean;
  filler?: 'feast' | 'essence';
}

export const FILLERS: Record<string, { name: string; desc: string; icon: string }> = {
  feast: { name: 'Gorge', desc: 'Restore 40% of your health', icon: 'ic_feast' },
  essence: { name: 'Soul Shard', desc: '+4 Essence (kept after the run)', icon: 'ic_essence' },
};

type HookName = keyof EvoHooks;

export class EvolutionSystem {
  levels: Record<string, number> = {};
  order: string[] = [];
  branches: Record<string, BranchKey> = {};
  potencyBonus: Record<string, number> = {};
  heaven = 0;
  hell = 0;
  abyss = 0;
  /** permanent run growth from Abyssal Hunger */
  growth = 0;
  /** rarity luck from Mutagenic Blood */
  luck = 0;
  /** rarer cards deeper in the world (set from the biome you level up in) */
  depthLuck = 0;
  private hooked: { def: EvolutionDef; hooks: EvoHooks }[] = [];
  /** newly unlocked synergies / abyss evolutions guaranteed a slot in the next offer */
  private guaranteed: string[] = [];
  private seenUnlocks = new Set<string>();
  /** cards the player banished: never offered again this run */
  banished = new Set<string>();

  /** evolutions that bring their own way of dealing damage */
  static isWeapon(def?: EvolutionDef) { return !!def?.weapon; }
  weaponCount() { return this.order.filter((id) => EvolutionSystem.isWeapon(EVOLUTION_MAP[id])).length; }
  /**
   * How many fresh attack cards a normal level-up must show, so bad luck can never leave you without a way to fight:
   * none owned → at least one (two from level 4); one owned by level 4 → two until you have a second.
   */
  weaponNeed(playerLevel: number) {
    const w = this.weaponCount();
    if (w === 0) return playerLevel >= 4 ? 2 : 1;
    if (w === 1 && playerLevel >= 4) return playerLevel >= 6 ? 2 : 1;
    return 0;
  }

  level(id: string) { return this.levels[id] || 0; }
  branch(id: string): BranchKey | undefined { return this.branches[id]; }
  potency(id: string) { return 1 + (this.potencyBonus[id] || 0); }
  get abyssAwake() { return this.heaven >= ABYSS_THRESHOLD && this.hell >= ABYSS_THRESHOLD; }

  owned(): EvolutionDef[] { return this.order.map((id) => EVOLUTION_MAP[id]); }

  /** sealed evolutions must be unlocked in the Sanctum first */
  static unlocked(id: string) { return !SEED_COSTS[id] || SaveManager.data.meta.seeds.includes(id); }

  canOffer(def: EvolutionDef, playerLevel: number, allowRelic = false): boolean {
    const lvl = this.level(def.id);
    if (def.relic && !allowRelic) return false;
    if (this.banished.has(def.id)) return false;
    if (!EvolutionSystem.unlocked(def.id)) return false;
    if (lvl >= def.maxLevel) return false;
    if (def.minPlayerLevel && playerLevel < def.minPlayerLevel) return false;
    if (def.abyss && !this.abyssAwake) return false;
    if (def.requires && !def.requires.every((r) => this.level(r) > 0)) return false;
    if (def.excludes && def.excludes.some((x) => this.level(x) > 0)) return false;
    if (lvl === 0 && this.order.some((id) => EVOLUTION_MAP[id].excludes?.includes(def.id))) return false;
    if (def.category === 'ultimate' && lvl === 0 && this.order.some((id) => EVOLUTION_MAP[id].category === 'ultimate')) return false;
    return true;
  }

  /** Build-dependent weighting: owned evolutions and matching affinities are favoured, hybrids stay possible. */
  weight(def: EvolutionDef): number {
    let w = RARITY_WEIGHT[def.rarity] * (def.weight ?? 1);
    if (this.level(def.id) > 0) w *= 2.3;
    const same = def.affinity === 'heaven' ? this.heaven : def.affinity === 'hell' ? this.hell : def.affinity === 'abyss' ? this.abyss : 0;
    const other = def.affinity === 'heaven' ? this.hell : def.affinity === 'hell' ? this.heaven : 0;
    if (def.affinity !== 'neutral') w *= Math.max(0.65, 1 + 0.12 * Math.min(same, 10) - 0.03 * Math.min(other, 10));
    if (def.synergy && this.level(def.id) === 0) w *= 4;   // a freshly unlocked combination should show up soon
    if (def.abyss && this.level(def.id) === 0) w *= 2.5;
    // adaptive: fresh attacks are likelier while you have few, rarer once you have plenty
    if (EvolutionSystem.isWeapon(def) && this.level(def.id) === 0) {
      const n = this.weaponCount();
      w *= n === 0 ? 2.2 : n === 1 ? 1.6 : n === 2 ? 1.2 : n >= 5 ? 0.6 : 1;
    }
    return w;
  }

  rollRarity(def: EvolutionDef, rng: () => number): Rarity {
    const r = rng();
    const luck = 1 + this.luck * 0.5 + this.depthLuck;
    const rolled: Rarity = r < 0.015 * luck ? 'legendary' : r < 0.06 * luck ? 'epic' : r < 0.2 * luck ? 'rare' : 'common';
    return RARITY_ORDER[Math.max(RARITY_ORDER.indexOf(rolled), RARITY_ORDER.indexOf(def.rarity))];
  }

  rollOffers(playerLevel: number, count = 3, rng: () => number = Math.random, opts: { filter?: (d: EvolutionDef) => boolean; minRarity?: Rarity; relics?: boolean } = {}): Offer[] {
    const pool = EVOLUTIONS.filter((d) => this.canOffer(d, playerLevel, opts.relics) && (!opts.filter || opts.filter(d)));
    const floor = RARITY_ORDER.indexOf(opts.minRarity ?? 'common');
    const roll = (d: EvolutionDef) => RARITY_ORDER[Math.max(floor, RARITY_ORDER.indexOf(this.rollRarity(d, rng)))];
    const weights = pool.map((d) => this.weight(d));
    const offers: Offer[] = [];
    // a freshly unlocked synergy or abyss evolution always gets one card
    while (!opts.filter && this.guaranteed.length) {
      const id = this.guaranteed.shift()!;
      const idx = pool.findIndex((d) => d.id === id);
      if (idx < 0) continue;
      const def = pool[idx];
      offers.push({ id, def, nextLevel: 1, rarity: roll(def) });
      pool.splice(idx, 1);
      weights.splice(idx, 1);
      break;
    }
    const wantNew = playerLevel <= 14 && this.order.length < 9;
    while (offers.length < count && pool.length) {
      let total = 0;
      for (const w of weights) total += w;
      let r = rng() * total;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { idx = i; break; } }
      if (wantNew && offers.length === count - 1 && !offers.some((o) => o.nextLevel === 1)) {
        const fresh = pool.findIndex((d) => this.level(d.id) === 0);
        if (fresh >= 0) idx = fresh;
      }
      const def = pool[idx];
      const nextLevel = this.level(def.id) + 1;
      offers.push({ id: def.id, def, nextLevel, rarity: roll(def), branchPick: !!def.branch && nextLevel === def.branch.at });
      pool.splice(idx, 1);
      weights.splice(idx, 1);
    }
    // attack guarantee: swap trailing non-attack cards (never a guaranteed synergy) for fresh attacks
    if (!opts.filter) {
      const fresh = (o: Offer) => EvolutionSystem.isWeapon(o.def) && o.nextLevel === 1;
      let need = Math.min(count, this.weaponNeed(playerLevel)) - offers.filter(fresh).length;
      for (let i = offers.length - 1; i >= 0 && need > 0; i--) {
        const o = offers[i];
        if (fresh(o) || o.def?.synergy || (o.def?.abyss && o.nextLevel === 1)) continue;
        const cand = pool.map((d, k) => [d, weights[k]] as const).filter(([d]) => EvolutionSystem.isWeapon(d) && this.level(d.id) === 0);
        if (!cand.length) break;
        let total = 0;
        for (const [, w] of cand) total += w;
        let r = rng() * total;
        let pick = cand[0][0];
        for (const [d, w] of cand) { r -= w; if (r <= 0) { pick = d; break; } }
        const k = pool.indexOf(pick);
        pool.splice(k, 1); weights.splice(k, 1);
        offers[i] = { id: pick.id, def: pick, nextLevel: 1, rarity: roll(pick) };
        need--;
      }
    }
    const fillers: ('feast' | 'essence')[] = ['feast', 'essence'];
    while (offers.length < count && fillers.length) {
      const f = fillers.shift()!;
      offers.push({ id: f, filler: f, nextLevel: 1, rarity: 'common' });
    }
    return offers;
  }

  /** Applies a chosen evolution. Returns true if newly acquired. */
  choose(id: string, rarity: Rarity = 'common', branch?: BranchKey): boolean {
    const def = EVOLUTION_MAP[id];
    if (!def) return false;
    const isNew = !this.levels[id];
    this.levels[id] = Math.min(def.maxLevel, (this.levels[id] || 0) + 1);
    if (isNew) this.order.push(id);
    if (branch && def.branch && !this.branches[id]) this.branches[id] = branch;
    this.potencyBonus[id] = (this.potencyBonus[id] || 0) + (RARITY_POTENCY[rarity] ?? 0);
    if (def.affinity === 'heaven') this.heaven++;
    else if (def.affinity === 'hell') this.hell++;
    else if (def.affinity === 'abyss') this.abyss++;
    if (id === 'mutagenic_blood' && this.levels[id] >= 2) this.luck = 1;
    for (const d of EVOLUTIONS) {
      if (this.seenUnlocks.has(d.id) || this.level(d.id)) continue;
      if (!EvolutionSystem.unlocked(d.id)) continue;
      const unlockedSyn = d.synergy && d.requires!.every((r) => this.level(r) > 0);
      const unlockedAbyss = d.abyss && !d.synergy && !d.relic && this.abyssAwake && d.category !== 'ultimate';
      if (unlockedSyn) { this.seenUnlocks.add(d.id); this.guaranteed.push(d.id); }
      else if (unlockedAbyss && !EVOLUTIONS.some((x) => x.abyss && this.seenUnlocks.has(x.id))) { this.seenUnlocks.add(d.id); this.guaranteed.push(d.id); }
    }
    this.hooked = this.order.map((oid) => EVOLUTION_MAP[oid]).filter((d) => d.hooks).map((d) => ({ def: d, hooks: d.hooks! }));
    return isNew;
  }

  /** Removes one level of an evolution (it is lost entirely at level 0). */
  removeLevel(id: string) {
    const def = EVOLUTION_MAP[id];
    if (!def || !this.levels[id]) return;
    this.levels[id]--;
    if (def.affinity === 'heaven') this.heaven--;
    else if (def.affinity === 'hell') this.hell--;
    else if (def.affinity === 'abyss') this.abyss--;
    if (def.branch && this.levels[id] < def.branch.at) delete this.branches[id];
    if (this.levels[id] <= 0) { delete this.levels[id]; this.order = this.order.filter((o) => o !== id); }
    this.hooked = this.order.map((oid) => EVOLUTION_MAP[oid]).filter((d) => d.hooks).map((d) => ({ def: d, hooks: d.hooks! }));
  }

  /** Synergies newly made available by owning both parents (not yet owned). */
  availableSynergies(): EvolutionDef[] {
    return EVOLUTIONS.filter((d) => d.synergy && !this.level(d.id) && d.requires!.every((r) => this.level(r) > 0));
  }

  computeStats(): Stats {
    const s = baseStats();
    for (const id of this.order) {
      const def = EVOLUTION_MAP[id];
      if (!def.apply) continue;
      const before = { ...s };
      def.apply(s, this.levels[id], this.branches[id]);
      // rarity potency amplifies whatever this evolution changed
      const k = this.potency(id);
      if (k !== 1) for (const key of Object.keys(s) as (keyof Stats)[]) {
        if (key === 'dashCharges' || key === 'shieldCharges') continue;
        const d = s[key] - before[key];
        if (d !== 0) s[key] = before[key] + d * k;
      }
    }
    const totalLevels = Object.values(this.levels).reduce((a, b) => a + b, 0);
    s.size += Math.min(0.45, totalLevels * 0.01);
    s.damage *= 1 + this.growth * 0.01;
    s.maxHp += this.growth * 2;
    return clampStats(s);
  }

  /** Dispatches an event to every owned evolution with that hook. */
  each<K extends HookName>(name: K, fn: (hook: NonNullable<EvoHooks[K]>, level: number, def: EvolutionDef) => void) {
    for (const h of this.hooked) {
      const f = h.hooks[name];
      if (f) fn(f as NonNullable<EvoHooks[K]>, this.levels[h.def.id], h.def);
    }
  }

  buildInfo(): BuildInfo {
    return { levels: { ...this.levels }, branches: { ...this.branches }, heaven: this.heaven, hell: this.hell, abyss: this.abyss };
  }
}
