import Phaser from 'phaser';
import type { InputState } from '../core/types';
import { Sfx } from '../core/Audio';

export interface ControlLayout {
  u: number;
  w: number;
  h: number;
  topReserved: number;       // y below which touches count as gameplay
  dash: { x: number; y: number; r: number };
  ult: { x: number; y: number; r: number };
  pause: { x: number; y: number; r: number };
  stickHome: { x: number; y: number };
}

/**
 * Thumb controls:
 *  - left side: floating virtual joystick (appears wherever the thumb lands)
 *  - right side: drag anywhere to aim manually (otherwise auto-targeting)
 *  - dash / ultimate buttons bottom-right, pause top-right
 * Keyboard fallback for desktop: WASD/arrows, Space = dash, E = ultimate, Esc = pause.
 */
export class Controls {
  private stickId = -1;
  private aimId = -1;
  private stickBase = { x: 0, y: 0 };
  private stickPos = { x: 0, y: 0 };
  private aimBase = { x: 0, y: 0 };
  private aimPos = { x: 0, y: 0 };
  private gfx: Phaser.GameObjects.Graphics;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  ultEnabled = false;
  onPause: () => void = () => {};
  pressed = { dash: 0, ult: 0 };

  constructor(private scene: Phaser.Scene, public input: InputState, public L: ControlLayout) {
    this.gfx = scene.add.graphics().setDepth(50);
    const inp = scene.input;
    if (inp.manager.pointersTotal < 4) inp.addPointer(4 - inp.manager.pointersTotal);
    inp.on('pointerdown', this.down, this);
    inp.on('pointermove', this.move, this);
    inp.on('pointerup', this.up, this);
    inp.on('pointerupoutside', this.up, this);
    if (scene.input.keyboard) {
      const kb = scene.input.keyboard;
      for (const k of ['W', 'A', 'S', 'D', 'UP', 'DOWN', 'LEFT', 'RIGHT', 'SPACE', 'E', 'Q', 'ESC', 'P', 'SHIFT']) this.keys[k] = kb.addKey(k, false);
      kb.on('keydown-SPACE', () => this.dash());
      kb.on('keydown-SHIFT', () => this.dash());
      kb.on('keydown-E', () => this.ult());
      kb.on('keydown-Q', () => this.ult());
      kb.on('keydown-ESC', () => this.onPause());
      kb.on('keydown-P', () => this.onPause());
    }
  }

  private inCircle(x: number, y: number, c: { x: number; y: number; r: number }, pad = 1.25) {
    return (x - c.x) ** 2 + (y - c.y) ** 2 <= (c.r * pad) ** 2;
  }

  private dash() { this.input.dashQueued = true; this.pressed.dash = 0.15; }
  private ult() { if (this.ultEnabled) { this.input.ultQueued = true; this.pressed.ult = 0.15; } }

  private down(p: Phaser.Input.Pointer) {
    Sfx.unlock();
    const { x, y } = p;
    const L = this.L;
    if (this.inCircle(x, y, L.pause, 1.5)) { this.onPause(); return; }
    if (this.inCircle(x, y, L.dash)) { this.dash(); return; }
    if (this.ultEnabled && this.inCircle(x, y, L.ult)) { this.ult(); return; }
    if (y < L.topReserved) return;
    if (x < L.w * 0.55) {
      if (this.stickId !== -1) return;
      this.stickId = p.id;
      const m = L.u * 60;
      this.stickBase = { x: Phaser.Math.Clamp(x, m, L.w * 0.55 - m * 0.3), y: Phaser.Math.Clamp(y, L.topReserved + m, L.h - m * 0.8) };
      this.stickPos = { x, y };
      this.updateStick();
    } else {
      if (this.aimId !== -1) return;
      this.aimId = p.id;
      this.aimBase = { x, y };
      this.aimPos = { x, y };
    }
  }

  private move(p: Phaser.Input.Pointer) {
    if (p.id === this.stickId) { this.stickPos = { x: p.x, y: p.y }; this.updateStick(); }
    else if (p.id === this.aimId) {
      this.aimPos = { x: p.x, y: p.y };
      const dx = p.x - this.aimBase.x, dy = p.y - this.aimBase.y;
      const d = Math.hypot(dx, dy);
      if (d > this.L.u * 12) { this.input.aiming = true; this.input.aimX = dx / d; this.input.aimY = dy / d; }
    }
  }

  private up(p: Phaser.Input.Pointer) {
    if (p.id === this.stickId) { this.stickId = -1; this.input.moveX = 0; this.input.moveY = 0; }
    if (p.id === this.aimId) { this.aimId = -1; this.input.aiming = false; }
  }

  private updateStick() {
    const R = this.L.u * 52;
    let dx = this.stickPos.x - this.stickBase.x, dy = this.stickPos.y - this.stickBase.y;
    const d = Math.hypot(dx, dy);
    // let the base follow if the thumb drifts far (comfortable on small phones)
    if (d > R * 1.6) {
      const k = (d - R * 1.6) / d;
      this.stickBase.x += dx * k; this.stickBase.y += dy * k;
      dx = this.stickPos.x - this.stickBase.x; dy = this.stickPos.y - this.stickBase.y;
    }
    const dd = Math.hypot(dx, dy);
    const mag = Math.min(1, dd / R);
    const dead = 0.12;
    if (mag < dead) { this.input.moveX = 0; this.input.moveY = 0; return; }
    const m = (mag - dead) / (1 - dead);
    this.input.moveX = (dx / dd) * Math.min(1, m * 1.15);
    this.input.moveY = (dy / dd) * Math.min(1, m * 1.15);
  }

  reset() {
    this.stickId = -1; this.aimId = -1;
    Object.assign(this.input, { moveX: 0, moveY: 0, aiming: false, dashQueued: false, ultQueued: false });
  }

  update(dt: number) {
    if (this.pressed.dash > 0) this.pressed.dash -= dt;
    if (this.pressed.ult > 0) this.pressed.ult -= dt;
    // keyboard movement (merged with stick when stick idle)
    if (this.stickId === -1 && this.scene.input.keyboard) {
      const k = this.keys;
      let x = 0, y = 0;
      if (k.A.isDown || k.LEFT.isDown) x -= 1;
      if (k.D.isDown || k.RIGHT.isDown) x += 1;
      if (k.W.isDown || k.UP.isDown) y -= 1;
      if (k.S.isDown || k.DOWN.isDown) y += 1;
      const d = Math.hypot(x, y);
      this.input.moveX = d ? x / d : 0;
      this.input.moveY = d ? y / d : 0;
    }
    // draw sticks
    const g = this.gfx;
    const u = this.L.u;
    g.clear();
    const R = u * 52;
    if (this.stickId !== -1) {
      g.fillStyle(0x000000, 0.25).fillCircle(this.stickBase.x, this.stickBase.y, R);
      g.lineStyle(u * 2.5, 0xf3e6c4, 0.45).strokeCircle(this.stickBase.x, this.stickBase.y, R);
      const kx = this.stickBase.x + this.input.moveX * R, ky = this.stickBase.y + this.input.moveY * R;
      g.fillStyle(0xf3e6c4, 0.55).fillCircle(kx, ky, u * 22);
      g.lineStyle(u * 2, 0xffffff, 0.7).strokeCircle(kx, ky, u * 22);
    } else {
      const h = this.L.stickHome;
      g.lineStyle(u * 2, 0xf3e6c4, 0.16).strokeCircle(h.x, h.y, R);
      g.fillStyle(0xf3e6c4, 0.12).fillCircle(h.x, h.y, u * 20);
    }
    if (this.aimId !== -1 && this.input.aiming) {
      g.lineStyle(u * 2, 0xffb0a0, 0.4).strokeCircle(this.aimBase.x, this.aimBase.y, u * 34);
      g.fillStyle(0xffb0a0, 0.45).fillCircle(this.aimBase.x + this.input.aimX * u * 34, this.aimBase.y + this.input.aimY * u * 34, u * 13);
    }
  }

  destroy() {
    const inp = this.scene.input;
    inp.off('pointerdown', this.down, this);
    inp.off('pointermove', this.move, this);
    inp.off('pointerup', this.up, this);
    inp.off('pointerupoutside', this.up, this);
  }
}
