import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Spine Burst: radial volleys of piercing quills. */
export class Spines extends BaseWeapon {
  constructor(sc: GameScene) { super('spines', sc); this.cd = 1; }

  update(dt: number) {
    this.tickCd(dt);
    if (this.cd > 0) return;
    const sc = this.sc;
    const p = sc.player;
    this.cd = this.level >= 4 ? 2.25 : 3;
    const n = this.lv([6, 8, 10, 12, 16]);
    const dmg = 9 * (this.level >= 2 ? 1.2 : 1);
    const pierce = this.lv([0, 0, 1, 1, 3]);
    const off = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      sc.projectiles.playerShot('spine', p.x, p.y, a, 270, dmg, { pierce, texture: 'pj_spine', r: 4, life: 0.65 * p.stats.range, scale: 1 });
    }
    sc.fx.ring(p.x, p.y, 8, 30, 0xf3ead8, 0.2, 0.6);
  }
}
