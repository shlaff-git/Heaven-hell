import Phaser from 'phaser';
import { AFFINITY_COLORS, RARITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { EVOLUTION_MAP } from '../data/evolutions';
import { button, dim, formatTime, frame, text } from '../ui/UI';
import { settingsToggles, SETTINGS_ROWS } from '../ui/SettingsPanel';
import { ABYSS_ATTACK_LEVEL } from '../systems/EvolutionSystem';
import { levelText } from '../data/evoTypes';
import type { GameScene } from './GameScene';

/**
 * Pause: about getting back into the run. Your build (tap an icon for its current effect), your realm
 * balance and key stats; settings sit behind the gear, and abandoning needs a second tap.
 */
export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }

  create(data: { page?: 'main' | 'settings' } = {}) {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    const game = this.scene.get('Game') as GameScene;
    dim(this, 0.88);
    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    if (data.page === 'settings') return this.settingsPage(W, H, u);

    const cw = Math.min(W - 24 * u, 420 * u);
    const x0 = (W - cw) / 2;
    let y = ins.top + 34 * u;
    text(this, W / 2, y, 'PAUSED', 30 * u, '#ffe9a0', { title: true, stroke: true });
    // gear: settings live one tap away instead of filling the screen
    const gs = 40 * u, gx = W - x0 - gs / 2, gy = y;
    button(this, gx, gy, gs, gs, '⚙', () => this.scene.restart({ page: 'settings' }), { style: 'secondary', size: 22 * u });
    y += 28 * u;
    const r = game.run;
    text(this, W / 2, y, `${formatTime(r.time)}  ·  Level ${r.level}  ·  ${r.kills} slain`, 13 * u, '#cbbfd8', { bold: true });
    y += 22 * u;

    // ── realm balance: what you are becoming ──
    const ev = game.evo;
    const balH = 54 * u;
    frame(this, x0, y, cw, balH, ev.abyssAwake ? AFFINITY_COLORS.abyss : 0x4a3a5a, u);
    const bw = cw - 36 * u, bx = x0 + 18 * u, by = y + 32 * u;
    const tot = Math.max(1, ev.heaven + ev.hell);
    const g = this.add.graphics();
    g.fillStyle(0x0b0812, 1).fillRoundedRect(bx, by - 5 * u, bw, 10 * u, 5 * u);
    if (ev.heaven) g.fillStyle(AFFINITY_COLORS.heaven, 1).fillRoundedRect(bx, by - 5 * u, (bw * ev.heaven) / tot, 10 * u, 5 * u);
    if (ev.hell) g.fillStyle(AFFINITY_COLORS.hell, 1).fillRoundedRect(bx + bw - (bw * ev.hell) / tot, by - 5 * u, (bw * ev.hell) / tot, 10 * u, 5 * u);
    text(this, bx, y + 15 * u, `HEAVEN ${ev.heaven}`, 11 * u, hex(AFFINITY_COLORS.heaven), { bold: true, origin: [0, 0.5] });
    text(this, bx + bw, y + 15 * u, `${ev.hell} HELL`, 11 * u, hex(AFFINITY_COLORS.hell), { bold: true, origin: [1, 0.5] });
    const ap = ev.abyssProgress();
    const abyss = ev.abyssAwake ? 'ABYSS AWAKE' : `Abyss: Heaven attack ${Math.min(ap.heaven, ABYSS_ATTACK_LEVEL)}/${ABYSS_ATTACK_LEVEL} · Hell attack ${Math.min(ap.hell, ABYSS_ATTACK_LEVEL)}/${ABYSS_ATTACK_LEVEL}`;
    text(this, W / 2, y + 15 * u, abyss, 10 * u, ev.abyssAwake ? hex(AFFINITY_COLORS.abyss) : '#8a7f98', { bold: true });
    y += balH + 10 * u;

    // ── stats ──
    const s = game.player.stats;
    const lines = [
      ['Health', `${Math.round(game.player.hp)} / ${Math.round(s.maxHp)}`], ['Damage', `${Math.round(s.damage * 100)}%`],
      ['Attack speed', `${Math.round(s.attackSpeed * 100)}%`], ['Speed', `${Math.round(s.moveSpeed)}`],
      ['Critical', `${Math.round(s.critChance * 100)}% ×${s.critMult.toFixed(2)}`], ['Armour', `${Math.round(s.armor * 100)}%`],
      ['Regen', `${s.regen.toFixed(1)}/s`], ['Lifesteal', `${Math.round(s.lifesteal * 100)}%`],
    ];
    const rowH = 19 * u;
    const statH = Math.ceil(lines.length / 2) * rowH + 16 * u;
    frame(this, x0, y, cw, statH, 0x4a3a5a, u);
    const colW = (cw - 24 * u) / 2;
    lines.forEach(([k, v], i) => {
      const cx = x0 + 12 * u + (i % 2) * colW, cy = y + 8 * u + rowH / 2 + Math.floor(i / 2) * rowH;
      text(this, cx + 6 * u, cy, k, 11.5 * u, '#9a8fa8', { origin: [0, 0.5] });
      text(this, cx + colW - 10 * u, cy, v, 11.5 * u, '#f3e6c4', { bold: true, origin: [1, 0.5] });
    });
    y += statH + 10 * u;

    // ── bottom buttons (laid out first so the build fills whatever is left) ──
    const bh = 50 * u;
    const bottom = H - ins.bottom - 18 * u;
    const resumeY = bottom - bh - 10 * u - 40 * u;
    button(this, W / 2, resumeY + bh / 2, Math.min(cw, 300 * u), bh, 'RESUME', () => this.resume(), { style: 'primary' });
    let armed = false;
    const ab = button(this, W / 2, bottom - 20 * u, Math.min(cw * 0.6, 200 * u), 40 * u, 'Abandon run', () => {
      if (!armed) { armed = true; ab.setLabel('Tap again to abandon'); this.time.delayedCall(2500, () => { armed = false; ab.setLabel('Abandon run'); }); return; }
      this.scene.stop();
      this.scene.resume('Game');
      game.endRun(false);
    }, { style: 'danger', size: 13 * u });

    // ── build: icon grid sized to the space left; tap an icon for its current effect ──
    const ids = ev.order;
    const perkLine = (() => {
      if (!ev.perks.length) return '';
      const counts = new Map<string, { n: number; name: string }>();
      for (const { perk } of ev.perks) { const c = counts.get(perk.id); if (c) c.n++; else counts.set(perk.id, { n: 1, name: perk.name }); }
      return [...counts.values()].map((c) => `✦ ${c.name}${c.n > 1 ? ` ×${c.n}` : ''}`).join('   ');
    })();
    const buildTop = y, buildBottom = resumeY - 10 * u;
    const head = 30 * u, infoH = 34 * u;
    const perkT = perkLine ? text(this, W / 2, 0, perkLine, 11 * u, '#e0b0ff', { bold: true, wrap: cw - 28 * u }).setVisible(false) : null;
    const perkH = perkT ? perkT.height + 8 * u : 0;
    const gridH = Math.max(40 * u, buildBottom - buildTop - head - infoH - perkH - 10 * u);
    const gap = 6 * u;
    // the biggest tile size that fits every evolution
    let size = 44 * u;
    const fits = (sz: number) => { const per = Math.max(1, Math.floor((cw - 24 * u + gap) / (sz + gap))); return Math.ceil(ids.length / per) * (sz + gap) <= gridH; };
    while (size > 22 * u && !fits(size)) size -= 2 * u;
    const per = Math.max(1, Math.floor((cw - 24 * u + gap) / (size + gap)));
    const rows = Math.max(1, Math.ceil(ids.length / per));
    const panelH = head + rows * (size + gap) + infoH + perkH + 6 * u;
    frame(this, x0, buildTop, cw, panelH, 0xe8c66a, u);
    text(this, x0 + 16 * u, buildTop + 16 * u, 'YOUR EVOLUTIONS', 13 * u, '#e8c66a', { title: true, origin: [0, 0.5] });
    text(this, x0 + cw - 16 * u, buildTop + 16 * u, `${ids.length}`, 12 * u, '#cbbfd8', { bold: true, origin: [1, 0.5] });
    const infoY = buildTop + head + rows * (size + gap) + infoH / 2;
    const info = text(this, W / 2, infoY, ids.length ? 'Tap an evolution to see what it does now' : 'No evolutions yet. Eat to grow!', 11 * u, '#8a7f98', { bold: true, wrap: cw - 28 * u });
    const sel = this.add.graphics();
    const rowW = Math.min(per, ids.length) * (size + gap) - gap;
    ids.forEach((id, i) => {
      const def = EVOLUTION_MAP[id];
      const ac = AFFINITY_COLORS[def.affinity];
      const cx = W / 2 - rowW / 2 + (i % per) * (size + gap) + size / 2;
      const cy = buildTop + head + Math.floor(i / per) * (size + gap) + size / 2;
      const tg = this.add.graphics();
      tg.fillStyle(0x0b0812, 1).fillCircle(cx, cy, size / 2).lineStyle(2 * u, ac, 1).strokeCircle(cx, cy, size / 2);
      this.add.image(cx, cy, def.icon).setDisplaySize(size * 0.6, size * 0.6).setTint(ac);
      // level badge
      const lv = ev.level(id), br = Math.max(7 * u, size * 0.2);
      tg.fillStyle(0x0b0812, 1).fillCircle(cx + size * 0.36, cy + size * 0.36, br).lineStyle(1.5 * u, lv >= def.maxLevel ? 0xffd27a : ac, 1).strokeCircle(cx + size * 0.36, cy + size * 0.36, br);
      text(this, cx + size * 0.36, cy + size * 0.36, lv >= def.maxLevel ? '★' : String(lv), br * 1.15, lv >= def.maxLevel ? '#ffd27a' : '#f3e6c4', { bold: true });
      this.add.zone(cx, cy, size + gap, size + gap).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        sel.clear().lineStyle(2.5 * u, 0xffffff, 1).strokeCircle(cx, cy, size / 2 + 3 * u);
        const now = levelText(def, lv, ev.branch(id)) || def.levels[lv - 1] || '';
        info.setText(`${def.name} · Lv ${lv}${lv >= def.maxLevel ? ' (max)' : ''}\n${now}`).setColor(hex(RARITY_COLORS[def.rarity]));
      });
    });
    if (perkT) perkT.setPosition(W / 2, infoY + infoH / 2 + perkH / 2).setVisible(true).setDepth(5);
  }

  private settingsPage(W: number, H: number, u: number) {
    const ins = Layout.insets;
    const bw = Math.min(W - 60 * u, 320 * u), h = 44 * u, gap = 10 * u;
    const blockH = SETTINGS_ROWS * h + (SETTINGS_ROWS - 1) * gap;
    const top = Math.max(ins.top + 90 * u, H / 2 - blockH / 2 - 30 * u);
    text(this, W / 2, top - 50 * u, 'SETTINGS', 26 * u, '#ffe9a0', { title: true, stroke: true });
    frame(this, W / 2 - bw / 2 - 14 * u, top - 14 * u, bw + 28 * u, blockH + 28 * u, 0x6a5a80, u);
    settingsToggles(this, W / 2, top, bw, h, gap);
    button(this, W / 2, top + blockH + 50 * u, Math.min(bw, 260 * u), 48 * u, 'BACK', () => this.scene.restart({ page: 'main' }), { style: 'primary' });
  }

  private resume() {
    this.scene.resume('Game');
    this.scene.stop();
  }
}
