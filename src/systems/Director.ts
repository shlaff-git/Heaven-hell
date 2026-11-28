import Phaser from 'phaser';
import { RUN_LENGTH, WORLD } from '../config';
import { ENEMIES, ENEMY_MAP, type EnemyDef } from '../data/enemies';
import type { GameScene } from '../scenes/GameScene';
import { realmAt } from '../world/WorldBuilder';
import { Sfx } from '../core/Audio';

/**
 * Run director: controls pacing. Enemy population, spawn mix, scaling, swarm waves, elites and the boss.
 */
export class Director {
  private sc: GameScene;
  private spawnTimer = 0;
  private waveTimes = [70, 150, 230, 310, 390, 450];
  private eliteTimes = [120, 240, 360];
  private warned = false;
  hpMult = 1;
  dmgMult = 1;

  constructor(sc: GameScene) { this.sc = sc; }

  get targetCount() {
    const t = this.sc.run.time;
    const base = Math.min(125, 12 + t * 0.22);
    return this.sc.run.bossSpawned ? base * 0.3 : base;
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
      if (x > 30 && y > 30 && x < WORLD.W - 30 && y < WORLD.H - 30) return { x, y };
    }
    const a = Math.random() * Math.PI * 2;
    return { x: Phaser.Math.Clamp(p.x + Math.cos(a) * R, 30, WORLD.W - 30), y: Phaser.Math.Clamp(p.y + Math.sin(a) * R, 30, WORLD.H - 30) };
  }

  private pick(realm: 'heaven' | 'hell', t: number, filter?: (d: EnemyDef) => boolean): EnemyDef {
    const opts = ENEMIES.filter((e) => (e.realm === realm) && e.weight(t) > 0 && (!filter || filter(e)));
    const total = opts.reduce((s, e) => s + e.weight(t), 0);
    let r = Math.random() * total;
    for (const e of opts) { r -= e.weight(t); if (r <= 0) return e; }
    return opts[0];
  }

  spawnOne(filter?: (d: EnemyDef) => boolean, elite = false) {
    const t = this.sc.run.time;
    const pt = this.spawnPoint();
    const def = this.pick(realmAt(pt.y), t, filter);
    return this.sc.enemies.spawn(def, pt.x, pt.y, this.hpMult, this.dmgMult, elite);
  }

  seed() {
    for (let i = 0; i < 7; i++) {
      const p = this.sc.player;
      const a = Math.random() * Math.PI * 2, d = Phaser.Math.Between(120, 320);
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
      const def = realmAt(y) === 'heaven' ? ENEMY_MAP.wisp : ENEMY_MAP.grub;
      this.sc.enemies.spawn(def, x, y);
    }
  }

  update(dt: number) {
    const sc = this.sc;
    const t = sc.run.time;
    this.hpMult = 1 + t / 85 + (t / 280) ** 2;
    this.dmgMult = 1 + t / 270;

    this.spawnTimer -= dt;
    const interval = Math.max(0.1, 0.45 - t * 0.0008);
    let guard = 0;
    while (this.spawnTimer <= 0 && guard++ < 4) {
      this.spawnTimer += interval;
      if (sc.enemies.count < this.targetCount) this.spawnOne();
    }

    if (this.waveTimes.length && t >= this.waveTimes[0]) {
      this.waveTimes.shift();
      this.swarm();
    }
    if (this.eliteTimes.length && t >= this.eliteTimes[0]) {
      this.eliteTimes.shift();
      const e = this.spawnOne((d) => d.behaviour !== 'grazer', true);
      if (e) sc.hud?.toast(`An elite ${e.def.name} hunts you`, '#ffd27a');
    }
    if (!this.warned && t >= RUN_LENGTH - 30) {
      this.warned = true;
      sc.hud?.toast('The rift trembles... something approaches', '#c9a2ff');
    }
    if (!sc.run.bossSpawned && t >= RUN_LENGTH) this.spawnBoss();
  }

  swarm() {
    const sc = this.sc;
    const p = sc.player;
    const realm = realmAt(p.y);
    const def = realm === 'heaven' ? ENEMY_MAP.mite : ENEMY_MAP.imp;
    const n = 12 + Math.floor(sc.run.time / 40);
    const R = this.viewRadius() * 0.85;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      sc.enemies.spawn(def, Phaser.Math.Clamp(p.x + Math.cos(a) * R, 30, WORLD.W - 30), Phaser.Math.Clamp(p.y + Math.sin(a) * R, 30, WORLD.H - 30), this.hpMult, this.dmgMult);
    }
    sc.hud?.toast(realm === 'heaven' ? 'A glittering swarm descends!' : 'The imps are howling!', realm === 'heaven' ? '#ffe9a0' : '#ff8a6a');
  }

  spawnBoss() {
    const sc = this.sc;
    sc.run.bossSpawned = true;
    const pt = this.spawnPoint(-60);
    const bossHp = (2600 / 3200) * (1 + (sc.run.level - 1) * 0.03); // scales gently with how evolved you are
    sc.enemies.spawn(ENEMY_MAP.gatekeeper, pt.x, pt.y, bossHp, 1);
    sc.fx.shake(600, 0.01);
    sc.hud?.bossIntro('THE GATEKEEPER', 'Warden of the Rift');
    Sfx.boss();
  }
}
