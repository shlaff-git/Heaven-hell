import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Radiant Pulse: rhythmic holy aura. Divine Healing synergy makes pulses heal. */
export class RadiantPulse extends BaseWeapon {
  constructor(sc: GameScene) { super('pulse', sc); this.cd = 1; }

  update(dt: number) {
    this.tickCd(dt);
    if (this.cd > 0) return;
    const sc = this.sc, p = sc.player;
    this.cd = this.level >= 4 ? 1.35 : 1.8;
    const r = (70 + (this.level >= 3 ? 20 : 0)) * p.stats.range;
    sc.fx.ring(p.x, p.y, 8, r, 0xffe9a0, 0.4, 0.7);
    sc.fx.glow(p.x, p.y, r * 0.7, 0xfff0a0, 0.3, 0.35);
    for (const e of sc.enemies.inRadius(p.x, p.y, r, []).slice()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, this.dmg(10 * (this.level >= 2 ? 1.3 : 1)), { kx: dx / d, ky: dy / d, knock: this.level >= 5 ? 220 : 0, slow: this.level >= 3 ? 0.8 : 0, color: 0xfff0a0, source: 'pulse' });
    }
    const dh = sc.evo.level('divine_healing');
    if (dh) { p.heal([3, 5, 5][dh - 1]); sc.fx.burst(p.x, p.y, 0x9aff9a, 6); }
  }
}
