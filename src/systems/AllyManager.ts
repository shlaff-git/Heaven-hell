import Phaser from 'phaser';
import { TS } from '../config';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';

export type AllyKind = 'cherub' | 'angel' | 'imp' | 'pup';

export interface AllyOpts {
  damage: number;
  life?: number;        // seconds (Infinity = permanent familiar)
  cooldown?: number;    // attack interval
  burn?: number;
  pierce?: number;
  heal?: number;        // heals the player per hit
  explodeOnHit?: boolean;
  explodeOnExpire?: boolean;
}

export class Ally {
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  active = true;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  cd = 0;
  t = Math.random() * 10;
  shot = Math.random() * 1.5;
  target: Enemy | null = null;
  constructor(scene: Phaser.Scene, public kind: AllyKind, public owner: string, public o: AllyOpts) {
    this.glow = scene.add.image(0, 0, 'soft').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45)
      .setTint(kind === 'imp' || kind === 'pup' ? 0xff7a2a : 0xfff0a0).setScale(kind === 'angel' ? 0.9 : 0.55);
    const key = kind === 'imp' ? 'en_imp' : kind === 'pup' ? 'en_pup' : kind === 'angel' ? 'al_angel' : 'al_cherub';
    this.sprite = scene.add.image(0, 0, key).setScale((kind === 'imp' ? 0.85 : 1) / TS);
    if (kind === 'imp') this.sprite.setTint(0xffc090);
    if (kind === 'pup') this.sprite.setScale(0.9 / TS);
  }
}

/** Summoned allies: permanent familiars from attack evolutions, temporary hosts from ultimates. */
export class AllyManager {
  list: Ally[] = [];
  private tmp: Enemy[] = [];
  constructor(private sc: GameScene) {}

  summon(kind: AllyKind, owner: string, o: AllyOpts, x?: number, y?: number): Ally {
    const p = this.sc.player;
    const a = new Ally(this.sc, kind, owner, { life: Infinity, cooldown: 1, ...o });
    a.x = x ?? p.x + (Math.random() - 0.5) * 40;
    a.y = y ?? p.y + (Math.random() - 0.5) * 40;
    this.sc.fx.burst(a.x, a.y, kind === 'imp' || kind === 'pup' ? 0xff7a2a : 0xfff0a0, 12, true);
    this.list.push(a);
    return a;
  }

  count(owner: string) { return this.list.filter((a) => a.active && a.owner === owner).length; }

  /** Update options for all allies of an owner (e.g. after a level-up). */
  configure(owner: string, o: Partial<AllyOpts>) { for (const a of this.list) if (a.owner === owner) Object.assign(a.o, o); }

  private remove(a: Ally, i: number) {
    a.active = false;
    a.sprite.destroy();
    a.glow.destroy();
    this.list.splice(i, 1);
  }

  private explode(a: Ally) {
    const sc = this.sc;
    sc.fx.glow(a.x, a.y, 40, 0xff5a1a, 0.35);
    sc.fx.burst(a.x, a.y, 0xff8a3a, 10);
    for (const e of sc.enemies.inRadius(a.x, a.y, 40, this.tmp).slice()) sc.combat.damageEnemy(e, a.o.damage * 1.5, { burn: 8, source: 'ally', color: 0xffa060 });
  }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    const n = this.list.length;
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (i >= this.list.length) continue;
      const a = this.list[i];
      if (!a) continue;
      a.t += dt;
      if (a.o.life !== undefined && a.o.life !== Infinity) {
        a.o.life -= dt;
        if (a.o.life <= 0) { if (a.o.explodeOnExpire) this.explode(a); this.remove(a, i); continue; }
        if (a.o.life < 1) a.sprite.setAlpha(a.o.life);
      }
      a.cd -= dt;
      const slot = (i / Math.max(1, n)) * Math.PI * 2 + a.t * 0.6;
      if (a.kind === 'imp' || a.kind === 'pup') {
        if (!a.target || !a.target.active || Math.hypot(a.target.x - p.x, a.target.y - p.y) > 300) {
          a.target = sc.enemies.nearest(a.x, a.y, 240, (e) => e.def.behaviour !== 'grazer') ?? sc.enemies.nearest(a.x, a.y, 200);
        }
        let tx: number, ty: number, sp: number;
        if (a.target) { tx = a.target.x; ty = a.target.y; sp = 230; }
        else { tx = p.x + Math.cos(slot) * 36; ty = p.y + Math.sin(slot) * 30; sp = 200; }
        const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy) || 1;
        const k = 1 - Math.exp(-8 * dt);
        a.vx += ((dx / d) * Math.min(sp, d * 6) - a.vx) * k;
        a.vy += ((dy / d) * Math.min(sp, d * 6) - a.vy) * k;
        a.x += a.vx * dt; a.y += a.vy * dt;
        if (a.target && a.cd <= 0 && d < a.target.r + 10) {
          a.cd = a.o.cooldown!;
          sc.combat.damageEnemy(a.target, a.o.damage, { kx: dx / d, ky: dy / d, knock: 90, burn: a.o.burn, source: 'ally', color: 0xffb070 });
          if (a.o.explodeOnHit) this.explode(a);
        }
        a.sprite.setFlipX(a.vx < 0);
        // Imp Artillery synergy: imps also spit fire from range
        const art = sc.evo.level('imp_artillery');
        if (art && a.kind === 'imp') {
          a.shot -= dt;
          if (a.shot <= 0) {
            const t = sc.enemies.nearest(a.x, a.y, 210);
            if (t) {
              a.shot = 1.5;
              const pr = sc.projectiles.playerShot('fire', a.x, a.y, Math.atan2(t.y - a.y, t.x - a.x), 300, a.o.damage * 0.9, { explode: art >= 2 ? 30 : 0, burn: 5, texture: 'pj_fire', r: 5, life: 0.8, scale: 0.8 });
              void pr;
            }
          }
        }
      } else {
        // floating shooters hover around you
        const r = a.kind === 'angel' ? 48 : 34;
        const tx = p.x + Math.cos(slot) * r, ty = p.y - 14 + Math.sin(slot) * r * 0.6;
        const k = 1 - Math.exp(-5 * dt);
        a.x += (tx - a.x) * k; a.y += (ty - a.y) * k;
        if (a.cd <= 0) {
          const t = sc.enemies.nearest(a.x, a.y, a.kind === 'angel' ? 280 : 230, (e) => e.def.behaviour !== 'grazer') ?? sc.enemies.nearest(a.x, a.y, 160);
          if (t) {
            a.cd = a.o.cooldown!;
            const ang = Math.atan2(t.y - a.y, t.x - a.x);
            sc.projectiles.playerShot('holy', a.x, a.y, ang, a.kind === 'angel' ? 420 : 340, a.o.damage, { pierce: a.o.pierce ?? 0, texture: 'pj_holy', r: 5, life: 0.9, scale: a.kind === 'angel' ? 1.3 : 1 });
            if (a.o.heal) sc.player.heal(a.o.heal);
          }
        }
        a.sprite.setFlipX(p.x < a.x);
      }
      const bob = Math.sin(a.t * 6) * 1.5;
      a.sprite.setPosition(a.x, a.y + bob).setDepth(a.y + 1);
      a.glow.setPosition(a.x, a.y + 4).setDepth(-30);
    }
  }

  clear(owner?: string) {
    for (let i = this.list.length - 1; i >= 0; i--) if (!owner || this.list[i].owner === owner) this.remove(this.list[i], i);
  }
}
