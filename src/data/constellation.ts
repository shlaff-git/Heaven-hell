import { L } from '../core/i18n';
import type { SaveData } from '../core/SaveManager';

/**
 * THE CONSTELLATION (Sanctum)
 * ---------------------------
 * Every permanent unlock is a star. Heaven's stars rise above the altar, Hell's sink below it, and a hidden
 * Abyss branch opens on the altar's row once the Abyss has been awakened. A star can be bought only when
 * a linked star is already lit and its milestone (if any) has been reached, so progress fans out gradually.
 *
 * Owned state is derived from the existing save fields (blessing ranks, seeds, creatures, boons), so old
 * saves light up the right stars automatically.
 */
export type StarKind = 'heart' | 'blessing' | 'seed' | 'creature' | 'boon';
export type Milestone = 'guardian' | 'seraphim' | 'devourer' | 'win' | 'descent2' | 'abyss';

export interface StarDef {
  id: string;
  kind: StarKind;
  /** blessing / seed (evolution) / creature / boon id */
  ref: string;
  rank?: number;
  cost: number;
  /** grid position: x in columns, y in rows (Heaven negative, Hell positive) */
  x: number;
  y: number;
  links: string[];
  milestone?: Milestone;
  branch: 'heaven' | 'hell' | 'abyss' | 'heart';
}

export const MILESTONES: Record<Milestone, { label: string; test: (d: SaveData) => boolean }> = {
  guardian: { label: 'Defeat a biome guardian', test: (d) => Object.keys(d.meta.bosses).some((k) => k.startsWith('g_')) },
  seraphim: { label: 'Defeat the Seraphim', test: (d) => (d.meta.bosses.seraphim ?? 0) > 0 },
  devourer: { label: 'Defeat the Devourer', test: (d) => (d.meta.bosses.devourer ?? 0) > 0 },
  win: { label: 'Win a run', test: (d) => d.stats.victories > 0 },
  descent2: { label: 'Clear Descent 2', test: (d) => d.meta.cleared.includes(2) },
  abyss: { label: 'Awaken the Abyss', test: (d) => d.meta.abyssAwakened },
};

/** small permanent boons that only the constellation and trophies give */
export const BOONS: Record<string, { name: string; desc: string; icon: string }> = {
  exile: { name: "Exile's Mark", desc: '+1 banish each run', icon: 'ic_shadow' },
  abyssal_favour: { name: 'Abyssal Favour', desc: 'Rarer evolution cards (+20% luck)', icon: 'ic_eclipse' },
  spare_reroll: { name: "Gambler's Coin", desc: '+1 reroll each run', icon: 'ic_reroll' },
  relic_start: { name: 'Heirloom', desc: 'Start each run with a random common passive', icon: 'ic_star' },
  regal_crown: { name: 'Victor\'s Crown', desc: 'Every creature can wear the Gilded skin', icon: 'ic_twocrown' },
};

const S = (id: string, kind: StarKind, ref: string, cost: number, x: number, y: number, links: string[], o: Partial<StarDef> = {}): StarDef =>
  ({ id, kind, ref, cost, x, y, links, branch: y < 0 ? 'heaven' : y > 0 ? 'hell' : 'abyss', ...o });

export const STARS: StarDef[] = [
  S('heart', 'heart', '', 0, 0, 0, [], { branch: 'heart' }),
  // ── Heaven (up) ──
  S('vit1', 'blessing', 'vitality', 30, 0, -1, ['heart'], { rank: 1 }),
  S('ins1', 'blessing', 'insight', 30, -1, -2, ['vit1'], { rank: 1 }),
  S('cherub', 'creature', 'cherub_larva', 60, 1, -2, ['vit1']),
  S('vit2', 'blessing', 'vitality', 60, 0, -3, ['ins1', 'cherub'], { rank: 2 }),
  S('mut', 'seed', 'mutagenic_blood', 30, -2, -3, ['ins1']),
  S('legion', 'seed', 'legion', 45, 2, -3, ['cherub'], { milestone: 'guardian' }),
  S('ins2', 'blessing', 'insight', 60, -1, -4, ['vit2', 'mut'], { rank: 2, milestone: 'guardian' }),
  S('fav1', 'blessing', 'favour', 40, 1, -4, ['vit2', 'legion'], { rank: 1 }),
  S('vit3', 'blessing', 'vitality', 90, 0, -5, ['ins2', 'fav1'], { rank: 3, milestone: 'seraphim' }),
  S('golem', 'creature', 'golem_seed', 90, -2, -5, ['ins2']),
  S('ascension', 'seed', 'ascension', 80, 2, -5, ['fav1'], { milestone: 'seraphim' }),
  S('ins3', 'blessing', 'insight', 90, -1, -6, ['vit3', 'golem'], { rank: 3, milestone: 'win' }),
  S('fav2', 'blessing', 'favour', 80, 1, -6, ['vit3', 'ascension'], { rank: 2, milestone: 'seraphim' }),
  S('vit4', 'blessing', 'vitality', 120, 0, -7, ['ins3', 'fav2'], { rank: 4, milestone: 'win' }),
  S('ins4', 'blessing', 'insight', 120, -1, -8, ['vit4'], { rank: 4, milestone: 'descent2' }),
  S('fav3', 'blessing', 'favour', 120, 1, -8, ['vit4'], { rank: 3, milestone: 'descent2' }),
  // ── Hell (down) ──
  S('swi1', 'blessing', 'swiftness', 30, 0, 1, ['heart'], { rank: 1 }),
  S('app1', 'blessing', 'appetite', 25, -1, 2, ['swi1'], { rank: 1 }),
  S('imp', 'creature', 'imp_spawn', 60, 1, 2, ['swi1']),
  S('swi2', 'blessing', 'swiftness', 60, 0, 3, ['app1', 'imp'], { rank: 2 }),
  S('blades', 'seed', 'spectral_blades', 40, -2, 3, ['app1']),
  S('horde', 'seed', 'horde_call', 45, 2, 3, ['imp'], { milestone: 'guardian' }),
  S('app2', 'blessing', 'appetite', 50, -1, 4, ['swi2', 'blades'], { rank: 2, milestone: 'guardian' }),
  S('for1', 'blessing', 'fortune', 50, 1, 4, ['swi2', 'horde'], { rank: 1 }),
  S('swi3', 'blessing', 'swiftness', 90, 0, 5, ['app2', 'for1'], { rank: 3, milestone: 'devourer' }),
  S('rift', 'creature', 'rift_mite', 90, -2, 5, ['app2']),
  S('inferno', 'seed', 'inferno_form', 80, 2, 5, ['for1'], { milestone: 'devourer' }),
  S('app3', 'blessing', 'appetite', 75, -1, 6, ['swi3', 'rift'], { rank: 3, milestone: 'win' }),
  S('for2', 'blessing', 'fortune', 100, 1, 6, ['swi3', 'inferno'], { rank: 2, milestone: 'devourer' }),
  S('heart2', 'seed', 'second_heart', 60, 0, 7, ['app3', 'for2'], { milestone: 'win' }),
  S('exile', 'boon', 'exile', 100, 0, 8, ['heart2'], { milestone: 'descent2' }),
  // ── Abyss (the altar's row, hidden until the Abyss wakes) ──
  S('void', 'creature', 'void_grub', 200, -1, 0, ['heart'], { milestone: 'abyss' }),
  S('starspawn', 'seed', 'starspawn', 100, 1, 0, ['heart'], { milestone: 'abyss' }),
  S('abfav', 'boon', 'abyssal_favour', 120, -2, 0, ['void'], { milestone: 'abyss' }),
  S('blacksun', 'seed', 'black_sun', 120, 2, 0, ['starspawn'], { milestone: 'win' }),
];
export const STAR_MAP: Record<string, StarDef> = Object.fromEntries(STARS.map((s) => [s.id, s]));
/** links are undirected */
export const NEIGHBOURS: Record<string, string[]> = (() => {
  const n: Record<string, string[]> = Object.fromEntries(STARS.map((s) => [s.id, [] as string[]]));
  for (const s of STARS) for (const l of s.links) { n[s.id].push(l); n[l].push(s.id); }
  return n;
})();

// ── Trophies: concrete rewards, shown before they are earned, claimed in the Sanctum ──
export type TrophyReward = { essence?: number; boon?: string; creature?: string };
export interface TrophyDef { id: string; name: string; desc: string; reward: TrophyReward; test: (d: SaveData) => boolean; progress?: (d: SaveData) => [number, number]; }

const guardians = (d: SaveData) => ['g_bloom', 'g_gilded', 'g_storm', 'g_ash', 'g_thorn', 'g_bog'].filter((g) => (d.meta.bosses[g] ?? 0) > 0).length;
const maxMastery = (d: SaveData) => Math.max(0, ...Object.values(d.meta.mastery ?? {}));

export const TROPHIES: TrophyDef[] = [
  { id: 'first_guardian', name: 'Lair Breaker', desc: 'Defeat a biome guardian.', reward: { essence: 40 }, test: (d) => guardians(d) > 0 },
  { id: 'all_guardians', name: 'Warden of Six', desc: 'Defeat all six biome guardians (over any runs).', reward: { boon: 'spare_reroll' }, test: (d) => guardians(d) >= 6, progress: (d) => [guardians(d), 6] },
  { id: 'seraphim', name: 'Wingbreaker', desc: 'Defeat the Seraphim.', reward: { essence: 60 }, test: (d) => (d.meta.bosses.seraphim ?? 0) > 0 },
  { id: 'devourer', name: 'Gutted the Glutton', desc: 'Defeat the Devourer.', reward: { essence: 60 }, test: (d) => (d.meta.bosses.devourer ?? 0) > 0 },
  { id: 'fallen_king', name: 'Kingslayer', desc: 'Defeat the Fallen King.', reward: { boon: 'relic_start' }, test: (d) => (d.meta.bosses.fallen_king ?? 0) > 0 },
  { id: 'victory', name: 'Apex', desc: 'Slay the Archfiend and win a run.', reward: { essence: 100 }, test: (d) => d.stats.victories > 0 },
  { id: 'abyss', name: 'Into the Eye', desc: 'Awaken the Abyss in a run.', reward: { creature: 'void_grub' }, test: (d) => d.meta.abyssAwakened },
  { id: 'endings', name: 'Every Ending', desc: 'Reach all four endings.', reward: { boon: 'regal_crown' }, test: (d) => Object.keys(d.meta.endings).length >= 4, progress: (d) => [Object.keys(d.meta.endings).length, 4] },
  { id: 'descent3', name: 'Deep Diver', desc: 'Clear Descent 3.', reward: { essence: 150 }, test: (d) => d.meta.cleared.includes(3) },
  { id: 'level30', name: 'Magnificent', desc: 'Reach level 25 in a single run.', reward: { essence: 50 }, test: (d) => d.stats.bestLevel >= 25, progress: (d) => [Math.min(25, d.stats.bestLevel), 25] },
  { id: 'kills', name: 'Apex Predator', desc: 'Slay 2,000 creatures in total.', reward: { essence: 60 }, test: (d) => d.stats.totalKills >= 2000, progress: (d) => [Math.min(2000, d.stats.totalKills), 2000] },
  { id: 'eaten', name: 'Bottomless', desc: 'Eat 2,000 morsels in total.', reward: { essence: 60 }, test: (d) => d.stats.totalEaten >= 2000, progress: (d) => [Math.min(2000, d.stats.totalEaten), 2000] },
  { id: 'codex', name: 'Naturalist', desc: 'Discover 40 evolutions.', reward: { essence: 80 }, test: (d) => d.discovered.length >= 40, progress: (d) => [Math.min(40, d.discovered.length), 40] },
  { id: 'mastery', name: 'Second Nature', desc: 'Fully master any creature.', reward: { essence: 100 }, test: (d) => maxMastery(d) >= 30, progress: (d) => [Math.min(30, maxMastery(d)), 30] },
  { id: 'daily', name: 'Ritualist', desc: 'Slay a boss in a Daily Rite.', reward: { essence: 30 }, test: (d) => d.meta.daily.best >= 1e4 },
];

export function rewardText(r: TrophyReward, names: { creature?: (id: string) => string } = {}): string {
  if (r.essence) return L`+${r.essence} Essence`;
  if (r.boon) return L`${BOONS[r.boon].name}: ${BOONS[r.boon].desc}`;
  if (r.creature) return L`Creature: ${names.creature ? names.creature(r.creature) : r.creature}`;
  return '';
}
