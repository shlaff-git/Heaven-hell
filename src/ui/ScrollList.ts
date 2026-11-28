import Phaser from 'phaser';

/** A vertically scrolling, masked region with drag + inertia. Tap targets inside still work (drags cancel taps). */
export class ScrollList {
  container: Phaser.GameObjects.Container;
  private minY = 0;
  private vel = 0;
  private dragging = false;
  private lastY = 0;
  private moved = 0;

  constructor(private scene: Phaser.Scene, private top: number, private bottom: number) {
    this.container = scene.add.container(0, 0);
    const mask = scene.make.graphics({}, false);
    mask.fillStyle(0xffffff).fillRect(0, top, scene.scale.width, bottom - top);
    this.container.setMask(mask.createGeometryMask());
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.y > top && p.y < bottom) { this.dragging = true; this.lastY = p.y; this.vel = 0; this.moved = 0; } });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.dragging || !p.isDown) return;
      const dy = p.y - this.lastY; this.lastY = p.y; this.moved += Math.abs(dy);
      this.container.y = Phaser.Math.Clamp(this.container.y + dy, this.minY, 0);
      this.vel = dy;
    });
    scene.input.on('pointerup', () => { this.dragging = false; });
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.container.y = Phaser.Math.Clamp(this.container.y - dy, this.minY, 0); });
    scene.events.on('update', () => {
      if (!this.dragging && Math.abs(this.vel) > 0.1) { this.container.y = Phaser.Math.Clamp(this.container.y + this.vel, this.minY, 0); this.vel *= 0.92; }
    });
  }

  /** true if the current gesture was a scroll rather than a tap */
  get wasDrag() { return this.moved > 12; }

  add(...objs: Phaser.GameObjects.GameObject[]) { this.container.add(objs); }

  setContentBottom(y: number) { this.minY = Math.min(0, this.bottom - y - 20); }
}
