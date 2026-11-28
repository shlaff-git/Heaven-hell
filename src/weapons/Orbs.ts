import Phaser from 'phaser';
import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { TS } from '../config';

/** Seraph Orbs: holy suns orbiting the creature. */
export class Orbs extends BaseWeapon {
  private imgs: Phaser.GameObjects.Image[] = [];
  private angle = 0;
  private tmp: Enemy[] = [];
  constructor(sc: GameScene) { super('orbs', sc); }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    const n = this.level;
    while (this.imgs.length < n) this.imgs.push(sc.add.image(p.x, p.y, 'pj_holy').setBlendMode(Phaser.BlendModes.ADD).setScale(1.3 / TS));
    const radius = (34 + 5 * this.level) * p.stats.range * (0.7 + 0.3 * p.stats.size);
    this.angle += dt * 3.1 * (0.8 + 0.2 * p.stats.attackSpeed);
    const dmg = 8 * this.lv([1, 1.2, 1.2, 1.5, 1.5]);
    for (let i = 0; i < this.imgs.length; i++) {
      const a = this.angle + (i / n) * Math.PI * 2;
      const ox = p.x + Math.cos(a) * radius, oy = p.y + Math.sin(a) * radius * 0.9;
      this.imgs[i].setPosition(ox, oy).setDepth(oy + 2).setScale((1.2 + Math.sin(sc.run.time * 8 + i) * 0.12) / TS);
      for (const e of sc.enemies.inRadius(ox, oy, 7, this.tmp)) {
        if ((e.hitCd.orb || 0) > 0) continue;
        e.hitCd.orb = 0.45;
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        sc.combat.damageEnemy(e, dmg, { kx: dx / d, ky: dy / d, knock: 110, slow: this.level >= 5 ? 1.2 : 0, color: 0xfff0a0 });
        sc.fx.burst(ox, oy, 0xfff0a0, 3);
      }
    }
  }

  destroy() { this.imgs.forEach((i) => i.destroy()); }
}
