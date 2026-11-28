import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';

/** Holy Lance: piercing beams of light. */
export class HolyLance extends BaseWeapon {
  constructor(sc: GameScene) { super('lance', sc); this.cd = 1; }

  update(dt: number) {
    this.tickCd(dt);
    if (this.cd > 0) return;
    const sc = this.sc, p = sc.player;
    const len = 260 * p.stats.range;
    const ang = sc.weapons.aim(len * 0.9);
    if (ang === null) return;
    this.cd = this.level >= 4 ? 2.0 : 2.6;
    const width = this.level >= 4 ? 16 : 10;
    const dirs = this.level >= 5 ? [ang - 0.3, ang, ang + 0.3, ang + Math.PI] : this.level >= 3 ? [ang, ang + Math.PI] : [ang];
    const dmg = this.dmg(30 * (this.level >= 2 ? 1.3 : 1));
    for (const a of dirs) this.beam(a, len, width, dmg);
    Sfx.zap();
  }

  private beam(a: number, len: number, width: number, dmg: number) {
    const sc = this.sc, p = sc.player;
    const cx = Math.cos(a), cy = Math.sin(a);
    sc.fx.beam(p.x, p.y, a, len, width, 0xfff0b0);
    for (const e of sc.enemies.inRadius(p.x + cx * len / 2, p.y + cy * len / 2, len / 2, []).slice()) {
      const rx = e.x - p.x, ry = e.y - p.y;
      const t = rx * cx + ry * cy;
      if (t < 0 || t > len) continue;
      if (Math.abs(rx * cy - ry * cx) > width / 2 + e.r) continue;
      sc.combat.damageEnemy(e, dmg, { kx: cx, ky: cy, knock: 80, color: 0xfff0b0, source: 'lance' });
    }
  }
}
