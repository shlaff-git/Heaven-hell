import type { Realm } from '../core/types';

/**
 * CREATURES
 * Behaviours (EnemyManager):
 *  grazer     wanders, eats food on the ground (and grows when well fed), flees you
 *  chaser     hunts you
 *  swarm      hunts you in wobbling packs
 *  ranged     keeps distance and shoots
 *  charger    winds up, then charges
 *  healer     follows other creatures and heals them, avoids you
 *  diver      circles overhead, then dives
 *  tank       slow and armoured
 *  ambush     hides until you are close, then leaps
 *  scavenger  steals dropped food, flees you
 *  charmable  harmless; stay near it to befriend it
 *  boss       see BossAI
 * Spawn weights live in the biome tables (data/biomes.ts).
 */
export type Behaviour = 'grazer' | 'chaser' | 'ranged' | 'charger' | 'swarm' | 'healer' | 'diver' | 'tank' | 'ambush' | 'scavenger' | 'charmable' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  realm: Realm | 'both';
  texture: string;
  radius: number;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  behaviour: Behaviour;
  drops: [string, number][];
  /** legacy weight (used only when no biome table applies) */
  weight: (t: number) => number;
  shot?: { cooldown: number; speed: number; damage: number; texture: string; range: number };
  aggro?: number;
  essence?: number;
  /** fraction of incoming damage ignored */
  armor?: number;
  /** spawns in packs of this size */
  group?: [number, number];
  /** attacks prey creatures when you are not close */
  hunts?: boolean;
  /** heals itself by this fraction of damage it deals */
  lifesteal?: number;
  /** slows you for this many seconds on contact */
  slowOnHit?: number;
  /** leaves burning ground behind it */
  fireTrail?: boolean;
  /** shatters into projectiles on death */
  shatter?: number;
  /** boss presentation and rewards */
  boss?: { title: string; sub: string; relic?: string; final?: boolean };
  /** ally kind it becomes when charmed */
  charmAs?: 'cherub' | 'pup';
}

const none = () => 0;

export const ENEMIES: EnemyDef[] = [
  // ── Heaven ──
  { id: 'wisp', name: 'Lumen Moth', realm: 'heaven', texture: 'en_wisp', radius: 9, hp: 12, speed: 70, damage: 0, xp: 1, behaviour: 'grazer', drops: [['nectar', 0.7], ['berry', 0.5]], weight: (t) => Math.max(1.5, 3.5 - t / 60), group: [2, 4] },
  { id: 'mite', name: 'Gilded Mite', realm: 'heaven', texture: 'en_mite', radius: 8, hp: 16, speed: 92, damage: 8, xp: 1, behaviour: 'swarm', drops: [['berry', 0.55]], weight: (t) => 5 + t / 60, aggro: 520, group: [3, 6] },
  {
    id: 'sentinel', name: 'Lantern Sentinel', realm: 'heaven', texture: 'en_sentinel', radius: 13, hp: 38, speed: 52, damage: 8, xp: 3, behaviour: 'ranged',
    drops: [['nectar', 0.6], ['crystal', 0.08]], weight: (t) => (t < 50 ? 0 : 1.4 + t / 150), aggro: 520,
    shot: { cooldown: 2.4, speed: 170, damage: 11, texture: 'pj_holy_enemy', range: 240 },
  },
  { id: 'cherub_guard', name: 'Cherubim Warden', realm: 'heaven', texture: 'en_warden', radius: 12, hp: 45, speed: 58, damage: 6, xp: 3, behaviour: 'healer', drops: [['golden_apple', 0.4], ['nectar', 0.5]], weight: none, aggro: 520 },
  { id: 'storm_seraph', name: 'Storm Seraph', realm: 'heaven', texture: 'en_seraph', radius: 11, hp: 40, speed: 90, damage: 14, xp: 3, behaviour: 'diver', drops: [['cloud_puff', 0.7]], weight: none, aggro: 560 },
  { id: 'crystal_golem', name: 'Crystal Golem', realm: 'heaven', texture: 'en_golem', radius: 20, hp: 160, speed: 40, damage: 22, xp: 6, behaviour: 'tank', drops: [['crystal', 0.6], ['prism_fruit', 0.3]], weight: none, aggro: 520, armor: 0.35, shatter: 8 },
  {
    id: 'prism_wisp', name: 'Prism Wisp', realm: 'heaven', texture: 'en_prism', radius: 10, hp: 40, speed: 62, damage: 0, xp: 3, behaviour: 'ranged',
    drops: [['prism_fruit', 0.35], ['nectar', 0.4]], weight: none, aggro: 540,
    shot: { cooldown: 1.8, speed: 260, damage: 14, texture: 'pj_holy_enemy', range: 270 },
  },
  { id: 'lost_cherub', name: 'Lost Cherub', realm: 'heaven', texture: 'al_cherub', radius: 10, hp: 30, speed: 45, damage: 0, xp: 0, behaviour: 'charmable', drops: [['nectar', 1]], weight: none, charmAs: 'cherub' },
  // ── Hell ──
  { id: 'grub', name: 'Ember Grub', realm: 'hell', texture: 'en_grub', radius: 10, hp: 16, speed: 45, damage: 0, xp: 1, behaviour: 'grazer', drops: [['flesh', 0.8], ['mushroom', 0.4]], weight: (t) => Math.max(1.5, 3.5 - t / 60), group: [2, 3] },
  { id: 'imp', name: 'Cinder Imp', realm: 'hell', texture: 'en_imp', radius: 9, hp: 20, speed: 98, damage: 9, xp: 1, behaviour: 'chaser', drops: [['flesh', 0.55], ['mushroom', 0.2]], weight: (t) => 5 + t / 60, aggro: 520, group: [1, 3] },
  { id: 'hound', name: 'Ash Hound', realm: 'hell', texture: 'en_hound', radius: 14, hp: 52, speed: 64, damage: 16, xp: 3, behaviour: 'charger', drops: [['flesh', 0.9], ['crystal', 0.08]], weight: (t) => (t < 60 ? 0 : 1.3 + t / 150), aggro: 520, hunts: true },
  { id: 'thorn_stalker', name: 'Thorn Stalker', realm: 'hell', texture: 'en_stalker', radius: 13, hp: 55, speed: 72, damage: 16, xp: 3, behaviour: 'ambush', drops: [['flesh', 0.9], ['hellshroom', 0.3]], weight: none, aggro: 520, hunts: true },
  { id: 'bone_crow', name: 'Bone Crow', realm: 'hell', texture: 'en_crow', radius: 9, hp: 22, speed: 125, damage: 6, xp: 2, behaviour: 'scavenger', drops: [['flesh', 0.6]], weight: none, aggro: 0 },
  { id: 'leech', name: 'Blood Leech', realm: 'hell', texture: 'en_leech', radius: 8, hp: 22, speed: 96, damage: 7, xp: 1, behaviour: 'swarm', drops: [['heart_marsh', 0.08], ['flesh', 0.4]], weight: none, aggro: 520, group: [3, 6], lifesteal: 1 },
  { id: 'bog_horror', name: 'Bog Horror', realm: 'hell', texture: 'en_bog', radius: 18, hp: 120, speed: 46, damage: 14, xp: 5, behaviour: 'tank', drops: [['heart_marsh', 0.5], ['flesh', 1]], weight: none, aggro: 520, armor: 0.15, slowOnHit: 1.6 },
  { id: 'magma_brute', name: 'Magma Brute', realm: 'hell', texture: 'en_magma', radius: 20, hp: 180, speed: 42, damage: 24, xp: 6, behaviour: 'tank', drops: [['molten_core', 0.5], ['crystal', 0.3]], weight: none, aggro: 520, armor: 0.25, fireTrail: true },
  {
    id: 'flame_wyrm', name: 'Flame Wyrmling', realm: 'hell', texture: 'en_wyrm', radius: 12, hp: 50, speed: 66, damage: 8, xp: 3, behaviour: 'ranged',
    drops: [['molten_core', 0.25], ['flesh', 0.6]], weight: none, aggro: 540,
    shot: { cooldown: 2.0, speed: 210, damage: 16, texture: 'pj_fire_enemy', range: 250 },
  },
  { id: 'hellpup', name: 'Stray Hellpup', realm: 'hell', texture: 'en_pup', radius: 9, hp: 30, speed: 50, damage: 0, xp: 0, behaviour: 'charmable', drops: [['flesh', 1]], weight: none, charmAs: 'pup' },
  { id: 'mimic', name: 'Mimic', realm: 'hell', texture: 'en_mimic', radius: 16, hp: 260, speed: 95, damage: 22, xp: 8, behaviour: 'chaser', drops: [['crystal', 1], ['crystal', 1], ['crystal', 1], ['crystal', 0.6]], weight: none, aggro: 99999, essence: 6 },
  // ── Bosses ──
  {
    id: 'seraphim', name: 'The Seraphim', realm: 'heaven', texture: 'en_seraphim', radius: 30, hp: 1100, speed: 72, damage: 13, xp: 40,
    behaviour: 'boss', drops: [['crystal', 1], ['crystal', 1], ['golden_apple', 1]], weight: () => 0, aggro: 99999, essence: 15,
    boss: { title: 'THE SERAPHIM', sub: 'Six-winged guardian of the highest choir', relic: 'seraph_wings' },
  },
  {
    id: 'devourer', name: 'The Devourer', realm: 'hell', texture: 'en_devourer', radius: 34, hp: 1300, speed: 62, damage: 15, xp: 40,
    behaviour: 'boss', drops: [['crystal', 1], ['crystal', 1], ['heart_marsh', 1]], weight: () => 0, aggro: 99999, essence: 15,
    boss: { title: 'THE DEVOURER', sub: 'It has eaten a biome. It is still hungry.', relic: 'devourer_gullet' },
  },
  {
    id: 'fallen_king', name: 'The Fallen King', realm: 'both', texture: 'en_fallenking', radius: 36, hp: 2200, speed: 62, damage: 20, xp: 60,
    behaviour: 'boss', drops: [['crystal', 1], ['crystal', 1], ['crystal', 1]], weight: () => 0, aggro: 99999, essence: 25,
    boss: { title: 'THE FALLEN KING', sub: 'Once crowned in Heaven. Then in Hell. Now in neither.', relic: 'kings_crown' },
  },
  {
    id: 'archfiend', name: 'The Archfiend', realm: 'hell', texture: 'en_archfiend', radius: 40, hp: 4400, speed: 66, damage: 24, xp: 100,
    behaviour: 'boss', drops: [['crystal', 1]], weight: () => 0, aggro: 99999, essence: 40,
    boss: { title: 'THE ARCHFIEND', sub: 'The thing at the bottom of everything', final: true },
  },
];

export const ENEMY_MAP: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
