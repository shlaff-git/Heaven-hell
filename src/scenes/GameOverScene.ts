import { L, t as tr } from '../core/i18n';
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
import { button, formatTime, frame, realmBackdrop, text } from '../ui/UI';
import { BIOME_MAP } from '../data/biomes';
import type { RunEvent, RunSummary } from './GameScene';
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
    const title = tr(end ? end.title : 'DEVOURED');
    const t = text(this, W / 2, y, title, (title.length > 10 ? 32 : 40) * u, end ? hex(end.color) : '#ff6a5a', { title: true, stroke: true });
    this.tweens.add({ targets: t, scale: { from: 1.4, to: 1 }, alpha: { from: 0, to: 1 }, duration: 500, ease: 'Back.easeOut' });
    y += 26 * u;
    const line = end ? end.line : DEATH_LINES[Math.floor(Math.random() * DEATH_LINES.length)];
    const lineT = text(this, W / 2, y, line, 14 * u, '#cbbfd8', { bold: true, wrap: W - 40 * u, origin: [0.5, 0], stroke: true }).setDepth(10);

    // ── hero: the creature you became, beside the numbers ──
    const cw = Math.min(W - 24 * u, 420 * u), x0 = (W - cw) / 2;
    y += lineT.height + 14 * u;
    const heroH = 124 * u;
    frame(this, x0, y, cw, heroH, end ? end.color : 0x6a3a4a, u);
    const vw = Math.min(140 * u, cw * 0.38);
    const vx = x0 + vw / 2 + 6 * u, vy = y + heroH / 2;
    const glow = this.add.image(vx, vy, 'soft').setDisplaySize(150 * u, 150 * u).setTint(data.build.hell > data.build.heaven ? 0xff5a3a : 0xffe9a0).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.2, duration: 1200, yoyo: true, repeat: -1 });
    this.visual = new PlayerVisual(this, vx, vy);
    this.visual.setBuild(data.build);
    this.visual.root.setScale((data.order.length > 24 ? 1.6 : 1.9) * u);
    const stats: [string, string, boolean?][] = [
      ['Survived', formatTime(r.time), data.newBestTime], ['Level', String(r.level), data.newBestLevel],
      ['Slain', String(r.kills)], ['Damage', compactNum(r.damageDealt)],
      ['Evolutions', String(data.order.length)], ['Eaten', String(r.eaten)],
      ['Biomes', `${r.biomesVisited.length} / 8`], ['Shrines & relics', String(r.poisUsed + r.charmed)],
    ];
    const sx = x0 + vw + 8 * u, sw = cw - vw - 20 * u, colW = sw / 2, rowH = (heroH - 16 * u) / 4;
    stats.forEach(([k, v, best], i) => {
      const cx = sx + (i % 2) * colW, cy = y + 8 * u + Math.floor(i / 2) * rowH;
      text(this, cx, cy + rowH * 0.36, v + (best ? ' ★' : ''), 16 * u, best ? '#ffe27a' : '#f3e6c4', { title: true, origin: [0, 0.5] });
      text(this, cx, cy + rowH * 0.78, k.toUpperCase(), 8.5 * u, '#8a7f98', { bold: true, origin: [0, 0.5] });
    });
    y += heroH + 10 * u;

    // ── timeline: what happened when; drag along it to relive the run ──
    y += this.timeline(data, x0, y, cw, u) + 10 * u;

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
    add(text(this, W / 2, 0, L`+${data.essenceEarned} Essence   (total ${SaveManager.data.essence})`, 15 * u, '#c9a2ff', { bold: true }));
    const unlockedNow = Progression.checkAchievements();
    const notes: string[] = [];
    if (end && data.endingNew) notes.push(L`NEW ENDING · ${Object.keys(SaveManager.data.meta.endings).length} / ${ENDINGS.length} found (+${end.reward})`);
    if (data.firstClear) notes.push(L`First clear of Descent ${r.descentTier} (+${data.firstClear})`);
    if (data.descentUnlocked) notes.push(L`Descent ${r.descentTier + 1} unlocked!`);
    const m = data.mastery;
    if (m.levelAfter > m.levelBefore) notes.push(L`${CREATURE_MAP[m.creature].name} mastery ${m.levelAfter}: ${MASTERY_REWARDS[m.levelAfter - 1]} unlocked!`);
    if (data.dailyResult) notes.unshift(L`DAILY RITE · ${data.dailyResult.text}${data.dailyResult.best ? '  ★ today\'s best' : ''}`);
    for (const n of unlockedNow) notes.push(L`${n} unlocked!`);
    const newTrophies = Progression.claimableTrophies();
    if (newTrophies.length) notes.push(L`${newTrophies.length} trophy reward${newTrophies.length > 1 ? 's' : ''} to claim in the Sanctum`);
    if (notes.length) add(text(this, W / 2, 0, notes.join('\n'), 12 * u, '#ffd27a', { bold: true, wrap: W - 40 * u }));
    // discoveries: what this run unsealed for future runs
    const unsealed = data.unsealed ?? [];
    const evos = unsealed.flatMap((dd) => dd.evos.map((e) => EVOLUTION_MAP[e].name));
    const opens = unsealed.filter((dd) => dd.opens).map((dd) => OPENS_TEXT[dd.opens!]);
    const ul = [...(evos.length ? [L`UNSEALED · ${evos.join(', ')}`] : []), ...opens];
    if (ul.length) add(text(this, W / 2, 0, ul.join('\n'), 12 * u, '#7affc0', { bold: true, wrap: W - 40 * u }));
    if (m.gained > 0 && m.levelAfter < MASTERY_STEPS.length) add(text(this, W / 2, 0, L`${CREATURE_MAP[m.creature].name} mastery +${m.gained}  (${m.after} / ${MASTERY_STEPS[m.levelAfter]} for ${MASTERY_REWARDS[m.levelAfter].toLowerCase()})`, 11 * u, '#b8acc8', { bold: true, wrap: W - 40 * u }), 4);
    if (r.discoveries.length) add(text(this, W / 2, 0, L`${r.discoveries.length} new evolution${r.discoveries.length > 1 ? 's' : ''} added to your Codex`, 12 * u, '#7affc0', { bold: true }), 4);
    return out;
  }

  /** The run as a strip: biome colours over time, bosses and turning points above, evolution picks below. */
  private timeline(data: RunSummary, x0: number, y0: number, w: number, u: number): number {
    const r = data.run, log = r.log ?? [];
    const h = 112 * u;
    frame(this, x0, y0, w, h, 0x4a3a5a, u);
    text(this, x0 + 16 * u, y0 + 16 * u, 'THE RUN', 12 * u, '#e8c66a', { title: true, origin: [0, 0.5] });
    const cause = data.victory ? L`${data.ending?.title ?? 'Victory'} at ${formatTime(r.time)}` : L`${killerName(r.killer)} at ${formatTime(r.time)}`;
    text(this, x0 + w - 16 * u, y0 + 16 * u, cause, 11 * u, data.victory ? '#ffe27a' : '#ff8a7a', { bold: true, origin: [1, 0.5] });
    const ax0 = x0 + 18 * u, ax1 = x0 + w - 30 * u, T = Math.max(1, r.time);
    const X = (t: number) => ax0 + (ax1 - ax0) * Math.min(1, Math.max(0, t / T));
    const markY = y0 + 38 * u, bandY = y0 + 52 * u, bandH = 10 * u, tickY = bandY + bandH;
    const g = this.add.graphics();
    // biome band
    const biomes = log.filter((e) => e.k === 'biome');
    g.fillStyle(0x0b0812, 1).fillRoundedRect(ax0, bandY, ax1 - ax0, bandH, 3 * u);
    biomes.forEach((e, i) => {
      const b = BIOME_MAP[e.id!]; if (!b) return;
      const a = X(e.t), z = X(i + 1 < biomes.length ? biomes[i + 1].t : T);
      g.fillStyle(bright(b.color), 0.95).fillRect(a, bandY, Math.max(1, z - a), bandH);
    });
    g.lineStyle(1.5 * u, 0x6a5a80, 1).strokeRoundedRect(ax0, bandY, ax1 - ax0, bandH, 3 * u);
    // evolution picks: a long tick for something new, a short one for a level
    for (const e of log) {
      if (e.k !== 'evo') continue;
      const def = EVOLUTION_MAP[e.id!]; if (!def) continue;
      const x = X(e.t), c = AFFINITY_COLORS[def.affinity];
      g.lineStyle(1.5 * u, c, e.lv === 1 ? 1 : 0.55).lineBetween(x, tickY + 2 * u, x, tickY + (e.lv === 1 ? 12 : 6) * u);
      if (e.lv === 1) g.fillStyle(c, 1).fillCircle(x, tickY + 13 * u, 1.8 * u);
    }
    // turning points
    for (const e of log) {
      const x = X(e.t);
      if (e.k === 'boss') {
        const d = 6 * u;
        g.fillStyle(0xffd27a, 1).fillTriangle(x - d, markY, x, markY - d, x + d, markY).fillTriangle(x - d, markY, x, markY + d, x + d, markY);
        g.lineStyle(1 * u, 0xffd27a, 0.5).lineBetween(x, markY + d, x, bandY);
      } else if (e.k === 'abyss') {
        g.lineStyle(2 * u, AFFINITY_COLORS.abyss, 1).strokeCircle(x, markY, 5 * u);
      } else if (e.k === 'form') {
        g.fillStyle(0xffffff, 0.9).fillTriangle(x - 4 * u, markY + 3 * u, x, markY - 4 * u, x + 4 * u, markY + 3 * u);
      }
    }
    // the end: a crown or a cross
    text(this, ax1 + 12 * u, bandY + bandH / 2, data.victory ? '♛' : '✝', 16 * u, data.victory ? '#ffe27a' : '#ff6a5a', { bold: true });
    text(this, ax0, tickY + 22 * u, '0:00', 9 * u, '#6a5f78', { bold: true, origin: [0, 0.5] });
    text(this, ax1, tickY + 22 * u, formatTime(r.time), 9 * u, '#6a5f78', { bold: true, origin: [1, 0.5] });
    const toArch = Math.round(Math.min(1, (r.bossesDefeated?.length ?? 0) / 10) * 100);
    const idle = !log.length ? 'No record of this run' : data.victory ? 'Drag along the run to relive it' : L`${toArch}% of the way to the Archfiend · drag to relive the run`;
    const info = text(this, x0 + w / 2, y0 + h - 16 * u, idle, 11 * u, '#8a7f98', { bold: true, wrap: w - 24 * u });
    const cur = this.add.graphics();
    const PRIO: Record<RunEvent['k'], number> = { boss: 5, abyss: 4, form: 3, evo: 1, biome: 2 };
    const pick = (px: number) => {
      let best: RunEvent | null = null, bs = Infinity;
      for (const e of log) {
        const s = Math.abs(X(e.t) - px) - PRIO[e.k] * 3 * u - (e.k === 'evo' && e.lv === 1 ? 3 * u : 0);
        if (s < bs) { bs = s; best = e; }
      }
      if (!best) return;
      const x = X(best.t);
      cur.clear().lineStyle(1.5 * u, 0xffffff, 0.8).lineBetween(x, markY - 9 * u, x, tickY + 15 * u);
      const [msg, col] = describe(best);
      info.setText(L`${formatTime(best.t)} · ${msg}`).setColor(col);
    };
    const zone = this.add.zone(x0 + w / 2, y0 + h / 2, w, h).setInteractive();
    let held = false;
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => { held = true; pick(p.x); });
    zone.on('pointermove', (p: Phaser.Input.Pointer) => { if (held || !p.wasTouch) pick(p.x); });
    zone.on('pointerup', () => { held = false; });
    zone.on('pointerout', () => { held = false; });
    return h;
  }

  update(_t: number, dms: number) {
    this.visual?.update(dms / 1000, false, 1, 1, 0);
  }
}

const HAZARDS: Record<string, string> = {
  hazard: 'Slain by the land', heat: 'Burned by the heat', radiance: 'Burned by holy radiance', pollen: 'Choked by pollen', sigil: 'Struck by a sigil',
  lightning: 'Struck by lightning', spike: 'Impaled', geyser: 'Scalded by a geyser', ember: 'Burned by embers', meteor: 'Crushed by a meteor',
  blood: 'Drowned in the blood marsh', lava: 'Melted in lava', fire: 'Burned by ground fire', vent: 'Caught in an eruption',
};
function killerName(id: string | undefined): string {
  if (!id) return 'Devoured';
  if (id.startsWith('~')) return HAZARDS[id.slice(1)] ?? 'Slain by the land';
  const e = ENEMY_MAP[id];
  return e ? L`Slain by ${e.boss ? e.name : e.name.replace(/^The /, 'the ')}` : 'Devoured';
}
function describe(e: RunEvent): [string, string] {
  switch (e.k) {
    case 'boss': return [L`${ENEMY_MAP[e.id!]?.name ?? 'A boss'} falls`, '#ffd27a'];
    case 'abyss': return ['The Abyss awakens', hex(AFFINITY_COLORS.abyss)];
    case 'form': return [L`Your form grows: ${e.id}`, '#ffffff'];
    case 'biome': return [L`Entered ${BIOME_MAP[e.id!]?.name ?? 'new ground'}`, hex(bright(BIOME_MAP[e.id!]?.color ?? 0xcbbfd8))];
    case 'evo': {
      const d = EVOLUTION_MAP[e.id!];
      return [e.lv === 1 ? L`Evolved ${d?.name}` : L`${d?.name} → level ${e.lv}`, hex(AFFINITY_COLORS[d?.affinity ?? 'neutral'])];
    }
  }
}

/** lift dark ground colours so every biome reads on the strip */
function bright(c: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255, m = Math.max(r, g, b, 1);
  const k = Math.max(1, 175 / m);
  return (Math.min(255, Math.round(r * k)) << 16) | (Math.min(255, Math.round(g * k)) << 8) | Math.min(255, Math.round(b * k));
}
