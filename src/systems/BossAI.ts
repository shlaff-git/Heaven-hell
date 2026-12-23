import { L } from '../core/i18n';
import Phaser from 'phaser';
import { ENEMY_MAP } from '../data/enemies';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';

/**
 * BOSSES
 *  The Seraphim   (top of Heaven)    holy spirals, telegraphed lance dives, sigil traps; phase 2 sweeping beams
 *  The Devourer   (bottom of Hell)   burrows and erupts under you, inhales you (and your food), sprays bile
 *  The Fallen King (the Rift)        alternates Heaven and Hell stances; summons; phase 2 double bursts
 *  The Archfiend  (final)            three phases with transformations: fire fans → meteors → darkness, beams and a pull
 *  Biome guardians                   six data-driven patterns (see guardian() below), one per sealed band
 * Bosses are immune while in states listed in BOSS_IMMUNE.
 */
/** every hostile attack shares one colour so danger always reads the same */
const HOSTILE = 0xff2ab0;

export const BOSS_IMMUNE = new Set(['burrow', 'emerge', 'transform']);

type Move = { tx: number; ty: number; speed: number };

interface Beam { angle: number; speed: number; len: number; warn: number; life: number; }
const beams = new WeakMap<Enemy, Beam[]>();
let gfx: Phaser.GameObjects.Graphics | null = null;

/** Clears boss beam drawings (call when a boss dies). */
export function clearBossFx() { gfx?.clear(); }

function beamGfx(sc: GameScene) {
  if (!gfx || gfx.scene !== sc) gfx = sc.add.graphics().setDepth(8800).setBlendMode(Phaser.BlendModes.ADD);
  return gfx;
}

function shoot(sc: GameScene, e: Enemy, a: number, speed: number, dmgK = 1, tex?: string) {
  const base = e.def.id === 'archfiend' ? 11 : e.def.id === 'fallen_king' ? 10 : 8;
  sc.projectiles.enemyShot(e.x, e.y, a, speed, base * (e.damage / e.def.damage) * dmgK, tex ?? (e.def.realm === 'heaven' ? 'pj_holy_enemy' : 'pj_fire_enemy'), e.def.id);
}
function radial(sc: GameScene, e: Enemy, n: number, speed: number, off = Math.random() * Math.PI, alt = false) {
  for (let i = 0; i < n; i++) shoot(sc, e, off + (i / n) * Math.PI * 2, speed, 1, alt ? (i % 2 ? 'pj_fire_enemy' : 'pj_holy_enemy') : undefined);
}
function fan(sc: GameScene, e: Enemy, a: number, n: number, spread: number, speed: number) {
  for (let i = 0; i < n; i++) shoot(sc, e, a + (n === 1 ? 0 : -spread / 2 + (spread * i) / (n - 1)), speed);
}
function summon(sc: GameScene, e: Enemy, ids: string[], r = 70) {
  ids.forEach((id, i) => {
    const a = (i / ids.length) * Math.PI * 2;
    sc.enemies.spawn(ENEMY_MAP[id], e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, sc.director.hpMult, sc.director.dmgMult);
    sc.fx.burst(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 0x8a5cff, 10);
  });
}

/** Rotating beams: telegraphed, then damaging while they sweep. */
function updateBeams(sc: GameScene, e: Enemy, dt: number, color: number) {
  const list = beams.get(e);
  const g = beamGfx(sc);
  g.clear();
  if (!list?.length) return;
  const p = sc.player;
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i];
    if (b.warn > 0) b.warn -= dt; else { b.life -= dt; b.angle += b.speed * dt; }
    if (b.life <= 0) { list.splice(i, 1); continue; }
    const cx = Math.cos(b.angle), cy = Math.sin(b.angle);
    const ex = e.x + cx * b.len, ey = e.y + cy * b.len;
    if (b.warn > 0) { g.lineStyle(2, color, 0.35 + Math.sin(sc.run.time * 30) * 0.2); g.lineBetween(e.x, e.y, ex, ey); continue; }
    g.lineStyle(18, color, 0.25); g.lineBetween(e.x, e.y, ex, ey);
    g.lineStyle(7, 0xffffff, 0.9); g.lineBetween(e.x, e.y, ex, ey);
    const rx = p.x - e.x, ry = p.y - e.y, t = rx * cx + ry * cy;
    if (t > 0 && t < b.len && Math.abs(rx * cy - ry * cx) < 9 + p.radius * 0.7) sc.combat.hurtPlayer(12 * (e.damage / e.def.damage), p.x - cy * 5, p.y + cx * 5, e.def.id);
  }
}
function addBeams(e: Enemy, n: number, speed: number, len: number, life: number, warn = 1) {
  const off = Math.random() * Math.PI;
  const list = beams.get(e) ?? [];
  for (let i = 0; i < n; i++) list.push({ angle: off + (i / n) * Math.PI * 2, speed, len, warn, life });
  beams.set(e, list);
}

function phaseCheck(sc: GameScene, e: Enemy, thresholds: number[], onPhase: (p: number) => void) {
  const next = thresholds[e.phase];
  if (next !== undefined && e.hp < e.maxHp * next) { e.phase++; onPhase(e.phase); }
}

export function updateBoss(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, dist: number): Move {
  e.timer -= dt;
  const ux = dx / dist, uy = dy / dist;
  const toward: Move = { tx: ux, ty: uy, speed: e.speed };
  if (e.def.guardian) return guardian(sc, e, dt, dx, dy, toward);
  switch (e.def.id) {
    case 'seraphim': return seraphim(sc, e, dt, dx, dy, toward);
    case 'devourer': return devourer(sc, e, dt, dx, dy, dist, toward);
    case 'archfiend': return archfiend(sc, e, dt, dx, dy, toward);
    default: return fallenKing(sc, e, dt, dx, dy, toward);
  }
}

// ─────────────────────────────── THE SERAPHIM ───────────────────────────────
function seraphim(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, mv: Move): Move {
  updateBeams(sc, e, dt, HOSTILE);
  phaseCheck(sc, e, [0.5], () => { sc.hud?.toast('THE SERAPHIM UNFURLS ALL SIX WINGS', '#ffe9a0', 2); sc.fx.ring(e.x, e.y, 20, 260, 0xffe9a0, 0.8); e.speed *= 1.2; });
  if (sc.env.night < 0.3) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.001 * dt); // sunlight heals it
  e.sprite.y = e.y - 10 + Math.sin(sc.run.time * 2) * 6;
  switch (e.state) {
    case 'idle': case 'stalk': {
      e.state = 'stalk';
      // hover at mid range
      const d = Math.hypot(dx, dy);
      if (d < 140) { mv.tx = -mv.tx; mv.ty = -mv.ty; }
      if (e.timer <= 0) {
        // never the same attack twice in a row
        const options = ['volley', 'lanceWind', 'sanctum', ...(e.phase >= 1 ? ['beams'] : [])].filter((s) => s !== e.tag);
        const pick = options[(Math.random() * options.length) | 0];
        e.tag = pick;
        if (pick === 'beams') { e.state = 'beams'; e.timer = 5; addBeams(e, 4, 0.8, 340, 4); }
        else if (pick === 'volley') { e.state = 'volley'; e.timer = 2.2; e.shotTimer = 0; }
        else if (pick === 'lanceWind') { e.state = 'lanceWind'; e.timer = 0.9; e.wanderA = Math.atan2(dy, dx); }
        else { e.state = 'sanctum'; e.timer = 0.5; }
      }
      return mv;
    }
    case 'volley': {
      e.shotTimer -= dt;
      if (e.shotTimer <= 0) {
        e.shotTimer = e.phase ? 0.08 : 0.11;
        const a = sc.run.time * 4;
        for (let k = 0; k < (e.phase ? 3 : 2); k++) shoot(sc, e, a + (k / (e.phase ? 3 : 2)) * Math.PI * 2, 150);
      }
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = e.phase ? 1.6 : 2.4; }
      return { tx: 0, ty: 0, speed: 0 };
    }
    case 'lanceWind': {
      const g = beamGfx(sc);
      g.lineStyle(3, HOSTILE, 0.5 + Math.sin(sc.run.time * 30) * 0.3);
      g.lineBetween(e.x, e.y, e.x + Math.cos(e.wanderA) * 420, e.y + Math.sin(e.wanderA) * 420);
      if (e.timer <= 0) { e.state = 'lance'; e.timer = 0.6; Sfx.dash(); }
      return { tx: 0, ty: 0, speed: 0 };
    }
    case 'lance':
      if (Math.random() < 0.6) sc.fx.sprite('soft', e.x, e.y, { life: 0.4, s0: 1.5, s1: 0.3, tint: 0xfff0a0, alpha: 0.6 });
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.2; if (e.phase) radial(sc, e, 12, 140); }
      return { tx: Math.cos(e.wanderA), ty: Math.sin(e.wanderA), speed: 700 };
    case 'sanctum':
      if (e.timer <= 0) {
        const p = sc.player;
        for (let i = 0; i < (e.phase ? 5 : 3); i++) { const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 120; sc.env.spawnHazardAt('sigil', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); }
        e.state = 'stalk'; e.timer = 2;
      }
      return { tx: 0, ty: 0, speed: 0 };
    case 'beams':
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.5; }
      return { tx: mv.tx, ty: mv.ty, speed: e.speed * 0.25 };
  }
  e.state = 'stalk';
  return mv;
}

// ─────────────────────────────── THE DEVOURER ───────────────────────────────
function devourer(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, dist: number, mv: Move): Move {
  phaseCheck(sc, e, [0.5], () => { sc.hud?.toast('THE DEVOURER IS STARVING', '#ff8a6a', 2); e.speed *= 1.25; });
  const p = sc.player;
  switch (e.state) {
    case 'idle': case 'stalk': {
      e.state = 'stalk';
      e.sprite.setAlpha(1);
      if (e.timer <= 0) {
        const options = ['burrow', 'inhale', 'spray'].filter((s) => s !== e.tag);
        const pick = options[(Math.random() * options.length) | 0];
        e.tag = pick;
        if (pick === 'burrow') { e.state = 'burrow'; e.timer = 2; sc.fx.burst(e.x, e.y, 0x6a3a2a, 30); sc.fx.shake(150, 0.006); }
        else if (pick === 'inhale') { e.state = 'inhale'; e.timer = 2.2; }
        else { e.state = 'spray'; e.timer = 1.4; e.shotTimer = 0; }
      }
      return mv;
    }
    case 'burrow': {
      e.sprite.setAlpha(0.15);
      if (Math.random() < 0.5) sc.fx.burst(e.x, e.y + 10, 0x6a4a3a, 2);
      if (e.timer <= 0 || dist < 30) {
        e.state = 'emerge'; e.timer = 0.75;
        sc.fx.ring(e.x, e.y, 10, 90, 0xff6a3a, 0.75, 0.6);
        if (e.phase) summon(sc, e, ['leech', 'leech', 'imp'], 50);
      }
      return { tx: dx / dist, ty: dy / dist, speed: 230 };
    }
    case 'emerge': {
      e.sprite.setAlpha(0.15 + (0.75 - e.timer));
      if (e.timer <= 0) {
        e.sprite.setAlpha(1);
        sc.fx.glow(e.x, e.y, 90, 0xff5a1a, 0.5, 0.8); sc.fx.burst(e.x, e.y, 0xd8a080, 30, true); sc.fx.shake(300, 0.014);
        if (Math.hypot(p.x - e.x, p.y - e.y) < 95) sc.combat.hurtPlayer(e.damage, e.x, e.y, e.def.id);
        radial(sc, e, e.phase ? 16 : 10, 160);
        e.state = 'stalk'; e.timer = 2;
      }
      return { tx: 0, ty: 0, speed: 0 };
    }
    case 'inhale': {
      // drag the player (and loose food) toward the maw
      const pull = 170 + e.phase * 60;
      p.vx += (-dx / dist) * pull * dt * 3; p.vy += (-dy / dist) * pull * dt * 3;
      for (const f of sc.food.active) {
        const fx = e.x - f.x, fy = e.y - f.y, fd = Math.hypot(fx, fy);
        if (fd < 320) { f.x += (fx / fd) * 220 * dt; f.y += (fy / fd) * 220 * dt; if (fd < e.r) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.01); sc.food.release(f); } }
      }
      if (Math.random() < 0.7) {
        const a = Math.random() * Math.PI * 2;
        sc.fx.sprite('dot', e.x + Math.cos(a) * 160, e.y + Math.sin(a) * 160, { life: 0.5, s0: 0.6, s1: 0.1, tint: 0xff8a6a, vx: -Math.cos(a) * 320, vy: -Math.sin(a) * 320 });
      }
      if (dist < e.r + p.radius + 6) sc.combat.hurtPlayer(e.damage * 1.2, e.x, e.y, e.def.id);
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.6; }
      return { tx: 0, ty: 0, speed: 0 };
    }
    case 'spray': {
      e.shotTimer -= dt;
      if (e.shotTimer <= 0) { e.shotTimer = 0.35; fan(sc, e, Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.3, e.phase ? 9 : 7, 1.2, 190); }
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 2; }
      return { tx: mv.tx, ty: mv.ty, speed: e.speed * 0.3 };
    }
  }
  e.state = 'stalk';
  return mv;
}

// ─────────────────────────────── THE FALLEN KING ───────────────────────────────
function fallenKing(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, mv: Move): Move {
  phaseCheck(sc, e, [0.5], () => {
    sc.fx.ring(e.x, e.y, 20, 260, 0x8a5cff, 0.8); sc.fx.shake(400, 0.012);
    sc.hud?.toast('THE FALLEN KING CLAIMS BOTH THRONES', '#c9a2ff', 2);
    e.speed *= 1.25;
  });
  // stance alternates every 8 seconds: holy (heals, holy bursts) or infernal (fire lunges, burning trail)
  const holy = Math.floor(sc.run.time / 8) % 2 === 0;
  e.sprite.setTint(holy ? 0xfff6e0 : 0xffc8c0);
  if (holy) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.002 * dt);
  else if (Math.random() < dt * 4) sc.env.addFire(e.x, e.y + 10, 20, 9, 3);
  e.sprite.rotation = Math.sin(sc.run.time * 1.5) * 0.08;
  const enraged = e.phase >= 1;
  switch (e.state) {
    case 'idle': case 'stalk':
      e.state = 'stalk';
      if (e.timer <= 0) {
        const options = ['burstWind', 'lungeWind', ...(enraged ? ['summon'] : [])].filter((s) => s !== e.tag);
        const pick = options[(Math.random() * options.length) | 0];
        e.tag = pick;
        if (pick === 'burstWind') { e.state = 'burstWind'; e.timer = 0.7; }
        else if (pick === 'lungeWind') { e.state = 'lungeWind'; e.timer = 0.75; e.wanderA = Math.atan2(dy, dx); }
        else { e.state = 'summon'; e.timer = 0.6; }
      }
      return mv;
    case 'burstWind':
      e.sprite.setScale(e.baseScale * (1 + (0.7 - e.timer) * 0.15));
      if (e.timer <= 0) {
        const n = enraged ? 22 : 16;
        const tex = holy ? 'pj_holy_enemy' : 'pj_fire_enemy';
        for (let i = 0; i < n; i++) shoot(sc, e, (i / n) * Math.PI * 2, 150, 1, tex);
        if (enraged) radial(sc, e, n, 105, Math.PI / n, true);
        sc.fx.ring(e.x, e.y, 30, 120, holy ? 0xffe9a0 : 0xff5a3a, 0.3);
        e.sprite.setScale(e.baseScale);
        e.state = 'stalk'; e.timer = enraged ? 2.2 : 3.2;
      }
      return { tx: 0, ty: 0, speed: 0 };
    case 'lungeWind':
      e.sprite.x = e.x + Math.sin(e.timer * 90) * 2;
      if (Math.floor(e.timer * 10) % 2 === 0) e.flash = 0.03;
      if (e.timer <= 0) { e.state = 'lunge'; e.timer = 0.7; }
      return { tx: 0, ty: 0, speed: 0 };
    case 'lunge':
      if (!holy && Math.random() < 0.5) sc.env.addFire(e.x, e.y, 22, 10, 3);
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = enraged ? 1.8 : 2.6; sc.fx.ring(e.x, e.y, 20, 90, 0xe8c66a, 0.3); }
      return { tx: Math.cos(e.wanderA), ty: Math.sin(e.wanderA), speed: e.speed * 6.5 };
    case 'summon':
      if (e.timer <= 0) { summon(sc, e, holy ? ['mite', 'sentinel', 'mite', 'cherub_guard'] : ['imp', 'hound', 'imp', 'imp'], 60); e.state = 'stalk'; e.timer = 2.4; }
      return { tx: 0, ty: 0, speed: 0 };
  }
  e.state = 'stalk';
  return mv;
}

// ─────────────────────────────── THE ARCHFIEND ───────────────────────────────
function archfiend(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, mv: Move): Move {
  updateBeams(sc, e, dt, HOSTILE);
  const p = sc.player;
  phaseCheck(sc, e, [0.66, 0.33], (ph) => {
    e.state = 'transform'; e.timer = 1.6;
    sc.fx.shake(700, 0.016);
    sc.hud?.toast(ph === 1 ? 'THE ARCHFIEND SPREADS ITS WINGS' : 'THE ARCHFIEND REVEALS ITS TRUE FORM', '#ff6a4a');
    Sfx.boss();
  });
  if (e.phase >= 2) {
    sc.env.forceNight = true;
    // the true form drags everything toward it
    p.vx += (-dx / Math.hypot(dx, dy)) * 90 * dt; p.vy += (-dy / Math.hypot(dx, dy)) * 90 * dt;
  }
  switch (e.state) {
    case 'transform': {
      e.sprite.setScale(e.baseScale * (1 + (1.6 - e.timer) * (e.phase >= 2 ? 0.2 : 0.1)));
      if (Math.random() < 0.6) sc.fx.burst(e.x, e.y, 0xff3a1a, 4, true);
      if (e.timer <= 0) {
        e.baseScale *= e.phase >= 2 ? 1.3 : 1.1; e.r *= e.phase >= 2 ? 1.25 : 1.1;
        e.sprite.setScale(e.baseScale);
        sc.fx.ring(e.x, e.y, 20, 320, 0xff3a1a, 0.9); sc.fx.glow(e.x, e.y, 160, 0xff2a1a, 0.6, 1);
        const d = Math.hypot(p.x - e.x, p.y - e.y) || 1;
        p.vx += ((p.x - e.x) / d) * 700; p.vy += ((p.y - e.y) / d) * 700;
        e.speed *= 1.15;
        e.state = 'stalk'; e.timer = 1;
      }
      return { tx: 0, ty: 0, speed: 0 };
    }
    case 'idle': case 'stalk': {
      e.state = 'stalk';
      if (e.timer <= 0) {
        const r = Math.random();
        if (e.phase === 0) {
          if (r < 0.45) { e.state = 'fans'; e.timer = 1.5; e.shotTimer = 0; }
          else if (r < 0.75) { e.state = 'lungeWind'; e.timer = 0.7; e.wanderA = Math.atan2(dy, dx); }
          else { e.state = 'summon'; e.timer = 0.5; }
        } else if (e.phase === 1) {
          if (r < 0.35) { e.state = 'meteors'; e.timer = 0.6; }
          else if (r < 0.65) { e.state = 'rings'; e.timer = 1.6; e.shotTimer = 0; }
          else { e.state = 'lungeWind'; e.timer = 0.6; e.wanderA = Math.atan2(dy, dx); }
        } else {
          if (r < 0.35) { e.state = 'beams'; e.timer = 5; addBeams(e, 3, 0.9, 380, 4, 0.9); }
          else if (r < 0.65) { e.state = 'spiral'; e.timer = 2.5; e.shotTimer = 0; }
          else { e.state = 'meteors'; e.timer = 0.4; }
        }
      }
      return { tx: mv.tx, ty: mv.ty, speed: e.speed * (e.phase >= 1 ? 1.2 : 1) };
    }
    case 'fans':
      e.shotTimer -= dt;
      if (e.shotTimer <= 0) { e.shotTimer = 0.5; fan(sc, e, Math.atan2(dy, dx), 5, 0.8, 200); }
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.8; }
      return { tx: 0, ty: 0, speed: 0 };
    case 'summon':
      if (e.timer <= 0) { summon(sc, e, ['hound', 'hound', 'flame_wyrm']); e.state = 'stalk'; e.timer = 2.5; }
      return { tx: 0, ty: 0, speed: 0 };
    case 'lungeWind':
      e.sprite.x = e.x + Math.sin(e.timer * 90) * 2;
      if (e.timer <= 0) { e.state = 'lunge'; e.timer = 0.6; }
      return { tx: 0, ty: 0, speed: 0 };
    case 'lunge':
      if (Math.random() < 0.6) sc.env.addFire(e.x, e.y, 22, 10, 3);
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.6; radial(sc, e, 14, 150); }
      return { tx: Math.cos(e.wanderA), ty: Math.sin(e.wanderA), speed: e.speed * 7 };
    case 'meteors':
      if (e.timer <= 0) {
        for (let i = 0; i < (e.phase >= 2 ? 8 : 6); i++) { const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 200; sc.env.spawnHazardAt('meteor', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d); }
        e.state = 'stalk'; e.timer = 2.2;
      }
      return { tx: 0, ty: 0, speed: 0 };
    case 'rings':
      e.shotTimer -= dt;
      if (e.shotTimer <= 0) { e.shotTimer = 0.5; radial(sc, e, 24, 140, Math.random(), true); }
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.6; }
      return { tx: mv.tx, ty: mv.ty, speed: e.speed * 0.3 };
    case 'spiral':
      e.shotTimer -= dt;
      if (e.shotTimer <= 0) { e.shotTimer = 0.07; const a = sc.run.time * 5; for (let k = 0; k < 4; k++) shoot(sc, e, a + (k / 4) * Math.PI * 2, 160); }
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.4; }
      return { tx: mv.tx, ty: mv.ty, speed: e.speed * 0.4 };
    case 'beams':
      if (e.timer <= 0) { e.state = 'stalk'; e.timer = 1.2; }
      return { tx: mv.tx, ty: mv.ty, speed: e.speed * 0.35 };
  }
  e.state = 'stalk';
  return mv;
}

// ─────────────────────────────── BIOME GUARDIANS ───────────────────────────────
/** Shared pattern: stalk, pick one of the guardian's attacks (never the same twice), telegraph, strike. Enrages at half health. */
function guardian(sc: GameScene, e: Enemy, dt: number, dx: number, dy: number, mv: Move): Move {
  const G = e.def.guardian!;
  updateBeams(sc, e, dt, HOSTILE);
  phaseCheck(sc, e, [0.5], () => {
    sc.fx.ring(e.x, e.y, 20, 200, G.color, 0.7); sc.fx.shake(300, 0.01);
    sc.hud?.toast(L`${e.def.name.toUpperCase()} IS ENRAGED`, '#ffb08a', 1);
    e.speed *= 1.2;
  });
  const enraged = e.phase >= 1;
  // deeper guardians throw more at you
  const tier = e.def.hp < 500 ? 0 : e.def.hp < 900 ? 1 : 2;
  const more = (n: number) => Math.round(n * [0.7, 0.85, 1][tier]);
  e.sprite.setTint(G.tint);
  e.sprite.rotation = Math.sin(sc.run.time * 2) * 0.06;
  const wind = (s: string, t: number) => { e.state = s; e.timer = t; };
  switch (e.state) {
    case 'idle': case 'stalk': {
      e.state = 'stalk';
      if (e.timer <= 0) {
        // rotate through the whole pattern (heal only when hurt), with the odd swap so it isn't clockwork
        let pick = G.attacks[e.eaten++ % G.attacks.length];
        if (pick === 'heal' && e.hp > e.maxHp * 0.8) pick = G.attacks[e.eaten++ % G.attacks.length];
        if (Math.random() < 0.25) { const alt = G.attacks[(e.eaten + 1) % G.attacks.length]; if (alt !== 'heal') pick = alt; }
        e.tag = pick;
        if (pick === 'lunge') { wind('lungeWind', 0.7); e.wanderA = Math.atan2(dy, dx); }
        else wind(pick + 'Wind', pick === 'beams' ? 0.4 : 0.6);
      }
      return mv;
    }
    case 'lungeWind':
      e.sprite.x = e.x + Math.sin(e.timer * 90) * 2;
      if (Math.floor(e.timer * 10) % 2 === 0) e.flash = 0.03;
      if (e.timer <= 0) wind('lunge', 0.6);
      return { tx: 0, ty: 0, speed: 0 };
    case 'lunge':
      if (G.attacks.includes('fire') && Math.random() < 0.5) sc.env.addFire(e.x, e.y, 20, 9, 2.5);
      if (e.timer <= 0) {
        if (enraged) radial(sc, e, more(10), 140);
        wind('stalk', enraged ? 1.4 : 2.2);
      }
      return { tx: Math.cos(e.wanderA), ty: Math.sin(e.wanderA), speed: e.speed * 6 };
    case 'radialWind':
      e.sprite.setScale(e.baseScale * (1 + (0.6 - Math.max(0, e.timer)) * 0.2));
      if (e.timer <= 0) {
        e.sprite.setScale(e.baseScale);
        radial(sc, e, more(enraged ? 18 : 12), 140);
        if (enraged && tier > 0) sc.time.delayedCall(350, () => { if (e.active) radial(sc, e, more(12), 110); });
        sc.fx.ring(e.x, e.y, 20, 100, G.color, 0.3);
        wind('stalk', enraged ? 1.6 : 2.4);
      }
      return { tx: 0, ty: 0, speed: 0 };
    case 'fanWind':
      if (e.timer <= 0) {
        const a = Math.atan2(dy, dx);
        fan(sc, e, a, more(enraged ? 7 : 5), 0.9, 190);
        sc.time.delayedCall(300, () => { if (e.active) fan(sc, e, Math.atan2(sc.player.y - e.y, sc.player.x - e.x), enraged ? 6 : 4, 0.7, 210); });
        wind('stalk', enraged ? 1.5 : 2.2);
      }
      return { tx: 0, ty: 0, speed: 0 };
    case 'spiralWind':
      if (e.timer <= 0) { wind('spiral', 2.2); e.wanderA = Math.random() * Math.PI; }
      return { tx: 0, ty: 0, speed: 0 };
    case 'spiral':
      e.shotTimer -= dt;
      if (e.shotTimer <= 0) {
        e.shotTimer = enraged ? 0.09 : 0.13; e.wanderA += 0.45;
        shoot(sc, e, e.wanderA, 130); shoot(sc, e, e.wanderA + Math.PI, 130);
      }
      if (e.timer <= 0) wind('stalk', 2);
      return { tx: 0, ty: 0, speed: 0 };
    case 'beamsWind':
      addBeams(e, enraged ? 3 : 2, 0.55 * (Math.random() < 0.5 ? 1 : -1), 260, 3.2, 1.1);
      wind('beams', 4.4);
      return { tx: 0, ty: 0, speed: 0 };
    case 'beams':
      if (e.timer <= 0) wind('stalk', 1.6);
      return { tx: 0, ty: 0, speed: 0 };
    case 'summonWind':
      if (e.timer <= 0) {
        const alive = sc.enemies.active.filter((o) => o.tag === 'minion').length;
        if (alive < 4 + tier * 3) {
          G.summons.forEach((id, i) => {
            const a = (i / G.summons.length) * Math.PI * 2;
            const m = sc.enemies.spawn(ENEMY_MAP[id], e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60, sc.director.hpMult * 0.8, sc.director.dmgMult, false, { tag: 'minion' });
            if (m) sc.fx.burst(m.x, m.y, G.color, 8);
          });
        }
        wind('stalk', 2.2);
      }
      return { tx: 0, ty: 0, speed: 0 };
    case 'healWind':
      if (Math.random() < dt * 20) sc.fx.sprite('soft', e.x + (Math.random() - 0.5) * e.r * 2, e.y + e.r, { life: 0.6, s0: 0.3, s1: 0.05, tint: 0x7affa0, alpha: 0.8, vy: -60 });
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.035 * dt);
      if (e.timer <= -1.4) wind('stalk', 1.8);
      return { tx: 0, ty: 0, speed: 0 };
    case 'fireWind':
      if (e.timer <= 0) {
        const p = sc.player;
        for (let i = 0; i < (enraged ? 7 : 5); i++) {
          const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 110;
          sc.env.spawnHazardAt(G.attacks.includes('spiral') ? 'geyser' : 'ember', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
        }
        sc.fx.ring(e.x, e.y, 20, 90, 0xff5a3a, 0.3);
        wind('stalk', 2);
      }
      return { tx: 0, ty: 0, speed: 0 };
  }
  e.state = 'stalk';
  return mv;
}
