import type { Affinity, Category, Rarity } from '../core/types';
import type { Stats } from '../core/Stats';
import type { Enemy } from '../entities/Enemy';
import type { FoodDef } from './foods';
import type { GameScene } from '../scenes/GameScene';

export type BranchKey = 'a' | 'b';

/** A specialisation path chosen when an evolution reaches `branch.at`. */
export interface BranchOption {
  key: BranchKey;
  name: string;
  /** descriptions for levels `at`..maxLevel on this path */
  levels: string[];
  /** optional tint for the visual mutation on this path */
  tint?: number;
}

/**
 * Reaction hooks let evolutions respond to game events without bespoke weapon classes.
 * `l` is the evolution's level, `b` its chosen branch (if any).
 */
export interface EvoHooks {
  tick?(sc: GameScene, l: number, dt: number, b?: BranchKey): void;
  onHit?(sc: GameScene, l: number, e: Enemy, dmg: number, crit: boolean, source: string): void;
  onKill?(sc: GameScene, l: number, e: Enemy): void;
  onHurt?(sc: GameScene, l: number, dmg: number, sx: number, sy: number): void;
  onEat?(sc: GameScene, l: number, food: FoodDef): void;
  onHeal?(sc: GameScene, l: number, amount: number): void;
  /** return true to prevent death */
  onLethal?(sc: GameScene, l: number): boolean;
  /** scale outgoing damage against a specific enemy */
  modifyDamage?(sc: GameScene, l: number, e: Enemy, dmg: number): number;
  onDashStart?(sc: GameScene, l: number, b?: BranchKey): void;
  onDashEnd?(sc: GameScene, l: number, b?: BranchKey): void;
  /** called once each time this evolution gains a level */
  onChoose?(sc: GameScene, l: number): void;
}

export interface EvolutionDef {
  id: string;
  name: string;
  category: Category;
  affinity: Affinity;
  rarity: Rarity;
  maxLevel: number;
  /** level descriptions (index 0 = level 1). For branched evolutions only the levels before `branch.at`. */
  levels: string[];
  flavor: string;
  icon: string;
  /** visual mutation id drawn by PlayerVisual */
  part?: string;
  weapon?: string;
  ultimate?: string;
  apply?: (s: Stats, level: number, branch?: BranchKey) => void;
  hooks?: EvoHooks;
  branch?: { at: number; options: [BranchOption, BranchOption] };
  /** all must be owned */
  requires?: string[];
  /** none may be owned */
  excludes?: string[];
  /** synergy evolutions are hidden until discovered and get a SYNERGY ribbon */
  synergy?: boolean;
  /** only offered once the Abyss has awakened (a Heaven attack and a Hell attack both at level 5) */
  abyss?: boolean;
  /** boss relic: only ever offered as a boss reward */
  relic?: boolean;
  hidden?: boolean;
  weight?: number;
  minPlayerLevel?: number;
}

/** Text for a given level, taking the chosen (or previewed) branch into account. */
export function levelText(def: EvolutionDef, level: number, branch?: BranchKey): string {
  if (def.branch && level >= def.branch.at) {
    const opt = def.branch.options.find((o) => o.key === (branch ?? 'a'))!;
    return opt.levels[level - def.branch.at] ?? '';
  }
  return def.levels[level - 1] ?? '';
}
