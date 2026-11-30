import Phaser from 'phaser';
import { TS } from '../config';
import { Hazard, Projectile, type ProjectileKind } from '../entities/Projectile';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';

export class ProjectileManager {
  private sc: GameScene;
  private pool: Projectile[] = [];
  active: Projectile[] = [];
  private hzPool: Hazard[] = [];
  hazards: Hazard[] = [];
  private tmp: Enemy[] = [];

  constructor(sc: GameScene) { this.sc = sc; }

  private get(): Projectile {
    const p = this.pool.pop() || new Projectile(this.sc);
    p.active = true;
    p.hit.clear();
    p.pierce = 0; p.explode = 0; p.burn = 0; p.spin = 0; p.pool = 0; p.pull = false;
    this.active.push(p);
    return p;
  }

  playerShot(kind: ProjectileKind, x: number, y: number, angle: number, speed: number, damage: number, o: { pierce?: number; explode?: number; burn?: number; life?: number; texture: string; r?: number; scale?: number; spin?: number }) {
    const p = this.get();
    p.kind = kind;
    p.x = x; p.y = y;
    p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
    p.damage = damage;
    p.pierce = o.pierce ?? 0;
    p.explode = o.explode ?? 0;
    p.burn = o.burn ?? 0;
    p.life = o.life ?? 1.2;
    p.r = o.r ?? 5;
    p.spin = o.spin ?? 0;
    p.sprite.setTexture(o.texture).setVisible(true).setActive(true).setPosition(x, y).setScale((o.scale ?? 1) / TS).setRotation(angle + Math.PI / 2).setDepth(8500).setAlpha(1);
    p.sprite.setBlendMode(kind === 'spine' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD);
    return p;
  }

  enemyShot(x: number, y: number, angle: number, speed: number, damage: number, texture: string, by = '') {
    const p = this.get();
    p.kind = 'enemy';
    p.by = by;
    p.x = x; p.y = y;
    p.vx = Math.cos(angle) * speed; p.vy = Math.sin(angle) * speed;
    p.damage = damage;
    p.life = 4;
    p.r = 5;
    p.sprite.setTexture(texture).setVisible(true).setActive(true).setPosition(x, y).setScale(1 / TS).setDepth(8600).setAlpha(1).setRotation(0);
    p.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    return p;
  }

  hazard(kind: Hazard['kind'], x: number, y: number, r: number, dps: number, life: number) {
    if (this.hazards.length > 120) return;
    const h = this.hzPool.pop() || new Hazard(this.sc);
    h.active = true; h.kind = kind; h.x = x; h.y = y; h.r = r; h.dps = dps; h.life = life; h.maxLife = life; h.tick = 0;
    h.sprite.setVisible(true).setPosition(x, y).setScale((r * 1.25) / 32).setTint(kind === 'fire' ? 0xff5a1a : kind === 'poison' ? 0x5aff3a : 0xffe9a0).setDepth(-50).setAlpha(0.8);
    this.hazards.push(h);
  }

  private release(p: Projectile, i: number) {
    p.active = false;
    p.sprite.setVisible(false).setActive(false);
    this.active.splice(i, 1);
    this.pool.push(p);
  }

  update(dt: number) {
    const sc = this.sc;
    const pl = sc.player;
    for (let i = this.active.length - 1; i >= 0; i--) {
      if (i >= this.active.length) continue;
      const p = this.active[i];
      if (!p) continue;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= dt;
      p.sprite.setPosition(p.x, p.y);
      if (p.spin) p.sprite.rotation += p.spin * dt;
      if (p.life <= 0) { if (p.explode) this.explode(p); this.release(p, i); continue; }
      if (p.life < 0.15) p.sprite.setAlpha(p.life / 0.15);

      if (p.kind === 'enemy') {
        const d = Math.hypot(pl.x - p.x, pl.y - p.y);
        if (d < p.r + pl.radius * 0.85) {
          sc.combat.hurtPlayer(p.damage, p.x, p.y, p.by);
          sc.fx.burst(p.x, p.y, 0x9fdcff, 6);
          this.release(p, i);
        }
        continue;
      }

      let done = false;
      for (const e of sc.enemies.inRadius(p.x, p.y, p.r, this.tmp)) {
        if (p.hit.has(e.id)) continue;
        p.hit.add(e.id);
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const dir = p.pull ? -1 : 1;
        sc.combat.damageEnemy(e, p.damage, { kx: (dir * p.vx) / sp, ky: (dir * p.vy) / sp, knock: p.pull ? 380 : p.kind === 'spine' ? 60 : 120, burn: p.burn, color: p.kind === 'fire' ? 0xffb070 : undefined, source: p.kind });
        if (p.explode) { this.explode(p); done = true; break; }
        if (p.pierce-- <= 0) { done = true; break; }
      }
      if (done) this.release(p, i);
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.life -= dt;
      if (h.life <= 0) { h.active = false; h.sprite.setVisible(false); this.hazards.splice(i, 1); this.hzPool.push(h); continue; }
      const t = h.life / h.maxLife;
      h.sprite.setAlpha(Math.min(0.85, t * 2) * (0.75 + Math.sin(sc.run.time * 18 + h.x) * 0.15));
      h.tick -= dt;
      if (h.tick <= 0) {
        h.tick = 0.25;
        for (const e of sc.enemies.inRadius(h.x, h.y, h.r, this.tmp).slice()) sc.combat.damageEnemy(e, h.dps * 0.25, { crit: false, color: h.kind === 'fire' ? 0xff8a3a : h.kind === 'poison' ? 0x8aff5a : 0xffe9a0, source: 'hazard', poison: h.kind === 'poison' ? 1 : 0 });
        if (h.kind === 'sacred' && Math.hypot(pl.x - h.x, pl.y - h.y) < h.r) pl.heal(4 * 0.25);
      }
    }
  }

  private explode(p: Projectile) {
    const sc = this.sc;
    sc.fx.glow(p.x, p.y, p.explode * 1.2, 0xff6a1a, 0.35);
    sc.fx.burst(p.x, p.y, 0xffa040, 10);
    if (p.pool) sc.projectiles.hazard('fire', p.x, p.y, p.pool, 14, 2.5);
    const hits = sc.enemies.inRadius(p.x, p.y, p.explode, this.tmp).slice();
    for (const e of hits) {
      if (p.hit.has(e.id)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, p.damage * 0.7, { kx: dx / d, ky: dy / d, knock: 160, burn: p.burn, color: 0xffb070 });
    }
  }
}
