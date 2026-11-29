import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';
import { TS } from '../config';

/** Active ultimate abilities (one per run). Triggered by the ULT button. */
export abstract class Ultimate {
  level = 1;
  power = 1;
  haste = 1;
  timer = 0;
  protected tmp: Enemy[] = [];
  constructor(public id: string, protected sc: GameScene) { this.timer = 4; }
  abstract baseCooldown(): number;
  get cooldown() { return this.baseCooldown() * this.sc.player.stats.cooldownMult; }
  get ready() { return this.timer <= 0; }
  get progress() { return this.ready ? 1 : 1 - this.timer / this.cooldown; }
  update(dt: number) { if (this.timer > 0) this.timer -= dt * this.haste; }
  tryCast(): boolean {
    if (!this.ready || !this.sc.player.alive) return false;
    this.timer = this.cooldown;
    this.cast();
    this.sc.run.ultsCast++;
    Sfx.ult();
    return true;
  }
  protected abstract cast(): void;
  protected near(r: number) { const p = this.sc.player; return this.sc.enemies.inRadius(p.x, p.y, r, this.tmp).slice(); }
}

export class Judgement extends Ultimate {
  constructor(sc: GameScene) { super('judgement', sc); }
  baseCooldown() { return this.level >= 2 ? 22 : 28; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const R = (this.level >= 2 ? 190 : 150) * p.stats.range;
    const dmg = (this.level >= 2 ? 90 : 60) * this.power;
    sc.fx.glow(p.x, p.y, R * 0.9, 0xfff0a0, 0.6, 1);
    sc.fx.ring(p.x, p.y, 10, R, 0xffe9a0, 0.5);
    sc.fx.ring(p.x, p.y, 10, R * 0.7, 0xffffff, 0.4);
    sc.fx.burst(p.x, p.y, 0xfff0a0, 40, true);
    sc.fx.shake(300, 0.01);
    for (const e of this.near(R)) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, dmg, { kx: dx / d, ky: dy / d, knock: 520, stun: 0.4, color: 0xfff0a0, source: 'ult' });
    }
    for (const pr of sc.projectiles.active) if (pr.kind === 'enemy' && Math.hypot(pr.x - p.x, pr.y - p.y) < R) pr.life = 0.01;
    p.heal(p.stats.maxHp * 0.15);
    if (this.level >= 3) sc.projectiles.hazard('sacred', p.x, p.y, 90 * p.stats.range, 22, 5);
  }
}

export class Howl extends Ultimate {
  constructor(sc: GameScene) { super('howl', sc); }
  baseCooldown() { return 26; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    p.setBuff({ attackSpeed: 2, lifesteal: 0.08, speed: this.level >= 2 ? 1.3 : 1, timer: this.level >= 2 ? 8 : 6, source: 'howl' });
    sc.fx.ring(p.x, p.y, 10, 170, 0xff3a1a, 0.5);
    sc.fx.burst(p.x, p.y, 0xff5a2a, 30, true);
    sc.fx.shake(250, 0.009);
    for (const e of this.near(170 * p.stats.range)) {
      e.fear = 2.5;
      if (this.level >= 3) sc.combat.damageEnemy(e, 40 * this.power, { burn: 10, color: 0xff8a3a, source: 'ult' });
    }
  }
}

export class Legion extends Ultimate {
  constructor(sc: GameScene) { super('legion', sc); }
  baseCooldown() { return 30; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const n = this.level >= 2 ? 5 : 3;
    sc.fx.glow(p.x, p.y - 40, 80, 0xfff0a0, 0.6, 0.8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      sc.allies.summon('angel', 'legion', { damage: 18 * this.power, cooldown: 0.55, life: 12, pierce: 1, heal: this.level >= 3 ? 1 : 0 }, p.x + Math.cos(a) * 50, p.y + Math.sin(a) * 40);
    }
  }
}

export class Horde extends Ultimate {
  constructor(sc: GameScene) { super('horde', sc); }
  baseCooldown() { return 28; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const n = this.level >= 2 ? 9 : 6;
    sc.fx.ring(p.x, p.y, 10, 80, 0xff3a1a, 0.4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      sc.allies.summon('imp', 'horde', { damage: 14 * this.power, cooldown: 0.5, life: 10, burn: this.level >= 2 ? 8 : 0, explodeOnExpire: this.level >= 3 }, p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40);
    }
  }
}

export class InfernoForm extends Ultimate {
  private aura = 0;
  constructor(sc: GameScene) { super('inferno', sc); }
  baseCooldown() { return 32; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const dur = this.level >= 2 ? 10 : 8;
    p.setBuff({ damage: 1.5, size: 1.4, timer: dur, source: 'inferno' });
    if (this.level >= 3) p.invuln = Math.max(p.invuln, dur);
    sc.fx.glow(p.x, p.y, 90, 0xff5a1a, 0.7, 0.9);
    sc.fx.burst(p.x, p.y, 0xff7a2a, 40, true);
    sc.fx.shake(300, 0.012);
  }
  update(dt: number) {
    super.update(dt);
    const sc = this.sc, p = sc.player;
    if (p.buffs.source !== 'inferno' || p.buffs.timer <= 0) return;
    const r = (this.level >= 2 ? 90 : 70) * p.stats.range;
    if (Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * r;
      sc.fx.sprite('soft', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, { life: 0.5, s0: 0.6, s1: 0.1, tint: Math.random() < 0.5 ? 0xff5a1a : 0xffb030, vy: -40, alpha: 0.8 });
    }
    this.aura -= dt;
    if (this.aura > 0) return;
    this.aura = 0.25;
    for (const e of this.near(r)) sc.combat.damageEnemy(e, 30 * 0.25 * this.power, { burn: 10, crit: false, color: 0xffa060, source: 'ult' });
  }
}

export class Ascension extends Ultimate {
  private rain = 0;
  private landed = true;
  constructor(sc: GameScene) { super('ascension', sc); }
  baseCooldown() { return 34; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const dur = this.level >= 2 ? 8 : 6;
    p.setBuff({ speed: 1.4, size: 1.15, timer: dur, source: 'ascension' });
    p.invuln = Math.max(p.invuln, dur);
    this.landed = false;
    sc.fx.glow(p.x, p.y, 100, 0xfff0a0, 0.7, 0.9);
    sc.fx.ring(p.x, p.y, 10, 120, 0xffffff, 0.5);
  }
  update(dt: number) {
    super.update(dt);
    const sc = this.sc, p = sc.player;
    const active = p.buffs.source === 'ascension' && p.buffs.timer > 0;
    if (!active) {
      if (!this.landed) { this.landed = true; if (this.level >= 3) { p.heal(p.stats.maxHp * 0.3); sc.fx.burst(p.x, p.y, 0x9aff9a, 20); } }
      return;
    }
    this.rain -= dt;
    if (this.rain > 0) return;
    this.rain = this.level >= 2 ? 0.15 : 0.25;
    const cands = this.near(260 * p.stats.range);
    if (!cands.length) return;
    const e = cands[(Math.random() * cands.length) | 0];
    sc.fx.lightning(e.x + 20, e.y - 280, e.x, e.y, 0xfff0b0, 4);
    sc.fx.glow(e.x, e.y, 22, 0xfff0a0, 0.3);
    for (const o of sc.enemies.inRadius(e.x, e.y, 28, this.tmp).slice()) sc.combat.damageEnemy(o, 35 * this.power, { color: 0xfff0a0, source: 'ult' });
  }
}

interface Sun { x: number; y: number; t: number; img: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image; }

export class BlackSun extends Ultimate {
  private suns: Sun[] = [];
  constructor(sc: GameScene) { super('blacksun', sc); }
  baseCooldown() { return 30; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const make = (x: number, y: number) => {
      const halo = sc.add.image(x, y, 'soft').setTint(0x8a5cff).setBlendMode(Phaser.BlendModes.ADD).setScale(3).setDepth(-15);
      const img = sc.add.image(x, y, 'pj_void').setScale(2.4 / TS).setDepth(y + 5);
      this.suns.push({ x, y, t: 2.2, img, halo });
    };
    const ang = sc.weapons.aim(400) ?? Math.atan2(p.dirY, p.dirX);
    make(p.x + Math.cos(ang) * 120, p.y + Math.sin(ang) * 120);
    if (this.level >= 3) make(p.x - Math.cos(ang) * 120, p.y - Math.sin(ang) * 120);
    sc.fx.shake(200, 0.008);
  }
  update(dt: number) {
    super.update(dt);
    const sc = this.sc;
    const R = this.level >= 2 ? 260 : 200;
    for (let i = this.suns.length - 1; i >= 0; i--) {
      const s = this.suns[i];
      s.t -= dt;
      s.img.setRotation(s.img.rotation - dt * 6).setScale((2.4 + (2.2 - s.t) * 0.5) / TS);
      s.halo.setScale(3 + Math.sin(sc.run.time * 10) * 0.3);
      for (const e of sc.enemies.inRadius(s.x, s.y, R, this.tmp).slice()) {
        if (e.def.behaviour === 'boss') continue;
        const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1;
        e.pullX += (dx / d) * Math.min(320, d * 3); e.pullY += (dy / d) * Math.min(320, d * 3);
        if ((e.hitCd.sun || 0) <= 0) { e.hitCd.sun = 0.3; sc.combat.damageEnemy(e, 5 * this.power, { crit: false, color: 0xc9a2ff, source: 'ult' }); }
      }
      if (s.t <= 0) {
        const r = this.level >= 2 ? 150 : 110;
        sc.fx.glow(s.x, s.y, r, 0x8a5cff, 0.6, 1);
        sc.fx.ring(s.x, s.y, 10, r * 1.2, 0xffffff, 0.5);
        sc.fx.burst(s.x, s.y, 0xc9a2ff, 40, true);
        sc.fx.shake(350, 0.014);
        for (const e of sc.enemies.inRadius(s.x, s.y, r, this.tmp).slice()) {
          const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy) || 1;
          sc.combat.damageEnemy(e, (this.level >= 2 ? 220 : 150) * this.power, { kx: dx / d, ky: dy / d, knock: 500, color: 0xc9a2ff, source: 'ult' });
        }
        s.img.destroy(); s.halo.destroy();
        this.suns.splice(i, 1);
      }
    }
  }
}

export const ULTIMATES: Record<string, new (sc: GameScene) => Ultimate> = {
  judgement: Judgement,
  howl: Howl,
  legion: Legion,
  horde: Horde,
  inferno: InfernoForm,
  ascension: Ascension,
  blacksun: BlackSun,
};
