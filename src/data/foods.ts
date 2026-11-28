import type { Rarity, Realm } from '../core/types';

export interface FoodDef {
  id: string;
  name: string;
  texture: string;
  rarity: Rarity;
  realm: Realm | 'both';
  xp: number;
  heal: number;
  /** relative natural spawn weight in its realm (0 = only dropped by creatures) */
  spawnWeight: number;
  /** spawns in clusters of this size range */
  cluster: [number, number];
  color: number;
}

export const FOODS: FoodDef[] = [
  { id: 'berry', name: 'Halo Berry', texture: 'fd_berry', rarity: 'common', realm: 'heaven', xp: 2, heal: 0, spawnWeight: 10, cluster: [3, 6], color: 0xffe27a },
  { id: 'mushroom', name: 'Ember Cap', texture: 'fd_mushroom', rarity: 'common', realm: 'hell', xp: 2, heal: 0, spawnWeight: 10, cluster: [3, 6], color: 0xff6a3a },
  { id: 'nectar', name: 'Divine Nectar', texture: 'fd_nectar', rarity: 'rare', realm: 'heaven', xp: 4, heal: 10, spawnWeight: 2, cluster: [1, 2], color: 0xbfe8ff },
  { id: 'flesh', name: 'Demon Flesh', texture: 'fd_flesh', rarity: 'common', realm: 'hell', xp: 3, heal: 2, spawnWeight: 0, cluster: [1, 1], color: 0xd04050 },
  { id: 'crystal', name: 'Soul Crystal', texture: 'fd_crystal', rarity: 'epic', realm: 'both', xp: 16, heal: 0, spawnWeight: 0.35, cluster: [1, 1], color: 0xb47cff },
];

export const FOOD_MAP: Record<string, FoodDef> = Object.fromEntries(FOODS.map((f) => [f.id, f]));
