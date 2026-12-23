import { L } from '../core/i18n';
import Phaser from 'phaser';
import { WORLD } from '../config';
import { BOUNDS } from '../world/Bounds';
import { ENEMY_MAP, type EnemyDef } from '../data/enemies';
import { biomeAt, type BiomeDef } from '../data/biomes';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';
import { Haptics } from '../core/Haptics';

/**
 * Run director: pacing. Population, biome spawn tables, packs, alphas, evolved variants, swarm waves,
 * elites and the boss. Creatures are scaled by run time and by the depth of the biome they spawn in.
 */
export class Director {
  private sc: GameScene;
  private spawnTimer = 0;
  /** swarms and elites recur for as long as the run lasts; bosses come only from lairs (Progress) */
  private nextWave = 70;
  private nextElite = 120;
  private eliteGap = 120;
  hpMult = 1;
  dmgMult = 1;

  constructor(sc: GameScene) {
    this.sc = sc;
    if (sc.descent.eliteRate > 1) { this.eliteGap = 60; this.nextElite = 60; }
  }

  get targetCount() {
    const t = this.sc.run.time;
    const base = Math.min(125, 12 + t * 0.22) * this.sc.descent.population;
    return this.sc.run.bossSpawned ? base * 0.3 : this.sc.enemies.boss ? base * 0.3 : base;
  }

  private viewRadius() {
    const cam = this.sc.cameras.main;
    return Math.hypot(cam.width / cam.zoom, cam.height / cam.zoom) / 2;
  }

  private spawnPoint(extra = 40): { x: number; y: number } {
    const p = this.sc.player;
    const R = this.viewRadius() + extra;
    for (let k = 0; k < 8; k++) {
      const a = Math.random() * Math.PI * 2;
      const x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R;
      if (x > 30 && y > BOUNDS.top && x < WORLD.W - 30 && y < BOUNDS.bottom) return { x, y };
    }
    const a = Math.random() * Math.PI * 2;
    return { x: Phaser.Math.Clamp(p.x + Math.cos(a) * R, 30, WORLD.W - 30), y: Phaser.Math.Clamp(p.y + Math.sin(a) * R, BOUNDS.top, BOUNDS.bottom) };
  }

  private pick(b: BiomeDef, t: number, filter?: (d: EnemyDef) => boolean): EnemyDef {
    const opts = Object.entries(b.enemies).map(([id, w]) => [ENEMY_MAP[id], w(t)] as const).filter(([d, w]) => w > 0 && (!filter || filter(d)));
    if (!opts.length) return ENEMY_MAP[b.realm === 'heaven' ? 'mite' : 'imp'];
    const total = opts.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [d, w] of opts) { r -= w; if (r <= 0) return d; }
    return opts[0][0];
  }

  /** Spawn a creature (and its pack) appropriate to the biome at (x, y). */
  spawnIn(x: number, y: number, filter?: (d: EnemyDef) => boolean, elite = false): Enemy | null {
    const sc = this.sc;
    const t = sc.run.time;
    const b = biomeAt(x, y);
    const def = this.pick(b, t, filter);
    // limit befriendable strays
    if (def.behaviour === 'charmable' && sc.enemies.countOf(def.id) >= 1) return null;
    const hp = this.hpMult * b.hp, dmg = this.dmgMult * b.dmg;
    const variant = t > this.sc.descent.variantTime && def.behaviour !== 'charmable' && def.behaviour !== 'grazer' && Math.random() < Math.min(0.45, (t - this.sc.descent.variantTime) / 400) ? 1 : 0;
    const alpha = !elite && t > 90 && def.group && def.behaviour !== 'grazer' && Math.random() < 0.04;
    const lead = sc.enemies.spawn(def, x, y, hp, dmg, elite, { alpha, variant, rich: b.riches });
    if (!lead) return null;
    if (def.group && !elite) {
      const n = Phaser.Math.Between(def.group[0], def.group[1]) - 1 + (alpha ? 3 : 0);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, d = Phaser.Math.Between(16, 40);
        sc.enemies.spawn(def, x + Math.cos(a) * d, y + Math.sin(a) * d, hp, dmg, false, { variant, rich: b.riches * 0.5 });
      }
    }
    if (alpha) sc.hud?.toast(L`An alpha ${def.name} leads a pack`, '#ffd27a');
    return lead;
  }

  /** Spawn specific creatures (POI guardians, trials). */
  spawnSpecific(id: string, x: number, y: number, elite: boolean, tag = '') {
    const b = biomeAt(x, y);
    return this.sc.enemies.spawn(ENEMY_MAP[id], x, y, this.hpMult * b.hp, this.dmgMult * b.dmg, elite, { rich: b.riches * 1.5, tag });
  }

  seed() {
    const p = this.sc.player;
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2, d = Phaser.Math.Between(140, 320);
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const def = y < WORLD.RIFT_Y ? ENEMY_MAP.wisp : ENEMY_MAP.grub;
      this.sc.enemies.spawn(def, x, y, 1, 1, false, {});
    }
    // a befriendable stray near the start in each realm, to teach charming early
    this.sc.enemies.spawn(ENEMY_MAP.lost_cherub, p.x + 160, p.y - 220, 1, 1, false, {});
    this.sc.enemies.spawn(ENEMY_MAP.hellpup, p.x - 160, p.y + 220, 1, 1, false, {});
  }

  update(dt: number) {
    const sc = this.sc;
    const t = sc.run.time;
    this.hpMult = (1 + t / 150 + (t / 600) ** 2) * sc.descent.hp;
    this.dmgMult = (1 + t / 360) * sc.descent.dmg;

    this.spawnTimer -= dt;
    const interval = Math.max(0.1, 0.45 - t * 0.0008);
    let guard = 0;
    while (this.spawnTimer <= 0 && guard++ < 4) {
      this.spawnTimer += interval;
      if (sc.enemies.count < this.targetCount) { const pt = this.spawnPoint(); this.spawnIn(pt.x, pt.y); }
    }

    if (t >= this.nextWave && !sc.enemies.boss) { this.nextWave = t + 80; this.swarm(); }
    if (t >= this.nextElite) {
      this.nextElite = t + this.eliteGap;
      const pt = this.spawnPoint();
      const e = this.spawnIn(pt.x, pt.y, (d) => d.behaviour !== 'grazer' && d.behaviour !== 'charmable' && d.behaviour !== 'scavenger', true);
      if (e) sc.hud?.toast(L`An elite ${e.def.name} hunts you`, '#ffd27a');
    }
  }

  swarm() {
    const sc = this.sc;
    const p = sc.player;
    const b = biomeAt(p.x, p.y);
    const swarmers = Object.keys(b.enemies).map((id) => ENEMY_MAP[id]).filter((d) => d.behaviour === 'swarm' || d.behaviour === 'chaser');
    const def = swarmers[0] ?? ENEMY_MAP[b.realm === 'heaven' ? 'mite' : 'imp'];
    const n = 12 + Math.floor(sc.run.time / 40);
    const R = this.viewRadius() * 0.85;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      sc.enemies.spawn(def, Phaser.Math.Clamp(p.x + Math.cos(a) * R, 30, WORLD.W - 30), Phaser.Math.Clamp(p.y + Math.sin(a) * R, BOUNDS.top, BOUNDS.bottom), this.hpMult * b.hp, this.dmgMult * b.dmg, false, { rich: b.riches });
    }
    sc.hud?.toast(L`A swarm of ${def.name}s!`, b.title);
  }

  spawnBoss(id: string, final: boolean, x?: number, y?: number) {
    const sc = this.sc;
    if (final) sc.run.bossSpawned = true;
    const def = ENEMY_MAP[id];
    const pt = x !== undefined && y !== undefined ? { x, y } : this.spawnPoint(-60);
    // bosses keep pace with the run like everything else (and never fall behind a strong level)
    const t = sc.run.time;
    const hp = Math.max(1 + t / 150 + (t / 600) ** 2, 1 + (sc.run.level - 1) * 0.03) * sc.descent.bossHp;
    sc.enemies.spawn(def, pt.x, pt.y, hp, (1 + t / 360) * sc.descent.dmg);
    sc.fx.shake(600, 0.01);
    sc.hud?.bossIntro(def.boss!.title, def.boss!.sub);
    Sfx.boss();
    Haptics.pulse([60, 40, 160]);
  }
}
