import Phaser from 'phaser';
import { biomeAt, type BiomeDef, type HazardKind } from '../data/biomes';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { TS, WORLD } from '../config';
import type { PoolZone } from '../world/WorldBuilder';
import { Sfx } from '../core/Audio';

/**
 * ENVIRONMENT
 *  - Divine/Infernal cycle (day/night) with real effects on creatures
 *  - Ambient heat (Hell) / radiance (Heaven) that hurts creatures of the opposite affinity
 *  - Pools: blood (slow + drain, heals demons), lava (burns), thin clouds (slow)
 *  - Telegraphed hazards spawned around the player, specific to each biome
 */
export const CYCLE = 100;       // seconds per full day+night
const DAY = 45, DUSK = 5, NIGHT = 45;

interface Hazard {
  kind: HazardKind;
  x: number;
  y: number;
  r: number;
  warn: number;        // seconds until it triggers
  life: number;        // lingering time after trigger
  dmg: number;
  dir: number;         // gust direction
  triggered: boolean;
  marker: Phaser.GameObjects.Image;
  extra?: Phaser.GameObjects.Image;
}

interface Fire { x: number; y: number; r: number; life: number; dps: number; img: Phaser.GameObjects.Image; }

export class Environment {
  private sc: GameScene;
  time = 0;
  /** 0 = full day, 1 = full night */
  night = 0;
  phase: 'day' | 'night' = 'day';
  biome!: BiomeDef;
  /** the Archfiend's true form forces darkness */
  forceNight = false;
  /** current ambient warning for the HUD */
  warning: { label: string; dps: number } | null = null;
  /** how your affinity relates to the realm you stand in */
  attunement: 'balanced' | 'home' | 'foreign' = 'balanced';
  private hazards: Hazard[] = [];
  private fires: Fire[] = [];
  private hazardT = 4;
  private sunT = 6;
  private nearPools: PoolZone[] = [];
  private poolScanT = 0;
  private tmp: Enemy[] = [];
  private gustT = 0;
  private gustX = 0;
  private gustY = 0;

  constructor(sc: GameScene) { this.sc = sc; }

  /** multiplier applied to creature speed and damage by the cycle */
  creatureMult(e: Enemy): { speed: number; dmg: number } {
    const n = this.night;
    if (e.def.realm === 'hell') return { speed: 1 + 0.15 * n - 0.08 * (1 - n), dmg: 1 + 0.25 * n };
    if (e.def.realm === 'heaven') return { speed: 1 - 0.1 * n, dmg: 1 };
    return { speed: 1, dmg: 1 };
  }

  heatResist() { return Math.min(0.9, affinityResist(this.sc.evo.hell) + (this.sc.evo.level('inferno_form') ? 0.5 : 0)); }
  radianceResist() { return Math.min(0.9, affinityResist(this.sc.evo.heaven) + (this.sc.evo.level('ascension') ? 0.5 : 0)); }

  /** Fire on the ground that hurts the player (from magma brutes, geysers, embers). */
  addFire(x: number, y: number, r: number, dps: number, life: number) {
    if (this.fires.length > 60) return;
    const img = this.sc.add.image(x, y, 'soft').setScale((r * 1.3) / 32).setTint(0xff4a10).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.8).setDepth(-60);
    this.fires.push({ x, y, r, life, dps, img });
  }

  /** Spawn a telegraphed hazard at a specific spot (used by bosses). */
  spawnHazardAt(kind: HazardKind, x: number, y: number) { this.spawnHazard(kind, x, y); }

  private spawnHazard(kind: HazardKind, atX?: number, atY?: number) {
    const sc = this.sc, p = sc.player;
    const a = Math.random() * Math.PI * 2;
    const d = kind === 'gust' ? 0 : Phaser.Math.Between(40, 210);
    // aim some hazards where you're heading
    const lead = kind === 'pollen' ? 0 : 0.6;
    const x = atX ?? Phaser.Math.Clamp(p.x + Math.cos(a) * d + p.vx * lead, 30, WORLD.W - 30);
    const y = atY ?? Phaser.Math.Clamp(p.y + Math.sin(a) * d + p.vy * lead, 30, WORLD.H - 30);
    const b = this.biome;
    const k = b.dmg;
    const spec: Record<HazardKind, { r: number; warn: number; life: number; dmg: number; tint: number; tex: string }> = {
      pollen: { r: 55, warn: 0.8, life: 4, dmg: 0, tint: 0xffe27a, tex: 'ring' },
      sigil: { r: 55, warn: 1.3, life: 0.3, dmg: 18 * k, tint: 0xffe9a0, tex: 'hz_sigil' },
      lightning: { r: 34, warn: 0.9, life: 0.2, dmg: 22 * k, tint: 0xbfe8ff, tex: 'ring' },
      spike: { r: 30, warn: 0.8, life: 1.5, dmg: 24 * k, tint: 0xbfe0ff, tex: 'ring' },
      geyser: { r: 32, warn: 1.0, life: 0.4, dmg: 16 * k, tint: 0xff6a1a, tex: 'ring' },
      ember: { r: 22, warn: 0.7, life: 0.2, dmg: 10 * k, tint: 0xff8a3a, tex: 'ring' },
      meteor: { r: 60, warn: 1.6, life: 0.3, dmg: 34 * k, tint: 0xff3a1a, tex: 'ring' },
      gust: { r: 0, warn: 0.6, life: 1.4, dmg: 0, tint: 0xdff4ff, tex: 'ring' },
    };
    const s = spec[kind];
    const marker = sc.add.image(x, y, s.tex).setTint(s.tint).setDepth(-55).setAlpha(0.2).setScale(s.r / 64);
    if (kind === 'sigil') marker.setBlendMode(Phaser.BlendModes.ADD);
    const hz: Hazard = { kind, x, y, r: s.r, warn: s.warn, life: s.life, dmg: s.dmg, dir: Math.random() * Math.PI * 2, triggered: false, marker };
    if (kind === 'meteor') hz.extra = sc.add.image(x - 160, y - 320, 'hz_meteor').setScale(1.4 / TS * 3).setDepth(9000);
    if (kind === 'gust') { marker.setVisible(false); sc.hud?.toast('A gale rises!', '#dff4ff'); }
    this.hazards.push(hz);
  }

  private trigger(h: Hazard) {
    const sc = this.sc, p = sc.player;
    h.triggered = true;
    const hitPlayer = Math.hypot(p.x - h.x, p.y - h.y) < h.r + p.radius * 0.6;
    const hurtEnemies = (filter?: (e: Enemy) => boolean, mult = 1) => {
      for (const e of sc.enemies.inRadius(h.x, h.y, h.r, this.tmp).slice()) {
        if (filter && !filter(e)) continue;
        sc.combat.damageEnemy(e, h.dmg * mult, { raw: true, crit: false, source: 'hook', color: 0xffd0a0 });
      }
    };
    switch (h.kind) {
      case 'pollen':
        h.marker.setTexture('soft').setScale(h.r / 28).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
        break;
      case 'sigil':
        sc.fx.glow(h.x, h.y, h.r, 0xfff0a0, 0.4); sc.fx.ring(h.x, h.y, 10, h.r, 0xffffff, 0.3);
        if (hitPlayer) sc.combat.hurtPlayer(h.dmg, h.x, h.y, '~' + h.kind);
        hurtEnemies((e) => e.def.realm !== 'heaven', 3);
        break;
      case 'lightning':
        sc.fx.lightning(h.x + 30, h.y - 300, h.x, h.y, 0xeaf6ff, 5); sc.fx.glow(h.x, h.y, h.r, 0xbfe8ff, 0.3); Sfx.zap();
        if (hitPlayer) sc.combat.hurtPlayer(h.dmg, h.x, h.y, '~' + h.kind);
        hurtEnemies(undefined, 2);
        break;
      case 'spike':
        for (let i = 0; i < 5; i++) sc.fx.sprite('hz_spike', h.x + (Math.random() - 0.5) * h.r, h.y + (Math.random() - 0.5) * h.r * 0.6, { life: 1.2, s0: 0.25, s1: 0.32, normal: true, depth: h.y });
        if (hitPlayer) sc.combat.hurtPlayer(h.dmg, h.x, h.y, '~' + h.kind);
        hurtEnemies(undefined, 2);
        break;
      case 'geyser':
        sc.fx.sprite('pt_flame', h.x, h.y, { life: 0.5, s0: 0.5, s1: 1.4, normal: true, depth: h.y + 2 });
        sc.fx.burst(h.x, h.y, 0xff7a2a, 12);
        if (hitPlayer) sc.combat.hurtPlayer(h.dmg, h.x, h.y, '~' + h.kind);
        hurtEnemies((e) => e.def.realm !== 'hell', 2);
        this.addFire(h.x, h.y, h.r * 0.8, 6, 2.5);
        break;
      case 'ember':
        sc.fx.burst(h.x, h.y, 0xff8a3a, 8);
        if (hitPlayer) sc.combat.hurtPlayer(h.dmg, h.x, h.y, '~' + h.kind);
        this.addFire(h.x, h.y, h.r, 5, 1.8);
        break;
      case 'meteor':
        h.extra?.destroy();
        sc.fx.glow(h.x, h.y, h.r * 1.3, 0xff5a1a, 0.6, 1); sc.fx.ring(h.x, h.y, 10, h.r * 1.4, 0xff8a3a, 0.4); sc.fx.shake(250, 0.012);
        sc.fx.burst(h.x, h.y, 0xff7a2a, 30, true);
        if (hitPlayer) sc.combat.hurtPlayer(h.dmg, h.x, h.y, '~' + h.kind);
        hurtEnemies(undefined, 3);
        // eruptions reshape the ground: a lava pool remains
        sc.world.addPool('lava', h.x, h.y, 40 + Math.random() * 20, 20);
        break;
      case 'gust': {
        this.gustT = h.life;
        this.gustX = Math.cos(h.dir) * 230; this.gustY = Math.sin(h.dir) * 230;
        break;
      }
    }
  }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    this.time += dt;
    // ── cycle ──
    const t = this.time % CYCLE;
    this.night = t < DAY ? 0 : t < DAY + DUSK ? (t - DAY) / DUSK : t < DAY + DUSK + NIGHT ? 1 : 1 - (t - DAY - DUSK - NIGHT) / DUSK;
    if (this.forceNight) this.night = Math.min(1, this.night + 1);
    const phase = this.night >= 0.5 ? 'night' : 'day';
    if (phase !== this.phase) {
      this.phase = phase;
      sc.hud?.toast(phase === 'night' ? 'Infernal Hours: darkness empowers demons' : 'Divine Hours: sunlight blesses the holy', phase === 'night' ? '#ff8a6a' : '#ffe9a0', 1);
    }
    // divine sunlight heals heavenly creatures
    if (this.night < 0.3) {
      this.sunT -= dt;
      if (this.sunT <= 0) {
        this.sunT = 6;
        for (const e of sc.enemies.inRadius(p.x, p.y, 420, this.tmp)) {
          if (e.def.realm !== 'heaven' || e.hp >= e.maxHp) continue;
          e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.15);
          sc.fx.sprite('beam', e.x, e.y - 40, { life: 0.5, s0: 1.2, s1: 1.2, sx: 0.6, rot: Math.PI / 2, tint: 0xfff0a0, alpha: 0.6 });
        }
        if (sc.evo.heaven > sc.evo.hell) sc.player.heal(sc.player.stats.maxHp * 0.03);
      }
    }

    // ── biome ambient ──
    this.biome = biomeAt(p.x, p.y);
    const amb = this.biome.ambient;
    this.warning = null;
    if (amb && p.alive) {
      const resist = amb.kind === 'heat' ? this.heatResist() : this.radianceResist();
      const dps = amb.dps * (1 - resist) * sc.descent.ambient;
      if (dps > 0.05) {
        this.warning = { label: amb.label, dps };
        p.hp -= dps * dt;
        sc.run.damageTaken += dps * dt;
        if (p.hp <= 0) { p.hp = 1; sc.combat.hurtPlayer(999, p.x, p.y + 1, '~' + amb.kind); }
      }
    }

    // ── realm attunement: a clear lean toward one realm is rewarded there and punished in the other ──
    const lean = sc.evo.heaven - sc.evo.hell;
    this.attunement = Math.abs(lean) < 2 ? 'balanced' : (lean > 0 ? 'heaven' : 'hell') === this.biome.realm ? 'home' : 'foreign';
    p.realmDmg = this.attunement === 'home' ? 1.12 : 1;
    p.realmSpeed = this.attunement === 'home' ? 1.08 : 1;
    p.realmTaken = this.attunement === 'foreign' ? 1.15 : 1;

    // ── pools ──
    this.poolScanT -= dt;
    if (this.poolScanT <= 0) {
      this.poolScanT = 0.5;
      this.nearPools = sc.world.pools.filter((q) => Math.abs(q.x - p.x) < 700 && Math.abs(q.y - p.y) < 900);
    }
    p.envSlow = 1;
    for (let i = sc.world.pools.length - 1; i >= 0; i--) {
      const q = sc.world.pools[i];
      if (q.life !== Infinity) {
        q.life -= dt;
        if (q.life < 3) q.img.setAlpha(Math.max(0, q.life / 3) * 0.95);
        if (q.life <= 0) { sc.world.removePool(q); this.nearPools = this.nearPools.filter((n) => n !== q); }
      }
    }
    // the lava of the Volcanic Depths drifts and swells, so safe ground keeps changing
    for (const q of this.nearPools) {
      if (q.kind !== 'lava' || q.life !== Infinity || q.x0 === undefined) continue;
      q.x = q.x0 + Math.sin(this.time * 0.08 + q.ph!) * 70;
      q.r = q.r0! * (1 + 0.3 * Math.sin(this.time * 0.22 + q.ph! * 2));
      q.img.setPosition(q.x, q.y).setDisplaySize(q.r * 2.2, q.r * 1.7);
      q.glow?.setPosition(q.x, q.y).setDisplaySize(q.r * 3, q.r * 2.4);
    }
    const infernal = sc.evo.hell - sc.evo.heaven >= 2;
    for (const q of this.nearPools) {
      const inside = (x: number, y: number) => ((x - q.x) / (q.r * 1.05)) ** 2 + ((y - q.y) / (q.r * 0.8)) ** 2 < 1;
      if (p.alive && inside(p.x, p.y) && !(p.dashing && p.burrowDash)) {
        if (q.kind === 'blood') {
          sc.features.hintOnce('blood');
          // the marsh feeds those who belong to Hell and drains everyone else
          if (infernal) { p.envSlow = Math.min(p.envSlow, 0.85); p.heal(p.stats.maxHp * 0.025 * dt); }
          else { p.envSlow = Math.min(p.envSlow, 0.6); p.hp -= 4 * dt * (1 - this.heatResist() * 0.5); }
        }
        else if (q.kind === 'cloudhole') p.envSlow = Math.min(p.envSlow, 0.65);
        else if (q.kind === 'lava') {
          sc.features.hintOnce('lava'); if (p.invuln <= 0) { p.hp -= 14 * dt * (1 - this.heatResist()); sc.run.damageTaken += 14 * dt; } if (Math.random() < 0.2) sc.fx.burst(p.x, p.y + 6, 0xff6a1a, 2); }
        if (p.hp <= 0) { p.hp = 1; sc.combat.hurtPlayer(999, p.x, p.y + 1, '~' + q.kind); }
      }
      for (const e of sc.enemies.inRadius(q.x, q.y, q.r, this.tmp)) {
        if (!inside(e.x, e.y)) continue;
        if (q.kind === 'blood' && e.def.realm === 'hell') e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.03 * dt);
        if (q.kind === 'lava' && e.def.realm !== 'hell' && (e.hitCd.lava || 0) <= 0) { e.hitCd.lava = 0.5; sc.combat.damageEnemy(e, 10, { raw: true, crit: false, source: 'hook', color: 0xff8a3a }); }
        if (q.kind !== 'lava') e.slow = Math.max(e.slow, 0.2);
      }
    }

    // ── ground fire (hurts the player) ──
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i];
      f.life -= dt;
      if (f.life <= 0) { f.img.destroy(); this.fires.splice(i, 1); continue; }
      f.img.setAlpha(Math.min(0.85, f.life) * (0.8 + Math.sin(this.time * 20 + f.x) * 0.15));
      if (p.alive && Math.hypot(p.x - f.x, p.y - f.y) < f.r + p.radius * 0.5 && p.invuln <= 0) {
        p.hp -= f.dps * dt * (1 - this.heatResist() * 0.6);
        if (p.hp <= 0) { p.hp = 1; sc.combat.hurtPlayer(999, f.x, f.y, '~fire'); }
      }
    }

    // ── hazards ──
    if (!sc.run.bossSpawned || sc.run.bossDefeated) {
      this.hazardT -= dt;
      if (this.hazardT <= 0 && this.biome.hazards.length) {
        this.hazardT = this.biome.hazardRate * sc.descent.hazardRate * Phaser.Math.FloatBetween(0.6, 1.4) * (this.biome.depth === 0 && sc.run.time < 60 ? 2 : 1) * (sc.enemies.boss ? 1.8 : 1);
        this.spawnHazard(Phaser.Utils.Array.GetRandom(this.biome.hazards));
      }
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (!h.triggered) {
        h.warn -= dt;
        const k = Math.max(0, 1 - h.warn);
        h.marker.setAlpha(0.25 + 0.55 * k + Math.sin(this.time * 20) * 0.1);
        if (h.kind === 'sigil') h.marker.rotation += dt * 2;
        if (h.extra) { h.extra.x = Phaser.Math.Linear(h.x - 160, h.x, 1 - h.warn / 1.6); h.extra.y = Phaser.Math.Linear(h.y - 320, h.y, 1 - h.warn / 1.6); }
        if (h.warn <= 0) this.trigger(h);
        continue;
      }
      h.life -= dt;
      if (h.kind === 'pollen') {
        if (Math.hypot(p.x - h.x, p.y - h.y) < h.r) p.envSlow = Math.min(p.envSlow, 0.6);
        for (const e of sc.enemies.inRadius(h.x, h.y, h.r, this.tmp)) e.slow = Math.max(e.slow, 0.3);
        h.marker.setAlpha(Math.min(0.45, h.life * 0.3));
      } else h.marker.setAlpha(Math.max(0, h.life));
      if (h.life <= 0) { h.marker.destroy(); h.extra?.destroy(); this.hazards.splice(i, 1); }
    }
    // gusts push everything
    if (this.gustT > 0) {
      this.gustT -= dt;
      p.vx += this.gustX * dt * 4; p.vy += this.gustY * dt * 4;
      for (const e of sc.enemies.inRadius(p.x, p.y, 400, this.tmp)) if (e.def.behaviour !== 'boss') { e.kx += this.gustX * dt * 5; e.ky += this.gustY * dt * 5; }
      if (Math.random() < 0.8) {
        const sx = p.x + (Math.random() - 0.5) * 400, sy = p.y + (Math.random() - 0.5) * 600;
        sc.fx.sprite('beam', sx, sy, { life: 0.4, s0: 0.15, s1: 0.15, sx: 4, rot: Math.atan2(this.gustY, this.gustX), tint: 0xffffff, alpha: 0.5, vx: this.gustX * 2, vy: this.gustY * 2 });
      }
    }
  }
}

/**
 * Resistance from Heaven (radiance) or Hell (heat) affinity, with diminishing returns:
 * 3 points ≈ 16%, 6 ≈ 26%, 10 = 35%, 20 ≈ 47%, never above 70% from affinity alone.
 */
export const affinityResist = (points: number) => (0.7 * Math.max(0, points)) / (Math.max(0, points) + 10);
