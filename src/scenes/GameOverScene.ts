import Phaser from 'phaser';
import { OPENS_TEXT } from '../data/unlocks';
import { AFFINITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { EVOLUTION_MAP } from '../data/evolutions';
import { PlayerVisual } from '../gfx/PlayerVisual';
import { Progression } from '../meta/Progression';
import { ENEMY_MAP } from '../data/enemies';
import { button, formatTime, realmBackdrop, text } from '../ui/UI';
import type { RunSummary } from './GameScene';
import { ENDINGS, MASTERY_REWARDS, MASTERY_STEPS, dailySetup } from '../data/replay';
import { CREATURES, CREATURE_MAP } from '../data/meta';

const compactNum = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : String(Math.round(n)));

const DEATH_LINES = [
  'Something bigger was hungrier.', 'Evolution is mostly failure.', 'The rift remembers your shape.',
  'Your bones will feed the gardens.', 'So close to becoming magnificent.', 'Next time: more eyes.',
];

export class GameOverScene extends Phaser.Scene {
  private visual: PlayerVisual | null = null;
  constructor() { super('GameOver'); }

  create(data: RunSummary) {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    realmBackdrop(this, W, H);
    Music.play('menu');
    this.add.rectangle(0, 0, W, H, 0x05030a, 0.55).setOrigin(0);
    const r = data.run;
    let y = ins.top + 46 * u;
    const end = data.ending;
    const title = end ? end.title : 'DEVOURED';
    const t = text(this, W / 2, y, title, (title.length > 10 ? 32 : 40) * u, end ? hex(end.color) : '#ff6a5a', { title: true, stroke: true });
    this.tweens.add({ targets: t, scale: { from: 1.4, to: 1 }, alpha: { from: 0, to: 1 }, duration: 500, ease: 'Back.easeOut' });
    y += 26 * u;
    const line = end ? end.line : DEATH_LINES[Math.floor(Math.random() * DEATH_LINES.length)];
    const lineT = text(this, W / 2, y, line, 14 * u, '#cbbfd8', { bold: true, wrap: W - 40 * u, origin: [0.5, 0], stroke: true }).setDepth(10);

    // the creature you became (smaller when the build is huge, so the page still fits)
    const compact = H / u < 760;
    const big = data.order.length > 24;
    const vScale = (compact ? 2.9 : 3.6) * (big ? 0.78 : 1) * u;
    y += lineT.height + 30 * vScale / u * u;
    const glow = this.add.image(W / 2, y, 'soft').setDisplaySize(190 * u, 190 * u).setTint(data.build.hell > data.build.heaven ? 0xff5a3a : 0xffe9a0).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.2, duration: 1200, yoyo: true, repeat: -1 });
    this.visual = new PlayerVisual(this, W / 2, y);
    this.visual.setBuild(data.build);
    this.visual.root.setScale(vScale);
    y += 24 * vScale / u * u;

    // stats
    const stats: [string, string, boolean?][] = [
      ['Survived', formatTime(r.time), data.newBestTime], ['Level', String(r.level), data.newBestLevel],
      ['Slain', String(r.kills)], ['Eaten', String(r.eaten)],
      ['Damage', compactNum(r.damageDealt)], ['Evolutions', String(data.order.length)],
      ['Biomes', `${r.biomesVisited.length} / 8`], ['Shrines & relics', String(r.poisUsed + r.charmed)],
    ];
    const colW = Math.min(W - 40 * u, 360 * u) / 2;
    const sx = W / 2 - colW;
    stats.forEach(([k, v, best], i) => {
      const cx = sx + (i % 2) * colW, cy = y + Math.floor(i / 2) * (compact ? 21 : 24) * u;
      text(this, cx + 8 * u, cy, k, 13 * u, '#9a8fa8', { origin: [0, 0.5] });
      text(this, cx + colW - 12 * u, cy, v + (best ? ' ★' : ''), 14 * u, best ? '#ffe27a' : '#f3e6c4', { bold: true, origin: [1, 0.5] });
    });
    y += Math.ceil(stats.length / 2) * (compact ? 21 : 24) * u + 8 * u;
    if (!data.victory) {
      const k = Math.min(1, (r.bossesDefeated?.length ?? 0) / 10);
      const bw = Math.min(W - 60 * u, 320 * u);
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.6).fillRoundedRect(W / 2 - bw / 2, y, bw, 8 * u, 4 * u);
      g.fillGradientStyle(0x8a5cff, 0xe8c66a, 0x8a5cff, 0xe8c66a, 1).fillRect(W / 2 - bw / 2, y, bw * k, 8 * u);
      text(this, W / 2, y + 20 * u, `${Math.round(k * 100)}% of the way to the Archfiend`, 11 * u, '#9a8fa8');
      y += 40 * u;
    }

    // everything below the icons is laid out first, so the icons can shrink to fit the space that is left
    const bw = Math.min(W - 60 * u, 320 * u), bh = 58 * u;
    const by = H - ins.bottom - 28 * u - bh - 12 * u - 46 * u;
    const lower = this.lowerBlock(data, W, u);
    const lowerH = lower.reduce((a, o) => a + o.h, 0);
    const budget = by - 10 * u - lowerH - y;
    let size = 30 * u, per = 1, rows = 1;
    for (; size >= 16 * u; size -= 2 * u) {
      per = Math.max(1, Math.floor((W - 40 * u) / (size + 6 * u)));
      rows = Math.ceil(data.order.length / per);
      if (rows * (size + 8 * u) <= budget) break;
    }
    const maxRows = Math.max(1, Math.floor(budget / (size + 8 * u)));
    const shown = data.order.length > maxRows * per ? maxRows * per - 1 : data.order.length;
    data.order.slice(0, shown).forEach((id, i) => {
      const def = EVOLUTION_MAP[id];
      const n = Math.min(per, data.order.length);
      const cx = W / 2 - ((n - 1) * (size + 6 * u)) / 2 + (i % per) * (size + 6 * u);
      const cy = y + size / 2 + Math.floor(i / per) * (size + 8 * u);
      this.add.circle(cx, cy, size / 2, 0x0b0812).setStrokeStyle(2 * u, AFFINITY_COLORS[def.affinity]);
      this.add.image(cx, cy, def.icon).setDisplaySize(size * 0.62, size * 0.62).setTint(AFFINITY_COLORS[def.affinity]);
      text(this, cx + size * 0.38, cy + size * 0.38, String(data.build.levels[id]), Math.max(7 * u, (9 * size) / 30), '#ffffff', { bold: true, stroke: true });
    });
    if (shown < data.order.length) {
      const i = shown, n = Math.min(per, data.order.length);
      const cx = W / 2 - ((n - 1) * (size + 6 * u)) / 2 + (i % per) * (size + 6 * u), cy = y + size / 2 + Math.floor(i / per) * (size + 8 * u);
      text(this, cx, cy, `+${data.order.length - shown}`, 11 * u, '#cbbfd8', { bold: true });
    }
    y += Math.ceil(Math.min(data.order.length, shown + 1) / per) * (size + 8 * u) + 6 * u;
    for (const o of lower) { o.obj.setY(y + o.h / 2); y += o.h; }

    const again = button(this, W / 2, by + bh / 2, bw, bh, data.run.daily ? 'TRY THE RITE AGAIN' : 'EVOLVE AGAIN', () => this.scene.start('Game', data.run.daily ? { daily: dailySetup(CREATURES.map((c) => c.id)) } : { creature: data.run.creature, descent: data.run.descentTier, variant: data.run.variant }), { style: 'primary', size: 22 * u });
    this.tweens.add({ targets: again, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const hw = (bw - 10 * u) / 2;
    button(this, W / 2 - hw / 2 - 5 * u, by + bh + 12 * u + 23 * u, hw, 46 * u, 'Sanctum', () => this.scene.start('Sanctum'), { style: 'heaven', size: 15 * u });
    button(this, W / 2 + hw / 2 + 5 * u, by + bh + 12 * u + 23 * u, hw, 46 * u, 'Menu', () => this.scene.start('Menu'), { style: 'secondary', size: 15 * u });
    
    this.events.once('shutdown', () => { this.visual = null; });
  }

  /** essence, unlock notes, mastery and Codex lines (created now, positioned by the caller) */
  private lowerBlock(data: RunSummary, W: number, u: number): { obj: Phaser.GameObjects.Text; h: number }[] {
    const r = data.run, end = data.ending;
    const out: { obj: Phaser.GameObjects.Text; h: number }[] = [];
    const add = (t: Phaser.GameObjects.Text, pad = 6) => { out.push({ obj: t, h: t.height + pad * u }); };
    add(text(this, W / 2, 0, `+${data.essenceEarned} Essence   (total ${SaveManager.data.essence})`, 15 * u, '#c9a2ff', { bold: true }));
    const unlockedNow = Progression.checkAchievements();
    const notes: string[] = [];
    if (end && data.endingNew) notes.push(`NEW ENDING · ${Object.keys(SaveManager.data.meta.endings).length} / ${ENDINGS.length} found (+${end.reward})`);
    if (data.firstClear) notes.push(`First clear of Descent ${r.descentTier} (+${data.firstClear})`);
    if (data.descentUnlocked) notes.push(`Descent ${r.descentTier + 1} unlocked!`);
    const m = data.mastery;
    if (m.levelAfter > m.levelBefore) notes.push(`${CREATURE_MAP[m.creature].name} mastery ${m.levelAfter}: ${MASTERY_REWARDS[m.levelAfter - 1]} unlocked!`);
    if (data.dailyResult) notes.unshift(`DAILY RITE · ${data.dailyResult.text}${data.dailyResult.best ? '  ★ today\'s best' : ''}`);
    for (const n of unlockedNow) notes.push(`${n} unlocked!`);
    const newTrophies = Progression.claimableTrophies();
    if (newTrophies.length) notes.push(`${newTrophies.length} trophy reward${newTrophies.length > 1 ? 's' : ''} to claim in the Sanctum`);
    if (r.bossesDefeated.length && !data.victory) notes.push(`Bosses slain: ${r.bossesDefeated.map((b) => ENEMY_MAP[b].name.replace('The ', '')).join(', ')}`);
    if (notes.length) add(text(this, W / 2, 0, notes.join('\n'), 12 * u, '#ffd27a', { bold: true, wrap: W - 40 * u }));
    // discoveries: what this run unsealed for future runs
    const unsealed = data.unsealed ?? [];
    const evos = unsealed.flatMap((dd) => dd.evos.map((e) => EVOLUTION_MAP[e].name));
    const opens = unsealed.filter((dd) => dd.opens).map((dd) => OPENS_TEXT[dd.opens!]);
    const ul = [...(evos.length ? [`UNSEALED · ${evos.join(', ')}`] : []), ...opens];
    if (ul.length) add(text(this, W / 2, 0, ul.join('\n'), 12 * u, '#7affc0', { bold: true, wrap: W - 40 * u }));
    if (m.gained > 0 && m.levelAfter < MASTERY_STEPS.length) add(text(this, W / 2, 0, `${CREATURE_MAP[m.creature].name} mastery +${m.gained}  (${m.after} / ${MASTERY_STEPS[m.levelAfter]} for ${MASTERY_REWARDS[m.levelAfter].toLowerCase()})`, 11 * u, '#b8acc8', { bold: true, wrap: W - 40 * u }), 4);
    if (r.discoveries.length) add(text(this, W / 2, 0, `${r.discoveries.length} new evolution${r.discoveries.length > 1 ? 's' : ''} added to your Codex`, 12 * u, '#7affc0', { bold: true }), 4);
    return out;
  }

  update(_t: number, dms: number) {
    this.visual?.update(dms / 1000, false, 1, 1, 0);
  }
}
