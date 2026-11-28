import Phaser from 'phaser';
import { WORLD } from '../config';
import { baseStats, type Stats } from '../core/Stats';
import type { InputState } from '../core/types';
import { PlayerVisual } from '../gfx/PlayerVisual';

export const PLAYER_RADIUS = 11;

export class Player {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  hp: number;
  stats: Stats = baseStats();
  visual: PlayerVisual;
  /** last non-zero movement direction */
  dirX = 1;
  dirY = 0;
  dashTimer = 0;       // >0 while dashing
  dashCd = 0;          // >0 while recharging
  dashDX = 0;
  dashDY = 0;
  invuln = 0;          // >0 = cannot be hurt
  hurtCooldown = 0;
  alive = true;
  /** temporary multipliers from ultimates / food buffs */
  buffs = { attackSpeed: 1, lifesteal: 0, speed: 1, timer: 0 };
  distanceTravelled = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.hp = this.stats.maxHp;
    this.visual = new PlayerVisual(scene, x, y);
  }

  get radius() { return PLAYER_RADIUS * this.stats.size; }
  get dashing() { return this.dashTimer > 0; }

  setStats(s: Stats) {
    const ratio = this.hp / this.stats.maxHp;
    const gained = s.maxHp - this.stats.maxHp;
    this.stats = s;
    // gaining max hp also grants that hp (feels good), losing max hp keeps ratio
    this.hp = gained > 0 ? Math.min(s.maxHp, this.hp + gained) : Math.min(s.maxHp, ratio * s.maxHp);
    this.visual.setSize(s.size);
  }

  heal(amount: number): number {
    if (amount <= 0 || !this.alive) return 0;
    const before = this.hp;
    this.hp = Math.min(this.stats.maxHp, this.hp + amount * this.stats.healing);
    return this.hp - before;
  }

  /** returns true if a dash actually started */
  tryDash(): boolean {
    if (this.dashCd > 0 || this.dashing || !this.alive) return false;
    this.dashTimer = 0.2;
    this.dashCd = this.stats.dashCooldown;
    this.dashDX = this.dirX;
    this.dashDY = this.dirY;
    this.invuln = Math.max(this.invuln, 0.3);
    return true;
  }

  update(dt: number, input: InputState) {
    const s = this.stats;
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hurtCooldown > 0) this.hurtCooldown -= dt;
    if (this.buffs.timer > 0) {
      this.buffs.timer -= dt;
      if (this.buffs.timer <= 0) this.buffs = { attackSpeed: 1, lifesteal: 0, speed: 1, timer: 0 };
    }

    let mx = input.moveX, my = input.moveY;
    const mag = Math.min(1, Math.hypot(mx, my));
    if (mag > 0.01) {
      this.dirX = mx / Math.hypot(mx, my);
      this.dirY = my / Math.hypot(mx, my);
    }

    if (this.dashing) {
      this.dashTimer -= dt;
      const sp = s.moveSpeed * 4.2 * s.dashPower;
      this.vx = this.dashDX * sp;
      this.vy = this.dashDY * sp;
    } else {
      const speed = s.moveSpeed * this.buffs.speed;
      const tx = mag > 0.01 ? (mx / Math.hypot(mx, my)) * speed * mag : 0;
      const ty = mag > 0.01 ? (my / Math.hypot(mx, my)) * speed * mag : 0;
      const accel = mag > 0.01 ? 14 : 10;
      const k = 1 - Math.exp(-accel * dt);
      this.vx += (tx - this.vx) * k;
      this.vy += (ty - this.vy) * k;
    }

    const ox = this.x, oy = this.y;
    this.x = Phaser.Math.Clamp(this.x + this.vx * dt, 30, WORLD.W - 30);
    this.y = Phaser.Math.Clamp(this.y + this.vy * dt, 30, WORLD.H - 30);
    this.distanceTravelled += Math.hypot(this.x - ox, this.y - oy);

    if (s.regen > 0 && this.alive) this.heal(s.regen * dt);

    const moving = Math.hypot(this.vx, this.vy) > 20;
    const lookX = input.aiming ? input.aimX : this.dirX;
    const lookY = input.aiming ? input.aimY : this.dirY;
    const blink = this.invuln > 0 && !this.dashing && Math.floor(this.invuln * 20) % 2 === 0;
    this.visual.update(dt, moving, input.aiming ? input.aimX : this.vx / 100, lookX, lookY, blink ? 0.45 : 1);
    this.visual.setPosition(this.x, this.y);
  }
}
