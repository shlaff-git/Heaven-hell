import type { Realm } from '../core/types';

export type Behaviour = 'grazer' | 'chaser' | 'ranged' | 'charger' | 'swarm' | 'boss';

export interface EnemyDef {
  id: string;
  name: string;
  realm: Realm | 'both';
  texture: string;
  radius: number;      // world units
  hp: number;
  speed: number;
  damage: number;      // contact damage
  xp: number;          // direct xp on kill (small; most xp comes from the food it drops)
  behaviour: Behaviour;
  /** [food id, chance] rolled on death */
  drops: [string, number][];
  /** spawn weight as a function of run time in seconds (0 = not available) */
  weight: (t: number) => number;
  /** projectile config for ranged behaviours */
  shot?: { cooldown: number; speed: number; damage: number; texture: string; range: number };
  aggro?: number;
  essence?: number;
}

export const ENEMIES: EnemyDef[] = [
  // Heaven
  {
    id: 'wisp', name: 'Lumen Moth', realm: 'heaven', texture: 'en_wisp', radius: 9, hp: 12, speed: 70, damage: 0, xp: 1,
    behaviour: 'grazer', drops: [['nectar', 0.7], ['berry', 0.5]], weight: (t) => Math.max(1.5, 3.5 - t / 60),
  },
  {
    id: 'mite', name: 'Gilded Mite', realm: 'heaven', texture: 'en_mite', radius: 8, hp: 16, speed: 92, damage: 8, xp: 1,
    behaviour: 'swarm', drops: [['berry', 0.55]], weight: (t) => 5 + t / 60, aggro: 520,
  },
  {
    id: 'sentinel', name: 'Lantern Sentinel', realm: 'heaven', texture: 'en_sentinel', radius: 13, hp: 38, speed: 52, damage: 8, xp: 3,
    behaviour: 'ranged', drops: [['nectar', 0.6], ['crystal', 0.08]], weight: (t) => (t < 50 ? 0 : 1.4 + t / 150), aggro: 520,
    shot: { cooldown: 2.4, speed: 170, damage: 11, texture: 'pj_holy_enemy', range: 240 },
  },
  // Hell
  {
    id: 'grub', name: 'Ember Grub', realm: 'hell', texture: 'en_grub', radius: 10, hp: 16, speed: 45, damage: 0, xp: 1,
    behaviour: 'grazer', drops: [['flesh', 0.8], ['mushroom', 0.4]], weight: (t) => Math.max(1.5, 3.5 - t / 60),
  },
  {
    id: 'imp', name: 'Cinder Imp', realm: 'hell', texture: 'en_imp', radius: 9, hp: 20, speed: 98, damage: 9, xp: 1,
    behaviour: 'chaser', drops: [['flesh', 0.55], ['mushroom', 0.2]], weight: (t) => 5 + t / 60, aggro: 520,
  },
  {
    id: 'hound', name: 'Ash Hound', realm: 'hell', texture: 'en_hound', radius: 14, hp: 52, speed: 64, damage: 16, xp: 3,
    behaviour: 'charger', drops: [['flesh', 0.9], ['crystal', 0.08]], weight: (t) => (t < 60 ? 0 : 1.3 + t / 150), aggro: 520,
  },
  // Run boss
  {
    id: 'gatekeeper', name: 'The Gatekeeper', realm: 'both', texture: 'en_gatekeeper', radius: 36, hp: 3200, speed: 62, damage: 24, xp: 60,
    behaviour: 'boss', drops: [['crystal', 1], ['crystal', 1], ['crystal', 1]], weight: () => 0, aggro: 99999, essence: 25,
    shot: { cooldown: 0, speed: 180, damage: 14, texture: 'pj_holy_enemy', range: 9999 },
  },
];

export const ENEMY_MAP: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
