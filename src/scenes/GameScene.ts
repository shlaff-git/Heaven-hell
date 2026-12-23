import { L, stripThe } from '../core/i18n';
import Phaser from 'phaser';
import { VIEW_WIDTH, WORLD } from '../config';
import { createInputState, type InputState, type Realm } from '../core/types';
import { SaveManager } from '../core/SaveManager';
import { Sfx } from '../core/Audio';
import { Music } from '../core/Music';
import { Haptics } from '../core/Haptics';
import { Quality } from '../core/Quality';
import { EVOLUTION_MAP } from '../data/evolutions';
import type { FoodDef } from '../data/foods';
import { Player } from '../entities/Player';
import { Combat } from '../systems/Combat';
import { Director } from '../systems/Director';
import { EnemyManager } from '../systems/EnemyManager';
import { ABYSS_ATTACK_LEVEL_EASY, EvolutionSystem, type Offer } from '../systems/EvolutionSystem';
import { DEEDS, type DeedDef } from '../data/unlocks';
import { FoodManager } from '../systems/FoodManager';
import { FX } from '../systems/FX';
import { ProjectileManager } from '../systems/ProjectileManager';
import { WeaponSystem } from '../systems/WeaponSystem';
import { AllyManager } from '../systems/AllyManager';
import type { BranchKey } from '../data/evoTypes';
import { buildWorld, type World } from '../world/WorldBuilder';
import { Environment } from '../systems/Environment';
import { Atmosphere } from '../world/Atmosphere';
import { Progress } from '../systems/Progress';
import { BiomeFeatures } from '../systems/BiomeFeatures';
import { PoiSystem } from '../systems/PoiSystem';
import { BIOMES, biomeAt, type BiomeDef } from '../data/biomes';
import type { EvolutionDef } from '../data/evolutions';
import type { Rarity } from '../core/types';
import { clampStats, type Stats } from '../core/Stats';
import { FORMS, formOf } from '../gfx/PlayerVisual';
import { BLESSING_MAP, CREATURE_MAP, descentEffects } from '../data/meta';
import { LADDER, VARIANTS, dailyScore, endingFor, masteryOf, masteryPoints, seededRng, SKINS, HUES, type DailySetup, type EndingDef } from '../data/replay';
import type { EnemyDef } from '../data/enemies';
import { clearBossFx } from '../systems/BossAI';

/** Permanent run modifiers from points of interest. */
export interface RunMods { maxHp: number; damage: number; xpGain: number; attackSpeed: number; moveSpeed: number; dashCharges: number; shieldCharges: number; }
type MultKey = 'maxHp' | 'damage' | 'xpGain' | 'attackSpeed' | 'moveSpeed';
export interface TimedMod { label: string; mods: Partial<Record<MultKey, number>>; t: number; after?: TimedMod; }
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
  rerolls: number;
  banishes: number;
  /** scratch state for evolution hooks (stacks, timers, counters) */
  hookState: Record<string, number>;
  /** synergies already announced this run */
  announced: string[];
  rareEaten: number;
  mods: RunMods;
  timed: TimedMod[];
  poisUsed: number;
  charmed: number;
  alphas: number;
  biomesVisited: string[];
  deepest: number;
  trialLeft: number;
  natureKills: number;
  bossesDefeated: string[];
  descentTier: number;
  creature: string;
  /** this run is today's Daily Rite */
  daily: string | null;
  variant: boolean;
  /** what killed the player: an enemy id, or '~kind' for the land itself */
  killer: string;
  /** what happened when, for the results screen's timeline */
  log: RunEvent[];
}

export type RunEvent = { t: number; k: 'evo' | 'form' | 'abyss' | 'boss' | 'biome'; id?: string; lv?: number };

export interface RunSummary {
  victory: boolean;
  run: RunState;
  build: ReturnType<EvolutionSystem['buildInfo']>;
  order: string[];
  essenceEarned: number;
  newBestTime: boolean;
  newBestLevel: boolean;
  descentUnlocked: boolean;
  /** victory only: which ending this build earned, and whether it is new */
  ending: EndingDef | null;
  endingNew: boolean;
  /** essence paid for winning this Descent tier for the first time (0 if already cleared) */
  firstClear: number;
  mastery: { creature: string; gained: number; before: number; after: number; levelBefore: number; levelAfter: number };
  dailyResult: { score: number; text: string; best: boolean } | null;
  /** deeds this run completed for the first time (new evolutions / systems for future runs) */
  unsealed: DeedDef[];
}

export interface RunConfig { creature?: string; descent?: number; variant?: boolean; daily?: DailySetup | null; }

/** XP needed to go from `level` to `level + 1`. */
export const xpFor = (level: number) => Math.round(14 + 9 * (level - 1) + 0.6 * (level - 1) ** 2 + 0.3 * Math.max(0, level - 7) ** 3);

export class GameScene extends Phaser.Scene {
  player!: Player;
  enemies!: EnemyManager;
  food!: FoodManager;
  projectiles!: ProjectileManager;
  combat!: Combat;
  fx!: FX;
  evo!: EvolutionSystem;
  /** deeds done before this run (to announce what it unsealed) */
  private deedsBefore = new Set<string>();
  weapons!: WeaponSystem;
  director!: Director;
  progress!: Progress;
  features!: BiomeFeatures;
  /** gameplay delays: they advance with the game step (so they pause with the game and work under test stepping) */
  private timers: { t: number; fn: () => void }[] = [];
  after(seconds: number, fn: () => void) { this.timers.push({ t: seconds, fn }); }
  inputState: InputState = createInputState();
  run!: RunState;
  hud: HUDScene | null = null;
  allies!: AllyManager;
  private pendingLevels = 0;
  private levelUpOpen = false;
  private levelDelay = 0;
  private ended = false;
  private timeScaleK = 1;
  private biome: BiomeDef | null = null;
  world!: World;
  env!: Environment;
  atmo!: Atmosphere;
  poi!: PoiSystem;
  private onVis = () => { if (document.hidden) this.openPause(); };

  constructor() { super('Game'); }

  /** chosen starting creature and Descent tier */
  config: { creature: string; descent: number; variant: boolean; daily: DailySetup | null } = { creature: 'hatchling', descent: 0, variant: false, daily: null };
  /** random source for evolution offers: seeded in the Daily Rite so everyone sees the same cards */
  rng: () => number = Math.random;
  descent = descentEffects(0);

  create(data: RunConfig = {}) {
    const sel = SaveManager.data.meta.selected;
    const daily = data.daily ?? null;
    this.config = {
      creature: daily?.creature ?? data.creature ?? sel.creature,
      descent: daily?.descent ?? data.descent ?? sel.descent,
      variant: daily ? daily.variant : data.variant ?? SaveManager.data.meta.looks[data.creature ?? sel.creature]?.variant ?? false,
      daily,
    };
    if (!CREATURE_MAP[this.config.creature]) this.config.creature = 'hatchling';
    // a variant start needs mastery 2 (the Daily Rite grants it for the day)
    if (this.config.variant && !daily && masteryOf(SaveManager.data, this.config.creature).level < 2) this.config.variant = false;
    this.rng = daily ? seededRng(daily.seed ^ 0x9e3779b9) : Math.random;
    // the Daily Rite builds the same world for everyone: seed Math.random while the world is made
    const realRandom = Math.random;
    if (daily) Math.random = seededRng(daily.seed);
    this.descent = descentEffects(this.config.descent);
    this.pendingLevels = 0;
    this.levelUpOpen = false;
    this.levelDelay = 0;
    this.ended = false;
    this.timeScaleK = 1;
    this.biome = null;
    this.inputState = createInputState();
    this.run = {
      time: 0, level: 1, xp: 0, xpNext: xpFor(1), kills: 0, eaten: 0, combo: 0, comboTimer: 0, damageDealt: 0, damageTaken: 0,
      essence: 0, bossSpawned: false, bossDefeated: false, discoveries: [], ultsCast: 0, rareEaten: 0, rerolls: 1, banishes: 2, hookState: {}, announced: [],
      mods: { maxHp: 1, damage: 1, xpGain: 1, attackSpeed: 1, moveSpeed: 1, dashCharges: 0, shieldCharges: 0 }, timed: [], poisUsed: 0, charmed: 0, alphas: 0, biomesVisited: [], deepest: 0, trialLeft: 0, natureKills: 0, bossesDefeated: [], descentTier: this.config.descent, creature: this.config.creature, daily: daily?.key ?? null, variant: this.config.variant, killer: '', log: [],
    };

    this.world = buildWorld(this);
    this.atmo = new Atmosphere(this);
    this.fx = new FX(this);
    this.env = new Environment(this);
    this.poi = new PoiSystem(this);
    EvolutionSystem.snapshot();
    this.deedsBefore = new Set(EvolutionSystem.deeds);
    this.evo = new EvolutionSystem();
    this.player = new Player(this, WORLD.W / 2, WORLD.RIFT_Y + 6);
    this.enemies = new EnemyManager(this);
    this.food = new FoodManager(this);
    this.projectiles = new ProjectileManager(this);
    this.combat = new Combat(this);
    this.weapons = new WeaponSystem(this);
    this.director = new Director(this);
    this.timers = [];
    this.progress = new Progress(this);
    this.features = new BiomeFeatures(this);
    this.allies = new AllyManager(this);
    this.applyStartingForm();
    this.food.seed();
    this.director.seed();
    Math.random = realRandom;
    this.player.onHealed = (amt) => this.evo.each('onHeal', (h, l) => h(this, l, amt));

    const cam = this.cameras.main;
    cam.setBounds(-60, -60, WORLD.W + 120, WORLD.H + 120);
    cam.startFollow(this.player.visual.root, true, 0.14, 0.14);
    cam.setBackgroundColor('#07050c');
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);

    this.scene.launch('HUD');
    Music.play(this.player.y < WORLD.RIFT_Y ? 'heaven' : 'hell');
    Music.duck(false);
    this.events.on('pause', () => Music.duck(true));
    this.events.on('resume', () => Music.duck(false));
    document.addEventListener('visibilitychange', this.onVis);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.applyZoom, this);
      document.removeEventListener('visibilitychange', this.onVis);
      this.hud = null;
    });
    if (daily) this.after(1.2, () => this.hud?.toast(L`DAILY RITE · ${daily.key}`, '#ff9a6a', 2.5));
    else if (this.config.variant) this.after(1.2, () => this.hud?.toast(VARIANTS[this.config.creature].name.toUpperCase(), '#c9a2ff', 2));
    SaveManager.data.stats.runs++;
    this.ultHinted = SaveManager.data.stats.runs > 2;
    this.hints = SaveManager.data.stats.runs <= 2 ? [
      [1.5, 'Drag on the left side to move'],
      [7, 'Eat glowing food to grow. Every level, you evolve'],
      [17, 'Tap the ≫ button to dash through danger'],
      [30, 'Drag on the right side to aim your attacks'],
      [46, 'Stand on a glowing shrine to see what it offers'],
      [62, 'Stay beside a Lost Cherub or Hellpup to befriend it'],
      [90, 'Go deeper for richer food, and deadlier hazards'],
    ] : [];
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
      if (!this.debugAutoPick) { this.fx.text(this.player.x, this.player.y - 30, 'LEVEL UP', '#ffe9a0', 0.6); this.fx.glow(this.player.x, this.player.y, 50, 0xffe9a0, 0.5, 0.8); Haptics.pulse(15); }
    }
  }

  eat(def: FoodDef, x: number, y: number, rich = 1) {
    const r = this.run;
    const p = this.player;
    switch (def.effect) {
      case 'fury': p.furyT = 20; this.fx.text(x, y - 10, 'FURY', '#ffd23a', 0.45); break;
      case 'swift': p.swiftT = 15; break;
      case 'burn': p.hp = Math.max(1, p.hp - 5); this.fx.text(x, y - 10, 'SCALDING', '#ff8a3a', 0.4); break;
      case 'gamble': {
        const roll = Math.random();
        if (roll < 0.3) { p.hp = Math.max(1, p.hp - p.stats.maxHp * 0.12); p.slowT = 2; this.fx.text(x, y - 10, 'POISONED', '#a8ff5a', 0.45); }
        else if (roll < 0.65) { p.furyT = 15; this.fx.text(x, y - 10, 'FURY', '#ffd23a', 0.45); }
        else { p.swiftT = 15; p.heal(15); this.fx.text(x, y - 10, 'VIGOUR', '#7aff9a', 0.45); }
        break;
      }
    }
    r.eaten++;
    r.combo = r.comboTimer > 0 ? r.combo + 1 : 1;
    r.comboTimer = 1.4;
    const comboBonus = 1 + Math.min(0.5, (r.combo - 1) * 0.04);
    this.gainXp(def.xp * comboBonus * this.richness * rich * (this.evo.level('devourer_gullet') ? 1.4 : 1));
    if (def.heal) {
      const healed = this.player.heal(def.heal);
      if (healed >= 1) this.fx.text(x, y, `+${Math.round(healed)}`, '#7aff9a', 0.4);
    }
    this.evo.each('onEat', (h, l) => h(this, l, def));
    this.player.visual.squash();
    this.fx.burst(x, y, def.color, def.rarity === 'common' ? 5 : 12);
    if (def.rarity !== 'common') {
      r.rareEaten++;
      Sfx.rareEat();
      this.fx.ring(x, y, 4, 30, def.color, 0.3);
    } else Sfx.eat(r.combo);
    if (r.combo >= 5 && r.combo % 5 === 0) this.fx.text(this.player.x, this.player.y - 26, L`FEAST x${r.combo}`, '#ffe27a', 0.45);
  }

  /** Test hook: when set, level-ups are resolved instantly by this picker (used by the balance bot). */
  debugAutoPick: ((offers: Offer[]) => Offer & { branch?: BranchKey }) | null = null;

  private openLevelUp() {
    this.evo.depthLuck = biomeAt(this.player.x, this.player.y).depth * 0.35;
    const offers = this.evo.rollOffers(this.run.level, 3, this.rng);
    if (this.debugAutoPick) { const o = this.debugAutoPick(offers); this.applyChoice(o, o.branchPick ? (o.branch ?? (Math.random() < 0.5 ? 'a' : 'b')) : undefined); return; }
    this.levelUpOpen = true;
    this.hud?.controls?.reset();
    Sfx.levelUp();
    this.fx.ring(this.player.x, this.player.y, 6, 60, 0xffe9a0, 0.4);
    this.scene.pause();
    this.scene.launch('LevelUp', { offers, level: this.run.level - this.pendingLevels + 1, heaven: this.evo.heaven, hell: this.evo.hell, abyss: this.evo.abyssAwake });
  }

  /** Opens an evolution choice outside of levelling (shrines, altars, trials). */
  openSpecialOffer(title: string, filter: (d: EvolutionDef) => boolean, minRarity: Rarity) {
    const offers = this.evo.rollOffers(this.run.level, 3, this.rng, { filter, minRarity });
    if (this.debugAutoPick) { const o = this.debugAutoPick(offers); this.applyChoice(o, o.branchPick ? 'a' : undefined, true); return; }
    this.levelUpOpen = true;
    this.hud?.controls?.reset();
    Sfx.levelUp();
    this.scene.pause();
    this.scene.launch('LevelUp', { offers, level: this.run.level, heaven: this.evo.heaven, hell: this.evo.hell, abyss: this.evo.abyssAwake, title, special: true });
  }

  /** Removes one level of an evolution (demon altar trades). */
  loseEvolutionLevel(id: string) {
    this.evo.removeLevel(id);
    this.refreshStats();
    this.player.visual.setBuild(this.evo.buildInfo());
    this.weapons.sync();
    this.hud?.refreshBuild();
  }

  addTimedMod(label: string, mods: TimedMod['mods'], t: number, after?: TimedMod) {
    this.run.timed.push({ label, mods, t, after });
    this.refreshStats();
    this.hud?.toast(label, '#ffd27a');
  }

  clearTimedDebuffs() {
    this.run.timed = this.run.timed.filter((m) => Object.values(m.mods).every((v) => (v ?? 1) >= 1));
    this.refreshStats();
  }

  spawnGuardians(x: number, y: number, ids: string[], elite: boolean, tag = 'guardian') {
    ids.forEach((id, i) => {
      const a = (i / ids.length) * Math.PI * 2;
      const e = this.director.spawnSpecific(id, x + Math.cos(a) * 70, y + Math.sin(a) * 70, elite, tag);
      if (e) this.fx.burst(e.x, e.y, 0xffffff, 14, true);
    });
  }

  startTrial(x: number, y: number, ids: string[]) {
    this.run.trialLeft = ids.length;
    this.spawnGuardians(x, y, ids, true, 'trial');
  }

  onTrialKill() {
    this.run.trialLeft--;
    if (this.run.trialLeft === 0) {
      this.hud?.toast('TRIAL COMPLETE', '#ffe9a0', 2);
      this.time.delayedCall(400, () => this.openSpecialOffer('THE TRIAL REWARDS YOU', () => true, 'legendary'));
    }
  }

  /** Called by the LevelUp scene when the player taps a card. */
  /** Spends a reroll and returns fresh offers (null if none left). */
  reroll(): Offer[] | null {
    if (this.run.rerolls <= 0) return null;
    this.run.rerolls--;
    return this.evo.rollOffers(this.run.level, 3, this.rng);
  }

  /** Spends a banish: that evolution never appears again this run, and its card is replaced. */
  banish(offers: Offer[], index: number): Offer[] | null {
    const o = offers[index];
    if (this.run.banishes <= 0 || !o?.def) return null;
    this.run.banishes--;
    this.evo.banished.add(o.id);
    const others = offers.filter((_, i) => i !== index);
    const fresh = (x: Offer) => !!x.def?.weapon && x.nextLevel === 1;
    const needWeapon = others.filter(fresh).length < this.evo.weaponNeed(this.run.level);
    const taken = new Set(others.map((x) => x.id));
    let rep = this.evo.rollOffers(this.run.level, 1, Math.random, { filter: (d) => !taken.has(d.id) && (!needWeapon || (!!d.weapon && !this.evo.level(d.id))) })[0];
    if (!rep || rep.filler) rep = this.evo.rollOffers(this.run.level, 1, Math.random, { filter: (d) => !taken.has(d.id) })[0];
    const out = offers.slice();
    out[index] = rep;
    return out;
  }

  /** Starting creature, blessings and Descent: applied once when the run begins. */
  private applyStartingForm() {
    const c = CREATURE_MAP[this.config.creature];
    const meta = SaveManager.data.meta;
    const v = this.config.variant ? VARIANTS[c.id] : null;
    const blessings = this.config.daily ? {} : meta.blessings;
    this.evo.heaven += v?.heaven ?? c.heaven ?? 0;
    this.evo.hell += v?.hell ?? c.hell ?? 0;
    if (c.id === 'void_grub') this.evo.abyssNeed = ABYSS_ATTACK_LEVEL_EASY;
    this.run.rerolls += (c.rerolls ?? 0) + (blessings.fortune ?? 0);
    this.evo.luck += (blessings.favour ?? 0) * 0.3;
    const start = v ? [...v.start] : [...c.start];
    // constellation / trophy boons (the Daily Rite keeps everyone equal)
    const boons = this.config.daily ? [] : meta.boons;
    if (boons.includes('exile')) this.run.banishes++;
    if (boons.includes('spare_reroll')) this.run.rerolls++;
    if (boons.includes('abyssal_favour')) this.evo.luck += 0.4;
    if (boons.includes('relic_start')) {
      const pass = Object.values(EVOLUTION_MAP).filter((d) => d.category === 'passive' && d.rarity === 'common' && !d.synergy && !d.abyss && !d.relic && !start.includes(d.id) && EvolutionSystem.unlocked(d.id));
      start.push(pass[Math.floor(this.rng() * pass.length)].id);
    }
    if (v?.randomAttack) {
      const attacks = Object.values(EVOLUTION_MAP).filter((d) => d.weapon && d.category === 'attack' && !d.synergy && !d.abyss && !d.relic && d.rarity === 'common' && EvolutionSystem.unlocked(d.id));
      start.push(attacks[Math.floor(this.rng() * attacks.length)].id);
    }
    for (const id of start) {
      this.evo.choose(id, 'common');
      SaveManager.discover(id);
    }
    this.refreshStats();
    this.player.hp = this.player.stats.maxHp;
    this.player.visual.baseColor = this.skinColor();
    this.player.visual.setBuild(this.evo.buildInfo());
    this.weapons.sync();
  }

  /** body colour from the chosen mastery skin */
  skinColor(): number {
    const look = SaveManager.data.meta.looks[this.config.creature];
    const skin = SKINS.find((k) => k.id === look?.skin);
    const crown = skin?.id === 'gilded' && SaveManager.data.meta.boons.includes('regal_crown');
    if (!skin || this.config.daily || (!crown && masteryOf(SaveManager.data, this.config.creature).level <= skin.step)) return SKINS[0].color!;
    return skin.color ?? HUES[this.config.creature] ?? CREATURE_MAP[this.config.creature].tint;
  }

  /** Recomputes stats from the build plus creature, blessings, Descent and temporary modifiers. */
  refreshStats() {
    const s = this.evo.computeStats();
    CREATURE_MAP[this.config.creature].stats(s);
    if (this.config.variant) s.maxHp += VARIANTS[this.config.creature]?.hp ?? 0;
    if (!this.config.daily) for (const [id, rank] of Object.entries(SaveManager.data.meta.blessings)) if (rank > 0) BLESSING_MAP[id]?.apply(s, rank);
    s.healing *= this.descent.healing;
    const hs = this.run.hookState;
    if (hs.ravenous) s.attackSpeed *= hs.ravenous;
    if (hs.hooves) {
      s.moveSpeed *= 1 + hs.hooves * 0.03 * this.evo.potency('fleet_hooves');
      if (this.evo.level('fleet_hooves') >= 3) s.attackSpeed *= 1 + hs.hooves * 0.02;
    }
    const m = this.run.mods;
    s.maxHp *= m.maxHp; s.damage *= m.damage; s.xpGain *= m.xpGain; s.attackSpeed *= m.attackSpeed; s.moveSpeed *= m.moveSpeed;
    s.dashCharges += m.dashCharges; s.shieldCharges += m.shieldCharges;
    for (const t of this.run.timed) for (const [k, v] of Object.entries(t.mods)) (s as unknown as Record<string, number>)[k] *= v as number;
    this.player.setStats(clampStats(s as Stats));
  }

  applyChoice(offer: Offer, branch?: BranchKey, special = false) {
    if (!special) this.pendingLevels = Math.max(0, this.pendingLevels - 1);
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
    const wasAwake = this.evo.abyssAwake;
    const formBefore = formOf(this.evo.levels);
    this.evo.choose(def.id, offer.rarity, branch);
    if (SaveManager.discover(def.id)) this.run.discoveries.push(def.id);
    this.logEvent({ k: 'evo', id: def.id, lv: this.evo.level(def.id) });
    def.hooks?.onChoose?.(this, this.evo.level(def.id));
    this.refreshStats();
    p.visual.setBuild(this.evo.buildInfo());
    this.weapons.sync();
    this.hud?.refreshBuild();
    const formAfter = formOf(this.evo.levels);
    if (formAfter > formBefore) {
      // body-shape milestone: a bigger moment than a normal evolution
      this.logEvent({ k: 'form', id: FORMS[formAfter].name });
      this.hud?.toast(L`YOUR FORM GROWS: ${FORMS[formAfter].name.toUpperCase()}`, '#ffe9a0', 2);
      this.fx.ring(p.x, p.y, 10, 160, 0xffffff, 0.8);
      this.fx.glow(p.x, p.y, 110, 0xffe9a0, 0.8, 0.9);
      this.fx.burst(p.x, p.y, 0xffffff, 40, true);
      this.fx.shake(250, 0.008);
      Sfx.relic();
      Haptics.pulse([30, 40, 80]);
      if (!this.debugAutoPick) this.slowmo(0.25, 0.7);
    }
    if (!wasAwake && this.evo.abyssAwake) {
      if (!SaveManager.data.meta.abyssAwakened) { SaveManager.data.meta.abyssAwakened = true; SaveManager.save(); }
      this.logEvent({ k: 'abyss' });
      Sfx.abyss(); Haptics.pulse([40, 60, 120]);
      this.hud?.toast('THE ABYSS AWAKENS', '#c9a2ff', 2);
      this.fx.ring(p.x, p.y, 10, 220, 0x8a5cff, 1);
      this.fx.burst(p.x, p.y, 0x8a5cff, 50, true);
      this.fx.shake(400, 0.01);
    }
    for (const syn of this.evo.availableSynergies()) {
      if (this.run.announced.includes(syn.id)) continue;
      this.run.announced.push(syn.id);
      this.hud?.toast('Your mutations resonate... a synergy is possible', '#7affc0', 2);
      Sfx.synergy();
    }
    // evolution burst
    const col = def.affinity === 'heaven' ? 0xffe9a0 : def.affinity === 'hell' ? 0xff5a3a : def.affinity === 'abyss' ? 0x8a5cff : 0xffffff;
    this.fx.glow(p.x, p.y, 60, col, 0.6, 0.9);
    this.fx.ring(p.x, p.y, 6, 90, col, 0.5);
    this.fx.burst(p.x, p.y, col, 30, true);
    p.visual.squash();
    p.invuln = Math.max(p.invuln, 0.8);
    if (!this.debugAutoPick) {
      this.slowmo(0.35, 0.4);
      const cam = this.cameras.main, z = this.scale.width / VIEW_WIDTH;
      cam.zoomTo(z * 1.12, 140, 'Sine.easeOut', true, (_c: unknown, k: number) => { if (k >= 1) cam.zoomTo(z, 420, 'Sine.easeInOut', true); });
    }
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

  onBossDefeated(def: EnemyDef, x: number, y: number) {
    clearBossFx();
    const meta = SaveManager.data.meta;
    meta.bosses[def.id] = (meta.bosses[def.id] || 0) + 1;
    SaveManager.save();
    this.run.bossesDefeated.push(def.id);
    this.logEvent({ k: 'boss', id: def.id });
    this.fx.ring(x, y, 20, 400, 0xffe9a0, 1.2);
    this.fx.ring(x, y, 20, 300, 0x8a5cff, 1);
    this.fx.burst(x, y, 0xffe9a0, 60, true);
    this.fx.shake(800, 0.015);
    this.hud?.toast(L`${def.boss!.title} FALLS`, '#ffe9a0', 2);
    this.slowmo(0.25, 1.4);
    this.hud?.flash(0xffffff);
    if (def.boss!.final) {
      Sfx.victory(); Haptics.pulse([60, 40, 60, 40, 200]);
      this.run.bossDefeated = true;
      this.env.forceNight = false;
      this.player.invuln = 99;
      this.time.delayedCall(2600, () => this.endRun(true));
      return;
    }
    this.player.invuln = Math.max(this.player.invuln, 1.5);
    this.progress.onBossDefeated(def.id);
    if (def.guardian) {
      // guardian spoils: a heal and a strong pick, better the deeper it stood
      const depth = BIOMES.find((b) => b.lair === def.id)?.depth ?? 0;
      this.player.heal(this.player.stats.maxHp * 0.3);
      this.after(0.9, () => this.openSpecialOffer(L`SPOILS OF ${stripThe(def.boss!.title)}`, () => true, depth >= 1 ? 'epic' : 'rare'));
      return;
    }
    if (def.boss!.relic) this.after(0.9, () => this.openRelicOffer(def.boss!.relic!, def.boss!.title));
  }

  /** Boss reward: the boss's relic plus two legendary-rolled evolutions. */
  openRelicOffer(relicId: string, bossTitle: string) {
    const relic = EVOLUTION_MAP[relicId];
    const offers: Offer[] = [];
    if (this.evo.canOffer(relic, this.run.level, true)) offers.push({ id: relic.id, def: relic, nextLevel: 1, rarity: 'legendary' });
    offers.push(...this.evo.rollOffers(this.run.level, 3 - offers.length, this.rng, { minRarity: 'legendary' }));
    if (this.debugAutoPick) { const o = this.debugAutoPick(offers); this.applyChoice(o, o.branchPick ? 'a' : undefined, true); return; }
    this.levelUpOpen = true;
    this.hud?.controls?.reset();
    Sfx.relic();
    this.scene.pause();
    this.scene.launch('LevelUp', { offers, level: this.run.level, heaven: this.evo.heaven, hell: this.evo.hell, abyss: this.evo.abyssAwake, title: L`SPOILS OF ${stripThe(bossTitle)}`, special: true });
  }

  /** record a moment for the results timeline (bounded, so long runs stay small) */
  logEvent(e: Omit<RunEvent, 't'>) {
    const log = this.run.log;
    if (log.length >= 600) return;
    const last = log[log.length - 1];
    // brushing along a border: fold quick back-and-forth into one entry
    if (e.k === 'biome' && last?.k === 'biome' && this.run.time - last.t < 3) { last.id = e.id; return; }
    log.push({ t: Math.round(this.run.time * 10) / 10, ...e });
  }

  onPlayerDeath() {
    if (this.ended || !this.player.alive) return;
    this.player.alive = false;
    Sfx.death();
    Haptics.pulse([80, 50, 200]);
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
    const meta = SaveManager.data.meta;
    const essenceEarned = Math.round((Math.floor(r.time / 30) + Math.floor(r.kills / 40) + r.level + r.essence + (victory ? 30 : 0)) * this.descent.essence);
    let descentUnlocked = false;
    let ending: EndingDef | null = null, endingNew = false, firstClear = 0;
    if (victory) {
      meta.bestDescentWon = Math.max(meta.bestDescentWon, r.descentTier);
      if (r.descentTier >= meta.descentUnlocked && meta.descentUnlocked < 6) { meta.descentUnlocked = r.descentTier + 1; descentUnlocked = true; }
      ending = endingFor({ heaven: this.evo.heaven, hell: this.evo.hell, abyss: this.evo.abyss, abyssAwake: this.evo.abyssAwake });
      endingNew = !meta.endings[ending.id];
      meta.endings[ending.id] = (meta.endings[ending.id] ?? 0) + 1;
      if (!r.daily && !meta.cleared.includes(r.descentTier)) { meta.cleared.push(r.descentTier); firstClear = LADDER[r.descentTier].firstClear; }
    }
    for (const b of r.biomesVisited) if (!meta.biomes.includes(b)) meta.biomes.push(b);
    const bonus = (endingNew && ending ? ending.reward : 0) + firstClear;
    // creature mastery
    const mBefore = masteryOf(SaveManager.data, r.creature);
    const gained = r.daily ? 0 : masteryPoints(r.bossesDefeated.length, victory);
    meta.mastery[r.creature] = mBefore.pts + gained;
    const mAfter = masteryOf(SaveManager.data, r.creature);
    // daily rite
    let dailyResult: RunSummary['dailyResult'] = null;
    if (r.daily) {
      const score = dailyScore(victory, r.bossesDefeated.length, r.time);
      const text = victory ? L`Ascended in ${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}` : L`${r.bossesDefeated.length} boss${r.bossesDefeated.length === 1 ? '' : 'es'} · ${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`;
      if (meta.daily.key !== r.daily) meta.daily = { key: r.daily, best: -1, bestText: '', attempts: 0 };
      meta.daily.attempts++;
      const best = score > meta.daily.best;
      if (best) { meta.daily.best = score; meta.daily.bestText = text; }
      dailyResult = { score, text, best };
    }
    const newBestTime = r.time > st.bestTime;
    const newBestLevel = r.level > st.bestLevel;
    st.bestTime = Math.max(st.bestTime, r.time);
    st.bestLevel = Math.max(st.bestLevel, r.level);
    st.totalKills += r.kills;
    st.totalEaten += r.eaten;
    if (victory) st.victories++;
    SaveManager.data.essence += essenceEarned + bonus;
    SaveManager.save();
    const unsealed = DEEDS.filter((dd) => dd.test(SaveManager.data) && !this.deedsBefore.has(dd.id));
    EvolutionSystem.deeds = null; // outside a run, unlocks are read live
    const summary: RunSummary = {
      victory, run: { ...r }, build: this.evo.buildInfo(), order: [...this.evo.order], essenceEarned: essenceEarned + bonus, newBestTime, newBestLevel, descentUnlocked,
      ending, endingNew, firstClear, dailyResult, unsealed,
      mastery: { creature: r.creature, gained, before: mBefore.pts, after: mAfter.pts, levelBefore: mBefore.level, levelAfter: mAfter.level },
    };
    this.scene.stop('HUD');
    this.scene.start('GameOver', summary);
  }

  private errorsLogged = 0;
  private musicT = 0;
  private slowT = 0;
  private dustT = 0;
  /** onboarding hints, shown during a player's first two runs */
  private hints: [number, string][] = [];
  private ultHinted = false;

  /** brief slow motion (scale for `seconds` of real time) */
  slowmo(scale: number, seconds: number) { this.timeScaleK = Math.min(this.timeScaleK, scale); this.slowT = Math.max(this.slowT, seconds); }

  /** One bad frame must never freeze the whole game: log it and carry on with the next frame. */
  update(time: number, deltaMs: number) {
    try {
      this.step(time, deltaMs);
    } catch (err) {
      if (this.errorsLogged++ < 5) console.error('[HEAVEN // HELL] frame error (recovered):', err);
    }
  }

  private step(_time: number, deltaMs: number) {
    if (this.ended) return;
    if (this.slowT > 0) { this.slowT -= deltaMs / 1000; if (this.slowT <= 0 && this.player.alive) this.timeScaleK = 1; }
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

    if (!Quality.low && this.player.alive && Math.hypot(this.player.vx, this.player.vy) > 70) {
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = 0.16;
        const p = this.player, heaven = p.y < WORLD.RIFT_Y;
        this.fx.sprite('soft', p.x - p.vx * 0.04, p.y + 9 * p.stats.size, { life: 0.45, s0: 0.22, s1: 0.45, tint: heaven ? 0xfff6d8 : 0x8a6a5a, alpha: heaven ? 0.5 : 0.6, normal: !heaven, depth: p.y - 1, vy: -8 });
      }
    }
    if (this.player.dashing && Math.random() < 0.7) {
      const col = this.evo.heaven >= this.evo.hell ? 0xffe9a0 : 0xff6a3a;
      this.fx.sprite('soft', this.player.x, this.player.y, { life: 0.25, s0: 0.5 * this.player.stats.size, s1: 0.1, tint: col, alpha: 0.6 });
    }

    if (this.hints.length && r.time >= this.hints[0][0]) this.hud?.toast(this.hints.shift()![1], '#e6dcf0');
    if (!this.ultHinted && this.weapons.ult) { this.ultHinted = true; this.hud?.toast('Your ULTIMATE is ready: tap the glowing button', '#ffe9a0'); }
    this.env.update(dt);
    this.musicT -= dt;
    if (this.musicT <= 0) {
      this.musicT = 0.5;
      Music.play(this.enemies.boss ? 'boss' : this.player.y < WORLD.RIFT_Y ? 'heaven' : 'hell');
      Music.setNight(this.env.night);
    }
    if (Quality.sample(this.game.loop.actualFps, dt)) this.hud?.toast('Graphics lowered for smoother play', '#9a8fa8');
    this.world.update(dt, this.cameras.main);
    this.atmo.update(dt, this.cameras.main, this.env.night > 0.5);
    this.director.update(dt);
    this.enemies.update(dt);
    this.poi.update(dt);
    this.progress.update(dt);
    this.features.update(dt);
    // delays run on real time (so slow-motion doesn't stretch them), capped like the frame step
    const realDt = Math.min(deltaMs / 1000, 0.1);
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= realDt;
      if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }
    if (r.timed.length) {
      let changed = false;
      for (let i = r.timed.length - 1; i >= 0; i--) {
        const m = r.timed[i];
        m.t -= dt;
        if (m.t <= 0) { r.timed.splice(i, 1); changed = true; if (m.after) { r.timed.push(m.after); this.hud?.toast(m.after.label, '#ff8a8a'); } }
      }
      if (changed) this.refreshStats();
    }
    if (this.player.alive) {
      this.weapons.update(dt);
      this.evo.each('tick', (h, l, def) => h(this, l, dt, this.evo.branch(def.id)));
    }
    this.allies.update(dt);
    this.projectiles.update(dt);
    this.food.update(dt);
    this.fx.update(dt);

    const biome = biomeAt(this.player.x, this.player.y);
    if (biome !== this.biome) {
      if (this.biome !== null) {
        const depth = ['', ' · Depth II', ' · Depth III', ' · Depth IV'][biome.depth];
        this.hud?.toast(L`${biome.realm.toUpperCase()} — ${biome.name}${depth}`, biome.title, 1);
        if (biome.ambient && biome.depth >= 2 && !r.biomesVisited.includes(biome.id)) this.hud?.toast(biome.ambient.label, '#ffb08a');
      }
      if (!r.biomesVisited.includes(biome.id)) r.biomesVisited.push(biome.id);
      r.deepest = Math.max(r.deepest, biome.depth);
      this.logEvent({ k: 'biome', id: biome.id });
      this.biome = biome;
    }

    if (this.pendingLevels > 0 && !this.levelUpOpen && this.player.alive && !this.run.bossDefeated) {
      this.levelDelay -= dt;
      if (this.levelDelay <= 0) this.openLevelUp();
    }
  }
}
