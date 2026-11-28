import Phaser from 'phaser';
import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { TS } from '../config';

interface Mine { img: Phaser.GameObjects.Image; x: number; y: number; arm: number; life: number; }

/** Brimstone Eggs: explosive eggs laid behind you. */
export class Mines extends BaseWeapon {
  private mines: Mine[] = [];
  private tmp: Enemy[] = [];
  constructor(sc: GameScene) { super('mines', sc); }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    this.tickCd(dt);
    const max = this.level >= 4 ? 12 : 8;
    if (this.cd <= 0 && this.mines.length < max) {
      this.cd = this.level >= 5 ? 1.2 : this.level >= 2 ? 1.4 : 1.8;
      const img = sc.add.image(p.x - p.dirX * 10, p.y - p.dirY * 10 + 4, 'pj_egg').setScale(0.9 / TS).setDepth(p.y - 2);
      this.mines.push({ img, x: img.x, y: img.y, arm: 0.5, life: 20 });
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.arm -= dt; m.life -= dt;
      m.img.setScale((0.9 + (m.arm <= 0 ? Math.sin(sc.run.time * 10 + i) * 0.08 : 0)) / TS).setTint(m.arm <= 0 ? 0xffffff : 0x8a8a8a);
      const trig = m.arm <= 0 && sc.enemies.inRadius(m.x, m.y, 16, this.tmp).length > 0;
      if (trig || m.life <= 0) {
        this.blast(m.x, m.y, 1);
        if (this.level >= 5) for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + Math.random(); this.blast(m.x + Math.cos(a) * 34, m.y + Math.sin(a) * 34, 0.5); }
        m.img.destroy();
        this.mines.splice(i, 1);
      }
    }
  }

  private blast(x: number, y: number, k: number) {
    const sc = this.sc, p = sc.player;
    const r = (this.level >= 3 ? 55 : 40) * p.stats.range * (k < 1 ? 0.6 : 1);
    sc.fx.glow(x, y, r, 0xff6a1a, 0.35);
    sc.fx.burst(x, y, 0xffa040, 10);
    for (const e of sc.enemies.inRadius(x, y, r, this.tmp).slice()) {
      const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, this.dmg(32) * k, { kx: dx / d, ky: dy / d, knock: 220, burn: this.level >= 3 ? 8 : 0, color: 0xffb070, source: 'mines' });
    }
  }

  destroy() { this.mines.forEach((m) => m.img.destroy()); }
}
