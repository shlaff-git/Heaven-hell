import { BOUNDS } from '../world/Bounds';
import Phaser from 'phaser';
import { WORLD } from '../config';
import { baseStats, type Stats } from '../core/Stats';
import type { InputState } from '../core/types';
import { PlayerVisual } from '../gfx/PlayerVisual';
import { HookCtx } from '../core/HookCtx';

export const PLAYER_RADIUS = 11;

export interface Buffs {
  attackSpeed: number;
  lifesteal: number;
  speed: number;
  damage: number;
  size: number;
  timer: number;
  /** id of the ability that granted the buff (e.g. 'howl', 'inferno', 'ascension') */
  source: string;
}

const NO_BUFF = (): Buffs => ({ attackSpeed: 1, lifesteal: 0, speed: 1, damage: 1, size: 1, timer: 0, source: '' });

export class Player {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  hp: number;
  stats: Stats = baseStats();
  visual: PlayerVisual;
  dirX = 1;
  dirY = 0;
  dashTimer = 0;
  dashDuration = 0.2;
  /** stored dash charges and recharge timer for the next one */
  charges = 1;
  dashCd = 0;
  dashDX = 0;
  dashDY = 0;
  dashStartX = 0;
  dashStartY = 0;
  invuln = 0;
  hurtCooldown = 0;
  alive = true;
  buffs: Buffs = NO_BUFF();
  /** holy shield charges (block a hit entirely) */
  shield = 0;
  shieldTimer = 0;
  /** enemies lose track of you while > 0 */
  hidden = 0;
  /** next N hits are guaranteed critical */
  guaranteedCrits = 0;
  /** blink: dash teleports instead of travelling */
  teleportDash = false;
  burrowDash = false;
  distanceTravelled = 0;
  /** creature slow (bog horrors, poison) */
  slowT = 0;
  /** terrain slow multiplier set each frame by the environment */
  envSlow = 1;
  /** realm attunement, set each frame by the environment */
  realmDmg = 1;
  realmTaken = 1;
  realmSpeed = 1;
  /** standing on consecrated ground (damage bonus) */
  consecrated = 0;
  /** hidden in a thicket: creatures farther than a few steps lose track of you */
  concealed = 0;
  /** food buffs */
  furyT = 0;
  swiftT = 0;
  /** notified with the amount actually healed (drives healing-reaction evolutions) */
  onHealed: ((amount: number) => void) | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.hp = this.stats.maxHp;
    this.visual = new PlayerVisual(scene, x, y);
  }

  get radius() { return PLAYER_RADIUS * this.stats.size * this.buffs.size; }
  get dashing() { return this.dashTimer > 0; }
  /** 0..1 progress of the next dash charge */
  get dashProgress() { return this.charges >= this.stats.dashCharges ? 1 : 1 - this.dashCd / this.stats.dashCooldown; }

  setStats(s: Stats) {
    const ratio = this.hp / this.stats.maxHp;
    const gained = s.maxHp - this.stats.maxHp;
    const prev = this.stats;
    this.stats = s;
    this.hp = gained > 0 ? Math.min(s.maxHp, this.hp + gained) : Math.min(s.maxHp, ratio * s.maxHp);
    if (s.dashCharges > prev.dashCharges) this.charges += s.dashCharges - prev.dashCharges;
    this.charges = Math.min(this.charges, s.dashCharges);
    if (s.shieldCharges > prev.shieldCharges) this.shield += s.shieldCharges - prev.shieldCharges;
    this.shield = Math.min(this.shield, s.shieldCharges);
    this.visual.setSize(s.size * this.buffs.size);
  }

  setBuff(b: Partial<Buffs> & { timer: number; source: string }) {
    this.buffs = { ...NO_BUFF(), ...b };
    this.visual.setSize(this.stats.size * this.buffs.size);
  }

  heal(amount: number): number {
    if (amount <= 0 || !this.alive) return 0;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount * this.stats.healing * HookCtx.potency);
    const healed = this.hp - before;
    if (healed > 0) this.onHealed?.(healed);
    return healed;
  }

  tryDash(): boolean {
    if (this.charges <= 0 || this.dashing || !this.alive) return false;
    if (this.charges >= this.stats.dashCharges) this.dashCd = this.stats.dashCooldown;
    this.charges--;
    this.dashStartX = this.x;
    this.dashStartY = this.y;
    this.dashDX = this.dirX;
    this.dashDY = this.dirY;
    this.dashDuration = this.teleportDash ? 0.06 : this.burrowDash ? 0.32 : 0.2;
    this.dashTimer = this.dashDuration;
    this.invuln = Math.max(this.invuln, this.burrowDash ? 0.55 : 0.3);
    if (this.teleportDash) {
      const dist = this.stats.moveSpeed * 4.2 * this.stats.dashPower * 0.2 * 1.3;
      this.x = Phaser.Math.Clamp(this.x + this.dashDX * dist, 30, WORLD.W - 30);
      this.y = Phaser.Math.Clamp(this.y + this.dashDY * dist, BOUNDS.top, BOUNDS.bottom);
    }
    return true;
  }

  update(dt: number, input: InputState) {
    const s = this.stats;
    if (this.charges < s.dashCharges) {
      this.dashCd -= dt;
      if (this.dashCd <= 0) { this.charges++; this.dashCd = this.charges < s.dashCharges ? s.dashCooldown : 0; }
    }
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hurtCooldown > 0) this.hurtCooldown -= dt;
    if (this.hidden > 0) this.hidden -= dt;
    if (this.slowT > 0) this.slowT -= dt;
    if (this.furyT > 0) this.furyT -= dt;
    if (this.swiftT > 0) this.swiftT -= dt;
    if (this.consecrated > 0) this.consecrated -= dt;
    if (this.concealed > 0) this.concealed -= dt;
    if (s.shieldCharges > 0 && this.shield < s.shieldCharges) {
      this.shieldTimer += dt;
      if (this.shieldTimer >= s.shieldCooldown) { this.shieldTimer = 0; this.shield++; }
    }
    if (this.buffs.timer > 0) {
      this.buffs.timer -= dt;
      if (this.buffs.timer <= 0) { this.buffs = NO_BUFF(); this.visual.setSize(s.size); }
    }

    const mx = input.moveX, my = input.moveY;
    const mag = Math.min(1, Math.hypot(mx, my));
    if (mag > 0.01) {
      this.dirX = mx / Math.hypot(mx, my);
      this.dirY = my / Math.hypot(mx, my);
    }

    if (this.dashing) {
      this.dashTimer -= dt;
      const sp = this.teleportDash ? 0 : s.moveSpeed * 4.2 * s.dashPower * (this.burrowDash ? 0.75 : 1);
      this.vx = this.dashDX * sp;
      this.vy = this.dashDY * sp;
    } else {
      const speed = s.moveSpeed * this.buffs.speed * this.envSlow * this.realmSpeed * (this.slowT > 0 ? 0.55 : 1) * (this.swiftT > 0 ? 1.25 : 1);
      const tx = mag > 0.01 ? (mx / Math.hypot(mx, my)) * speed * mag : 0;
      const ty = mag > 0.01 ? (my / Math.hypot(mx, my)) * speed * mag : 0;
      const k = 1 - Math.exp(-(mag > 0.01 ? 14 : 10) * dt);
      this.vx += (tx - this.vx) * k;
      this.vy += (ty - this.vy) * k;
    }

    const ox = this.x, oy = this.y;
    this.x = Phaser.Math.Clamp(this.x + this.vx * dt, 30, WORLD.W - 30);
    this.y = Phaser.Math.Clamp(this.y + this.vy * dt, BOUNDS.top, BOUNDS.bottom);
    if (this.y <= BOUNDS.top || this.y >= BOUNDS.bottom) this.vy = 0;
    this.distanceTravelled += Math.hypot(this.x - ox, this.y - oy);

    if (s.regen > 0 && this.alive) this.heal(s.regen * dt);

    const moving = Math.hypot(this.vx, this.vy) > 20;
    const lookX = input.aiming ? input.aimX : this.dirX;
    const lookY = input.aiming ? input.aimY : this.dirY;
    const blink = this.invuln > 0 && !this.dashing && Math.floor(this.invuln * 20) % 2 === 0;
    let alpha = blink ? 0.45 : 1;
    if (this.hidden > 0) alpha = 0.35;
    if (this.burrowDash && this.dashing) alpha = 0.15;
    this.visual.update(dt, moving, input.aiming ? input.aimX : this.vx / 100, lookX, lookY, alpha);
    this.visual.setShield(this.shield > 0);
    this.visual.setPosition(this.x, this.y);
  }
}
