import Phaser from 'phaser';
import { AFFINITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { EVOLUTION_MAP } from '../data/evolutions';
import { button, dim, formatTime, text } from '../ui/UI';
import { settingsToggles } from '../ui/SettingsPanel';
import type { GameScene } from './GameScene';

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    const game = this.scene.get('Game') as GameScene;
    dim(this, 0.85);
    let y = ins.top + 40 * u;
    text(this, W / 2, y, 'PAUSED', 32 * u, '#ffe9a0', { title: true, stroke: true });
    y += 30 * u;
    const r = game.run;
    text(this, W / 2, y, `${formatTime(r.time)}  ·  Level ${r.level}  ·  ${r.kills} slain`, 13 * u, '#cbbfd8', { bold: true });
    y += 30 * u;

    // stats sheet
    const s = game.player.stats;
    const lines = [
      ['Max health', `${Math.round(s.maxHp)}`], ['Damage', `${Math.round(s.damage * 100)}%`], ['Attack speed', `${Math.round(s.attackSpeed * 100)}%`],
      ['Move speed', `${Math.round(s.moveSpeed)}`], ['Critical', `${Math.round(s.critChance * 100)}% ×${s.critMult.toFixed(2)}`], ['Regeneration', `${s.regen.toFixed(1)}/s`],
      ['Armour', `${Math.round(s.armor * 100)}%`], ['Range', `${Math.round(s.range * 100)}%`], ['Lifesteal', `${Math.round(s.lifesteal * 100)}%`],
    ];
    const colW = Math.min(W - 40 * u, 360 * u) / 2;
    const sx = W / 2 - colW;
    lines.forEach(([k, v], i) => {
      const cx = sx + (i % 2) * colW, cy = y + Math.floor(i / 2) * 20 * u;
      text(this, cx + 8 * u, cy, k, 12 * u, '#9a8fa8', { origin: [0, 0.5] });
      text(this, cx + colW - 12 * u, cy, v, 12 * u, '#f3e6c4', { bold: true, origin: [1, 0.5] });
    });
    y += Math.ceil(lines.length / 2) * 20 * u + 16 * u;

    // build
    text(this, W / 2, y, game.evo.order.length ? 'YOUR EVOLUTIONS' : 'No evolutions yet — eat to grow!', 13 * u, '#e8c66a', { title: true });
    y += 20 * u;
    const size = 36 * u;
    const per = Math.max(1, Math.floor((W - 40 * u) / (size + 8 * u)));
    game.evo.order.forEach((id, i) => {
      const def = EVOLUTION_MAP[id];
      const cx = W / 2 - ((Math.min(per, game.evo.order.length) - 1) * (size + 8 * u)) / 2 + (i % per) * (size + 8 * u);
      const cy = y + size / 2 + Math.floor(i / per) * (size + 22 * u);
      this.add.circle(cx, cy, size / 2, 0x0b0812).setStrokeStyle(2 * u, AFFINITY_COLORS[def.affinity]);
      this.add.image(cx, cy, def.icon).setDisplaySize(size * 0.65, size * 0.65).setTint(AFFINITY_COLORS[def.affinity]);
      text(this, cx, cy + size / 2 + 8 * u, `${def.name.split(' ').pop()} ${game.evo.level(id)}`, 10.5 * u, hex(AFFINITY_COLORS[def.affinity]), { bold: true });
    });
    const rows = Math.ceil(game.evo.order.length / per);
    y += rows * (size + 22 * u) + 12 * u;
    // rarity perks earned this run (from epic / legendary picks)
    if (game.evo.perks.length) {
      const counts = new Map<string, { n: number; name: string; desc: string }>();
      for (const { perk } of game.evo.perks) { const c = counts.get(perk.id); if (c) c.n++; else counts.set(perk.id, { n: 1, name: perk.name, desc: perk.desc }); }
      const t = [...counts.values()].map((c) => `✦ ${c.name}${c.n > 1 ? ` ×${c.n}` : ''}`).join('   ');
      text(this, W / 2, y, t, 11.5 * u, '#e0b0ff', { bold: true, wrap: W - 40 * u });
      y += 22 * u;
    }

    const bw = Math.min(W - 60 * u, 300 * u), bh = 50 * u;
    const bottomBlock = bh + 12 * u + (4 * 40 * u + 3 * 8 * u) + 16 * u + bh;
    let by = Math.max(y, H - ins.bottom - 24 * u - bottomBlock);
    button(this, W / 2, by + bh / 2, bw, bh, 'RESUME', () => this.resume(), { style: 'primary' });
    by += bh + 12 * u;
    by += settingsToggles(this, W / 2, by, bw, 40 * u, 8 * u) + 16 * u;
    button(this, W / 2, by + bh / 2, bw, bh, 'ABANDON RUN', () => {
      this.scene.stop();
      this.scene.resume('Game');
      game.endRun(false);
    }, { style: 'danger' });

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
  }

  private resume() {
    this.scene.resume('Game');
    this.scene.stop();
  }
}
