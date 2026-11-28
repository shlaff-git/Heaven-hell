import Phaser from 'phaser';
import { hex } from '../config';
import { Layout } from '../core/Layout';
import { Sfx } from '../core/Audio';
import type { Tone } from '../data/pois';
import { button, dim, text } from '../ui/UI';
import type { GameScene } from './GameScene';

const TONE: Record<Tone, { line: number; fill: number; label: string }> = {
  good: { line: 0x7affc0, fill: 0x102a20, label: 'BLESSING' },
  risky: { line: 0xffc23a, fill: 0x2a2010, label: 'GAMBLE' },
  dark: { line: 0xff4a5a, fill: 0x2a0c10, label: 'DARK BARGAIN' },
};

/** Choice screen for a point of interest. */
export class PoiScene extends Phaser.Scene {
  private done = false;
  constructor() { super('Poi'); }

  create(data: { index: number }) {
    this.done = false;
    const game = this.scene.get('Game') as GameScene;
    const poi = game.world.pois[data.index];
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    dim(this, 0.88);
    let y = ins.top + 30 * u;
    const img = this.add.image(W / 2, y + 50 * u, poi.def.texture).setOrigin(0.5, 0.5);
    img.setScale(Math.min((110 * u) / img.height, (180 * u) / img.width));
    this.add.image(W / 2, y + 50 * u, 'soft').setDisplaySize(200 * u, 200 * u).setTint(poi.def.glow).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD);
    y += 116 * u;
    text(this, W / 2, y, poi.def.name.toUpperCase(), 22 * u, hex(poi.def.glow), { title: true, stroke: true, wrap: W - 40 * u });
    y += 28 * u;
    text(this, W / 2, y, poi.def.flavor, 13 * u, '#cbbfd8', { wrap: W - 50 * u });
    y += 30 * u;

    const cw = Math.min(W - 28 * u, 440 * u);
    const leaveH = 48 * u;
    const avail = H - ins.bottom - 20 * u - leaveH - 14 * u - y;
    const n = poi.def.choices.length;
    const gap = 10 * u;
    const ch = Math.min(112 * u, (avail - gap * (n - 1)) / n);
    const armAt = performance.now() + 450;
    poi.def.choices.forEach((c, i) => {
      const cy = y + ch / 2 + i * (ch + gap);
      const tone = TONE[c.tone];
      const blocked = c.blocked?.(game) ?? null;
      const cont = this.add.container(W / 2, cy).setAlpha(0);
      const g = this.add.graphics();
      const draw = (hl: boolean) => {
        g.clear();
        g.fillStyle(hl ? 0x2a2236 : tone.fill, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 14 * u);
        g.lineStyle(2.5 * u, blocked ? 0x4a4058 : tone.line, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 14 * u);
      };
      draw(false);
      cont.add(g);
      cont.add(text(this, -cw / 2 + 16 * u, -ch / 2 + 18 * u, c.label, 17 * u, blocked ? '#6a6078' : '#fff6e0', { title: true, origin: [0, 0.5] }));
      cont.add(text(this, cw / 2 - 16 * u, -ch / 2 + 18 * u, tone.label, 10 * u, hex(blocked ? 0x6a6078 : tone.line), { bold: true, origin: [1, 0.5] }));
      cont.add(text(this, -cw / 2 + 16 * u, -ch / 2 + 36 * u, blocked ?? c.desc, 12.5 * u, blocked ? '#6a6078' : '#e6dcf0', { origin: [0, 0], align: 'left', wrap: cw - 32 * u }));
      this.tweens.add({ targets: cont, alpha: 1, delay: 80 + i * 80, duration: 250 });
      if (blocked) return;
      const zone = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
      cont.add(zone);
      let down = false;
      zone.on('pointerdown', () => { if (performance.now() >= armAt && !this.done) { down = true; draw(true); } });
      zone.on('pointerout', () => { down = false; draw(false); });
      zone.on('pointerup', () => { if (down && !this.done) { Sfx.select(); this.finish(game, data.index, i); } });
    });
    button(this, W / 2, H - ins.bottom - 20 * u - leaveH / 2, Math.min(220 * u, W * 0.6), leaveH, 'LEAVE', () => this.finish(game, data.index, -1), { style: 'secondary', size: 16 * u });
  }

  private finish(game: GameScene, index: number, choice: number) {
    if (this.done) return;
    this.done = true;
    this.scene.stop();
    this.scene.resume('Game');
    game.poi.resolve(index, choice);
  }
}
