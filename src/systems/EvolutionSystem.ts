import { EVOLUTIONS, EVOLUTION_MAP, type EvolutionDef } from '../data/evolutions';
import type { BranchKey, EvoHooks } from '../data/evoTypes';
import { baseStats, clampStats, type Stats } from '../core/Stats';
import type { Rarity } from '../core/types';
import type { BuildInfo } from '../gfx/PlayerVisual';
import { SaveManager } from '../core/SaveManager';
import { SEED_COSTS } from '../data/meta';
import { perkFor, type Perk } from '../data/perks';
import { HookCtx } from '../core/HookCtx';
import { SEALED_BY, deedsDone, rarityCap } from '../data/unlocks';

export const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];
export const RARITY_WEIGHT: Record<Rarity, number> = { common: 100, rare: 48, epic: 20, legendary: 7 };
/** Potency gained when a level is taken at a given rarity. Potency scales that evolution's effects. */
export const RARITY_POTENCY: Record<Rarity, number> = { common: 0, rare: 0.12, epic: 0.25, legendary: 0.45 };
/** The Abyss awakens once the creature has a Heaven attack and a Hell attack both at this level. */
export const ABYSS_ATTACK_LEVEL = 5;
/** the lower bar for creatures born near the Abyss (Void Grub) or wearing the Crown of Two Thrones */
export const ABYSS_ATTACK_LEVEL_EASY = 4;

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


/** One line of a card's rarity preview: the change this pick makes at common vs at the rolled rarity. */
export interface PreviewLine { label: string; base: string; boosted: string; }

const pct = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
const num = (v: number, d = 0) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`;
/** how each stat is shown on a card: relative (% of current), points (absolute ×100), or flat */
const STAT_VIEW: { key: keyof Stats; label: string; kind: 'rel' | 'pts' | 'flat' | 'flat1' | 'inv' }[] = [
  { key: 'damage', label: 'Damage', kind: 'rel' },
  { key: 'maxHp', label: 'Max health', kind: 'flat' },
  { key: 'attackSpeed', label: 'Attack speed', kind: 'rel' },
  { key: 'moveSpeed', label: 'Speed', kind: 'rel' },
  { key: 'critChance', label: 'Crit chance', kind: 'pts' },
  { key: 'critMult', label: 'Crit damage', kind: 'pts' },
  { key: 'armor', label: 'Armour', kind: 'pts' },
  { key: 'regen', label: 'Regen /s', kind: 'flat1' },
  { key: 'lifesteal', label: 'Lifesteal', kind: 'pts' },
  { key: 'healing', label: 'Healing', kind: 'rel' },
  { key: 'range', label: 'Range', kind: 'rel' },
  { key: 'xpGain', label: 'Experience', kind: 'rel' },
  { key: 'pickupRadius', label: 'Magnet', kind: 'rel' },
  { key: 'dashCooldown', label: 'Dash recharge', kind: 'inv' },
  { key: 'cooldownMult', label: 'Ult cooldown', kind: 'inv' },
  { key: 'dashPower', label: 'Dash distance', kind: 'rel' },
  { key: 'shieldCooldown', label: 'Shield recharge', kind: 'inv' },
];

export class EvolutionSystem {
  levels: Record<string, number> = {};
  order: string[] = [];
  branches: Record<string, BranchKey> = {};
  potencyBonus: Record<string, number> = {};
  /** perks earned from epic / legendary picks, in order */
  perks: { id: string; perk: Perk }[] = [];
  heaven = 0;
  /** attack level each realm needs before the Abyss wakes, for this run */
  abyssNeed = ABYSS_ATTACK_LEVEL;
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

  /** the perk a pick grants: only once that rarity has been unsealed */
  static perkOf(def: EvolutionDef | undefined, rarity: Rarity): Perk | null {
    const cap = RARITY_ORDER.indexOf(EvolutionSystem.cap());
    return RARITY_ORDER.indexOf(rarity) <= cap ? perkFor(def, rarity) : null;
  }

  level(id: string) { return this.levels[id] || 0; }
  branch(id: string): BranchKey | undefined { return this.branches[id]; }
  potency(id: string) { return 1 + (this.potencyBonus[id] || 0); }
  /** recharge speed multiplier for an evolution's own attack (from Quickened / Exalted perks) */
  haste(id: string) { let h = 1; for (const p of this.perks) if (p.id === id && p.perk.haste) h += p.perk.haste; return h; }
  /** highest level among owned attacks of each realm (what the Abyss is waiting on) */
  abyssProgress(): { heaven: number; hell: number } {
    const out = { heaven: 0, hell: 0 };
    for (const id of this.order) {
      const d = EVOLUTION_MAP[id];
      if (d.category !== 'attack' || (d.affinity !== 'heaven' && d.affinity !== 'hell')) continue;
      out[d.affinity] = Math.max(out[d.affinity], this.level(id));
    }
    return out;
  }
  get abyssAwake() { const p = this.abyssProgress(); return p.heaven >= this.abyssNeed && p.hell >= this.abyssNeed; }

  owned(): EvolutionDef[] { return this.order.map((id) => EVOLUTION_MAP[id]); }

  /** deeds done when this run began: discoveries take effect from the next run */
  static deeds: Set<string> | null = null;
  /** call at the start of a run to freeze what this run may offer */
  static snapshot() { EvolutionSystem.deeds = deedsDone(SaveManager.data); }
  private static done() { return EvolutionSystem.deeds ?? deedsDone(SaveManager.data); }
  /** sealed evolutions must be bought in the Sanctum or unsealed by a deed first */
  static unlocked(id: string) {
    if (SEED_COSTS[id] && !SaveManager.data.meta.seeds.includes(id)) return false;
    const deed = SEALED_BY[id];
    return !deed || EvolutionSystem.done().has(deed.id);
  }
  /** highest rarity a card may roll up to this run */
  static cap(): Rarity { return rarityCap(EvolutionSystem.done()); }

  canOffer(def: EvolutionDef, playerLevel: number, allowRelic = false): boolean {
    const lvl = this.level(def.id);
    if (def.relic && !allowRelic) return false;
    if (this.banished.has(def.id)) return false;
    if (lvl === 0 && !EvolutionSystem.unlocked(def.id)) return false;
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
    const capped = Math.min(RARITY_ORDER.indexOf(rolled), RARITY_ORDER.indexOf(EvolutionSystem.cap()));
    return RARITY_ORDER[Math.max(capped, RARITY_ORDER.indexOf(def.rarity))];
  }

  rollOffers(playerLevel: number, count = 3, rng: () => number = Math.random, opts: { filter?: (d: EvolutionDef) => boolean; minRarity?: Rarity; relics?: boolean } = {}): Offer[] {
    const pool = EVOLUTIONS.filter((d) => this.canOffer(d, playerLevel, opts.relics) && (!opts.filter || opts.filter(d)));
    const floor = Math.min(RARITY_ORDER.indexOf(opts.minRarity ?? 'common'), RARITY_ORDER.indexOf(EvolutionSystem.cap()));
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
    const perk = EvolutionSystem.perkOf(def, rarity);
    if (perk) this.perks.push({ id, perk });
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
    if (this.levels[id] <= 0) { delete this.levels[id]; this.order = this.order.filter((o) => o !== id); this.perks = this.perks.filter((p) => p.id !== id); delete this.potencyBonus[id]; }
    this.hooked = this.order.map((oid) => EVOLUTION_MAP[oid]).filter((d) => d.hooks).map((d) => ({ def: d, hooks: d.hooks! }));
  }

  /** Synergies newly made available by owning both parents (not yet owned). */
  availableSynergies(): EvolutionDef[] {
    return EVOLUTIONS.filter((d) => d.synergy && !this.level(d.id) && d.requires!.every((r) => this.level(r) > 0));
  }

  computeStats(withPerks = true): Stats {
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
    if (withPerks) for (const p of this.perks) p.perk.apply?.(s);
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
      if (!f) continue;
      const prev = HookCtx.potency;
      HookCtx.potency = this.potency(h.def.id);
      try { fn(f as NonNullable<EvoHooks[K]>, this.levels[h.def.id], h.def); } finally { HookCtx.potency = prev; }
    }
  }

  /**
   * What this card actually changes, at common vs at its rolled rarity. Stat evolutions list their real
   * stat changes (including the boost to levels already owned); attacks and reactive evolutions show
   * their total power.
   */
  previewPick(id: string, rarity: Rarity, branch?: BranchKey): PreviewLine[] {
    const def = EVOLUTION_MAP[id];
    if (!def) return [];
    const snap = { levels: { ...this.levels }, order: [...this.order], branches: { ...this.branches }, pot: { ...this.potencyBonus } };
    const sim = (r: Rarity) => {
      this.levels[id] = Math.min(def.maxLevel, (snap.levels[id] || 0) + 1);
      if (!snap.levels[id]) this.order = [...snap.order, id];
      if (branch && def.branch && !snap.branches[id]) this.branches[id] = branch;
      this.potencyBonus[id] = (snap.pot[id] || 0) + RARITY_POTENCY[r];
      const st = this.computeStats(false);
      this.levels = { ...snap.levels }; this.order = [...snap.order]; this.branches = { ...snap.branches }; this.potencyBonus = { ...snap.pot };
      return st;
    };
    const cur = this.computeStats(false), a = sim('common'), b = sim(rarity);
    const lines: PreviewLine[] = [];
    for (const v of STAT_VIEW) {
      const da = a[v.key] - cur[v.key], db = b[v.key] - cur[v.key];
      if (Math.abs(da) < 1e-6 && Math.abs(db) < 1e-6) continue;
      const f = (d: number, val: number) => v.kind === 'rel' ? pct(val / cur[v.key] - 1)
        : v.kind === 'inv' ? `${Math.round((val / cur[v.key] - 1) * 100) > 0 ? '+' : ''}${Math.round((val / cur[v.key] - 1) * 100)}%`
        : v.kind === 'pts' ? pct(d) : v.kind === 'flat1' ? num(d, 1) : num(d);
      lines.push({ label: v.label, base: f(da, a[v.key]), boosted: f(db, b[v.key]) });
    }
    const hasHooks = !!def.hooks && Object.keys(def.hooks).some((k) => k !== 'onChoose');
    if (def.weapon || def.ultimate || (hasHooks && !lines.length)) {
      const p0 = 1 + (snap.pot[id] || 0);
      lines.unshift({ label: def.weapon || def.ultimate ? 'Its damage' : 'Its power', base: `${Math.round(p0 * 100)}%`, boosted: `${Math.round((p0 + RARITY_POTENCY[rarity]) * 100)}%` });
    }
    return lines;
  }

  buildInfo(): BuildInfo {
    return { levels: { ...this.levels }, branches: { ...this.branches }, heaven: this.heaven, hell: this.hell, abyss: this.abyss };
  }
}
