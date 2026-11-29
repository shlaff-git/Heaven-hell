import type { GameScene } from '../scenes/GameScene';
import type { BranchKey } from '../data/evoTypes';

export interface Weapon {
  id: string;
  level: number;
  branch?: BranchKey;
  /** rarity potency multiplier for damage */
  power: number;
  /** recharge speed multiplier from rarity perks */
  haste: number;
  update(dt: number): void;
  destroy?(): void;
}

export abstract class BaseWeapon implements Weapon {
  level = 1;
  branch?: BranchKey;
  power = 1;
  haste = 1;
  protected cd = 0;
  constructor(public id: string, protected sc: GameScene) {}
  abstract update(dt: number): void;
  /** cooldown tick scaled by attack speed (and temporary buffs) */
  protected tickCd(dt: number) {
    const p = this.sc.player;
    this.cd -= dt * p.stats.attackSpeed * p.buffs.attackSpeed * this.haste;
  }
  protected lv<T>(arr: T[]): T { return arr[Math.min(arr.length, this.level) - 1]; }
  protected dmg(base: number) { return base * this.power; }
  protected get A() { return this.branch === 'a'; }
  protected get B() { return this.branch === 'b'; }
}
