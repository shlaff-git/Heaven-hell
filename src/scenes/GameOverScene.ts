import Phaser from 'phaser';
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
    y += 34 * u;
    const line = end ? end.line : DEATH_LINES[Math.floor(Math.random() * DEATH_LINES.length)];
    text(this, W / 2, y, line, 14 * u, '#cbbfd8', { bold: true, wrap: W - 40 * u });

    // the creature you became
    const compact = H / u < 760;
    y += (compact ? 96 : 120) * u;
    const glow = this.add.image(W / 2, y, 'soft').setDisplaySize(190 * u, 190 * u).setTint(data.build.hell > data.build.heaven ? 0xff5a3a : 0xffe9a0).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.2, duration: 1200, yoyo: true, repeat: -1 });
    this.visual = new PlayerVisual(this, W / 2, y);
    this.visual.setBuild(data.build);
    this.visual.root.setScale((compact ? 2.9 : 3.6) * u);
    y += (compact ? 62 : 84) * u;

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

    // build icons
    const size = 30 * u;
    const per = Math.max(1, Math.floor((W - 40 * u) / (size + 6 * u)));
    data.order.forEach((id, i) => {
      const def = EVOLUTION_MAP[id];
      const n = Math.min(per, data.order.length);
      const cx = W / 2 - ((n - 1) * (size + 6 * u)) / 2 + (i % per) * (size + 6 * u);
      const cy = y + size / 2 + Math.floor(i / per) * (size + 8 * u);
      this.add.circle(cx, cy, size / 2, 0x0b0812).setStrokeStyle(2 * u, AFFINITY_COLORS[def.affinity]);
      this.add.image(cx, cy, def.icon).setDisplaySize(size * 0.62, size * 0.62).setTint(AFFINITY_COLORS[def.affinity]);
      text(this, cx + size * 0.38, cy + size * 0.38, String(data.build.levels[id]), 9 * u, '#ffffff', { bold: true, stroke: true });
    });
    y += Math.ceil(data.order.length / per) * (size + 8 * u) + 10 * u;

    text(this, W / 2, y, `+${data.essenceEarned} Essence   (total ${SaveManager.data.essence})`, 15 * u, '#c9a2ff', { bold: true });
    y += 22 * u;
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
    if (newTrophies.length) notes.push(`Trophy reward${newTrophies.length > 1 ? 's' : ''} waiting in the Sanctum: ${newTrophies.map((t) => t.name).join(', ')}`);
    if (r.bossesDefeated.length && !data.victory) notes.push(`Bosses slain: ${r.bossesDefeated.map((b) => ENEMY_MAP[b].name.replace('The ', '')).join(', ')}`);
    if (notes.length) { const nt = text(this, W / 2, y - 6 * u, notes.join('\n'), 12 * u, '#ffd27a', { bold: true, wrap: W - 40 * u, origin: [0.5, 0] }); y += nt.height + 6 * u; }
    if (m.gained > 0 && m.levelAfter < MASTERY_STEPS.length) {
      text(this, W / 2, y, `${CREATURE_MAP[m.creature].name} mastery +${m.gained}  (${m.after} / ${MASTERY_STEPS[m.levelAfter]} for ${MASTERY_REWARDS[m.levelAfter].toLowerCase()})`, 11 * u, '#b8acc8', { bold: true, wrap: W - 40 * u });
      y += 18 * u;
    }
    if (r.discoveries.length) {
      text(this, W / 2, y, `${r.discoveries.length} new evolution${r.discoveries.length > 1 ? 's' : ''} added to your Codex`, 12 * u, '#7affc0', { bold: true });
    }

    const bw = Math.min(W - 60 * u, 320 * u), bh = 58 * u;
    const by = H - ins.bottom - 28 * u - bh - 12 * u - 46 * u;
    const again = button(this, W / 2, by + bh / 2, bw, bh, data.run.daily ? 'TRY THE RITE AGAIN' : 'EVOLVE AGAIN', () => this.scene.start('Game', data.run.daily ? { daily: dailySetup(CREATURES.map((c) => c.id)) } : { creature: data.run.creature, descent: data.run.descentTier, variant: data.run.variant }), { style: 'primary', size: 22 * u });
    this.tweens.add({ targets: again, scale: 1.04, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const hw = (bw - 10 * u) / 2;
    button(this, W / 2 - hw / 2 - 5 * u, by + bh + 12 * u + 23 * u, hw, 46 * u, 'Sanctum', () => this.scene.start('Sanctum'), { style: 'heaven', size: 15 * u });
    button(this, W / 2 + hw / 2 + 5 * u, by + bh + 12 * u + 23 * u, hw, 46 * u, 'Menu', () => this.scene.start('Menu'), { style: 'secondary', size: 15 * u });
    
    this.events.once('shutdown', () => { this.visual = null; });
  }

  update(_t: number, dms: number) {
    this.visual?.update(dms / 1000, false, 1, 1, 0);
  }
}
