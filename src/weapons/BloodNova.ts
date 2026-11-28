import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Blood Nova: spend health, release a ring of blood that heals per enemy hit. */
export class BloodNova extends BaseWeapon {
  private echo = -1;
  constructor(sc: GameScene) { super('bloodnova', sc); this.cd = 2; }

  update(dt: number) {
    if (this.echo > 0) { this.echo -= dt; if (this.echo <= 0) this.nova(0.7); }
    this.tickCd(dt);
    if (this.cd > 0) return;
    const sc = this.sc, p = sc.player;
    if (!sc.enemies.nearest(p.x, p.y, 110 * p.stats.range)) return;
    this.cd = this.level >= 3 ? 4.5 : 5;
    if (p.hp > p.stats.maxHp * 0.15) p.hp -= p.stats.maxHp * 0.03;
    this.nova(1);
    if (this.level >= 5) this.echo = 0.3;
  }

  private nova(k: number) {
    const sc = this.sc, p = sc.player;
    const r = (90 + (this.level >= 3 ? 30 : 0)) * p.stats.range;
    sc.fx.ring(p.x, p.y, 10, r, 0xc8102a, 0.35);
    sc.fx.glow(p.x, p.y, r * 0.8, 0xa0101a, 0.3, 0.6);
    sc.fx.burst(p.x, p.y, 0xff2a3a, 18);
    let hits = 0;
    for (const e of sc.enemies.inRadius(p.x, p.y, r, []).slice()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, this.dmg(35 * (this.level >= 2 ? 1.3 : 1)) * k, { kx: dx / d, ky: dy / d, knock: 160, bleed: 5, color: 0xff6070, source: 'bloodnova' });
      hits++;
    }
    p.heal(Math.min(hits, 10) * (this.level >= 4 ? 4 : 2));
  }
}
