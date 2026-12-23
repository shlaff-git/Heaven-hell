import { L } from '../core/i18n';
import Phaser from 'phaser';
import { nextDeed, opened } from '../data/unlocks';
import { ENDINGS } from '../data/replay';
import { hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { dailySetup } from '../data/replay';
import { Progression } from '../meta/Progression';
import { CREATURES, CREATURE_MAP } from '../data/meta';
import { EVOLUTIONS } from '../data/evolutions';
import { PlayerVisual } from '../gfx/PlayerVisual';
import { button, formatTime, frame, realmBackdrop, text } from '../ui/UI';

/** Main menu with a living showcase creature that mutates every couple of seconds. */
export class MenuScene extends Phaser.Scene {
  private visual: PlayerVisual | null = null;
  private morphT = 0;
  constructor() { super('Menu'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    realmBackdrop(this, W, H);
    Music.play('menu');

    const ty = ins.top + Math.max(60 * u, H * 0.11);
    text(this, W / 2, ty, 'HEAVEN', 46 * u, '#ffe9a0', { title: true, stroke: true });
    text(this, W / 2, ty + 40 * u, '//', 26 * u, '#c9a2ff', { title: true, stroke: true });
    text(this, W / 2, ty + 80 * u, 'HELL', 46 * u, '#ff6a5a', { title: true, stroke: true });
    text(this, W / 2, ty + 118 * u, 'Eat. Evolve. Ascend — or be devoured.', 14 * u, '#cbbfd8', { bold: true });

    const bw = Math.min(W - 60 * u, 320 * u), bh = 60 * u;
    const goal = this.goal();
    const bannerH = goal ? 50 * u : 0, bannerGap = goal ? 12 * u : 0;
    let by = H - ins.bottom - 40 * u - bh * 3 - 14 * u * 2 - 30 * u - bannerH - bannerGap;
    // the showcase creature fills whatever space sits between the title and the buttons
    const gapTop = ty + 134 * u, gapBottom = by - 8 * u;
    const cy = (gapTop + gapBottom) / 2 + 6 * u;
    const cScale = Math.min(4.4 * u, ((gapBottom - gapTop) * 0.82) / 62);
    const glow = this.add.image(W / 2, cy, 'soft').setDisplaySize(cScale * 46, cScale * 46).setTint(0xb080ff).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 0.15, duration: 1500, yoyo: true, repeat: -1 });
    this.visual = new PlayerVisual(this, W / 2, cy);
    this.visual.root.setScale(cScale);
    this.morph();

    // next goal: always something concrete to aim for, from the nearest unfinished deed
    if (goal) {
      const gw = Math.min(W - 40 * u, 360 * u);
      frame(this, W / 2 - gw / 2, by, gw, bannerH, goal.color, u, 0x0b0812, 0.85);
      text(this, W / 2, by + 14 * u, 'NEXT GOAL', 9.5 * u, hex(goal.color), { bold: true });
      const gt = text(this, W / 2, by + 32 * u, goal.text, 12 * u, '#f3e6c4', { bold: true });
      if (gt.width > gw - 20 * u) gt.setScale((gw - 20 * u) / gt.width);
      if (goal.go) this.add.zone(W / 2, by + bannerH / 2, gw, bannerH).setInteractive({ useHandCursor: true }).on('pointerup', () => this.scene.start(goal.go!));
      by += bannerH + bannerGap;
    }
    const play = button(this, W / 2, by + bh / 2, bw, bh, 'BEGIN RUN', () => this.scene.start('NewRun'), { style: 'primary', size: 24 * u });
    this.tweens.add({ targets: play, scale: 1.035, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    by += bh + 14 * u;
    const disc = SaveManager.data.discovered.length;
    const hw = (bw - 10 * u) / 2;
    // locked features stay visible (so you know they exist) but say what opens them
    const locked = (x: number, y: number, label: string, need: string) => {
      const b = button(this, x, y, hw, bh * 0.84, label, () => {
        this.tweens.add({ targets: b, x: x + 6 * u, duration: 50, yoyo: true, repeat: 2 });
      }, { style: 'secondary', size: 17 * u, sub: need });
      b.setAlpha(0.5);
      return b;
    };
    if (opened(SaveManager.data, 'sanctum'))
      button(this, W / 2 - hw / 2 - 5 * u, by + bh * 0.42, hw, bh * 0.84, 'SANCTUM', () => this.scene.start('Sanctum'), { style: 'heaven', size: 17 * u, sub: Progression.claimableTrophies().length ? L`${Progression.claimableTrophies().length} trophy reward${Progression.claimableTrophies().length > 1 ? "s" : ""}!` : L`${SaveManager.data.essence} essence` });
    else locked(W / 2 - hw / 2 - 5 * u, by + bh * 0.42, 'SANCTUM', 'finish a run to open');
    button(this, W / 2 + hw / 2 + 5 * u, by + bh * 0.42, hw, bh * 0.84, 'CODEX', () => this.scene.start('Codex'), { style: 'secondary', size: 17 * u, sub: L`${Math.round((disc / EVOLUTIONS.length) * 100)}% found` });
    by += bh * 0.84 + 14 * u;
    // Daily Rite: one seeded run per day, the same for everyone
    const daily = dailySetup(CREATURES.map((c) => c.id));
    const dm = SaveManager.data.meta.daily;
    const dSub = dm.key === daily.key && dm.best >= 0 ? L`best: ${dm.bestText}` : L`${CREATURE_MAP[daily.creature].name} · Descent ${daily.descent}`;
    if (opened(SaveManager.data, 'modes'))
      button(this, W / 2 - hw / 2 - 5 * u, by + bh * 0.42, hw, bh * 0.84, 'DAILY RITE', () => this.scene.start('Game', { daily }), { style: 'hell', size: 17 * u, sub: dSub });
    else locked(W / 2 - hw / 2 - 5 * u, by + bh * 0.42, 'DAILY RITE', 'win a run to open');
    button(this, W / 2 + hw / 2 + 5 * u, by + bh * 0.42, hw, bh * 0.84, 'SETTINGS', () => this.scene.start('Settings'), { style: 'secondary', size: 17 * u });

    const st = SaveManager.data.stats;
    const rec = st.runs ? L`Runs ${st.runs}  ·  Best ${formatTime(st.bestTime)}  ·  Best Lv ${st.bestLevel}  ·  Essence ${SaveManager.data.essence}` : 'Your first life awaits.';
    text(this, W / 2, H - ins.bottom - 22 * u, rec, 11 * u, '#8a7f98', { bold: true });

    this.input.keyboard?.on('keydown-SPACE', () => this.scene.start('NewRun'));
    this.input.keyboard?.on('keydown-ENTER', () => this.scene.start('NewRun'));
    this.events.once('shutdown', () => { this.visual = null; });
    this.scale.on('resize', this.restartSelf, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.restartSelf, this));
  }

  private restartSelf() { this.scene.restart(); }

  /** what to aim for next: an unfinished deed, else a reward waiting, else the next challenge */
  private goal(): { text: string; color: number; go?: string } | null {
    const d = SaveManager.data;
    const nd = nextDeed(d);
    if (nd) return { text: L`${nd.deed.label} → ${nd.reward}`, color: 0x7affc0 };
    const claim = Progression.claimableTrophies().length;
    if (claim) return { text: L`Claim ${claim} trophy reward${claim > 1 ? 's' : ''} in the Sanctum`, color: 0xffd27a, go: 'Sanctum' };
    const star = Progression.featuredStar();
    if (star && d.essence >= star.cost) return { text: L`Light a new star in the Sanctum (${star.cost} essence)`, color: 0xffe9a0, go: 'Sanctum' };
    const m = d.meta;
    if (m.descentUnlocked < 6 && !m.cleared.includes(m.descentUnlocked)) return { text: L`Win on Descent ${m.descentUnlocked} to open rung ${m.descentUnlocked + 1}`, color: 0xc9a2ff, go: 'NewRun' };
    const left = ENDINGS.length - Object.keys(m.endings).length;
    if (left) return { text: L`${left} ending${left > 1 ? 's' : ''} still unseen`, color: 0xff9a7a, go: 'Codex' };
    return null;
  }

  private morph() {
    if (!this.visual) return;
    const levels: Record<string, number> = {};
    let heaven = 0, hell = 0;
    const pool = EVOLUTIONS.filter((e) => e.part);
    Phaser.Utils.Array.Shuffle(pool);
    const n = Phaser.Math.Between(3, 7);
    for (const e of pool.slice(0, n)) {
      const l = Phaser.Math.Between(1, e.maxLevel);
      levels[e.id] = l;
      if (e.affinity === 'heaven') heaven += l;
      if (e.affinity === 'hell') hell += l;
    }
    this.visual.setBuild({ levels, heaven, hell, abyss: 0 });
    this.visual.squash();
  }

  update(_t: number, dms: number) {
    const dt = dms / 1000;
    this.morphT += dt;
    if (this.morphT > 2.4) { this.morphT = 0; this.morph(); }
    this.visual?.update(dt, false, Math.sin(this.time.now / 1500), 1, 0);
  }
}
