import Phaser from 'phaser';
import { ENEMY_MAP } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';

/**
 * The Gatekeeper: half-Heaven, half-Hell warden of the rift.
 * Phase 1 (100–50%): stalk → radial burst → telegraphed lunge.
 * Phase 2 (<50%): faster, spiral volleys and summons minions from both realms.
 */
export function updateBoss(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, dist: number) {
  const ux = dx / dist, uy = dy / dist;
  const enraged = e.hp < e.maxHp * 0.5;
  if (enraged && e.phase === 0) {
    e.phase = 1;
    sc.fx.ring(e.x, e.y, 20, 260, 0x8a5cff, 0.8);
    sc.fx.shake(400, 0.012);
    sc.hud?.toast('THE GATEKEEPER IS ENRAGED', '#c9a2ff');
    e.speed *= 1.25;
  }
  e.sprite.rotation = Math.sin(sc.run.time * 1.5) * 0.08;
  e.timer -= dt;
  let tx = ux, ty = uy, speed = e.speed;

  switch (e.state) {
    case 'idle':
    case 'stalk':
      e.state = 'stalk';
      if (e.timer <= 0) {
        const roll = Math.random();
        if (roll < 0.4) { e.state = 'burstWind'; e.timer = 0.7; }
        else if (roll < 0.75 || !enraged) { e.state = 'lungeWind'; e.timer = 0.75; e.wanderA = Math.atan2(dy, dx); }
        else { e.state = 'summon'; e.timer = 0.6; }
      }
      break;
    case 'burstWind':
      speed = 0;
      e.sprite.setScale(e.baseScale * (1 + (0.7 - e.timer) * 0.15));
      if (e.timer <= 0) {
        const n = enraged ? 22 : 16;
        const off = Math.random() * Math.PI;
        for (let i = 0; i < n; i++) {
          const a = off + (i / n) * Math.PI * 2;
          sc.projectiles.enemyShot(e.x, e.y, a, 150, 13, i % 2 ? 'pj_fire_enemy' : 'pj_holy_enemy');
        }
        if (enraged) {
          for (let i = 0; i < n; i++) {
            const a = off + (i / n) * Math.PI * 2 + Math.PI / n;
            sc.projectiles.enemyShot(e.x, e.y, a, 105, 13, i % 2 ? 'pj_holy_enemy' : 'pj_fire_enemy');
          }
        }
        sc.fx.ring(e.x, e.y, 30, 120, 0xffffff, 0.3);
        e.sprite.setScale(e.baseScale);
        e.state = 'stalk';
        e.timer = enraged ? 2.2 : 3.2;
      }
      break;
    case 'lungeWind':
      speed = 0;
      e.sprite.x = e.x + Math.sin(e.timer * 90) * 2;
      if (Math.floor(e.timer * 10) % 2 === 0) e.flash = 0.03;
      if (e.timer <= 0) { e.state = 'lunge'; e.timer = 0.7; }
      break;
    case 'lunge':
      tx = Math.cos(e.wanderA); ty = Math.sin(e.wanderA); speed = e.speed * 6.5;
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = enraged ? 1.8 : 2.6; sc.fx.ring(e.x, e.y, 20, 90, 0xe8c66a, 0.3); }
      break;
    case 'summon':
      speed = 0;
      if (e.timer <= 0) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const def = ENEMY_MAP[i % 2 ? 'imp' : 'mite'];
          sc.enemies.spawn(def, e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, sc.director.hpMult, sc.director.dmgMult);
          sc.fx.burst(e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, 0x8a5cff, 10);
        }
        e.state = 'stalk';
        e.timer = 2.4;
      }
      break;
  }
  void Phaser;
  return { tx, ty, speed };
}
