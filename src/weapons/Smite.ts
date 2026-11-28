import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';

/** Smite: heavenly lightning that chains between enemies. */
export class Smite extends BaseWeapon {
  private tmp: Enemy[] = [];
  private repeat = 0;
  constructor(sc: GameScene) { super('smite', sc); this.cd = 1; }

  update(dt: number) {
    if (this.repeat > 0) { this.repeat -= dt; if (this.repeat <= 0) this.strike(); }
    this.tickCd(dt);
    if (this.cd > 0) return;
    this.cd = this.level >= 3 ? 2.0 : 2.6;
    if (this.strike() && this.level >= 5) this.repeat = 0.25;
  }

  private strike(): boolean {
    const sc = this.sc;
    const p = sc.player;
    const range = 260 * p.stats.range;
    const cands = sc.enemies.inRadius(p.x, p.y, range, this.tmp).filter((e) => e.def.behaviour !== 'grazer' || Math.random() < 0.3);
    if (!cands.length) return false;
    let target = cands[(Math.random() * cands.length) | 0];
    const dmg = 26 * (this.level >= 3 ? 1.35 : 1);
    const chains = this.lv([0, 2, 2, 4, 4]);
    const hit = new Set<number>();
    sc.fx.lightning(target.x, target.y - 260, target.x, target.y, 0xe6f6ff, 3);
    sc.fx.glow(target.x, target.y, 26, 0xbfe8ff, 0.3);
    Sfx.zap();
    let prev = target;
    for (let c = 0; c <= chains && target; c++) {
      hit.add(target.id);
      if (c > 0) sc.fx.lightning(prev.x, prev.y, target.x, target.y, 0xbfe8ff, 2);
      sc.combat.damageEnemy(target, dmg * (c === 0 ? 1 : 0.75), { stun: this.level >= 5 ? 0.6 : 0.15, color: 0xcdeeff });
      prev = target;
      target = sc.enemies.nearest(prev.x, prev.y, 120, (e) => !hit.has(e.id)) as Enemy;
    }
    return true;
  }
}
