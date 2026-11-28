import Phaser from 'phaser';
import { VIEW_WIDTH, WORLD } from '../config';
import { createInputState, type InputState, type Realm } from '../core/types';
import { SaveManager } from '../core/SaveManager';
import { Sfx } from '../core/Audio';
import { EVOLUTION_MAP } from '../data/evolutions';
import type { FoodDef } from '../data/foods';
import { Player } from '../entities/Player';
import { Combat } from '../systems/Combat';
import { Director } from '../systems/Director';
import { EnemyManager } from '../systems/EnemyManager';
import { EvolutionSystem, type Offer } from '../systems/EvolutionSystem';
import { FoodManager } from '../systems/FoodManager';
import { FX } from '../systems/FX';
import { ProjectileManager } from '../systems/ProjectileManager';
import { WeaponSystem } from '../systems/WeaponSystem';
import { buildWorld, BIOME_NAMES } from '../world/WorldBuilder';
import type { HUDScene } from './HUDScene';

export interface RunState {
  time: number;
  level: number;
  xp: number;
  xpNext: number;
  kills: number;
  eaten: number;
  combo: number;
  comboTimer: number;
  damageDealt: number;
  damageTaken: number;
  essence: number;
  bossSpawned: boolean;
  bossDefeated: boolean;
  discoveries: string[];
  ultsCast: number;
  rareEaten: number;
}

export interface RunSummary {
  victory: boolean;
  run: RunState;
  build: ReturnType<EvolutionSystem['buildInfo']>;
  order: string[];
  essenceEarned: number;
  newBestTime: boolean;
  newBestLevel: boolean;
}

/** XP needed to go from `level` to `level + 1`. */
export const xpFor = (level: number) => Math.round(14 + 9 * (level - 1) + 0.45 * (level - 1) ** 2);

export class GameScene extends Phaser.Scene {
  player!: Player;
  enemies!: EnemyManager;
  food!: FoodManager;
  projectiles!: ProjectileManager;
  combat!: Combat;
  fx!: FX;
  evo!: EvolutionSystem;
  weapons!: WeaponSystem;
  director!: Director;
  inputState: InputState = createInputState();
  run!: RunState;
  hud: HUDScene | null = null;
  private pendingLevels = 0;
  private levelUpOpen = false;
  private levelDelay = 0;
  private ended = false;
  private timeScaleK = 1;
  private realm: Realm | null = null;
  private onVis = () => { if (document.hidden) this.openPause(); };

  constructor() { super('Game'); }

  create() {
    this.pendingLevels = 0;
    this.levelUpOpen = false;
    this.levelDelay = 0;
    this.ended = false;
    this.timeScaleK = 1;
    this.realm = null;
    this.inputState = createInputState();
    this.run = {
      time: 0, level: 1, xp: 0, xpNext: xpFor(1), kills: 0, eaten: 0, combo: 0, comboTimer: 0, damageDealt: 0, damageTaken: 0,
      essence: 0, bossSpawned: false, bossDefeated: false, discoveries: [], ultsCast: 0, rareEaten: 0,
    };

    buildWorld(this);
    this.fx = new FX(this);
    this.evo = new EvolutionSystem();
    this.player = new Player(this, WORLD.W / 2, WORLD.RIFT_Y + 6);
    this.enemies = new EnemyManager(this);
    this.food = new FoodManager(this);
    this.projectiles = new ProjectileManager(this);
    this.combat = new Combat(this);
    this.weapons = new WeaponSystem(this);
    this.director = new Director(this);
    this.player.setStats(this.evo.computeStats());

    const cam = this.cameras.main;
    cam.setBounds(-60, -60, WORLD.W + 120, WORLD.H + 120);
    cam.startFollow(this.player.visual.root, true, 0.14, 0.14);
    cam.setBackgroundColor('#07050c');
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);

    this.food.seed();
    this.director.seed();

    this.scene.launch('HUD');
    document.addEventListener('visibilitychange', this.onVis);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.applyZoom, this);
      document.removeEventListener('visibilitychange', this.onVis);
      this.hud = null;
    });
    SaveManager.data.stats.runs++;
    SaveManager.save();
    (window as any).__HH_GAME = this;
  }

  private applyZoom() {
    const cam = this.cameras.main;
    cam.setZoom(this.scale.width / VIEW_WIDTH);
  }

  /** food and prey grow richer the longer you survive, keeping evolutions flowing late in a run */
  get richness() { return 1 + this.run.time / 200; }

  gainXp(amount: number) {
    if (!this.player.alive) return;
    this.run.xp += amount * this.player.stats.xpGain;
    while (this.run.xp >= this.run.xpNext) {
      this.run.xp -= this.run.xpNext;
      this.run.level++;
      this.run.xpNext = xpFor(this.run.level);
      this.pendingLevels++;
      if (this.pendingLevels === 1) this.levelDelay = 0.12;
    }
  }

  eat(def: FoodDef, x: number, y: number) {
    const r = this.run;
    r.eaten++;
    r.combo = r.comboTimer > 0 ? r.combo + 1 : 1;
    r.comboTimer = 1.4;
    const comboBonus = 1 + Math.min(0.5, (r.combo - 1) * 0.04);
    this.gainXp(def.xp * comboBonus * this.richness);
    if (def.heal) {
      const healed = this.player.heal(def.heal);
      if (healed >= 1) this.fx.text(x, y, `+${Math.round(healed)}`, '#7aff9a', 0.4);
    }
    this.player.visual.squash();
    this.fx.burst(x, y, def.color, def.rarity === 'common' ? 5 : 12);
    if (def.rarity !== 'common') {
      r.rareEaten++;
      Sfx.rareEat();
      this.fx.ring(x, y, 4, 30, def.color, 0.3);
    } else Sfx.eat(r.combo);
    if (r.combo >= 5 && r.combo % 5 === 0) this.fx.text(this.player.x, this.player.y - 26, `FEAST x${r.combo}`, '#ffe27a', 0.45);
  }

  /** Test hook: when set, level-ups are resolved instantly by this picker (used by the balance bot). */
  debugAutoPick: ((offers: Offer[]) => Offer) | null = null;

  private openLevelUp() {
    const offers = this.evo.rollOffers(this.run.level);
    if (this.debugAutoPick) { this.applyChoice(this.debugAutoPick(offers)); return; }
    this.levelUpOpen = true;
    this.hud?.controls?.reset();
    Sfx.levelUp();
    this.fx.ring(this.player.x, this.player.y, 6, 60, 0xffe9a0, 0.4);
    this.scene.pause();
    this.scene.launch('LevelUp', { offers, level: this.run.level - this.pendingLevels + 1, heaven: this.evo.heaven, hell: this.evo.hell });
  }

  /** Called by the LevelUp scene when the player taps a card. */
  applyChoice(offer: Offer) {
    this.pendingLevels = Math.max(0, this.pendingLevels - 1);
    this.levelUpOpen = false;
    this.levelDelay = 0.35;
    const p = this.player;
    if (offer.filler === 'feast') {
      p.heal(p.stats.maxHp * 0.4);
      this.fx.burst(p.x, p.y, 0x7aff9a, 20);
      return;
    }
    if (offer.filler === 'essence') {
      this.run.essence += 4;
      this.fx.burst(p.x, p.y, 0xb080ff, 20);
      return;
    }
    const def = EVOLUTION_MAP[offer.id];
    this.evo.choose(def.id);
    if (SaveManager.discover(def.id)) this.run.discoveries.push(def.id);
    p.setStats(this.evo.computeStats());
    p.visual.setBuild(this.evo.buildInfo());
    this.weapons.sync();
    this.hud?.refreshBuild();
    // evolution burst
    const col = def.affinity === 'heaven' ? 0xffe9a0 : def.affinity === 'hell' ? 0xff5a3a : def.affinity === 'abyss' ? 0x8a5cff : 0xffffff;
    this.fx.glow(p.x, p.y, 60, col, 0.6, 0.9);
    this.fx.ring(p.x, p.y, 6, 90, col, 0.5);
    this.fx.burst(p.x, p.y, col, 30, true);
    p.visual.squash();
    p.invuln = Math.max(p.invuln, 0.8);
    // brief shockwave pushes enemies away so the player isn't punished for reading cards
    for (const e of this.enemies.inRadius(p.x, p.y, 90, [])) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (e.def.behaviour !== 'boss') { e.kx += (dx / d) * 380; e.ky += (dy / d) * 380; }
    }
  }

  openPause() {
    if (this.ended || this.levelUpOpen || !this.scene.isActive()) return;
    if (this.scene.isActive('Pause')) return;
    this.hud?.controls?.reset();
    this.scene.pause();
    this.scene.launch('Pause');
  }

  onBossDefeated(x: number, y: number) {
    this.run.bossDefeated = true;
    this.fx.ring(x, y, 20, 400, 0xffe9a0, 1.2);
    this.fx.ring(x, y, 20, 300, 0x8a5cff, 1);
    this.fx.burst(x, y, 0xffe9a0, 60, true);
    this.fx.shake(800, 0.015);
    this.hud?.toast('THE GATEKEEPER FALLS', '#ffe9a0');
    this.player.invuln = 99;
    this.time.delayedCall(2600, () => this.endRun(true));
  }

  onPlayerDeath() {
    if (this.ended || !this.player.alive) return;
    this.player.alive = false;
    Sfx.death();
    const p = this.player;
    this.fx.burst(p.x, p.y, 0xffffff, 40, true);
    this.fx.ring(p.x, p.y, 6, 120, 0xff3a3a, 0.8);
    this.tweens.add({ targets: p.visual.root, scale: 0.2, alpha: 0, angle: 200, duration: 900, ease: 'Cubic.easeIn' });
    this.timeScaleK = 0.3;
    this.time.delayedCall(1300, () => this.endRun(false));
  }

  endRun(victory: boolean) {
    if (this.ended) return;
    this.ended = true;
    const r = this.run;
    const st = SaveManager.data.stats;
    const essenceEarned = Math.floor(r.time / 30) + Math.floor(r.kills / 40) + r.level + r.essence + (victory ? 30 : 0);
    const newBestTime = r.time > st.bestTime;
    const newBestLevel = r.level > st.bestLevel;
    st.bestTime = Math.max(st.bestTime, r.time);
    st.bestLevel = Math.max(st.bestLevel, r.level);
    st.totalKills += r.kills;
    st.totalEaten += r.eaten;
    if (victory) st.victories++;
    SaveManager.data.essence += essenceEarned;
    SaveManager.save();
    const summary: RunSummary = { victory, run: { ...r }, build: this.evo.buildInfo(), order: [...this.evo.order], essenceEarned, newBestTime, newBestLevel };
    this.scene.stop('HUD');
    this.scene.start('GameOver', summary);
  }

  update(_time: number, deltaMs: number) {
    if (this.ended) return;
    const dt = Math.min(deltaMs / 1000, 1 / 20) * this.timeScaleK;
    const r = this.run;
    if (this.player.alive) r.time += dt;
    if (r.comboTimer > 0) r.comboTimer -= dt;

    const inp = this.inputState;
    if (inp.dashQueued) {
      inp.dashQueued = false;
      if (this.player.tryDash()) { Sfx.dash(); this.fx.burst(this.player.x, this.player.y + 6, 0xffffff, 8); }
    }
    if (this.player.alive) this.player.update(dt, inp);
    else this.player.visual.setPosition(this.player.x, this.player.y);

    if (this.player.dashing && Math.random() < 0.7) {
      const col = this.evo.heaven >= this.evo.hell ? 0xffe9a0 : 0xff6a3a;
      this.fx.sprite('soft', this.player.x, this.player.y, { life: 0.25, s0: 0.5 * this.player.stats.size, s1: 0.1, tint: col, alpha: 0.6 });
    }

    this.director.update(dt);
    this.enemies.update(dt);
    if (this.player.alive) this.weapons.update(dt);
    this.projectiles.update(dt);
    this.food.update(dt);
    this.fx.update(dt);

    const realm: Realm = this.player.y < WORLD.RIFT_Y ? 'heaven' : 'hell';
    if (realm !== this.realm) {
      if (this.realm !== null) {
        const b = BIOME_NAMES[realm];
        this.hud?.toast(`${b.realm} — ${b.biome}`, b.color);
      }
      this.realm = realm;
    }

    if (this.pendingLevels > 0 && !this.levelUpOpen && this.player.alive && !this.run.bossDefeated) {
      this.levelDelay -= dt;
      if (this.levelDelay <= 0) this.openLevelUp();
    }
  }
}
