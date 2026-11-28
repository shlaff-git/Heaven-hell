import type { GameScene } from '../scenes/GameScene';

export interface Weapon {
  id: string;
  level: number;
  update(dt: number): void;
  destroy?(): void;
}

export abstract class BaseWeapon implements Weapon {
  level = 1;
  protected cd = 0;
  constructor(public id: string, protected sc: GameScene) {}
  abstract update(dt: number): void;
  /** cooldown tick scaled by attack speed (and temporary buffs) */
  protected tickCd(dt: number) {
    const p = this.sc.player;
    this.cd -= dt * p.stats.attackSpeed * p.buffs.attackSpeed;
  }
  protected lv<T>(arr: T[]): T { return arr[Math.min(arr.length, this.level) - 1]; }
}
