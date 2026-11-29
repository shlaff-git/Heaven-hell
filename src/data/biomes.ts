import type { Realm } from '../core/types';
import { WORLD } from '../config';

/**
 * BIOMES
 * The world is two realms of four biomes each, stacked by depth away from the central rift.
 * Deeper biomes are more dangerous and more rewarding. Everything biome-specific lives here.
 */
export type HazardKind = 'sigil' | 'lightning' | 'spike' | 'geyser' | 'ember' | 'meteor' | 'gust' | 'pollen';

export interface BiomeDef {
  id: string;
  name: string;
  realm: Realm;
  depth: 0 | 1 | 2 | 3;
  ground: string;               // texture key
  color: number;                // representative colour (HUD depth map, transitions)
  title: string;                // CSS colour for toasts
  /** enemy id → spawn weight (as a function of run time) */
  enemies: Record<string, (t: number) => number>;
  /** food id → natural spawn weight */
  foods: Record<string, number>;
  /** dynamic hazards that appear near the player */
  hazards: HazardKind[];
  hazardRate: number;           // average seconds between hazards
  /** ambient damage per second without matching resistance: heat (Hell) or radiance (Heaven) */
  ambient?: { kind: 'heat' | 'radiance'; dps: number; label: string };
  /** static ground features scattered at build time */
  pools?: { kind: 'blood' | 'lava' | 'cloudhole'; count: number; r: [number, number] };
  props: [string, number, number, number][];   // [texture, weight, minScale, maxScale]
  pois: string[];               // point-of-interest ids that can appear here
  /** stat scaling for creatures here */
  hp: number;
  dmg: number;
  /** the guardian (or realm boss) whose lair lies at the deep edge of this band */
  lair: string;
  /** multiplier on xp from food/kills here */
  riches: number;
}

const always = (w: number) => () => w;
const after = (t0: number, w: number, grow = 0) => (t: number) => (t < t0 ? 0 : w + (t - t0) * grow);

export const BIOMES: BiomeDef[] = [
  // ═══════════ HEAVEN ═══════════
  {
    id: 'gardens', name: 'Celestial Gardens', realm: 'heaven', depth: 0, ground: 'gr_gardens', color: 0x9fae7a, title: '#ffe9a0',
    enemies: { wisp: (t) => Math.max(1.5, 3.5 - t / 60), mite: (t) => 5 + t / 60, sentinel: after(50, 1.4, 1 / 150), lost_cherub: always(0.35) },
    foods: { berry: 10, nectar: 2, crystal: 0.3 },
    hazards: ['pollen'], hazardRate: 9,
    props: [['pr_lily', 30, 0.8, 1.2], ['pr_flower', 22, 0.7, 1.1], ['pr_grass', 24, 0.8, 1.3], ['pr_halo_stone', 7, 0.8, 1.2], ['pr_lantern', 5, 0.9, 1.2], ['pr_pillar', 4, 0.9, 1.3]],
    pois: ['angel_shrine', 'ancient_egg_heaven'],
    lair: 'g_bloom',
    hp: 1, dmg: 1, riches: 1,
  },
  {
    id: 'sanctuaries', name: 'Golden Sanctuaries', realm: 'heaven', depth: 1, ground: 'gr_sanctuary', color: 0xd8b860, title: '#ffd86a',
    enemies: { mite: (t) => 4 + t / 60, sentinel: always(2.2), cherub_guard: always(1.6), wisp: always(1.2), lost_cherub: always(0.3) },
    foods: { berry: 6, golden_apple: 2.5, nectar: 2, crystal: 0.4 },
    hazards: ['sigil'], hazardRate: 6,
    props: [['pr_column', 24, 1, 1.4], ['pr_pillar', 16, 1, 1.5], ['pr_glass', 18, 0.8, 1.2], ['pr_lantern', 14, 0.9, 1.2], ['pr_brazier', 10, 0.9, 1.2], ['pr_lily', 18, 0.7, 1]],
    pois: ['forgotten_temple', 'angel_shrine', 'fallen_statue'],
    lair: 'g_gilded',
    hp: 1.25, dmg: 1.12, riches: 1.3,
  },
  {
    id: 'clouds', name: 'Cloud Kingdom', realm: 'heaven', depth: 2, ground: 'gr_clouds', color: 0xbfd8f0, title: '#cfeaff',
    enemies: { storm_seraph: always(3), sentinel: always(2), mite: (t) => 3 + t / 80, cherub_guard: always(1) },
    foods: { cloud_puff: 7, nectar: 3, golden_apple: 1, crystal: 0.6 },
    hazards: ['lightning', 'gust'], hazardRate: 4.5,
    ambient: { kind: 'radiance', dps: 1.2, label: 'Holy storms sting the unholy' },
    props: [['pr_cloud', 46, 1.2, 2.2], ['pr_column', 12, 1, 1.3], ['pr_harp', 8, 0.9, 1.2], ['pr_halo_stone', 10, 0.9, 1.3], ['pr_lantern', 6, 0.9, 1.1]],
    pois: ['fallen_statue', 'sacred_pool'],
    pools: { kind: 'cloudhole', count: 14, r: [40, 80] },
    lair: 'g_storm',
    hp: 1.5, dmg: 1.25, riches: 1.6,
  },
  {
    id: 'crystal', name: 'Crystal Paradise', realm: 'heaven', depth: 3, ground: 'gr_crystal', color: 0x9ab8ff, title: '#c8dcff',
    enemies: { crystal_golem: always(2.2), prism_wisp: always(2.5), storm_seraph: always(1.5), sentinel: always(1) },
    foods: { prism_fruit: 4, crystal: 2, nectar: 3 },
    hazards: ['spike', 'lightning'], hazardRate: 3.5,
    ambient: { kind: 'radiance', dps: 2.6, label: 'Blinding radiance burns the unholy' },
    props: [['pr_crystal', 46, 0.8, 1.6], ['pr_glass', 20, 0.9, 1.4], ['pr_column', 8, 1, 1.3]],
    pois: ['sacred_pool', 'forgotten_temple'],
    lair: 'seraphim',
    hp: 1.85, dmg: 1.4, riches: 2.1,
  },
  // ═══════════ HELL ═══════════
  {
    id: 'ashen', name: 'Ashen Wasteland', realm: 'hell', depth: 0, ground: 'gr_ashen', color: 0x3a2a2a, title: '#ff9a7a',
    enemies: { grub: (t) => Math.max(1.5, 3.5 - t / 60), imp: (t) => 5 + t / 60, hound: after(60, 1.3, 1 / 150), hellpup: always(0.35) },
    foods: { mushroom: 10, crystal: 0.3 },
    hazards: ['geyser'], hazardRate: 8,
    props: [['pr_bone', 28, 0.7, 1.1], ['pr_ember_rock', 30, 0.7, 1.4], ['pr_vent', 20, 0.8, 1.3], ['pr_spire', 10, 0.8, 1.2]],
    pois: ['demon_altar', 'treasure_chest'],
    lair: 'g_ash',
    hp: 1, dmg: 1, riches: 1,
  },
  {
    id: 'forest', name: 'Infernal Forest', realm: 'hell', depth: 1, ground: 'gr_forest', color: 0x5a1a14, title: '#ff7a4a',
    enemies: { imp: (t) => 4 + t / 60, thorn_stalker: always(2), bone_crow: always(1.8), hound: always(1.4), grub: always(1.2), hellpup: always(0.3) },
    foods: { mushroom: 6, hellshroom: 3, crystal: 0.4 },
    hazards: ['ember'], hazardRate: 5,
    props: [['pr_deadtree', 34, 1, 1.6], ['pr_thornbush', 30, 0.8, 1.3], ['pr_ember_rock', 14, 0.8, 1.2], ['pr_bone', 14, 0.7, 1]],
    pois: ['cursed_tree', 'demon_altar'],
    lair: 'g_thorn',
    hp: 1.25, dmg: 1.12, riches: 1.3,
  },
  {
    id: 'marsh', name: 'Blood Marsh', realm: 'hell', depth: 2, ground: 'gr_marsh', color: 0x7a1020, title: '#ff5a6a',
    enemies: { leech: always(4), bog_horror: always(1.8), bone_crow: always(1.2), imp: (t) => 2 + t / 90 },
    foods: { heart_marsh: 3, hellshroom: 4, mushroom: 3, crystal: 0.6 },
    hazards: ['geyser'], hazardRate: 5,
    ambient: { kind: 'heat', dps: 1.0, label: 'The fetid heat saps the holy' },
    pools: { kind: 'blood', count: 26, r: [40, 95] },
    props: [['pr_reeds', 40, 0.9, 1.4], ['pr_deadtree', 14, 0.9, 1.3], ['pr_thornbush', 14, 0.8, 1.1], ['pr_bone', 18, 0.8, 1.2]],
    pois: ['ancient_egg_hell', 'cursed_tree'],
    lair: 'g_bog',
    hp: 1.5, dmg: 1.25, riches: 1.6,
  },
  {
    id: 'volcanic', name: 'Volcanic Depths', realm: 'hell', depth: 3, ground: 'gr_volcanic', color: 0x2a0a06, title: '#ff6a2a',
    enemies: { magma_brute: always(2.2), flame_wyrm: always(2.5), hound: always(1.5), imp: always(1.5) },
    foods: { molten_core: 4, crystal: 2, mushroom: 3 },
    hazards: ['meteor', 'geyser'], hazardRate: 3.5,
    ambient: { kind: 'heat', dps: 2.6, label: 'Infernal heat scorches the holy' },
    pools: { kind: 'lava', count: 22, r: [45, 100] },
    props: [['pr_spire', 26, 0.9, 1.5], ['pr_ember_rock', 30, 0.9, 1.6], ['pr_vent', 24, 1, 1.5], ['pr_obsidian', 18, 0.9, 1.5]],
    pois: ['treasure_chest', 'demon_altar'],
    lair: 'devourer',
    hp: 1.85, dmg: 1.4, riches: 2.1,
  },
];

export const BIOME_MAP: Record<string, BiomeDef> = Object.fromEntries(BIOMES.map((b) => [b.id, b]));
export const BAND = (WORLD.RIFT_Y) / 4;

/** Bands are straight: they match the ground crossfades and the seals between them. */
export function biomeAt(_x: number, y: number): BiomeDef {
  const realm: Realm = y < WORLD.RIFT_Y ? 'heaven' : 'hell';
  const dist = Math.abs(y - WORLD.RIFT_Y);
  let depth = 0;
  for (let d = 1; d <= 3; d++) if (dist > BAND * d) depth = d;
  return BIOMES.find((b) => b.realm === realm && b.depth === depth)!;
}

/** y-centre of a biome band (for placement and the HUD map). */
export function bandCenter(b: BiomeDef) {
  const off = BAND * (b.depth + 0.5);
  return b.realm === 'heaven' ? WORLD.RIFT_Y - off : WORLD.RIFT_Y + off;
}
