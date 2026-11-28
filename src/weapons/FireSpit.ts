import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';

/** Hellfire Spit: burning projectiles; explode from level 3, triple spread at 5. */
export class FireSpit extends BaseWeapon {
  constructor(sc: GameScene) { super('firespit', sc); this.cd = 0.5; }

  update(dt: number) {
    this.tickCd(dt);
    if (this.cd > 0) return;
    const sc = this.sc;
    const p = sc.player;
    const ang = sc.weapons.aim(320 * p.stats.range);
    if (ang === null) return;
    this.cd = this.lv([1.5, 1.25, 1.25, 1.2, 1.2]);
    const dmg = 15 * (this.level >= 4 ? 1.4 : 1);
    const explode = this.level >= 3 ? (this.level >= 4 ? 44 : 32) * p.stats.range : 0;
    const angles = this.level >= 5 ? [ang - 0.26, ang, ang + 0.26] : [ang];
    for (const a of angles) {
      sc.projectiles.playerShot('fire', p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10, a, 300, dmg, { explode, burn: 5, texture: 'pj_fire', r: 6, life: 1.1 * p.stats.range, scale: 1.1 });
    }
    Sfx.shoot();
  }
}
