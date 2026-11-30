import Phaser from 'phaser';
import { WORLD } from '../config';
import { BIOMES, BAND, bandCenter, type BiomeDef } from '../data/biomes';
import { FOOD_MAP } from '../data/foods';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';
import { Haptics } from '../core/Haptics';
import { Quality } from '../core/Quality';
import { BOUNDS } from '../world/Bounds';

/**
 * BIOME FEATURES: one signature, interactive feature per biome, so each band plays differently.
 *  Gardens      Blessed Blossoms    walk over one: heal and a burst of speed; it regrows
 *  Sanctuaries  Consecrated Circles stand inside: +30% damage, slow regeneration; Hell creatures inside are slowed
 *  Clouds       Updrafts            wind lanes that carry you (and everything else) fast in one direction
 *  Crystal      Resonant Crystals   dash into one: it shatters in a damaging nova and drops crystals; regrows
 *  Ashen        Ember Vents         erupt on a visible countdown, burning everything close (lure creatures in)
 *  Forest       Thorn Thickets      slow everything inside, but creatures more than a few steps away lose track of you
 *  (Marsh blood pools and drifting Volcanic lava live in Environment.)
 */
export type FeatureKind = 'blossom' | 'circle' | 'updraft' | 'resonant' | 'vent' | 'thicket';

interface Feature {
  kind: FeatureKind;
  biome: BiomeDef;
  x: number; y: number; r: number;
  /** updraft direction */
  a: number;
  /** cooldown / countdown */
  t: number;
  main: Phaser.GameObjects.Image;
  objs: Phaser.GameObjects.GameObject[];
  glow?: Phaser.GameObjects.Image;
  g?: Phaser.GameObjects.Graphics;
}

export const PER_BIOME: Record<string, { kind: FeatureKind; n: number }> = {
  gardens: { kind: 'blossom', n: 22 },
  sanctuaries: { kind: 'circle', n: 11 },
  clouds: { kind: 'updraft', n: 13 },
  crystal: { kind: 'resonant', n: 16 },
  ashen: { kind: 'vent', n: 18 },
  forest: { kind: 'thicket', n: 14 },
};

export const FEATURE_HINT: Record<FeatureKind | 'blood' | 'lava', string> = {
  blossom: 'Blessed Blossoms heal you and quicken your step',
  circle: 'Consecrated Circles: fight inside them for +30% damage',
  updraft: 'Updrafts carry you along their path',
  resonant: 'Dash into a Resonant Crystal to shatter it',
  vent: 'Ember Vents erupt: lure creatures onto them',
  thicket: 'Thorn Thickets hide you, but slow everything inside',
  blood: 'Blood pools drain the holy, and heal the infernal',
  lava: 'The lava moves. Watch your footing.',
};

export class BiomeFeatures {
  list: Feature[] = [];
  private near: Feature[] = [];
  private scanT = 0;
  private tmp: Enemy[] = [];
  private t = 0;
  private hinted = new Set<string>();

  constructor(private sc: GameScene) {
    const rnd = new Phaser.Math.RandomDataGenerator([String(Math.random())]);
    for (const b of BIOMES) {
      const spec = PER_BIOME[b.id];
      if (!spec) continue;
      const c = bandCenter(b);
      let placed = 0;
      for (let k = 0; k < spec.n * 6 && placed < spec.n; k++) {
        const x = rnd.between(90, WORLD.W - 90);
        const y = rnd.between(c - BAND / 2 + 60, c + BAND / 2 - 60);
        if (Math.abs(y - WORLD.RIFT_Y) < WORLD.RIFT_HALF + 60) continue;
        if (sc.world.pools.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 90)) continue;
        if (sc.world.pois.some((p) => Math.hypot(p.x - x, p.y - y) < 160)) continue;
        if (sc.progress.lairs.some((l) => Math.hypot(l.x - x, l.y - y) < 190)) continue;
        if (this.list.some((f) => Math.hypot(f.x - x, f.y - y) < 170)) continue;
        this.list.push(this.make(spec.kind, b, x, y, rnd));
        placed++;
      }
    }
  }

  private make(kind: FeatureKind, biome: BiomeDef, x: number, y: number, rnd: Phaser.Math.RandomDataGenerator): Feature {
    const sc = this.sc;
    const add = (key: string) => sc.add.image(x, y, key);
    const glow = (tint: number, s: number, a: number, depth = -870) => sc.add.image(x, y, 'soft').setScale(s).setTint(tint).setAlpha(a).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
    const f: Feature = { kind, biome, x, y, r: 24, a: 0, t: 0, main: null as unknown as Phaser.GameObjects.Image, objs: [] };
    switch (kind) {
      case 'blossom': {
        f.r = 20;
        f.glow = glow(0x9affc0, 1.1, 0.45);
        f.main = add('pr_lily').setScale(0.75).setTint(0xd8ffe8).setDepth(y - 30);
        break;
      }
      case 'circle': {
        f.r = 72;
        f.g = sc.add.graphics().setDepth(-875);
        f.glow = glow(0xffe9a0, (f.r * 2.2) / 64, 0.12);
        f.main = add('ic_sun').setScale(0.6).setTint(0xffe27a).setAlpha(0.5).setDepth(-874);
        this.drawCircle(f, false);
        break;
      }
      case 'updraft': {
        f.r = 190;  // half length
        f.a = rnd.realInRange(0, Math.PI * 2);
        f.main = add('beam').setDisplaySize(f.r * 2, 70).setRotation(f.a).setTint(0x6aa8e8).setAlpha(0.3).setDepth(-872);
        // chevrons show the direction
        for (let i = -2; i <= 2; i++) {
          const cx = x + Math.cos(f.a) * i * 70, cy = y + Math.sin(f.a) * i * 70;
          const ch = sc.add.image(cx, cy, 'fx_chevron').setDisplaySize(26, 30).setRotation(f.a).setTint(0x3a78c8).setAlpha(0.85).setDepth(-871);
          sc.tweens.add({ targets: ch, alpha: 0.25, duration: 600, delay: (i + 2) * 120, yoyo: true, repeat: -1 });
          f.objs.push(ch);
        }
        break;
      }
      case 'resonant': {
        f.r = 26;
        f.glow = glow(0xc890ff, 2.6, 0.55, -869);
        f.main = add('pr_crystal').setScale(1.05).setTint(0xf0b8ff).setDepth(y);
        const ring = sc.add.image(x, y + 4, 'pool').setDisplaySize(84, 40).setTint(0xb070ff).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(-868);
        f.objs.push(ring);
        sc.tweens.add({ targets: f.glow, alpha: 0.18, duration: 1100, yoyo: true, repeat: -1 });
        break;
      }
      case 'vent': {
        f.r = 62;
        f.t = rnd.realInRange(2, 8);
        f.glow = glow(0xff5a1a, (f.r * 2) / 64, 0.1);
        f.main = add('pr_vent').setScale(1.1).setDepth(-873);
        break;
      }
      case 'thicket': {
        f.r = 70;
        const floor = add('pool').setDisplaySize(f.r * 2.3, f.r * 1.8).setTint(0x240a0c).setAlpha(0.8).setDepth(-876);
        f.objs.push(floor);
        f.main = floor;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + rnd.realInRange(-0.3, 0.3), d = rnd.realInRange(10, f.r * 0.75);
          const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d * 0.75;
          f.objs.push(sc.add.image(bx, by, 'pr_thornbush').setScale(rnd.realInRange(0.55, 0.8)).setDepth(by + 20).setAlpha(0.95));
        }
        break;
      }
    }
    if (f.glow) f.objs.push(f.glow);
    if (f.g) f.objs.push(f.g);
    if (f.main && !f.objs.includes(f.main)) f.objs.push(f.main);
    return f;
  }

  private drawCircle(f: Feature, active: boolean) {
    const g = f.g!;
    g.clear();
    g.fillStyle(0xffe9a0, active ? 0.16 : 0.08).fillCircle(f.x, f.y, f.r);
    g.lineStyle(3, 0xffe27a, active ? 0.95 : 0.55).strokeCircle(f.x, f.y, f.r);
    g.lineStyle(1.5, 0xffe27a, active ? 0.7 : 0.35).strokeCircle(f.x, f.y, f.r - 10);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.fillStyle(0xffe27a, active ? 0.9 : 0.5).fillCircle(f.x + Math.cos(a) * (f.r - 5), f.y + Math.sin(a) * (f.r - 5), 2.5);
    }
  }

  private hint(key: FeatureKind | 'blood' | 'lava') {
    if (this.hinted.has(key)) return;
    this.hinted.add(key);
    this.sc.hud?.toast(FEATURE_HINT[key], '#e6dcf0');
  }
  /** let Environment show the pool hints through the same once-per-run list */
  hintOnce(key: 'blood' | 'lava') { this.hint(key); }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    this.t += dt;
    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.4;
      const v = sc.cameras.main.worldView;
      for (const f of this.list) {
        const vis = f.x > v.x - 260 && f.x < v.right + 260 && f.y > v.y - 260 && f.y < v.bottom + 260;
        const spent = f.kind === 'resonant' && f.t > 0;
        for (const o of f.objs) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(vis && !(spent && (o === f.main || o === f.glow)));
      }
      this.near = this.list.filter((f) => Math.abs(f.x - p.x) < 520 && Math.abs(f.y - p.y) < 700);
      for (const f of this.near) if (Math.hypot(f.x - p.x, f.y - p.y) < 260) this.hint(f.kind);
    }
    if (!p.alive) return;
    for (const f of this.near) {
      const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy);
      switch (f.kind) {
        case 'blossom': {
          if (f.t > 0) {
            f.t -= dt;
            const k = 1 - Math.max(0, f.t) / 25;
            f.main.setScale(0.25 + 0.5 * k).setAlpha(0.35 + 0.65 * k);
            f.glow!.setAlpha(f.t <= 0 ? 0.45 : 0.05);
            break;
          }
          if (d < f.r + p.radius) {
            f.t = 25;
            p.heal(p.stats.maxHp * 0.06);
            p.swiftT = Math.max(p.swiftT, 3);
            sc.fx.burst(f.x, f.y, 0x9affc0, 14, true);
            sc.fx.ring(f.x, f.y, 6, 50, 0x9affc0, 0.35);
            Sfx.eat(1);
          }
          break;
        }
        case 'circle': {
          const inside = d < f.r;
          if (inside) {
            const was = p.consecrated > 0;
            p.consecrated = 0.15;
            p.heal(p.stats.maxHp * 0.01 * dt);
            if (!was) this.drawCircle(f, true);
            if (Math.random() < dt * 6) sc.fx.sprite('soft', f.x + (Math.random() - 0.5) * f.r * 1.6, f.y + (Math.random() - 0.5) * f.r * 1.2, { life: 0.8, s0: 0.15, s1: 0.02, tint: 0xffe27a, alpha: 0.8, vy: -40 });
          } else if (d < f.r + 40) this.drawCircle(f, false);
          for (const e of sc.enemies.inRadius(f.x, f.y, f.r, this.tmp)) if (e.def.realm === 'hell') e.slow = Math.max(e.slow, 0.2);
          break;
        }
        case 'updraft': {
          const cx = Math.cos(f.a), cy = Math.sin(f.a);
          const along = dx * cx + dy * cy, across = Math.abs(dx * -cy + dy * cx);
          if (Math.abs(along) < f.r && across < 34 && !p.dashing) {
            // a conveyor: carries you at a steady clip on top of your own movement
            p.x = Phaser.Math.Clamp(p.x + cx * 260 * dt, 30, WORLD.W - 30);
            p.y = Phaser.Math.Clamp(p.y + cy * 260 * dt, BOUNDS.top, BOUNDS.bottom);
          }
          for (const e of sc.enemies.inRadius(f.x, f.y, f.r, this.tmp)) {
            if (e.def.behaviour === 'boss') continue;
            const ex = e.x - f.x, ey = e.y - f.y;
            if (Math.abs(ex * cx + ey * cy) < f.r && Math.abs(ex * -cy + ey * cx) < 34) { e.x += cx * 200 * dt; e.y += cy * 200 * dt; }
          }
          if (!Quality.low && Math.random() < dt * 8) {
            const o = (Math.random() - 0.5) * 2 * f.r;
            sc.fx.sprite('beam', f.x + cx * o, f.y + cy * o + (Math.random() - 0.5) * 40, { life: 0.5, s0: 0.12, s1: 0.12, sx: 2.5, rot: f.a, tint: 0xffffff, alpha: 0.5, vx: cx * 260, vy: cy * 260 });
          }
          break;
        }
        case 'resonant': {
          if (f.t > 0) {
            f.t -= dt;
            if (f.t <= 0) { f.main.setVisible(true).setScale(0.2); sc.tweens.add({ targets: f.main, scale: 1.05, duration: 500, ease: 'Back.easeOut' }); f.glow!.setVisible(true); }
            break;
          }
          if (p.dashing && d < f.r + p.radius + 6) this.shatter(f);
          break;
        }
        case 'vent': {
          f.t -= dt;
          const warn = f.t < 1.3;
          f.glow!.setAlpha(warn ? 0.2 + (1.3 - f.t) * 0.45 + Math.sin(this.t * 30) * 0.08 : 0.08);
          if (warn && Math.random() < dt * 14) sc.fx.sprite('dot', f.x + (Math.random() - 0.5) * 30, f.y, { life: 0.5, s0: 0.3, s1: 0.1, tint: 0xff8a2a, alpha: 0.9, vy: -90 });
          if (f.t <= 0) {
            f.t = Phaser.Math.FloatBetween(5, 8);
            this.erupt(f, d);
          }
          break;
        }
        case 'thicket': {
          if (d < f.r) {
            p.envSlow = Math.min(p.envSlow, 0.65);
            p.concealed = 0.2;
          }
          for (const e of sc.enemies.inRadius(f.x, f.y, f.r, this.tmp)) if (e.def.behaviour !== 'boss') e.slow = Math.max(e.slow, 0.15);
          break;
        }
      }
    }
  }

  private shatter(f: Feature) {
    const sc = this.sc;
    f.t = 30;
    f.main.setVisible(false);
    f.glow!.setVisible(false);
    sc.fx.ring(f.x, f.y, 10, 150, 0xd0b8ff, 0.4);
    sc.fx.burst(f.x, f.y, 0xd0b8ff, 26, true);
    sc.fx.shake(150, 0.006);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      sc.fx.sprite('spark', f.x, f.y, { life: 0.35, s0: 1.4, s1: 0.4, rot: a + Math.PI / 2, tint: 0xe0d0ff, alpha: 1, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420 });
    }
    const dmg = 40 + sc.run.level * 4;
    for (const e of sc.enemies.inRadius(f.x, f.y, 150, this.tmp).slice()) {
      const a = Math.atan2(e.y - f.y, e.x - f.x);
      sc.combat.damageEnemy(e, dmg, { source: 'hook', color: 0xd0b8ff, kx: Math.cos(a), ky: Math.sin(a), knock: 260, slow: 1.5 });
    }
    const crystal = FOOD_MAP.crystal;
    if (crystal) for (let i = 0; i < 2; i++) sc.food.spawn(crystal, f.x + (Math.random() - 0.5) * 40, f.y + (Math.random() - 0.5) * 40, true);
    Sfx.zap(); Haptics.pulse(30);
  }

  private erupt(f: Feature, playerDist: number) {
    const sc = this.sc;
    const p = sc.player;
    sc.fx.burst(f.x, f.y, 0xff6a1a, 22, true);
    sc.fx.ring(f.x, f.y, 10, f.r, 0xff6a1a, 0.35);
    for (let i = 0; i < 6; i++) sc.fx.sprite('soft', f.x, f.y, { life: 0.6, s0: 0.6, s1: 1.2, tint: 0xff5a1a, alpha: 0.7, vx: (Math.random() - 0.5) * 80, vy: -80 - Math.random() * 80 });
    if (playerDist < f.r + p.radius * 0.5) sc.combat.hurtPlayer(14 * f.biome.dmg * sc.director.dmgMult * (1 - sc.env.heatResist() * 0.7), f.x, f.y, '~vent');
    const dmg = 35 * sc.director.hpMult * 0.5 + 20;
    for (const e of sc.enemies.inRadius(f.x, f.y, f.r, this.tmp).slice()) {
      if (e.def.behaviour === 'boss') continue;
      sc.combat.damageEnemy(e, dmg, { raw: true, crit: false, burn: 6, source: 'hook', color: 0xff8a3a });
    }
  }
}
