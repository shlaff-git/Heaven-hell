import { L } from '../core/i18n';
import { BOUNDS } from '../world/Bounds';
import Phaser from 'phaser';
import { TS, WORLD } from '../config';
import type { EnemyDef } from '../data/enemies';
import { FOOD_MAP } from '../data/foods';
import { Enemy } from '../entities/Enemy';
import type { Food } from '../entities/Food';
import type { GameScene } from '../scenes/GameScene';
import { SpatialGrid } from './SpatialGrid';
import { updateBoss } from './BossAI';
import { Sfx } from '../core/Audio';
import { Haptics } from '../core/Haptics';

const MAX_ENEMIES = 160;
const MAX_CHARMED = 3;
/** creatures that hover: their shadow sits further below and is fainter */
const FLYERS = new Set(['wisp', 'sentinel', 'storm_seraph', 'prism_wisp', 'bone_crow', 'cherub_guard', 'lost_cherub', 'seraphim']);

export interface SpawnOpts { hpMult?: number; dmgMult?: number; elite?: boolean; alpha?: boolean; variant?: number; rich?: number; tag?: string; }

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
  countOf(id: string) { let n = 0; for (const e of this.active) if (e.def.id === id) n++; return n; }

  spawn(def: EnemyDef, x: number, y: number, hpMult = 1, dmgMult = 1, elite = false, o: SpawnOpts = {}): Enemy | null {
    if (this.active.length >= MAX_ENEMIES && def.behaviour !== 'boss' && !o.tag) return null;
    const e = this.pool.pop() || new Enemy(this.scene);
    e.def = def;
    e.active = true;
    e.id = this.nextId++;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0; e.kx = 0; e.ky = 0;
    e.elite = elite;
    e.alpha = !!o.alpha;
    e.variant = o.variant ?? 0;
    e.rich = o.rich ?? 1;
    e.tag = o.tag ?? '';
    e.eaten = 0; e.grown = false; e.charm = 0; e.prey = null; e.food = null;
    const sizeK = elite ? 1.45 : e.alpha ? 1.6 : def.behaviour === 'boss' ? 1.4 : 1;
    e.r = def.radius * sizeK;
    const hpK = (elite ? 7 : e.alpha ? 6 : 1) * (e.variant ? 1.6 : 1);
    e.maxHp = e.hp = def.hp * hpMult * hpK;
    e.speed = def.speed * (elite ? 0.9 : e.alpha ? 1.1 : 1) * (e.variant ? 1.15 : 1) * Phaser.Math.FloatBetween(0.9, 1.1);
    e.damage = def.damage * dmgMult * (elite || e.alpha ? 1.5 : 1);
    e.state = def.behaviour === 'ambush' ? 'hidden' : 'idle';
    e.timer = Phaser.Math.FloatBetween(0, 1.5);
    e.shotTimer = (def.shot?.cooldown ?? 0) * Phaser.Math.FloatBetween(0.5, 1);
    e.wanderA = Math.random() * Math.PI * 2;
    e.flash = 0; e.slow = 0; e.stun = 0; e.fear = 0; e.burn = 0; e.burnT = 0; e.bleed = 0; e.bleedT = 0; e.tick = 0; e.poison = 0; e.poisonT = 0; e.pullX = 0; e.pullY = 0;
    e.hitCd = {};
    e.phase = 0;
    e.spawnT = def.behaviour === 'boss' ? 0 : 0.25;
    // small creatures are drawn a little larger than their hitbox so they read on a phone
    e.baseScale = (1 / TS) * sizeK * (def.drawScale ?? 1) * (def.behaviour === 'boss' ? 1 : def.radius <= 10 ? 1.18 : 1.08);
    e.flying = FLYERS.has(def.id);
    e.shadow.setVisible(true).setScale((e.r * (e.flying ? 1.5 : 2)) / 80).setAlpha(e.flying ? 0.22 : 0.35);
    e.sprite.setTexture(def.texture).setVisible(true).setActive(true).setScale(e.baseScale).setAlpha(1).setRotation(0).clearTint();
    if (e.alpha || def.guardian) {
      if (!e.badge) e.badge = this.scene.add.image(0, 0, 'pt_crown');
      e.badge.setVisible(true).setScale(def.guardian ? 0.6 : 0.35).setTint(def.guardian ? def.guardian.color : 0xffd23a);
    } else e.badge?.setVisible(false);
    this.active.push(e);
    if (def.behaviour === 'boss') this.boss = e;
    return e;
  }

  despawn(e: Enemy) {
    if (!e.active) return;
    e.active = false;
    e.sprite.setVisible(false).setActive(false);
    e.shadow.setVisible(false);
    e.badge?.setVisible(false);
    const i = this.active.indexOf(e);
    if (i >= 0) this.active.splice(i, 1);
    this.pool.push(e);
    if (this.boss === e) this.boss = null;
  }

  /** A creature killed by another creature: drops food, no reward for you. */
  killNatural(e: Enemy) {
    const sc = this.scene;
    sc.run.natureKills++;
    for (const [foodId, chance] of e.def.drops) if (Math.random() < chance) { const f = FOOD_MAP[foodId]; if (f) sc.food.spawn(f, e.x, e.y, true, e.rich); }
    sc.fx.burst(e.x, e.y, 0xff6a5a, 8);
    this.despawn(e);
  }

  nearest(x: number, y: number, maxR: number, filter?: (e: Enemy) => boolean): Enemy | null {
    let best: Enemy | null = null;
    let bd = maxR * maxR;
    for (const e of this.grid.query(x, y, maxR, this.tmp)) {
      if (!e.active || e.def.behaviour === 'charmable' || (filter && !filter(e))) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /** Enemies whose bodies intersect the circle (befriendable creatures excluded). Reused array: copy to keep. */
  inRadius(x: number, y: number, r: number, out: Enemy[]): Enemy[] {
    const cand = this.grid.query(x, y, r + 40, this.tmp);
    out.length = 0;
    for (const e of cand) {
      if (!e.active || e.def.behaviour === 'charmable') continue;
      const rr = r + e.r;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= rr * rr) out.push(e);
    }
    return out;
  }

  rebuildGrid() {
    this.grid.clear();
    for (const e of this.active) this.grid.insert(e);
  }

  private nearestFood(e: Enemy, r: number, droppedOnly: boolean): Food | null {
    let best: Food | null = null, bd = r * r;
    for (const f of this.scene.food.active) {
      if (droppedOnly && f.life === Infinity) continue;
      const d = (f.x - e.x) ** 2 + (f.y - e.y) ** 2;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  update(dt: number) {
    const sc = this.scene;
    const p = sc.player;
    this.rebuildGrid();
    this.bars.clear();
    const list = this.active;
    for (let i = list.length - 1; i >= 0; i--) {
      // deaths can chain (explosions, thorns, predators) and remove several creatures at once,
      // so the list may have shrunk under us: skip stale indices instead of reading past the end
      if (i >= list.length) continue;
      const e = list[i];
      if (!e || !e.active) continue;
      const dx = p.x - e.x, dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 0.001;

      if (dist > 1400 && e.def.behaviour !== 'boss' && !e.tag) { this.despawn(e); continue; }

      // statuses
      for (const k in e.hitCd) e.hitCd[k] -= dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.slow > 0) e.slow -= dt;
      if (e.stun > 0) e.stun -= dt;
      if (e.fear > 0) e.fear -= dt;
      e.tick -= dt;
      if (e.tick <= 0) {
        e.tick = 0.5;
        if (e.burnT > 0) sc.combat.damageEnemy(e, e.burn * 0.5, { raw: true, crit: false, color: 0xff8a3a, source: 'burn' });
        if (e.active && e.bleedT > 0) sc.combat.damageEnemy(e, e.bleed * 0.5, { raw: true, crit: false, color: 0xff4050, source: 'bleed' });
        if (e.active && e.poisonT > 0) {
          const fast = sc.evo.level('toxic_tendrils') >= 3 ? 2 : 1;
          sc.combat.damageEnemy(e, e.poison * 0.5 * fast, { raw: true, crit: false, color: 0x8aff5a, source: 'poison' });
        }
        if (!e.active) continue;
      }
      if (e.burnT > 0) e.burnT -= dt;
      if (e.bleedT > 0) e.bleedT -= dt;
      if (e.poisonT > 0) { e.poisonT -= dt; if (e.poisonT <= 0) e.poison = 0; }

      const cyc = sc.env.creatureMult(e);
      let speed = e.speed * (e.slow > 0 ? 0.5 : 1) * cyc.speed;
      let tx = 0, ty = 0;
      const ux = dx / dist, uy = dy / dist;
      const aggro = (p.hidden > 0 || (p.concealed > 0 && dist > 80)) && e.def.behaviour !== 'boss' ? 0 : e.def.aggro ?? 0;
      const wander = (k = 0.45) => {
        e.timer -= dt;
        if (e.timer <= 0) { e.timer = Phaser.Math.FloatBetween(1, 3); e.wanderA += Phaser.Math.FloatBetween(-1.5, 1.5); }
        tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed *= k;
      };
      const seek = (x: number, y: number) => { const ddx = x - e.x, ddy = y - e.y, d = Math.hypot(ddx, ddy) || 1; tx = ddx / d; ty = ddy / d; return d; };
      // predators hunt prey when you are not close
      const hunting = e.def.hunts && dist > aggro * 0.45 && e.stun <= 0;
      if (hunting && (!e.prey || !e.prey.active)) e.prey = this.nearest(e.x, e.y, 240, (o) => o.def.behaviour === 'grazer' || o.def.behaviour === 'scavenger');

      if (e.stun > 0) {
        speed = 0;
      } else if (e.fear > 0 && e.def.behaviour !== 'boss') {
        tx = -ux; ty = -uy; speed *= 1.2;
      } else if (hunting && e.prey && e.prey.active && e.state !== 'hidden') {
        const d = seek(e.prey.x, e.prey.y);
        speed *= 1.1;
        if (d < e.r + e.prey.r + 2) {
          e.prey.hp -= e.damage * 1.5 * dt * 4;
          if (e.prey.hp <= 0) { this.killNatural(e.prey); e.prey = null; }
        }
      } else {
        switch (e.def.behaviour) {
          case 'grazer': {
            if (dist < 130) { tx = -ux; ty = -uy; speed *= 1.15; break; }
            e.timer -= dt;
            if ((!e.food || !e.food.active) && e.timer <= 0) { e.food = this.nearestFood(e, 130, false); e.timer = 1; }
            if (e.food && e.food.active) {
              const d = seek(e.food.x, e.food.y); speed *= 0.6;
              if (d < e.r + 6) {
                sc.food.release(e.food as Food);
                e.food = null; e.eaten++;
                sc.fx.burst(e.x, e.y, 0xfff0a0, 4);
                if (e.eaten >= 4 && !e.grown) {
                  e.grown = true; e.maxHp *= 2.2; e.hp = e.maxHp; e.r *= 1.35; e.baseScale *= 1.35; e.rich *= 3;
                  e.sprite.setScale(e.baseScale); sc.fx.ring(e.x, e.y, 4, 30, 0xfff0a0, 0.3);
                }
              }
            } else wander();
            break;
          }
          case 'chaser':
          case 'swarm': {
            if (dist < aggro) {
              tx = ux; ty = uy;
              if (e.def.behaviour === 'swarm') { const wob = Math.sin(sc.run.time * 3 + e.id) * 0.6; tx = ux - uy * wob; ty = uy + ux * wob; }
            } else wander(0.4);
            break;
          }
          case 'tank': {
            if (dist < aggro) { tx = ux; ty = uy; } else wander(0.4);
            if (e.def.fireTrail) { e.timer -= dt; if (e.timer <= 0) { e.timer = 0.45; sc.env.addFire(e.x, e.y + 6, 16, 8, 3); } }
            break;
          }
          case 'ranged': {
            const shot = e.def.shot!;
            const want = shot.range * 0.8;
            if (dist > aggro) wander(0.4);
            else if (dist > want) { tx = ux; ty = uy; }
            else if (dist < want * 0.6) { tx = -ux; ty = -uy; }
            else { const side = e.id % 2 ? 1 : -1; tx = -uy * side; ty = ux * side; speed *= 0.6; }
            if (dist < shot.range * 1.1 && aggro > 0) {
              e.shotTimer -= dt;
              if (e.shotTimer < 0.35) e.sprite.setScale(e.baseScale * (1 + (0.35 - Math.max(0, e.shotTimer)) * 0.5));
              if (e.shotTimer <= 0) {
                e.shotTimer = shot.cooldown * Phaser.Math.FloatBetween(0.85, 1.15);
                sc.projectiles.enemyShot(e.x, e.y, Math.atan2(dy, dx), shot.speed, shot.damage * (e.damage > 0 ? e.damage / e.def.damage : 1) * cyc.dmg, shot.texture, e.def.id);
                e.sprite.setScale(e.baseScale);
              }
            }
            break;
          }
          case 'charger': {
            if (e.state === 'windup') {
              e.timer -= dt; speed = 0;
              e.sprite.x = e.x + Math.sin(e.timer * 80) * 1.5;
              if (e.timer <= 0) { e.state = 'charge'; e.timer = 0.55; }
            } else if (e.state === 'charge') {
              e.timer -= dt;
              tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed = e.speed * 5;
              if (e.timer <= 0) { e.state = 'recover'; e.timer = 0.9; }
            } else if (e.state === 'recover') {
              e.timer -= dt; speed *= 0.3; tx = ux; ty = uy;
              if (e.timer <= 0) e.state = 'idle';
            } else {
              if (dist < aggro) { tx = ux; ty = uy; } else wander(0.4);
              e.timer -= dt;
              if (dist < 210 && aggro > 0 && e.timer <= 0) { e.state = 'windup'; e.timer = 0.6; e.wanderA = Math.atan2(dy, dx); }
            }
            break;
          }
          case 'healer': {
            // follow the nearest wounded (or any) creature, keep away from you, heal in pulses
            const friend = this.nearest(e.x, e.y, 320, (o) => o !== e && o.def.behaviour !== 'healer' && o.def.behaviour !== 'boss');
            if (dist < 150) { tx = -ux; ty = -uy; }
            else if (friend) { const d = seek(friend.x, friend.y); if (d < 50) { tx *= 0.1; ty *= 0.1; } }
            else if (dist < aggro) { tx = ux; ty = uy; speed *= 0.5; }
            else wander(0.4);
            e.timer -= dt;
            if (e.timer <= 0) {
              e.timer = 3;
              let healed = false;
              for (const o of this.inRadius(e.x, e.y, 110, [])) if (o !== e && o.hp < o.maxHp) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15); healed = true; }
              if (healed) { sc.fx.ring(e.x, e.y, 6, 110, 0x7aff9a, 0.4, 0.7); sc.fx.burst(e.x, e.y, 0x7aff9a, 8); }
            }
            break;
          }
          case 'diver': {
            if (e.state === 'dive') {
              e.timer -= dt; tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed = e.speed * 4.5;
              if (e.timer <= 0) { e.state = 'idle'; e.timer = Phaser.Math.FloatBetween(2.2, 3.4); }
            } else if (e.state === 'windup') {
              e.timer -= dt; speed = 0; e.flash = Math.floor(e.timer * 12) % 2 ? 0.02 : 0;
              if (e.timer <= 0) { e.state = 'dive'; e.timer = 0.55; e.wanderA = Math.atan2(dy, dx); }
            } else if (dist < aggro) {
              // circle the player
              const ang = Math.atan2(-dy, -dx) + 0.9;
              const ox = p.x + Math.cos(ang) * 150, oy = p.y + Math.sin(ang) * 150;
              seek(ox, oy);
              e.timer -= dt;
              if (e.timer <= 0) { e.state = 'windup'; e.timer = 0.4; }
            } else wander(0.5);
            break;
          }
          case 'ambush': {
            if (e.state === 'hidden') {
              speed = 0;
              if (dist < 110 && aggro > 0) { e.state = 'windup'; e.timer = 0.25; }
            } else if (e.state === 'windup') {
              speed = 0; e.timer -= dt;
              if (e.timer <= 0) { e.state = 'leap'; e.timer = 0.45; e.wanderA = Math.atan2(dy, dx); }
            } else if (e.state === 'leap') {
              e.timer -= dt; tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed = 380;
              if (e.timer <= 0) e.state = 'hunt';
            } else {
              if (dist < aggro) { tx = ux; ty = uy; } else { wander(0.4); if (dist > 500) e.state = 'hidden'; }
            }
            break;
          }
          case 'scavenger': {
            if (dist < 110) { tx = -ux; ty = -uy; speed *= 1.1; break; }
            e.timer -= dt;
            if ((!e.food || !e.food.active) && e.timer <= 0) { e.food = this.nearestFood(e, 420, true); e.timer = 0.6; }
            if (e.food && e.food.active) {
              const d = seek(e.food.x, e.food.y);
              if (d < e.r + 6) { sc.food.release(e.food as Food); e.food = null; e.eaten++; sc.fx.burst(e.x, e.y, 0xd8c8b0, 4); }
            } else wander(0.6);
            break;
          }
          case 'charmable': {
            wander(0.4);
            if (dist < 48 && p.alive) {
              speed *= 0.2;
              const full = sc.allies.count('charmed') >= MAX_CHARMED;
              if (!full) e.charm += dt;
              if (e.charm >= 1.5) {
                sc.allies.summon(e.def.charmAs!, 'charmed', { damage: 12, cooldown: e.def.charmAs === 'pup' ? 0.55 : 0.9, burn: e.def.charmAs === 'pup' ? 6 : 0 }, e.x, e.y);
                sc.hud?.toast(L`${e.def.name} joins you!`, '#7affc0');
                Sfx.charm(); Haptics.pulse(30);
                sc.run.charmed++;
                this.despawn(e);
                continue;
              }
            } else e.charm = Math.max(0, e.charm - dt);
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
      const fast = e.state === 'charge' || e.state === 'lunge' || e.state === 'dive' || e.state === 'leap';
      const k = 1 - Math.exp(-(fast ? 30 : 8) * dt);
      e.vx += (tx * speed - e.vx) * k;
      e.vy += (ty * speed - e.vy) * k;
      const kd = Math.exp(-7 * dt);
      e.kx *= kd; e.ky *= kd;
      e.x += (e.vx + e.kx + e.pullX) * dt;
      e.y += (e.vy + e.ky + e.pullY) * dt;
      e.pullX = 0; e.pullY = 0;

      if (e.def.behaviour !== 'boss' && e.def.behaviour !== 'diver') {
        const nb = this.grid.query(e.x, e.y, e.r * 2, this.tmp);
        for (let n = 0; n < nb.length && n < 12; n++) {
          const o = nb[n];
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
      e.y = Phaser.Math.Clamp(e.y, BOUNDS.top - 10, BOUNDS.bottom + 10);

      // contact with player
      const cdx = p.x - e.x, cdy = p.y - e.y;
      const cd = Math.hypot(cdx, cdy);
      if (cd < e.r + p.radius && !(p.burrowDash && p.dashing) && e.def.behaviour !== 'charmable' && e.state !== 'hidden') {
        if (p.dashing && sc.weapons.ramLevel > 0) sc.weapons.ram(e);
        else if (e.damage > 0 && e.stun <= 0 && e.fear <= 0 && p.hidden <= 0) {
          const before = p.hp;
          sc.combat.hurtPlayer(e.damage * cyc.dmg, e.x, e.y, e.def.id);
          const dealt = before - p.hp;
          if (dealt > 0) {
            if (e.def.lifesteal) { e.hp = Math.min(e.maxHp * 1.5, e.hp + dealt * e.def.lifesteal); sc.fx.burst(e.x, e.y, 0xff2a3a, 5); }
            if (e.def.slowOnHit) p.slowT = Math.max(p.slowT, e.def.slowOnHit);
          }
        }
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
      else if (e.elite || e.alpha) s.setTint(0xffe9b0);
      else if (e.variant) s.setTint(e.def.realm === 'heaven' ? 0xd8e8ff : 0xc890ff);
      else s.clearTint();
      // pop in on spawn, squash on hit (bosses and charging shooters animate their own scale)
      if (e.spawnT > 0) e.spawnT -= dt;
      const animates = e.def.behaviour === 'boss' || (e.def.behaviour === 'ranged' && e.shotTimer < 0.35);
      if (!animates) {
        const pop = e.spawnT > 0 ? 1 - (e.spawnT / 0.25) * 0.6 : 1;
        const sq = e.flash > 0 ? 0.14 : 0;
        s.setScale(e.baseScale * pop * (1 + sq), e.baseScale * pop * (1 - sq * 0.8));
      }
      s.setAlpha(e.state === 'hidden' ? 0.18 : e.spawnT > 0 ? 1 - e.spawnT / 0.25 : 1);
      if (e.def.behaviour === 'grazer' || e.def.behaviour === 'charmable' || e.def.id === 'sentinel' || e.def.id === 'prism_wisp') s.y = e.y + Math.sin(sc.run.time * 5 + e.id) * 2;
      if (e.def.behaviour === 'diver' && e.state !== 'dive') s.y = e.y - 8 + Math.sin(sc.run.time * 4 + e.id) * 3;
      if (e.badge) e.badge.setPosition(e.x, e.y - e.r - 10).setDepth(e.y + 1);
      e.shadow.setPosition(e.x, e.y + e.r * (e.flying ? 1.25 : 0.7)).setAlpha(e.state === 'hidden' || e.spawnT > 0 ? 0.1 : e.flying ? 0.22 : 0.35);

      if (e.def.behaviour === 'charmable' && e.charm > 0) {
        this.bars.lineStyle(2, 0x7affc0, 1);
        this.bars.beginPath(); this.bars.arc(e.x, e.y, e.r + 8, -Math.PI / 2, -Math.PI / 2 + (e.charm / 1.5) * Math.PI * 2); this.bars.strokePath();
      } else if ((e.maxHp >= 35 || e.elite || e.alpha) && e.hp < e.maxHp && e.def.behaviour !== 'boss') {
        const w = e.r * 2;
        this.bars.fillStyle(0x000000, 0.6).fillRect(e.x - w / 2 - 1, e.y - e.r - 8, w + 2, 4);
        this.bars.fillStyle(e.elite || e.alpha ? 0xffc23a : 0xff4a4a, 1).fillRect(e.x - w / 2, e.y - e.r - 7, w * Math.max(0, e.hp / e.maxHp), 2);
      }
    }
  }
}
