import Phaser from 'phaser';
import { TS, WORLD } from '../config';
import type { EnemyDef } from '../data/enemies';
import { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { SpatialGrid } from './SpatialGrid';
import { updateBoss } from './BossAI';

const MAX_ENEMIES = 150;

export class EnemyManager {
  scene: GameScene;
  pool: Enemy[] = [];
  active: Enemy[] = [];
  grid = new SpatialGrid<Enemy>(WORLD.W, WORLD.H, 80);
  private tmp: Enemy[] = [];
  private bars: Phaser.GameObjects.Graphics;
  private nextId = 1;
  boss: Enemy | null = null;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.bars = scene.add.graphics().setDepth(9400);
  }

  get count() { return this.active.length; }

  spawn(def: EnemyDef, x: number, y: number, hpMult = 1, dmgMult = 1, elite = false): Enemy | null {
    if (this.active.length >= MAX_ENEMIES && def.behaviour !== 'boss') return null;
    const e = this.pool.pop() || new Enemy(this.scene);
    e.def = def;
    e.active = true;
    e.id = this.nextId++;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0; e.kx = 0; e.ky = 0;
    e.elite = elite;
    const sizeK = elite ? 1.45 : 1;
    e.r = def.radius * sizeK;
    e.maxHp = e.hp = def.hp * hpMult * (elite ? 7 : 1);
    e.speed = def.speed * (elite ? 0.9 : 1) * Phaser.Math.FloatBetween(0.9, 1.1);
    e.damage = def.damage * dmgMult * (elite ? 1.5 : 1);
    e.state = 'idle';
    e.timer = Phaser.Math.FloatBetween(0, 1.5);
    e.shotTimer = (def.shot?.cooldown ?? 0) * Phaser.Math.FloatBetween(0.5, 1);
    e.wanderA = Math.random() * Math.PI * 2;
    e.flash = 0; e.slow = 0; e.stun = 0; e.fear = 0; e.burn = 0; e.burnT = 0; e.bleed = 0; e.bleedT = 0; e.tick = 0; e.poison = 0; e.poisonT = 0; e.pullX = 0; e.pullY = 0;
    e.hitCd = {};
    e.phase = 0;
    e.baseScale = (1 / TS) * sizeK;
    e.sprite.setTexture(def.texture).setVisible(true).setActive(true).setScale(e.baseScale).setAlpha(1).setRotation(0).clearTint();
    if (elite) e.sprite.setTint(0xffe9b0);
    this.active.push(e);
    if (def.behaviour === 'boss') this.boss = e;
    return e;
  }

  despawn(e: Enemy) {
    if (!e.active) return;
    e.active = false;
    e.sprite.setVisible(false).setActive(false);
    const i = this.active.indexOf(e);
    if (i >= 0) this.active.splice(i, 1);
    this.pool.push(e);
    if (this.boss === e) this.boss = null;
  }

  nearest(x: number, y: number, maxR: number, filter?: (e: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null;
    let bd = maxR * maxR;
    for (const e of this.grid.query(x, y, maxR, this.tmp)) {
      if (!e.active || (filter && !filter(e))) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** Enemies whose bodies intersect the circle. Returned array is reused: copy if you need to keep it. */
  inRadius(x: number, y: number, r: number, out: Enemy[]): Enemy[] {
    const cand = this.grid.query(x, y, r + 40, this.tmp);
    out.length = 0;
    for (const e of cand) {
      if (!e.active) continue;
      const rr = r + e.r;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= rr * rr) out.push(e);
    }
    return out;
  }

  rebuildGrid() {
    this.grid.clear();
    for (const e of this.active) this.grid.insert(e);
  }

  update(dt: number) {
    const sc = this.scene;
    const p = sc.player;
    this.rebuildGrid();
    this.bars.clear();
    const list = this.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e.active) continue;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 0.001;

      // despawn far-away stragglers (they'll be replaced closer to the player)
      if (dist > 1400 && e.def.behaviour !== 'boss') { this.despawn(e); continue; }

      // statuses
      for (const k in e.hitCd) e.hitCd[k] -= dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.slow > 0) e.slow -= dt;
      if (e.stun > 0) e.stun -= dt;
      if (e.fear > 0) e.fear -= dt;
      e.tick -= dt;
      if (e.tick <= 0) {
        e.tick = 0.5;
        if (e.burnT > 0) { sc.combat.damageEnemy(e, e.burn * 0.5, { raw: true, crit: false, color: 0xff8a3a, source: 'burn' }); }
        if (e.active && e.bleedT > 0) { sc.combat.damageEnemy(e, e.bleed * 0.5, { raw: true, crit: false, color: 0xff4050, source: 'bleed' }); }
        if (e.active && e.poisonT > 0) {
          const fast = sc.evo.level('toxic_tendrils') >= 3 ? 2 : 1;
          sc.combat.damageEnemy(e, e.poison * 0.5 * fast, { raw: true, crit: false, color: 0x8aff5a, source: 'poison' });
        }
        if (!e.active) continue;
      }
      if (e.burnT > 0) e.burnT -= dt;
      if (e.bleedT > 0) e.bleedT -= dt;
      if (e.poisonT > 0) { e.poisonT -= dt; if (e.poisonT <= 0) e.poison = 0; }

      // behaviour → desired velocity
      let speed = e.speed * (e.slow > 0 ? 0.5 : 1);
      let tx = 0, ty = 0;
      const ux = dx / dist, uy = dy / dist;
      const aggro = p.hidden > 0 && e.def.behaviour !== 'boss' ? 0 : e.def.aggro ?? 0;
      if (e.stun > 0) {
        speed = 0;
      } else if (e.fear > 0 && e.def.behaviour !== 'boss') {
        tx = -ux; ty = -uy; speed *= 1.2;
      } else {
        switch (e.def.behaviour) {
          case 'grazer': {
            e.timer -= dt;
            if (dist < 130) { tx = -ux; ty = -uy; speed *= 1.15; }
            else {
              if (e.timer <= 0) { e.timer = Phaser.Math.FloatBetween(1, 3); e.wanderA += Phaser.Math.FloatBetween(-1.5, 1.5); }
              tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed *= 0.45;
            }
            break;
          }
          case 'chaser':
          case 'swarm': {
            if (dist < aggro) {
              tx = ux; ty = uy;
              if (e.def.behaviour === 'swarm') {
                const wob = Math.sin(sc.run.time * 3 + e.id) * 0.6;
                tx = ux - uy * wob; ty = uy + ux * wob;
              }
            } else { tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed *= 0.4; }
            break;
          }
          case 'ranged': {
            const shot = e.def.shot!;
            const want = shot.range * 0.8;
            if (dist > aggro) { tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed *= 0.4; }
            else if (dist > want) { tx = ux; ty = uy; }
            else if (dist < want * 0.6) { tx = -ux; ty = -uy; }
            else { const side = e.id % 2 ? 1 : -1; tx = -uy * side; ty = ux * side; speed *= 0.6; }
            if (dist < shot.range * 1.1) {
              e.shotTimer -= dt;
              if (e.shotTimer < 0.35) e.sprite.setScale(e.baseScale * (1 + (0.35 - Math.max(0, e.shotTimer)) * 0.5));
              if (e.shotTimer <= 0) {
                e.shotTimer = shot.cooldown * Phaser.Math.FloatBetween(0.85, 1.15);
                sc.projectiles.enemyShot(e.x, e.y, Math.atan2(dy, dx), shot.speed, e.damage > 0 ? shot.damage * (e.damage / e.def.damage) : shot.damage, shot.texture);
                e.sprite.setScale(e.baseScale);
              }
            }
            break;
          }
          case 'charger': {
            if (e.state === 'windup') {
              e.timer -= dt; speed = 0;
              e.sprite.x = e.x + Math.sin(e.timer * 80) * 1.5;
              if (e.timer <= 0) { e.state = 'charge'; e.timer = 0.55; e.vx = Math.cos(e.wanderA) * e.speed * 5; e.vy = Math.sin(e.wanderA) * e.speed * 5; }
            } else if (e.state === 'charge') {
              e.timer -= dt;
              tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed = e.speed * 5;
              if (e.timer <= 0) { e.state = 'recover'; e.timer = 0.9; }
            } else if (e.state === 'recover') {
              e.timer -= dt; speed *= 0.3; tx = ux; ty = uy;
              if (e.timer <= 0) e.state = 'idle';
            } else {
              if (dist < aggro) { tx = ux; ty = uy; } else { tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed *= 0.4; }
              e.timer -= dt;
              if (dist < 210 && e.timer <= 0) { e.state = 'windup'; e.timer = 0.6; e.wanderA = Math.atan2(dy, dx); e.timer = 0.6; }
            }
            break;
          }
          case 'boss': {
            const r = updateBoss(sc, e, dt, dx, dy, dist);
            tx = r.tx; ty = r.ty; speed = r.speed;
            break;
          }
        }
      }

      // integrate
      const k = 1 - Math.exp(-(e.state === 'charge' || e.state === 'lunge' ? 30 : 8) * dt);
      e.vx += (tx * speed - e.vx) * k;
      e.vy += (ty * speed - e.vy) * k;
      const kd = Math.exp(-7 * dt);
      e.kx *= kd; e.ky *= kd;
      e.x += (e.vx + e.kx + e.pullX) * dt;
      e.y += (e.vy + e.ky + e.pullY) * dt;
      e.pullX = 0; e.pullY = 0;

      // separation from neighbours
      if (e.def.behaviour !== 'boss') {
        const near = this.grid.query(e.x, e.y, e.r * 2, this.tmp);
        for (let n = 0; n < near.length && n < 12; n++) {
          const o = near[n];
          if (o === e || !o.active) continue;
          const ox = e.x - o.x, oy = e.y - o.y;
          const rr = e.r + o.r;
          const d2 = ox * ox + oy * oy;
          if (d2 < rr * rr && d2 > 0.0001) {
            const d = Math.sqrt(d2);
            const push = (rr - d) * (o.def.behaviour === 'boss' ? 1 : 0.5);
            e.x += (ox / d) * push; e.y += (oy / d) * push;
          }
        }
      }
      e.x = Phaser.Math.Clamp(e.x, 20, WORLD.W - 20);
      e.y = Phaser.Math.Clamp(e.y, 20, WORLD.H - 20);

      // contact with player
      const cdx = p.x - e.x, cdy = p.y - e.y;
      const cd = Math.hypot(cdx, cdy);
      if (cd < e.r + p.radius && !(p.burrowDash && p.dashing)) {
        if (p.dashing && sc.weapons.ramLevel > 0) sc.weapons.ram(e);
        else if (e.damage > 0 && e.stun <= 0 && e.fear <= 0 && p.hidden <= 0) sc.combat.hurtPlayer(e.damage, e.x, e.y);
        // keep bodies apart
        if (e.active && cd > 0.01) {
          const push = (e.r + p.radius - cd) * 0.5;
          e.x -= (cdx / cd) * push; e.y -= (cdy / cd) * push;
        }
      }

      // sprite
      if (!e.active) continue;
      const s = e.sprite;
      if (e.state !== 'windup' && e.state !== 'lungeWind') s.x = e.x;
      s.y = e.y;
      s.setDepth(e.y);
      if (Math.abs(e.vx) > 5 && e.def.behaviour !== 'boss') s.setFlipX(e.vx < 0);
      if (e.flash > 0) s.setTintFill(0xffffff);
      else if (e.state === 'windup') s.setTintFill(0xff4a2a);
      else if (e.burnT > 0) s.setTint(0xffa070);
      else if (e.poisonT > 0) s.setTint(0xa8ff8a);
      else if (e.slow > 0) s.setTint(0xa0d0ff);
      else if (e.elite) s.setTint(0xffe9b0);
      else s.clearTint();
      if (e.def.behaviour === 'grazer' || e.def.id === 'sentinel') s.y = e.y + Math.sin(sc.run.time * 5 + e.id) * 2;

      if ((e.maxHp >= 35 || e.elite) && e.hp < e.maxHp && e.def.behaviour !== 'boss') {
        const w = e.r * 2;
        this.bars.fillStyle(0x000000, 0.6).fillRect(e.x - w / 2 - 1, e.y - e.r - 8, w + 2, 4);
        this.bars.fillStyle(e.elite ? 0xffc23a : 0xff4a4a, 1).fillRect(e.x - w / 2, e.y - e.r - 7, w * Math.max(0, e.hp / e.maxHp), 2);
      }
    }
  }
}
