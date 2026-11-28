import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Barbed Tail: 360° sweep with knockback. */
export class TailWhip extends BaseWeapon {
  private again = -1;
  constructor(sc: GameScene) { super('tail', sc); this.cd = 1; }

  update(dt: number) {
    if (this.again > 0) { this.again -= dt; if (this.again <= 0) this.sweep(); }
    this.tickCd(dt);
    if (this.cd > 0) return;
    const p = this.sc.player;
    if (!this.sc.enemies.nearest(p.x, p.y, 80 * p.stats.range)) return;
    this.cd = this.level >= 4 ? 1.7 : 2.2;
    this.sweep();
    if (this.level >= 5) this.again = 0.22;
  }

  private sweep() {
    const sc = this.sc, p = sc.player;
    const r = (48 + (this.level >= 4 ? 14 : 0)) * p.stats.range * (0.7 + 0.3 * p.stats.size);
    sc.fx.sprite('slash', p.x, p.y, { life: 0.25, s0: r / 60, s1: r / 55, tint: 0xe8dcc8, spin: 22, alpha: 0.8, follow: p });
    sc.fx.ring(p.x, p.y, r * 0.5, r, 0xe8dcc8, 0.2, 0.5);
    for (const e of sc.enemies.inRadius(p.x, p.y, r, []).slice()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, this.dmg(14 * (this.level >= 2 ? 1.3 : 1)), { kx: dx / d, ky: dy / d, knock: this.level >= 2 ? 320 : 240, stun: this.level >= 3 ? 0.5 : 0, source: 'tail' });
    }
  }
}
