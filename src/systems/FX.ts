import Phaser from 'phaser';
import { FONT_BODY } from '../config';
import { SaveManager } from '../core/SaveManager';
import { Quality } from '../core/Quality';
import { NUM_FONT } from '../gfx/NumberFont';

interface SpriteFx {
  img: Phaser.GameObjects.Image;
  life: number;
  max: number;
  vx: number;
  vy: number;
  s0: number;
  s1: number;
  a0: number;
  rot: number;
  follow?: { x: number; y: number };
  sx: number;
  ox: number;
  oy: number;
}

interface NumberFx { txt: Phaser.GameObjects.Text | Phaser.GameObjects.BitmapText; life: number; vy: number; x: number; y: number; bmp: boolean; key?: number; value?: number; crit?: boolean; }
interface Bolt { pts: { x: number; y: number }[]; life: number; color: number; width: number; }

/** Visual feedback: particles, slashes, rings, lightning, damage numbers, screen shake. */
export class FX {
  private scene: Phaser.Scene;
  private emitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private sprites: SpriteFx[] = [];
  private spritePool: Phaser.GameObjects.Image[] = [];
  private numbers: NumberFx[] = [];
  private numberPool: Phaser.GameObjects.Text[] = [];
  private bmpPool: Phaser.GameObjects.BitmapText[] = [];
  private bolts: Bolt[] = [];
  private boltGfx: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.emitter = scene.add.particles(0, 0, 'dot', {
      speed: { min: 40, max: 170 }, lifespan: { min: 250, max: 550 }, scale: { start: 0.55, end: 0 },
      alpha: { start: 1, end: 0 }, emitting: false, blendMode: 'ADD',
    });
    this.emitter.setDepth(9000);
    this.sparkEmitter = scene.add.particles(0, 0, 'spark', {
      speed: { min: 80, max: 260 }, lifespan: { min: 300, max: 700 }, scale: { start: 0.7, end: 0 },
      rotate: { min: 0, max: 360 }, alpha: { start: 1, end: 0 }, emitting: false, blendMode: 'ADD',
    });
    this.sparkEmitter.setDepth(9001);
    this.boltGfx = scene.add.graphics().setDepth(9002).setBlendMode(Phaser.BlendModes.ADD);
  }

  burst(x: number, y: number, color: number, count = 8, sparks = false) {
    const em = sparks ? this.sparkEmitter : this.emitter;
    em.particleTint = color;
    em.explode(Math.max(1, Math.round(count * Quality.particles)), x, y);
  }

  private getImg(key: string): Phaser.GameObjects.Image {
    const img = this.spritePool.pop() || this.scene.add.image(0, 0, key);
    img.setTexture(key).setVisible(true).setActive(true).setAlpha(1).setRotation(0).setBlendMode(Phaser.BlendModes.ADD).clearTint().setOrigin(0.5);
    return img;
  }

  sprite(key: string, x: number, y: number, o: { life?: number; s0?: number; s1?: number; alpha?: number; tint?: number; rot?: number; spin?: number; vx?: number; vy?: number; depth?: number; follow?: { x: number; y: number }; normal?: boolean; flipY?: boolean; flipX?: boolean; sx?: number } = {}) {
    const img = this.getImg(key);
    if (o.tint !== undefined) img.setTint(o.tint);
    if (o.normal) img.setBlendMode(Phaser.BlendModes.NORMAL);
    img.setFlipY(!!o.flipY).setFlipX(!!o.flipX);
    img.setRotation(o.rot || 0).setDepth(o.depth ?? 8000).setPosition(x, y).setScale(o.s0 ?? 1);
    const life = o.life ?? 0.3;
    this.sprites.push({ img, life, max: life, vx: o.vx || 0, vy: o.vy || 0, s0: o.s0 ?? 1, s1: o.s1 ?? o.s0 ?? 1, a0: o.alpha ?? 1, rot: o.spin || 0, follow: o.follow, sx: o.sx ?? 1, ox: o.follow ? x - o.follow.x : 0, oy: o.follow ? y - o.follow.y : 0 });
    return img;
  }

  /** ring that expands from r0 to r1 world units */
  ring(x: number, y: number, r0: number, r1: number, color: number, life = 0.35, alpha = 0.9) {
    this.sprite('ring', x, y, { life, s0: r0 / 64, s1: r1 / 64, tint: color, alpha });
  }

  slash(x: number, y: number, angle: number, reach: number, color: number, flip = false, follow?: { x: number; y: number }, scale = 1) {
    this.sprite('slash', x + Math.cos(angle) * reach * 0.25, y + Math.sin(angle) * reach * 0.25, {
      life: 0.16, s0: (reach / 70) * 0.85 * scale, s1: (reach / 70) * 1.05 * scale, tint: color, rot: angle, alpha: 0.95, flipY: flip, follow,
    });
  }

  glow(x: number, y: number, r: number, color: number, life = 0.4, alpha = 0.8) {
    this.sprite('soft', x, y, { life, s0: r / 32, s1: (r / 32) * 1.3, tint: color, alpha });
  }

  lightning(x0: number, y0: number, x1: number, y1: number, color = 0xcdeeff, width = 3) {
    const pts = [{ x: x0, y: y0 }];
    const segs = 7;
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const off = (Math.random() - 0.5) * Math.min(40, len * 0.25);
      pts.push({ x: x0 + dx * t + nx * off, y: y0 + dy * t + ny * off });
    }
    pts.push({ x: x1, y: y1 });
    this.bolts.push({ pts, life: 0.18, color, width });
  }

  /** a curving tentacle lash from (x0,y0) to (x1,y1) */
  lash(x0: number, y0: number, x1: number, y1: number, color: number) {
    const pts = [];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len, bend = (Math.random() - 0.5) * len * 0.6;
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, b = Math.sin(t * Math.PI) * bend;
      pts.push({ x: x0 + dx * t + nx * b, y: y0 + dy * t + ny * b });
    }
    this.bolts.push({ pts, life: 0.18, color, width: 4 });
  }

  /** straight beam of light */
  beam(x: number, y: number, angle: number, len: number, width: number, color: number) {
    this.sprite('beam', x + Math.cos(angle) * len / 2, y + Math.sin(angle) * len / 2, { life: 0.3, s0: width / 16, s1: width / 16, sx: (len / 64) / (width / 16), tint: color, rot: angle, alpha: 1 });
  }

  /** Damage number. Rapid hits on the same target (key) merge into one rising total instead of a cloud. */
  number(x: number, y: number, value: number, crit = false, color?: number, key?: number) {
    if (!SaveManager.settings.numbers) return;
    if (key !== undefined) {
      const live = this.numbers.find((n) => n.key === key && n.life > 0.25 && n.crit === crit);
      if (live) {
        live.value = (live.value ?? 0) + value;
        live.txt.setText(String(Math.round(live.value)));
        live.life = 0.6; live.vy = -30;
        live.txt.setScale((crit ? 0.36 : 0.25) * Math.min(1.5, 1 + Math.log10(1 + live.value / 40) * 0.4));
        return;
      }
    }
    // a hard cap keeps swarms from becoming a cloud of digits (crits may still push in)
    if (this.numbers.length >= (Quality.low ? 8 : 14) && !(crit && this.numbers.length < 20)) return;
    if (!crit && value < (Quality.low ? 8 : 3) && key !== undefined) return;
    const txt = this.bmpPool.pop() || this.scene.add.bitmapText(0, 0, NUM_FONT, '', 44).setOrigin(0.5).setDepth(9500).setLetterSpacing(-11);
    txt.setText(String(Math.max(1, Math.round(value)))).setVisible(true).setActive(true).setAlpha(1);
    txt.setTint(color !== undefined ? color : crit ? 0xffd23a : 0xffffff);
    txt.setScale(crit ? 0.36 : 0.25);
    const ox = (Math.random() - 0.5) * 10;
    this.numbers.push({ txt, life: 0.6, vy: -40, x: x + ox, y: y - 10, bmp: true, key, value, crit });
  }

  text(x: number, y: number, s: string, color: string, scale = 0.5) {
    if (this.numbers.length > 40) return;
    const txt = this.numberPool.pop() || this.scene.add.text(0, 0, '', { fontFamily: FONT_BODY, fontStyle: '800', fontSize: '24px', stroke: '#140a10', strokeThickness: 5 }).setOrigin(0.5).setDepth(9500);
    txt.setText(s).setColor(color).setScale(scale).setVisible(true).setActive(true).setAlpha(1);
    this.numbers.push({ txt, life: 0.9, vy: -30, x, y: y - 14, bmp: false });
  }

  shake(duration = 120, intensity = 0.006) {
    if (!SaveManager.settings.shake) return;
    this.scene.cameras.main.shake(duration, intensity);
  }

  update(dt: number) {
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const f = this.sprites[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.img.setVisible(false).setActive(false);
        this.spritePool.push(f.img);
        this.sprites.splice(i, 1);
        continue;
      }
      const t = 1 - f.life / f.max;
      if (f.follow) f.img.setPosition(f.follow.x + f.ox, f.follow.y + f.oy);
      else { f.img.x += f.vx * dt; f.img.y += f.vy * dt; }
      const sc = f.s0 + (f.s1 - f.s0) * t;
      f.img.setScale(sc * f.sx, sc);
      f.img.setAlpha(f.a0 * (1 - t * t));
      f.img.rotation += f.rot * dt;
    }
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i];
      n.life -= dt;
      if (n.life <= 0) {
        n.txt.setVisible(false).setActive(false);
        if (n.bmp) this.bmpPool.push(n.txt as Phaser.GameObjects.BitmapText); else this.numberPool.push(n.txt as Phaser.GameObjects.Text);
        this.numbers.splice(i, 1);
        continue;
      }
      n.y += n.vy * dt;
      n.vy *= 0.92;
      n.txt.setPosition(n.x, n.y).setAlpha(Math.min(1, n.life * 4));
    }
    this.boltGfx.clear();
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) { this.bolts.splice(i, 1); continue; }
      const a = b.life / 0.18;
      for (const [w, al] of [[b.width * 3, 0.25], [b.width, 1]] as const) {
        this.boltGfx.lineStyle(w, b.color, al * a);
        this.boltGfx.beginPath();
        this.boltGfx.moveTo(b.pts[0].x, b.pts[0].y);
        for (let k = 1; k < b.pts.length; k++) this.boltGfx.lineTo(b.pts[k].x, b.pts[k].y);
        this.boltGfx.strokePath();
      }
    }
  }
}
