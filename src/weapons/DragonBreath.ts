import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Infernal Dragon synergy: continuous cone of hellfire. */
export class DragonBreath extends BaseWeapon {
  private tick = 0;
  constructor(sc: GameScene) { super('dragon', sc); }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    const range = (this.level >= 2 ? 130 : 100) * p.stats.range;
    const ang = sc.weapons.aim(range);
    if (ang === null) return;
    const half = this.level >= 2 ? 0.55 : 0.45;
    // flame particles
    for (let k = 0; k < 2; k++) {
      const a = ang + (Math.random() - 0.5) * half * 1.6;
      const sp = range * 2.4;
      sc.fx.sprite('soft', p.x + Math.cos(ang) * 10, p.y + Math.sin(ang) * 10, { life: 0.4, s0: 0.25, s1: 0.9, tint: Math.random() < 0.5 ? 0xff5a1a : 0xffb030, alpha: 0.85, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
    }
    this.tick -= dt * p.stats.attackSpeed * p.buffs.attackSpeed * this.haste;
    if (this.tick > 0) return;
    this.tick = 0.15;
    for (const e of sc.enemies.inRadius(p.x, p.y, range, []).slice()) {
      const ea = Math.atan2(e.y - p.y, e.x - p.x);
      let diff = Math.abs(ea - ang);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > half) continue;
      sc.combat.damageEnemy(e, this.dmg(8), { burn: 10, crit: true, color: 0xffa060, source: 'dragon' });
    }
  }
}
