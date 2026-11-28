import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';

/** Hellfire Spit. Napalm Gland (a): explosions + burning pools. Hellbolt (b): fast piercing bolts. */
export class FireSpit extends BaseWeapon {
  private second = -1;
  private secondAng = 0;
  constructor(sc: GameScene) { super('firespit', sc); this.cd = 0.5; }

  update(dt: number) {
    if (this.second > 0) { this.second -= dt; if (this.second <= 0) this.fire(this.secondAng); }
    this.tickCd(dt);
    if (this.cd > 0) return;
    const p = this.sc.player;
    const ang = this.sc.weapons.aim(320 * p.stats.range);
    if (ang === null) return;
    this.cd = this.level >= 2 ? 1.25 : 1.5;
    if (this.B && this.level >= 3) this.cd = 1.05;
    this.fire(ang);
    if (this.B && this.level >= 5) { this.second = 0.12; this.secondAng = ang; }
    Sfx.shoot();
  }

  private fire(ang: number) {
    const sc = this.sc, p = sc.player;
    if (this.B && this.level >= 3) {
      const fast = this.level >= 4;
      sc.projectiles.playerShot('fire', p.x + Math.cos(ang) * 10, p.y + Math.sin(ang) * 10, ang, fast ? 560 : 440, this.dmg(22), { pierce: fast ? 6 : 3, burn: 6, texture: 'pj_bolt', r: 6, life: 0.9 * p.stats.range, scale: 1.1 });
      return;
    }
    const napalm = this.A && this.level >= 3;
    const explode = napalm ? (this.level >= 4 ? 46 : 34) * p.stats.range : 0;
    const angles = napalm && this.level >= 5 ? [ang - 0.26, ang, ang + 0.26] : [ang];
    for (const a of angles) {
      const pr = sc.projectiles.playerShot('fire', p.x + Math.cos(a) * 10, p.y + Math.sin(a) * 10, a, 300, this.dmg(15), { explode, burn: 5, texture: 'pj_fire', r: 6, life: 1.1 * p.stats.range, scale: 1.1 });
      if (napalm) pr.pool = this.level >= 4 ? 30 : 20;
    }
  }
}
