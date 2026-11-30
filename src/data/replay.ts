import type { SaveData } from '../core/SaveManager';

/**
 * REPLAY HOOKS
 * ------------
 *  - Endings: how you win depends on what you became (Heaven, Hell, balanced, or the secret Abyss).
 *  - Descent ladder: each rung adds a named modifier and pays a one-time first-clear reward.
 *  - Creature mastery: playing a creature earns mastery, unlocking a colour skin, a variant start and a gilded skin.
 *  - Daily Rite: one seeded run per day (same creature, world and first offers for everyone), best result kept.
 */

// ── Endings ──
export interface EndingDef {
  id: string;
  title: string;
  line: string;
  color: number;
  /** shown in the Codex before it is earned */
  hint: string;
  secret?: boolean;
  /** essence paid the first time this ending is reached */
  reward: number;
}

export const ENDINGS: EndingDef[] = [
  { id: 'heaven', title: 'ASCENDED', line: 'You rise on burning wings. Heaven names you its newest saint.', color: 0xffe9a0, hint: 'Slay the Archfiend leaning toward Heaven.', reward: 40 },
  { id: 'hell', title: 'ENTHRONED', line: 'You take the Archfiend\'s throne, and Hell kneels to its new hunger.', color: 0xff6a4a, hint: 'Slay the Archfiend leaning toward Hell.', reward: 40 },
  { id: 'twilight', title: 'THE GREY ACCORD', line: 'Neither realm can claim you. You walk the rift alone, at peace.', color: 0xc8c0d8, hint: 'Slay the Archfiend with Heaven and Hell perfectly balanced.', reward: 60 },
  { id: 'abyss', title: 'UNMADE', line: 'The Abyss opens its eye through yours. Both realms forget they were ever separate.', color: 0x9a7cff, hint: 'A secret ending. The Abyss must be awake, and you must be deep in it.', secret: true, reward: 100 },
];
export const ENDING_MAP: Record<string, EndingDef> = Object.fromEntries(ENDINGS.map((e) => [e.id, e]));
/** abyss evolutions carried (with the Abyss awake) needed for the secret ending */
export const ABYSS_ENDING_PICKS = 3;

export function endingFor(b: { heaven: number; hell: number; abyss: number; abyssAwake: boolean }): EndingDef {
  if (b.abyssAwake && b.abyss >= ABYSS_ENDING_PICKS) return ENDING_MAP.abyss;
  if (b.heaven > b.hell) return ENDING_MAP.heaven;
  if (b.hell > b.heaven) return ENDING_MAP.hell;
  return ENDING_MAP.twilight;
}

// ── Descent ladder ──
export interface RungDef { tier: number; name: string; modifier: string; desc: string; firstClear: number; }
export const LADDER: RungDef[] = [
  { tier: 0, name: 'Hatching', modifier: 'No modifiers', desc: 'The standard run.', firstClear: 50 },
  { tier: 1, name: 'First Descent', modifier: 'Thickened Hides', desc: 'Creatures have +20% health.', firstClear: 80 },
  { tier: 2, name: 'Second Descent', modifier: 'Sharpened Teeth', desc: 'Creatures deal +15% damage.', firstClear: 110 },
  { tier: 3, name: 'Third Descent', modifier: 'The Long Hunt', desc: 'Elites hunt twice as often; bosses have +25% health.', firstClear: 150 },
  { tier: 4, name: 'Fourth Descent', modifier: 'Withering', desc: 'All healing is reduced by 30%.', firstClear: 190 },
  { tier: 5, name: 'Fifth Descent', modifier: 'Wrathful Skies', desc: 'Hazards strike 40% more often; heat and radiance burn 50% hotter.', firstClear: 240 },
  { tier: 6, name: 'The Abyssal Descent', modifier: 'The Abyssal Tide', desc: 'Creatures evolve from 2:00 and there are 20% more of them.', firstClear: 320 },
];

// ── Creature mastery ──
export interface VariantDef { name: string; desc: string; start: string[]; heaven?: number; hell?: number; hp?: number; randomAttack?: boolean; }
export const MASTERY_STEPS = [4, 12, 30];
export const MASTERY_REWARDS = ['Colour skin', 'Variant start', 'Gilded skin'];
/** mastery points: +1 per boss or guardian slain, +5 per victory */
export const masteryPoints = (bosses: number, won: boolean) => bosses + (won ? 5 : 0);

export const VARIANTS: Record<string, VariantDef> = {
  hatchling: { name: 'Feral Hatchling', desc: 'Starts with a random attack.', start: [], randomAttack: true },
  cherub_larva: { name: 'Choir Larva', desc: 'Starts with Seraph Orbs instead of a Mending Halo.', start: ['halo_orbs'], heaven: 1 },
  imp_spawn: { name: 'Ember Spawn', desc: 'Starts with Hellfire Spit instead of Rending Claws.', start: ['fire_spit'], hell: 1 },
  rift_mite: { name: 'Blink Mite', desc: 'Starts with Blink: your dash teleports.', start: ['blink'] },
  golem_seed: { name: 'Iron Seed', desc: 'Starts with Iron Carapace instead of Thick Hide.', start: ['iron_shell'] },
  void_grub: { name: 'Hollow Grub', desc: 'Starts with 3 Heaven + 3 Hell affinity, so cards from both realms keep coming. The Abyss still wakes at level 4 attacks. Even more fragile.', start: [], heaven: 3, hell: 3, hp: -15 },
};


export interface SkinDef { id: string; name: string; /** body colour; null = the creature's own tint */ color: number | null; step: number; }
export const SKINS: SkinDef[] = [
  { id: 'natural', name: 'Natural', color: 0xe9dcc8, step: -1 },
  { id: 'hue', name: 'Creature hue', color: null, step: 0 },
  { id: 'gilded', name: 'Gilded', color: 0xffd25a, step: 2 },
];

/** each creature's own colour skin (mastery 1) */
export const HUES: Record<string, number> = {
  hatchling: 0x9fe0c0, cherub_larva: 0xffe27a, imp_spawn: 0xff7a5a, rift_mite: 0x9fd8ff, golem_seed: 0x9aa4b0, void_grub: 0xa58cff,
};

export function masteryOf(d: SaveData, creature: string) {
  const pts = d.meta.mastery?.[creature] ?? 0;
  let level = 0;
  while (level < MASTERY_STEPS.length && pts >= MASTERY_STEPS[level]) level++;
  return { pts, level, next: MASTERY_STEPS[level] ?? null };
}

// ── Daily Rite ──
export function dailyKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function hashSeed(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** mulberry32: small, fast, good enough for gameplay */
export function seededRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DailySetup { key: string; seed: number; creature: string; descent: number; variant: boolean; }
/** Today's rite: everyone gets the same creature, Descent and world. */
export function dailySetup(creatureIds: string[], key = dailyKey()): DailySetup {
  const seed = hashSeed('heavenhell:' + key);
  const r = seededRng(seed);
  const creature = creatureIds[Math.floor(r() * creatureIds.length)];
  const descent = Math.floor(r() * 3);
  const variant = r() < 0.4;
  return { key, seed, creature, descent, variant };
}

/** Score for ranking daily attempts: a victory beats anything, then faster; otherwise more bosses, then longer. */
export function dailyScore(won: boolean, bosses: number, time: number) {
  return won ? 1e6 - time : bosses * 1e4 + Math.min(time, 9999);
}
