import Phaser from 'phaser';
import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { TS } from '../config';

/** Seraph Orbs. Sun Choir (a): many orbs. Watcher Eyes (b): orbs that shoot. Crimson Choir synergy: blood orbs. */
export class Orbs extends BaseWeapon {
  private imgs: Phaser.GameObjects.Image[] = [];
  private angle = 0;
  private tmp: Enemy[] = [];
  private shot = 0;
  constructor(sc: GameScene) { super('orbs', sc); }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    const crimson = sc.evo.level('crimson_choir');
    let n = this.level >= 3 ? (this.A ? [4, 6, 8][this.level - 3] : 3) : this.level;
    if (crimson >= 2) n += 1;
    while (this.imgs.length < n) this.imgs.push(sc.add.image(p.x, p.y, 'pj_holy').setBlendMode(Phaser.BlendModes.ADD).setScale(1.3 / TS));
    while (this.imgs.length > n) this.imgs.pop()!.destroy();
    const radius = (34 + 5 * this.level + (this.A && this.level >= 3 ? 10 : 0)) * p.stats.range * (0.7 + 0.3 * p.stats.size);
    this.angle += dt * 3.1 * (0.8 + 0.2 * p.stats.attackSpeed) * this.haste;
    let dmg = this.dmg(8 * (this.level >= 2 ? 1.2 : 1) * (this.A && this.level >= 4 ? 1.25 : 1));
    if (crimson) dmg *= 1.3;
    const tint = crimson ? 0xff4a5a : this.B && this.level >= 3 ? 0xbfe8ff : 0xffffff;
    // Watcher Eyes: orbs fire bolts
    this.shot -= dt * p.stats.attackSpeed * this.haste;
    const fire = this.B && this.level >= 3 && this.shot <= 0;
    if (fire) this.shot = this.level >= 5 ? 0.7 : 1.4;
    for (let i = 0; i < this.imgs.length; i++) {
      const a = this.angle + (i / n) * Math.PI * 2;
      const ox = p.x + Math.cos(a) * radius, oy = p.y + Math.sin(a) * radius * 0.9;
      this.imgs[i].setPosition(ox, oy).setDepth(oy + 2).setScale((1.2 + Math.sin(sc.run.time * 8 + i) * 0.12) / TS).setTint(tint);
      if (fire) {
        const t = sc.enemies.nearest(ox, oy, 220);
        if (t) sc.projectiles.playerShot('holy', ox, oy, Math.atan2(t.y - oy, t.x - ox), 380, this.dmg(9), { pierce: this.level >= 4 ? 2 : 0, texture: 'pj_holy', r: 4, life: 0.7, scale: 0.8 });
      }
      for (const e of sc.enemies.inRadius(ox, oy, 7, this.tmp).slice()) {
        if ((e.hitCd.orb || 0) > 0) continue;
        e.hitCd.orb = 0.45;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        sc.combat.damageEnemy(e, dmg, { kx: dx / d, ky: dy / d, knock: 110, slow: this.A && this.level >= 5 ? 1.2 : 0, color: crimson ? 0xff8090 : 0xfff0a0, source: 'orbs' });
        if (crimson) p.heal(1);
        if (crimson >= 3 && !e.active) {
          sc.fx.ring(e.x, e.y, 4, 40, 0xc8323c, 0.25);
          for (const o of sc.enemies.inRadius(e.x, e.y, 40, this.tmp).slice()) sc.combat.damageEnemy(o, dmg, { source: 'hook', color: 0xff8090 });
        }
        sc.fx.burst(ox, oy, crimson ? 0xff4a5a : 0xfff0a0, 3);
      }
    }
  }

  destroy() { this.imgs.forEach((i) => i.destroy()); }
}
