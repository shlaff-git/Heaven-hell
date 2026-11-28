import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Spine Burst. Porcupine (a): huge radial volleys + retaliation. Harpoons (b): aimed piercing harpoons that drag. */
export class Spines extends BaseWeapon {
  private lastTaken = 0;
  private retaliate = 0;
  constructor(sc: GameScene) { super('spines', sc); this.cd = 1; }

  update(dt: number) {
    const sc = this.sc;
    this.tickCd(dt);
    if (this.retaliate > 0) this.retaliate -= dt;
    if (this.A && this.level >= 3 && sc.run.damageTaken > this.lastTaken && this.retaliate <= 0) { this.retaliate = 0.8; this.volley(); }
    this.lastTaken = sc.run.damageTaken;
    if (this.cd > 0) return;
    this.cd = this.A && this.level >= 5 ? 2.1 : 3;
    if (this.B && this.level >= 3) this.harpoons(); else this.volley();
  }

  private volley() {
    const sc = this.sc, p = sc.player;
    const n = this.level >= 3 && this.A ? [12, 16, 22][this.level - 3] : this.level >= 2 ? 8 : 6;
    const dmg = this.dmg(9 * (this.level >= 2 ? 1.2 : 1));
    const pierce = this.A && this.level >= 4 ? 1 : 0;
    const off = Math.random() * Math.PI;
    for (let i = 0; i < n; i++) sc.projectiles.playerShot('spine', p.x, p.y, off + (i / n) * Math.PI * 2, 270, dmg, { pierce, texture: 'pj_spine', r: 4, life: 0.65 * p.stats.range });
    sc.fx.ring(p.x, p.y, 8, 30, 0xf3ead8, 0.2, 0.6);
  }

  private harpoons() {
    const sc = this.sc, p = sc.player;
    const n = [3, 5, 7][this.level - 3];
    const targets = sc.enemies.inRadius(p.x, p.y, 300 * p.stats.range, []).sort((a, b) => b.maxHp - a.maxHp).slice(0, n);
    const dmg = this.dmg(40 * (this.level >= 5 ? 1.4 : 1));
    for (let i = 0; i < n; i++) {
      const t = targets[i % Math.max(1, targets.length)];
      const ang = t ? Math.atan2(t.y - p.y, t.x - p.x) + (i >= targets.length ? (Math.random() - 0.5) * 0.6 : 0) : (i / n) * Math.PI * 2;
      const pr = sc.projectiles.playerShot('spine', p.x, p.y, ang, 400, dmg, { pierce: 99, texture: 'pj_harpoon', r: 7, life: 0.85 * p.stats.range, scale: 1 });
      pr.pull = this.level >= 4;
    }
  }
}
