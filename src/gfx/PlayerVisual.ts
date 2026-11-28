import Phaser from 'phaser';
import { TS } from '../config';

/**
 * MODULAR CREATURE RIG
 * The creature is a stack of layers inside a "rig" container. Each evolution id maps to a part builder
 * that attaches images to a layer, scaled by evolution level. Parts animate in update().
 * New mutations = add a builder to PART_BUILDERS.
 */
export interface BuildInfo {
  levels: Record<string, number>;
  heaven: number;
  hell: number;
  abyss: number;
}

type Img = Phaser.GameObjects.Image;
interface Anim { obj: Img; kind: 'flapL' | 'flapR' | 'bob' | 'flicker' | 'spin' | 'sway' | 'leg' | 'pulse'; base: number; phase: number; amp: number; }

const K = 1 / TS; // texture px -> world units

const NEUTRAL = 0xe9dcc8, HEAVEN = 0xfff0bf, HELL = 0xd9524c, ABYSS = 0x9a7cff;

function lerpColor(a: number, b: number, t: number): number {
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(
    Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 100, Math.round(Phaser.Math.Clamp(t, 0, 1) * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

export class PlayerVisual {
  scene: Phaser.Scene;
  root: Phaser.GameObjects.Container;
  rig: Phaser.GameObjects.Container;
  layers: Record<'aura' | 'back' | 'legs' | 'body' | 'decor' | 'face' | 'head' | 'front', Phaser.GameObjects.Container>;
  body!: Img;
  shadow: Img;
  eyes: Img[] = [];
  mouth!: Img;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private anims: Anim[] = [];
  private t = 0;
  bodyTint = NEUTRAL;
  accent = 0xffffff;
  sizeScale = 1;
  facing = 1;
  private squashT = 0;
  private flashT = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.root = scene.add.container(x, y);
    this.shadow = scene.add.image(0, 10, 'pl_shadow').setScale(K * 0.9);
    this.root.add(this.shadow);
    this.rig = scene.add.container(0, 0);
    this.root.add(this.rig);
    const mk = () => scene.add.container(0, 0);
    this.layers = { aura: mk(), back: mk(), legs: mk(), body: mk(), decor: mk(), face: mk(), head: mk(), front: mk() };
    for (const l of Object.values(this.layers)) this.rig.add(l);
    this.setBuild({ levels: {}, heaven: 0, hell: 0, abyss: 0 });
  }

  private img(layer: keyof PlayerVisual['layers'], key: string, x: number, y: number, scale = 1, tint?: number): Img {
    const im = this.scene.add.image(x, y, key).setScale(K * scale);
    if (tint !== undefined) im.setTint(tint);
    this.layers[layer].add(im);
    this.parts.push(im);
    return im;
  }

  private anim(obj: Img, kind: Anim['kind'], amp = 1, phase = 0) {
    const base = kind === 'flicker' || kind === 'pulse' ? obj.scaleY : kind === 'bob' || kind === 'leg' ? obj.y : obj.rotation;
    this.anims.push({ obj, kind, base, phase, amp });
  }

  /** Rebuild every visible mutation from the current evolution build. */
  setBuild(b: BuildInfo) {
    for (const p of this.parts) p.destroy();
    this.parts = [];
    this.anims = [];
    this.eyes = [];
    const L = (id: string) => b.levels[id] || 0;

    const total = b.heaven + b.hell + b.abyss;
    let tint = NEUTRAL;
    if (total > 0) {
      const strength = Math.min(1, total / 8);
      const hv = b.heaven / total, hl = b.hell / total, ab = b.abyss / total;
      const target = ab > 0.34 ? ABYSS : hv >= hl ? lerpColor(HEAVEN, HELL, hl / (hv + hl) * 0.6) : lerpColor(HELL, HEAVEN, hv / (hv + hl) * 0.6);
      tint = lerpColor(NEUTRAL, target, strength);
    }
    this.bodyTint = tint;
    this.accent = b.hell > b.heaven ? 0xff5a3a : b.heaven > b.hell ? 0xffe27a : 0xffffff;

    // ── aura ──
    if (L('judgement')) {
      const r = this.img('aura', 'pt_radiance', 0, 0, 0.55 + 0.12 * L('judgement'), 0xffe9a0);
      r.setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
      this.anim(r, 'spin', 0.5);
    }
    if (L('infernal_howl')) {
      const r = this.img('aura', 'soft', 0, 2, 1.3 + 0.25 * L('infernal_howl'), 0xff3a1a);
      r.setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD);
      this.anim(r, 'pulse', 0.12);
    }

    // ── back layer ──
    const wl = L('feather_wings');
    if (wl) {
      const s = 0.65 + 0.16 * wl;
      const wt = wl >= 5 ? 0xfff0a8 : 0xffffff;
      const lw = this.img('back', 'pt_wing', -6, -2, s, wt).setOrigin(0.9, 0.85);
      const rw = this.img('back', 'pt_wing', 6, -2, s, wt).setOrigin(0.1, 0.85).setFlipX(true);
      this.anim(lw, 'flapL', 0.35);
      this.anim(rw, 'flapR', 0.35);
      if (wl >= 5) { const gl = this.img('back', 'soft', 0, -8, 1.4, 0xfff0a0); gl.setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD); this.layers.back.sendToBack(gl); }
    }
    const sl = L('spine_burst');
    if (sl) {
      const n = 3 + sl;
      for (let i = 0; i < n; i++) {
        const a = Phaser.Math.DegToRad(-160 + (140 * i) / (n - 1));
        const sp = this.img('back', 'pt_spike', Math.cos(a) * 10, Math.sin(a) * 10 + 2, 0.55 + 0.06 * sl, 0xf0e2c4);
        sp.setRotation(a + Math.PI / 2).setOrigin(0.5, 1);
      }
    }
    const et = L('ember_trail');
    if (et) {
      const f = this.img('back', 'pt_flame', -10, 10, 0.55 + 0.1 * et).setRotation(-2.1).setOrigin(0.5, 0.95);
      this.anim(f, 'flicker', 0.15);
      if (et >= 3) { const f2 = this.img('back', 'pt_flame', -13, 4, 0.4 + 0.08 * et).setRotation(-2.5).setOrigin(0.5, 0.95); this.anim(f2, 'flicker', 0.2, 1.3); }
    }

    // ── legs ──
    const legCount = 2 + L('swift_legs');
    for (let i = 0; i < legCount; i++) {
      const t = legCount === 1 ? 0.5 : i / (legCount - 1);
      const x = -8 + 16 * t;
      const leg = this.img('legs', 'pl_leg', x, 9, 0.8 + 0.04 * L('swift_legs'), lerpColor(tint, 0x000000, 0.25)).setOrigin(0.5, 0.1);
      leg.setRotation((t - 0.5) * 0.9);
      this.anim(leg, 'leg', 1.4, i * 1.7);
    }

    // ── body ──
    this.body = this.img('body', 'pl_body', 0, 0, 1, tint);
    const hl = L('thick_hide');
    const platePos = [[0, -8], [-7, -4], [7, -4], [-4, 3], [4, 3]];
    for (let i = 0; i < hl; i++) {
      const [x, y] = platePos[i];
      this.img('decor', 'pt_plate', x, y - 3, 0.5 + 0.05 * hl, lerpColor(tint, 0x6a5a50, 0.55)).setRotation(x * 0.03);
    }
    const fr = L('frenzy');
    for (let i = 0; i < fr; i++) {
      const side = i % 2 ? 1 : -1;
      const st = this.img('decor', 'pt_stripe', side * 7, -2 + Math.floor(i / 2) * 5 - 3, 0.42, 0xa0101a);
      st.setFlipX(side > 0).setRotation(side * 0.15);
    }

    // ── face ──
    const eyeGlow = L('infernal_howl') > 0;
    const eyeTint = eyeGlow ? 0xffb0a0 : undefined;
    const addEye = (x: number, y: number, s: number) => {
      const e = this.img('face', 'pl_eye', x, y, s, eyeTint);
      this.eyes.push(e);
      if (eyeGlow) { const gl = this.img('face', 'soft', x, y, s * 0.4, 0xff2a1a); gl.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8); }
    };
    addEye(-4.5, -3, 1.05);
    addEye(4.5, -3, 1.05);
    const ke = L('keen_eyes');
    const extra = [[0, -9, 0.75], [-9, -8, 0.6], [9, -8, 0.6], [-6, -13, 0.5], [6, -13, 0.5], [0, -15, 0.55]];
    for (let i = 0; i < ke + (ke >= 5 ? 1 : 0) && i < extra.length; i++) addEye(extra[i][0], extra[i][1], extra[i][2]);

    const maw = L('hungry_maw');
    if (maw) this.mouth = this.img('face', 'pt_maw', 0, 5, 0.42 + 0.06 * maw);
    else this.mouth = this.img('face', 'pl_mouth', 0, 4.5, 0.8);
    const fg = L('sharp_instinct');
    if (fg) {
      const n = fg >= 3 ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 3.2;
        this.img('face', 'pt_fang', x, 6.5 + (maw ? 2 : 0), 0.45 + 0.07 * fg, fg >= 5 ? 0xffd0c0 : 0xffffff).setOrigin(0.5, 0);
      }
    }
    const fs = L('fire_spit');
    if (fs) {
      for (const sx of [-1, 1]) {
        const f = this.img('face', 'pt_flame', sx * 5, 6, 0.18 + 0.03 * fs).setOrigin(0.5, 0.9);
        this.anim(f, 'flicker', 0.3, sx);
      }
      const gl = this.img('face', 'soft', 0, 6, 0.4 + 0.05 * fs, 0xff6a1a); gl.setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
    }

    // ── head (stacked upward) ──
    let headY = -11;
    const ant = L('long_reach');
    if (ant) {
      const s = 0.55 + 0.12 * ant;
      const a1 = this.img('head', 'pt_antenna', -5, headY + 2, s, this.accent).setOrigin(0.2, 1).setRotation(-0.5);
      const a2 = this.img('head', 'pt_antenna', 5, headY + 2, s, this.accent).setOrigin(0.2, 1).setFlipX(true).setOrigin(0.8, 1).setRotation(0.5);
      this.anim(a1, 'sway', 0.12, 0);
      this.anim(a2, 'sway', 0.12, 1.4);
    }
    const hn = L('ram_horns');
    if (hn) {
      const s = 0.55 + 0.1 * hn;
      const ht = hn >= 5 ? 0x2a0a0a : 0x6a2020;
      this.img('head', 'pt_horn', -6, headY + 3, s, ht).setOrigin(0.6, 1).setRotation(-0.35);
      this.img('head', 'pt_horn', 6, headY + 3, s, ht).setOrigin(0.4, 1).setFlipX(true).setRotation(0.35);
      if (hn >= 3) {
        this.img('head', 'pt_horn', -10, headY + 7, s * 0.7, ht).setOrigin(0.6, 1).setRotation(-1.0);
        this.img('head', 'pt_horn', 10, headY + 7, s * 0.7, ht).setOrigin(0.4, 1).setFlipX(true).setRotation(1.0);
      }
      headY -= 4 + hn;
    }
    const cr = L('smite');
    if (cr) {
      const c = this.img('head', 'pt_crown', 0, headY - 2, 0.5 + 0.08 * cr);
      c.setBlendMode(Phaser.BlendModes.ADD);
      this.anim(c, 'pulse', 0.08);
      headY -= 6;
    }
    const ha = L('mending_glow');
    if (ha) {
      const g = this.img('head', 'soft', 0, headY - 6, 0.6 + 0.1 * ha, 0xfff0a0); g.setAlpha(0.5).setBlendMode(Phaser.BlendModes.ADD);
      const h = this.img('head', 'pt_halo', 0, headY - 6, 0.6 + 0.09 * ha);
      this.anim(h, 'bob', 1.5);
      this.anim(g, 'bob', 1.5);
    }

    // ── front: claws ──
    const cl = L('rending_claws');
    if (cl) {
      const s = 0.45 + 0.12 * cl + (cl >= 5 ? 0.35 : 0);
      const ct = cl >= 5 ? 0x9a0a1a : cl >= 4 ? 0xe8d0c0 : 0xf6efe4;
      const r = this.img('front', 'pt_claw', 11, 4, s, ct).setOrigin(0.15, 0.5);
      const l = this.img('front', 'pt_claw', -11, 4, s, ct).setOrigin(0.85, 0.5).setFlipX(true);
      this.anim(r, 'sway', 0.15, 0);
      this.anim(l, 'sway', 0.15, 2);
    }
  }

  setSize(size: number) { this.sizeScale = size; }
  squash() { this.squashT = 0.18; }
  flash() { this.flashT = 0.1; }

  update(dt: number, moving: boolean, faceX: number, lookX: number, lookY: number, alpha = 1) {
    this.t += dt;
    if (Math.abs(faceX) > 0.15) this.facing = faceX > 0 ? 1 : -1;
    const t = this.t;
    const s = this.sizeScale;
    let sx = s, sy = s;
    if (this.squashT > 0) {
      this.squashT -= dt;
      const k = Math.sin((this.squashT / 0.18) * Math.PI) * 0.18;
      sx *= 1 + k; sy *= 1 - k;
    } else if (moving) {
      const k = Math.sin(t * 16) * 0.04;
      sx *= 1 - k; sy *= 1 + k;
    } else {
      const k = Math.sin(t * 3) * 0.025;
      sx *= 1 + k; sy *= 1 - k;
    }
    this.rig.setScale(sx * this.facing, sy);
    this.rig.y = moving ? -Math.abs(Math.sin(t * 16)) * 1.5 : 0;
    this.shadow.setScale(K * 0.9 * s, K * 0.9 * s);
    this.shadow.y = 10 * s;
    this.root.setAlpha(alpha);

    // pupils follow look direction (in rig space x is mirrored by facing)
    const lx = lookX * this.facing, ly = lookY;
    for (const e of this.eyes) e.setFlipX(lx < 0);
    void ly;

    if (this.flashT > 0) { this.flashT -= dt; this.body.setTintFill(0xffffff); }
    else this.body.setTint(this.bodyTint);

    const flapSpeed = moving ? 14 : 5;
    for (const a of this.anims) {
      switch (a.kind) {
        case 'flapL': a.obj.rotation = a.base - Math.abs(Math.sin(t * flapSpeed)) * a.amp; break;
        case 'flapR': a.obj.rotation = a.base + Math.abs(Math.sin(t * flapSpeed)) * a.amp; break;
        case 'bob': a.obj.y = a.base + Math.sin(t * 2.5 + a.phase) * a.amp; break;
        case 'flicker': a.obj.scaleY = a.base * (1 + Math.sin(t * 22 + a.phase * 3) * a.amp); break;
        case 'pulse': { const k = 1 + Math.sin(t * 4 + a.phase) * a.amp; a.obj.scaleX = a.base * k; a.obj.scaleY = a.base * k; break; }
        case 'spin': a.obj.rotation += dt * a.amp; break;
        case 'sway': a.obj.rotation = a.base + Math.sin(t * 3 + a.phase) * a.amp; break;
        case 'leg': a.obj.y = a.base + (moving ? Math.sin(t * 18 + a.phase) * a.amp : 0); break;
      }
    }
  }

  setPosition(x: number, y: number) {
    this.root.setPosition(x, y);
    this.root.setDepth(y);
  }

  destroy() { this.root.destroy(); }
}
