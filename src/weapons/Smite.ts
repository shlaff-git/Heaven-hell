import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';

/** Smite. Tempest (a): long chains. Wrath (b): one enormous explosive bolt. */
export class Smite extends BaseWeapon {
  private tmp: Enemy[] = [];
  private repeat = 0;
  constructor(sc: GameScene) { super('smite', sc); this.cd = 1; }

  update(dt: number) {
    if (this.repeat > 0) { this.repeat -= dt; if (this.repeat <= 0) this.strike(); }
    this.tickCd(dt);
    if (this.cd > 0) return;
    this.cd = this.A && this.level >= 3 ? 2.0 : this.B && this.level >= 3 ? 2.8 : 2.6;
    if (this.strike() && this.A && this.level >= 5) this.repeat = 0.25;
  }

  private strike(): boolean {
    const sc = this.sc;
    const p = sc.player;
    const range = 260 * p.stats.range;
    const cands = sc.enemies.inRadius(p.x, p.y, range, this.tmp).filter((e) => e.def.behaviour !== 'grazer' || Math.random() < 0.3);
    if (!cands.length) return false;
    // Wrath prefers the toughest target
    const boss = sc.enemies.boss && cands.includes(sc.enemies.boss) ? sc.enemies.boss : null;
    let target = this.B && this.level >= 3 ? cands.reduce((a, b) => (b.hp > a.hp ? b : a)) : boss && Math.random() < 0.5 ? boss : cands[(Math.random() * cands.length) | 0];
    Sfx.zap();
    if (this.B && this.level >= 3) {
      const dmg = this.dmg(26 * 2.5);
      const r = (this.level >= 4 ? 70 : 45) * p.stats.range;
      const x = target.x, y = target.y;
      sc.fx.lightning(x, y - 300, x, y, 0xffffff, 6);
      sc.fx.lightning(x + 8, y - 300, x, y, 0xbfe8ff, 3);
      sc.fx.glow(x, y, r, 0xbfe8ff, 0.45);
      sc.fx.ring(x, y, 6, r, 0xe6f6ff, 0.35);
      sc.fx.shake(90, 0.005);
      sc.combat.damageEnemy(target, dmg, { stun: 0.6, color: 0xcdeeff, source: 'smite' });
      for (const e of sc.enemies.inRadius(x, y, r, this.tmp).slice()) if (e !== target) sc.combat.damageEnemy(e, dmg * 0.6, { stun: this.level >= 4 ? 1 : 0.2, color: 0xcdeeff, source: 'smite' });
      if (this.level >= 5) sc.projectiles.hazard('sacred', x, y, 40, 26, 4);
      return true;
    }
    const dmg = this.dmg(26);
    const chains = this.level >= 3 ? (this.A ? [4, 6, 6][this.level - 3] : 2) : this.lv([0, 2]);
    const hit = new Set<number>();
    sc.fx.lightning(target.x, target.y - 260, target.x, target.y, 0xe6f6ff, 3);
    sc.fx.glow(target.x, target.y, 26, 0xbfe8ff, 0.3);
    let prev = target;
    for (let c = 0; c <= chains && target; c++) {
      hit.add(target.id);
      if (c > 0) sc.fx.lightning(prev.x, prev.y, target.x, target.y, 0xbfe8ff, 2);
      sc.combat.damageEnemy(target, dmg * (c === 0 ? 1 : 0.75), { stun: this.A && this.level >= 5 ? 0.6 : 0.15, color: 0xcdeeff, source: 'smite' });
      prev = target;
      target = sc.enemies.nearest(prev.x, prev.y, 120, (e) => !hit.has(e.id)) as Enemy;
    }
    return true;
  }
}
