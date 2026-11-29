import type { SaveData } from '../core/SaveManager';
import type { Rarity } from '../core/types';
import { EVOLUTION_MAP } from './evolutions';

/**
 * DISCOVERIES
 * -----------
 * A new save starts with a small pool of basic evolutions. Every other evolution, the higher rarities and
 * the extra modes are unsealed by deeds done in play (beating a guardian, winning a run, ...). Each deed
 * is worked out from the save, so older saves keep everything they have already earned.
 * Unlocks take effect from the next run. The results screen announces what a run unsealed.
 *
 * Not listed here:
 *  - combinations: they appear when you own both halves, so they are discovered naturally
 *  - Abyss evolutions: they appear only once the Abyss wakes in a run
 *  - relics: dropped by bosses
 *  - Sanctum seeds: bought with essence in the constellation
 */
export interface DeedDef {
  id: string;
  /** what to do, shown in the Codex and on the results screen */
  label: string;
  /** evolutions this deed unseals */
  evos: string[];
  /** a system this deed opens */
  opens?: 'epic' | 'legendary' | 'sanctum' | 'modes';
  test: (d: SaveData) => boolean;
}

const beat = (id: string) => (d: SaveData) => (d.meta.bosses[id] ?? 0) > 0;
const anyGuardian = (d: SaveData) => Object.keys(d.meta.bosses).some((k) => k.startsWith('g_') && d.meta.bosses[k] > 0);

export const DEEDS: DeedDef[] = [
  { id: 'first_run', label: 'Finish your first run', evos: ['iron_shell', 'keen_eyes'], opens: 'sanctum', test: (d) => d.stats.runs >= 1 },
  { id: 'guardian', label: 'Defeat any biome guardian', evos: [], opens: 'epic', test: anyGuardian },
  { id: 'g_bloom', label: 'Defeat the Bloom Warden', evos: ['smite', 'sanctified_blood'], test: beat('g_bloom') },
  { id: 'g_ash', label: 'Defeat the Ash Alpha', evos: ['blood_nova', 'frenzy'], test: beat('g_ash') },
  { id: 'g_gilded', label: 'Defeat the Gilded Sentinel', evos: ['holy_lance', 'gilded_scales'], test: beat('g_gilded') },
  { id: 'g_thorn', label: 'Defeat the Thorn Mother', evos: ['imp_familiar', 'predator_sense'], test: beat('g_thorn') },
  { id: 'g_storm', label: 'Defeat the Storm Choir', evos: ['cherub_familiar', 'blink'], test: beat('g_storm') },
  { id: 'g_bog', label: 'Defeat the Bog Leviathan', evos: ['aura_of_dread', 'shadow_step'], test: beat('g_bog') },
  { id: 'level15', label: 'Reach level 15 in a run', evos: ['colossus', 'burrow_dash'], test: (d) => d.stats.bestLevel >= 15 },
  { id: 'kills500', label: 'Slay 500 creatures in total', evos: ['writhing_tentacles', 'ember_trail'], test: (d) => d.stats.totalKills >= 500 },
  { id: 'realm_boss', label: 'Defeat the Seraphim or the Devourer', evos: [], opens: 'legendary', test: (d) => beat('seraphim')(d) || beat('devourer')(d) },
  { id: 'win', label: 'Win a run', evos: [], opens: 'modes', test: (d) => d.stats.victories > 0 },
];

/** evolution id → the deed that unseals it */
export const SEALED_BY: Record<string, DeedDef> = Object.fromEntries(DEEDS.flatMap((dd) => dd.evos.map((e) => [e, dd])));

export const OPENS_TEXT: Record<NonNullable<DeedDef['opens']>, string> = {
  sanctum: 'The Sanctum opens',
  epic: 'Epic cards and their perks can now appear',
  legendary: 'Legendary cards and their perks can now appear',
  modes: 'The Descent ladder and the Daily Rite open',
};

export function deedsDone(d: SaveData): Set<string> {
  return new Set(DEEDS.filter((dd) => dd.test(d)).map((dd) => dd.id));
}

/** highest rarity a card can be rolled up to (base rarity is never lowered) */
export function rarityCap(done: Set<string>): Rarity {
  return done.has('realm_boss') ? 'legendary' : done.has('guardian') ? 'epic' : 'rare';
}

export const opened = (d: SaveData, what: NonNullable<DeedDef['opens']>) => DEEDS.some((dd) => dd.opens === what && dd.test(d));

const OPENS_SHORT: Record<NonNullable<DeedDef['opens']>, string> = {
  sanctum: 'the Sanctum', epic: 'Epic cards', legendary: 'Legendary cards', modes: 'the Descent ladder and Daily Rite',
};
/** the order goals are suggested in (roughly easiest first) */
const GOAL_ORDER = ['first_run', 'guardian', 'g_bloom', 'g_ash', 'level15', 'kills500', 'g_gilded', 'g_thorn', 'g_storm', 'g_bog', 'realm_boss', 'win'];

/** The next deed to aim for, with what it unseals (null once every deed is done). */
export function nextDeed(d: SaveData): { deed: DeedDef; reward: string } | null {
  for (const id of GOAL_ORDER) {
    const deed = DEEDS.find((x) => x.id === id)!;
    if (deed.test(d)) continue;
    const parts = [...(deed.opens ? [OPENS_SHORT[deed.opens]] : []), ...deed.evos.map((e) => EVOLUTION_MAP[e]?.name ?? e)];
    return { deed, reward: parts.join(' & ') };
  }
  return null;
}
