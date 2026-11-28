import type { Rarity, Realm } from '../core/types';

/**
 * FOOD
 * Natural spawn weights live in the biome tables (data/biomes.ts); creatures drop the rest.
 * Effects:
 *   fury    +25% damage for 20s
 *   swift   +25% movement speed for 15s
 *   gamble  random: a strong buff, or poisoning
 *   burn    nourishing but scalds you for a few health
 */
export type FoodEffect = 'fury' | 'swift' | 'gamble' | 'burn';

export interface FoodDef {
  id: string;
  name: string;
  texture: string;
  rarity: Rarity;
  realm: Realm | 'both';
  xp: number;
  heal: number;
  /** legacy natural weight (biome tables take precedence) */
  spawnWeight: number;
  cluster: [number, number];
  color: number;
  effect?: FoodEffect;
  /** shown when eaten */
  note?: string;
}

export const FOODS: FoodDef[] = [
  { id: 'berry', name: 'Halo Berry', texture: 'fd_berry', rarity: 'common', realm: 'heaven', xp: 2, heal: 0, spawnWeight: 10, cluster: [3, 6], color: 0xffe27a },
  { id: 'mushroom', name: 'Ember Cap', texture: 'fd_mushroom', rarity: 'common', realm: 'hell', xp: 2, heal: 0, spawnWeight: 10, cluster: [3, 6], color: 0xff6a3a },
  { id: 'nectar', name: 'Divine Nectar', texture: 'fd_nectar', rarity: 'rare', realm: 'heaven', xp: 4, heal: 10, spawnWeight: 2, cluster: [1, 2], color: 0xbfe8ff },
  { id: 'flesh', name: 'Demon Flesh', texture: 'fd_flesh', rarity: 'common', realm: 'hell', xp: 3, heal: 2, spawnWeight: 0, cluster: [1, 1], color: 0xd04050 },
  { id: 'crystal', name: 'Soul Crystal', texture: 'fd_crystal', rarity: 'epic', realm: 'both', xp: 16, heal: 0, spawnWeight: 0.35, cluster: [1, 1], color: 0xb47cff },
  { id: 'golden_apple', name: 'Golden Apple', texture: 'fd_apple', rarity: 'rare', realm: 'heaven', xp: 6, heal: 15, spawnWeight: 0, cluster: [1, 2], color: 0xffd23a, effect: 'fury', note: 'FURY' },
  { id: 'cloud_puff', name: 'Cloud Puff', texture: 'fd_puff', rarity: 'common', realm: 'heaven', xp: 4, heal: 2, spawnWeight: 0, cluster: [3, 5], color: 0xe8f4ff, effect: 'swift', note: 'SWIFT' },
  { id: 'prism_fruit', name: 'Prism Fruit', texture: 'fd_prism', rarity: 'epic', realm: 'heaven', xp: 22, heal: 10, spawnWeight: 0, cluster: [1, 2], color: 0xa0c8ff },
  { id: 'hellshroom', name: 'Hellshroom', texture: 'fd_hellshroom', rarity: 'rare', realm: 'hell', xp: 7, heal: 0, spawnWeight: 0, cluster: [2, 4], color: 0xb04aff, effect: 'gamble' },
  { id: 'heart_marsh', name: 'Marsh Heart', texture: 'fd_heart', rarity: 'rare', realm: 'hell', xp: 6, heal: 25, spawnWeight: 0, cluster: [1, 1], color: 0xff3a4a },
  { id: 'molten_core', name: 'Molten Core', texture: 'fd_core', rarity: 'epic', realm: 'hell', xp: 26, heal: 0, spawnWeight: 0, cluster: [1, 1], color: 0xff7a1a, effect: 'burn', note: 'SCALDING' },
];

export const FOOD_MAP: Record<string, FoodDef> = Object.fromEntries(FOODS.map((f) => [f.id, f]));
