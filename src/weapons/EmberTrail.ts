import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Ember Trail: dashing (and later moving) leaves burning ground. */
export class EmberTrail extends BaseWeapon {
  private lastX = 0;
  private lastY = 0;
  private drip = 0;
  constructor(sc: GameScene) { super('ember', sc); }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    const r = (this.level >= 4 ? 26 : 15) * p.stats.range;
    const dps = this.level >= 2 ? 20 : 13;
    const life = this.level >= 2 ? 3 : 2;
    if (p.dashing) {
      if (Math.hypot(p.x - this.lastX, p.y - this.lastY) > 16) {
        sc.projectiles.hazard('fire', p.x, p.y + 4, r, dps, life);
        this.lastX = p.x; this.lastY = p.y;
      }
    } else {
      this.lastX = -999; this.lastY = -999;
      if (this.level >= 3 && Math.hypot(p.vx, p.vy) > 40) {
        this.drip -= dt;
        if (this.drip <= 0) { this.drip = 0.35; sc.projectiles.hazard('fire', p.x, p.y + 4, 10 * p.stats.range, 9, 1.6); }
      }
    }
  }
}
