import Phaser from 'phaser';
import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { TS } from '../config';

interface Blade { img: Phaser.GameObjects.Image; x: number; y: number; state: 'idle' | 'strike' | 'return'; tx: number; ty: number; target: Enemy | null; hit: Set<number>; }

/** Spectral Blades: summoned swords that orbit, then dart at enemies and return. */
export class SpectralBlades extends BaseWeapon {
  private blades: Blade[] = [];
  private t = 0;
  private tmp: Enemy[] = [];
  constructor(sc: GameScene) { super('blades', sc); }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    const n = this.lv([1, 2, 3, 4, 6]);
    while (this.blades.length < n) {
      const img = sc.add.image(p.x, p.y, 'pj_blade').setScale(1 / TS).setBlendMode(Phaser.BlendModes.ADD);
      this.blades.push({ img, x: p.x, y: p.y, state: 'idle', tx: 0, ty: 0, target: null, hit: new Set() });
    }
    this.t += dt;
    this.tickCd(dt);
    const dmg = this.dmg(16 * (this.level >= 3 ? 1.25 : 1));
    let launched = false;
    this.blades.forEach((b, i) => {
      if (b.state === 'idle') {
        const a = this.t * 2 + (i / n) * Math.PI * 2;
        const ox = p.x + Math.cos(a) * 30, oy = p.y + Math.sin(a) * 24 - 6;
        b.x += (ox - b.x) * Math.min(1, dt * 10); b.y += (oy - b.y) * Math.min(1, dt * 10);
        b.img.setRotation(a + Math.PI);
        if (this.cd <= 0 && !launched) {
          const cands = sc.enemies.inRadius(p.x, p.y, 220 * p.stats.range, this.tmp);
          if (cands.length) {
            b.target = cands[(Math.random() * cands.length) | 0];
            b.state = 'strike'; b.hit.clear(); launched = true;
            const dx = b.target.x - b.x, dy = b.target.y - b.y, d = Math.hypot(dx, dy) || 1;
            b.tx = b.target.x + (dx / d) * (this.level >= 4 ? 60 : 0); b.ty = b.target.y + (dy / d) * (this.level >= 4 ? 60 : 0);
          }
        }
      } else {
        const tx = b.state === 'strike' ? (b.target && b.target.active && this.level < 4 ? b.target.x : b.tx) : p.x;
        const ty = b.state === 'strike' ? (b.target && b.target.active && this.level < 4 ? b.target.y : b.ty) : p.y;
        const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
        const step = Math.min(d, 560 * dt);
        b.x += (dx / (d || 1)) * step; b.y += (dy / (d || 1)) * step;
        b.img.setRotation(Math.atan2(dy, dx) + Math.PI / 2);
        if (b.state === 'strike') {
          for (const e of sc.enemies.inRadius(b.x, b.y, 8, this.tmp).slice()) {
            if (b.hit.has(e.id)) continue;
            b.hit.add(e.id);
            sc.combat.damageEnemy(e, dmg, { kx: dx / (d || 1), ky: dy / (d || 1), knock: 120, color: 0xcfe0ff, source: 'blades' });
            if (this.level < 4) { b.state = 'return'; break; }
          }
          if (d < 4) b.state = 'return';
        } else if (d < 10) b.state = 'idle';
      }
      b.img.setPosition(b.x, b.y).setDepth(b.y + 3);
    });
    if (launched) this.cd = 1.2 / Math.max(1, n * 0.6);
  }

  destroy() { this.blades.forEach((b) => b.img.destroy()); }
}
