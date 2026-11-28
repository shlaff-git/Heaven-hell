import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';

/**
 * The creature's innate melee attack. Rending Claws evolves it:
 *   Reaper Scythes (a): huge slow arcs, heavy bleed, double swipe
 *   Flurry Talons  (b): very fast, bleeding, guaranteed crits, triple flurry
 */
export class Bite extends BaseWeapon {
  private tmp: Enemy[] = [];
  private queue: { t: number; ang: number; flip: boolean }[] = [];
  private swings = 0;
  constructor(sc: GameScene) { super('bite', sc); }

  private get cl() { return this.sc.evo.level('rending_claws'); }
  private get br() { return this.sc.evo.branch('rending_claws'); }

  reach() {
    const p = this.sc.player;
    const cl = this.cl;
    const bonus = cl >= 3 ? (this.br === 'a' ? 26 : 10) : [0, 4, 4][cl];
    return (24 + bonus) * p.stats.range * (0.6 + 0.4 * p.stats.size * p.buffs.size);
  }

  update(dt: number) {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0) { this.swing(q.ang, q.flip); this.queue.splice(i, 1); }
    }
    this.tickCd(dt);
    if (this.cd > 0) return;
    const ang = this.sc.weapons.aim(this.reach() + 26);
    if (ang === null) return;
    const cl = this.cl, br = this.br;
    this.cd = cl >= 3 ? (br === 'a' ? 0.95 : 0.41) : [0.8, 0.75, 0.68][cl];
    this.swings++;
    if (cl >= 4 && br === 'b' && this.swings % 4 === 0) this.sc.player.guaranteedCrits = Math.max(1, this.sc.player.guaranteedCrits);
    this.swing(ang, false);
    if (cl >= 5 && br === 'a') this.queue.push({ t: 0.14, ang, flip: true });
    if (cl >= 5 && br === 'b') { this.queue.push({ t: 0.07, ang: ang + 0.25, flip: true }); this.queue.push({ t: 0.14, ang: ang - 0.25, flip: false }); }
  }

  private swing(ang: number, flip: boolean) {
    const sc = this.sc;
    const p = sc.player;
    const cl = this.cl, br = this.br;
    const reach = this.reach();
    const pot = sc.evo.potency('rending_claws');
    let dmg = 12 + [0, 6, 12][Math.min(cl, 2)];
    let arc = [100, 120, 130][Math.min(cl, 2)];
    let bleed = 0;
    if (cl >= 3) {
      if (br === 'a') { dmg = 40; arc = 220; bleed = cl >= 4 ? 14 : 0; }
      else { dmg = 26; arc = 140; bleed = 6; }
    }
    dmg *= pot;
    const color = cl >= 3 ? (br === 'a' ? 0xff2a3a : 0xe8f0ff) : cl >= 1 ? 0xffd8c8 : 0xffffff;
    sc.fx.slash(p.x, p.y, ang, reach + 6, color, flip, p, cl >= 3 && br === 'a' ? 1.25 : 1);
    Sfx.shoot();
    const arcR = (arc * Math.PI) / 180;
    for (const e of sc.enemies.inRadius(p.x, p.y, reach, this.tmp).slice()) {
      const ea = Math.atan2(e.y - p.y, e.x - p.x);
      let diff = Math.abs(ea - ang);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      const close = Math.hypot(e.x - p.x, e.y - p.y) < p.radius + e.r;
      if (diff > arcR / 2 && !close) continue;
      sc.combat.damageEnemy(e, dmg, { kx: Math.cos(ea), ky: Math.sin(ea), knock: br === 'a' && cl >= 3 ? 220 : 150, bleed, source: 'bite' });
    }
  }
}
