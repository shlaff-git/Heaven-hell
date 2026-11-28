import Phaser from 'phaser';
import { WORLD } from '../config';
import { Quality } from '../core/Quality';

type Kind = 'mote' | 'ash' | 'ember' | 'star';
interface Mote { img: Phaser.GameObjects.Image; kind: Kind; x: number; y: number; vx: number; vy: number; life: number; max: number; a: number; ph: number; }

/**
 * Ambient air: gold motes drifting up in Heaven, falling ash and rising embers in Hell,
 * twinkling stars near the rift, and slow god rays over Heaven by day (High quality only).
 * Everything lives in a small fixed pool around the camera, so the cost is constant.
 */
export class Atmosphere {
  private pool: Mote[] = [];
  private rays: Phaser.GameObjects.Image[] = [];
  private t = 0;
  private rayAlpha = 0;

  constructor(private scene: Phaser.Scene) {
    const n = Quality.low ? 22 : 48;
    for (let i = 0; i < n; i++) {
      const img = scene.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setDepth(9000).setVisible(false);
      this.pool.push({ img, kind: 'mote', x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, a: 0, ph: 0 });
    }
    for (let i = 0; i < 4; i++) {
      this.rays.push(scene.add.image(0, 0, 'beam').setOrigin(0, 0.5).setBlendMode(Phaser.BlendModes.ADD).setTint(0xfff2c0).setAlpha(0).setDepth(8990));
    }
  }

  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera, night: boolean) {
    this.t += dt;
    const v = cam.worldView;
    const cy = v.centerY;
    const nearRift = Math.abs(cy - WORLD.RIFT_Y) < WORLD.RIFT_HALF + v.height * 0.6;
    const heaven = cy < WORLD.RIFT_Y;
    for (const m of this.pool) {
      if (m.life <= 0) { this.spawn(m, v, heaven, nearRift); continue; }
      m.life -= dt;
      m.x += (m.vx + Math.sin(this.t * 1.3 + m.ph) * (m.kind === 'ash' ? 14 : 6)) * dt;
      m.y += m.vy * dt;
      const k = m.life / m.max;
      const fade = Math.min(1, k * 4, (1 - k) * 4);
      let a = m.a * fade;
      if (m.kind === 'star') a *= 0.5 + 0.5 * Math.sin(this.t * 5 + m.ph);
      if (m.kind === 'ember') a *= 0.7 + 0.3 * Math.sin(this.t * 9 + m.ph);
      // recycle anything that drifted off screen
      if (m.x < v.x - 40 || m.x > v.right + 40 || m.y < v.y - 40 || m.y > v.bottom + 40) m.life = 0;
      m.img.setPosition(m.x, m.y).setAlpha(a);
    }
    // god rays: heaven, daytime, high quality
    const want = heaven && !night && !Quality.low && cy < WORLD.RIFT_Y - WORLD.RIFT_HALF ? 0.08 : 0;
    this.rayAlpha += (want - this.rayAlpha) * Math.min(1, dt * 1.5);
    for (let i = 0; i < this.rays.length; i++) {
      const r = this.rays[i];
      if (this.rayAlpha < 0.005) { r.setVisible(false); continue; }
      const sway = Math.sin(this.t * 0.15 + i * 1.7);
      r.setVisible(true)
        .setPosition(v.x + v.width * (0.1 + i * 0.27) + sway * 30, v.y - 20)
        .setRotation(1.15 + sway * 0.05)
        .setScale((v.height * 1.4) / 64, 3 + (i % 2) * 2.5)
        .setAlpha(this.rayAlpha * (0.6 + 0.4 * Math.sin(this.t * 0.4 + i)));
    }
  }

  private spawn(m: Mote, v: Phaser.Geom.Rectangle, heaven: boolean, nearRift: boolean) {
    const R = Phaser.Math.FloatBetween;
    m.x = R(v.x, v.right); m.y = R(v.y, v.bottom); m.ph = R(0, 6.28);
    if (nearRift && Math.random() < 0.45) {
      m.kind = 'star';
      m.y = WORLD.RIFT_Y + R(-WORLD.RIFT_HALF, WORLD.RIFT_HALF);
      if (m.y < v.y || m.y > v.bottom) { m.life = 0.2; m.img.setVisible(false); return; }
      m.vx = R(-4, 4); m.vy = R(-4, 4); m.max = R(2, 4); m.a = R(0.5, 0.9);
      m.img.setTexture('spark').setTint(Math.random() < 0.5 ? 0xd0c0ff : 0x9ab0ff).setScale(R(0.35, 0.7));
    } else if (heaven) {
      m.kind = 'mote';
      m.vx = R(-6, 6); m.vy = R(-22, -8); m.max = R(3, 6); m.a = R(0.25, 0.5);
      m.img.setTexture('soft').setTint(0xfff0b0).setScale(R(0.08, 0.16));
    } else if (Math.random() < 0.6) {
      m.kind = 'ash';
      m.vx = R(-10, 10); m.vy = R(12, 30); m.max = R(3, 6); m.a = R(0.25, 0.45);
      m.img.setTexture('dot').setTint(0x8a7a78).setScale(R(0.18, 0.35));
      m.img.setBlendMode(Phaser.BlendModes.NORMAL);
    } else {
      m.kind = 'ember';
      m.vx = R(-8, 8); m.vy = R(-40, -16); m.max = R(1.5, 3.5); m.a = R(0.5, 0.9);
      m.img.setTexture('dot').setTint(Math.random() < 0.5 ? 0xff7a2a : 0xffb040).setScale(R(0.15, 0.3));
    }
    if (m.kind !== 'ash') m.img.setBlendMode(Phaser.BlendModes.ADD);
    m.life = m.max;
    m.img.setVisible(true).setAlpha(0);
  }

  destroy() { for (const m of this.pool) m.img.destroy(); for (const r of this.rays) r.destroy(); this.pool = []; this.rays = []; }
}
