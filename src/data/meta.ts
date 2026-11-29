import type { Stats } from '../core/Stats';
import type { SaveData } from '../core/SaveManager';

/**
 * PERMANENT PROGRESSION
 * Essence (earned every run) is spent in the Sanctum. Unlocks broaden what is possible rather than making
 * you overwhelmingly strong: new starting creatures, small blessings, sealed evolutions, harder Descents.
 */

// ── Starting creatures ──
export interface CreatureDef {
  id: string;
  name: string;
  desc: string;
  /** Essence price (0 = free) */
  cost: number;
  /** alternative achievement unlock, shown on the card */
  achievement?: { label: string; test: (d: SaveData) => boolean };
  stats: (s: Stats) => void;
  start: string[];          // evolutions owned at the start (level 1)
  heaven?: number;          // starting affinity points
  hell?: number;
  rerolls?: number;
  tint: number;             // card accent
}

export const CREATURES: CreatureDef[] = [
  { id: 'hatchling', name: 'Hatchling', desc: 'A soft, balanced little thing. It could become anything.', cost: 0, stats: () => undefined, start: [], tint: 0xe9dcc8 },
  {
    id: 'cherub_larva', name: 'Cherub Larva', desc: 'Starts with a Mending Halo and a lean toward Heaven. Heals well, bites gently.', cost: 60,
    stats: (s) => { s.damage *= 0.9; s.healing *= 1.15; }, start: ['mending_glow'], heaven: 1, tint: 0xffe9a0,
  },
  {
    id: 'imp_spawn', name: 'Imp Spawn', desc: 'Starts with Rending Claws and a lean toward Hell. Hits hard, breaks easily.', cost: 60,
    stats: (s) => { s.damage *= 1.1; s.maxHp -= 15; }, start: ['rending_claws'], hell: 1, tint: 0xff6a4a,
  },
  {
    id: 'rift_mite', name: 'Rift Mite', desc: 'An extra dash charge and quick legs, but very fragile.', cost: 90,
    stats: (s) => { s.dashCharges += 1; s.moveSpeed *= 1.12; s.maxHp -= 20; }, start: [], tint: 0xbfe8ff,
  },
  {
    id: 'golem_seed', name: 'Golem Seed', desc: 'Big, armoured and slow. Starts with Thick Hide.', cost: 90,
    stats: (s) => { s.maxHp += 30; s.armor += 0.08; s.moveSpeed *= 0.88; s.size += 0.12; }, start: ['thick_hide'], tint: 0xa8b0b8,
  },
  {
    id: 'void_grub', name: 'Void Grub', desc: 'Born touching both realms (2 Heaven + 2 Hell affinity) with an extra reroll. The Abyss calls to it.', cost: 200,
    achievement: { label: 'or awaken the Abyss once', test: (d) => d.meta.abyssAwakened },
    stats: (s) => { s.maxHp -= 10; }, start: [], heaven: 2, hell: 2, rerolls: 1, tint: 0x9a7cff,
  },
];
export const CREATURE_MAP: Record<string, CreatureDef> = Object.fromEntries(CREATURES.map((c) => [c.id, c]));

// ── Blessings: small permanent starting bonuses ──
export interface BlessingDef { id: string; name: string; desc: (rank: number) => string; costs: number[]; apply: (s: Stats, rank: number) => void; }
export const BLESSINGS: BlessingDef[] = [
  { id: 'vitality', name: 'Vitality', desc: (r) => `+${r * 5}% max health`, costs: [30, 60, 90, 120], apply: (s, r) => { s.maxHp *= 1 + 0.05 * r; } },
  { id: 'insight', name: 'Insight', desc: (r) => `+${r * 4}% experience`, costs: [30, 60, 90, 120], apply: (s, r) => { s.xpGain *= 1 + 0.04 * r; } },
  { id: 'appetite', name: 'Appetite', desc: (r) => `+${r * 12}% food magnet`, costs: [25, 50, 75], apply: (s, r) => { s.pickupRadius *= 1 + 0.12 * r; } },
  { id: 'swiftness', name: 'Swiftness', desc: (r) => `+${r * 4}% movement speed`, costs: [30, 60, 90], apply: (s, r) => { s.moveSpeed *= 1 + 0.04 * r; } },
  { id: 'fortune', name: 'Fortune', desc: (r) => `+${r} reroll${r > 1 ? 's' : ''} each run`, costs: [50, 100], apply: () => undefined },
  { id: 'favour', name: 'Divine Favour', desc: (r) => `Rarer evolution cards (+${r * 15}% luck)`, costs: [40, 80, 120], apply: () => undefined },
];
export const BLESSING_MAP: Record<string, BlessingDef> = Object.fromEntries(BLESSINGS.map((b) => [b.id, b]));

// ── Sealed evolutions: must be unlocked before they can be offered ──
export const SEED_COSTS: Record<string, number> = {
  mutagenic_blood: 30, spectral_blades: 40, legion: 45, horde_call: 45, second_heart: 60,
  inferno_form: 80, ascension: 80, starspawn: 100, black_sun: 120,
};

// ── Descent: difficulty tiers ──
export interface DescentDef { tier: number; name: string; adds: string; }
export const DESCENTS: DescentDef[] = [
  { tier: 0, name: 'Hatching', adds: 'The standard run.' },
  { tier: 1, name: 'First Descent', adds: 'Creatures have +20% health.' },
  { tier: 2, name: 'Second Descent', adds: 'Creatures deal +15% damage.' },
  { tier: 3, name: 'Third Descent', adds: 'Elites hunt twice as often; bosses have +25% health.' },
  { tier: 4, name: 'Fourth Descent', adds: 'All healing is reduced by 30%.' },
  { tier: 5, name: 'Fifth Descent', adds: 'Hazards strike 40% more often; heat and radiance burn 50% hotter.' },
  { tier: 6, name: 'The Abyssal Descent', adds: 'Creatures evolve from 2:00 and there are 20% more of them.' },
];

/** Combined effects of a Descent tier (each tier includes all lower tiers). */
export function descentEffects(tier: number) {
  return {
    hp: tier >= 1 ? 1.2 : 1,
    dmg: tier >= 2 ? 1.15 : 1,
    eliteRate: tier >= 3 ? 2 : 1,
    bossHp: tier >= 3 ? 1.25 : 1,
    healing: tier >= 4 ? 0.7 : 1,
    hazardRate: tier >= 5 ? 1 / 1.4 : 1,
    ambient: tier >= 5 ? 1.5 : 1,
    variantTime: tier >= 6 ? 120 : 240,
    population: tier >= 6 ? 1.2 : 1,
    essence: 1 + tier * 0.25,
    /** creatures to slay before each lair answers */
    souls: 1,
  };
}
