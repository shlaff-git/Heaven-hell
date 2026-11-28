import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';

/** The creature's innate melee attack. Rending Claws evolves it (bigger arc, bleed, double scythe swipe). */
export class Bite extends BaseWeapon {
  private tmp: Enemy[] = [];
  private queued: { t: number; ang: number } | null = null;
  constructor(sc: GameScene) { super('bite', sc); }

  private claws() { return this.sc.evo.level('rending_claws'); }

  reach() {
    const p = this.sc.player;
    const cl = this.claws();
    return (24 + [0, 4, 4, 10, 10, 22][cl]) * p.stats.range * (0.6 + 0.4 * p.stats.size);
  }

  update(dt: number) {
    if (this.queued) {
      this.queued.t -= dt;
      if (this.queued.t <= 0) { this.swing(this.queued.ang, true); this.queued = null; }
    }
    this.tickCd(dt);
    if (this.cd > 0) return;
    const ang = this.sc.weapons.aim(this.reach() + 26);
    if (ang === null) return;
    const cl = this.claws();
    this.cd = [0.8, 0.75, 0.68, 0.68, 0.68, 0.64][cl];
    this.swing(ang, false);
    if (cl >= 5) this.queued = { t: 0.13, ang };
  }

  private swing(ang: number, second: boolean) {
    const sc = this.sc;
    const p = sc.player;
    const cl = this.claws();
    const reach = this.reach();
    const dmg = 12 + [0, 6, 12, 20, 20, 26][cl];
    const arc = ([100, 120, 130, 140, 150, 210][cl] * Math.PI) / 180;
    const color = cl >= 5 ? 0xff2a3a : cl >= 1 ? 0xffd8c8 : 0xffffff;
    sc.fx.slash(p.x, p.y, ang, reach + 6, color, second, p);
    Sfx.shoot();
    for (const e of sc.enemies.inRadius(p.x, p.y, reach, this.tmp).slice()) {
      const ea = Math.atan2(e.y - p.y, e.x - p.x);
      let diff = Math.abs(ea - ang);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const close = Math.hypot(e.x - p.x, e.y - p.y) < p.radius + e.r;
      if (diff > arc / 2 && !close) continue;
      sc.combat.damageEnemy(e, dmg, { kx: Math.cos(ea), ky: Math.sin(ea), knock: 150, bleed: cl >= 4 ? 7 : 0 });
    }
  }
}
