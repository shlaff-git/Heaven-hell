import Phaser from 'phaser';
import { hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { CREATURES, DESCENTS, descentEffects } from '../data/meta';
import { EVOLUTION_MAP } from '../data/evolutions';
import { PlayerVisual } from '../gfx/PlayerVisual';
import { Progression } from '../meta/Progression';
import { button, panel, realmBackdrop, text } from '../ui/UI';

/** Choose a starting creature and a Descent tier before a run. */
export class NewRunScene extends Phaser.Scene {
  private visual: PlayerVisual | null = null;
  constructor() { super('NewRun'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    Progression.checkAchievements();
    realmBackdrop(this, W, H);
    Music.play('menu');
    this.add.rectangle(0, 0, W, H, 0x05030a, 0.45).setOrigin(0);
    const meta = SaveManager.data.meta;
    let ci = Math.max(0, CREATURES.findIndex((c) => c.id === meta.selected.creature));
    let tier = Math.min(meta.selected.descent, meta.descentUnlocked);

    text(this, W / 2, ins.top + 36 * u, 'NEW RUN', 30 * u, '#ffe9a0', { title: true, stroke: true });
    const cw = Math.min(W - 28 * u, 440 * u);

    // ── creature ──
    const cy = ins.top + 70 * u;
    const ch = Math.min(330 * u, H * 0.47);
    panel(this, (W - cw) / 2, cy, cw, ch, 0x120e18, 0x3a2e4a, 16 * u, 2 * u);
    text(this, W / 2, cy + 18 * u, 'CHOOSE YOUR CREATURE', 11 * u, '#8a7f98', { bold: true });
    const glow = this.add.image(W / 2, cy + ch * 0.42, 'soft').setDisplaySize(170 * u, 170 * u).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.visual = new PlayerVisual(this, W / 2, cy + ch * 0.42);
    this.visual.root.setScale(Math.min(3.6 * u, ch / 85));
    const name = text(this, W / 2, cy + ch * 0.7, '', 22 * u, '#fff6e0', { title: true });
    const desc = text(this, W / 2, cy + ch * 0.7 + 24 * u, '', 12.5 * u, '#cbbfd8', { wrap: cw - 70 * u });
    const lock = text(this, W / 2, cy + ch - 18 * u, '', 12 * u, '#ffb22a', { bold: true });
    const prevC = button(this, (W - cw) / 2 + 26 * u, cy + ch * 0.42, 40 * u, 56 * u, '‹', () => { ci = (ci + CREATURES.length - 1) % CREATURES.length; refresh(); }, { size: 28 * u });
    const nextC = button(this, (W + cw) / 2 - 26 * u, cy + ch * 0.42, 40 * u, 56 * u, '›', () => { ci = (ci + 1) % CREATURES.length; refresh(); }, { size: 28 * u });
    void prevC; void nextC;

    // ── descent ──
    const dy = cy + ch + 14 * u;
    const dh = 96 * u;
    panel(this, (W - cw) / 2, dy, cw, dh, 0x120e18, 0x3a2e4a, 16 * u, 2 * u);
    const dName = text(this, W / 2, dy + 22 * u, '', 17 * u, '#c9a2ff', { title: true });
    const dAdds = text(this, W / 2, dy + 48 * u, '', 11.5 * u, '#cbbfd8', { wrap: cw - 110 * u });
    const dEss = text(this, W / 2, dy + dh - 14 * u, '', 11 * u, '#8a7f98', { bold: true });
    button(this, (W - cw) / 2 + 26 * u, dy + dh / 2, 40 * u, 56 * u, '‹', () => { tier = Math.max(0, tier - 1); refresh(); }, { size: 28 * u });
    button(this, (W + cw) / 2 - 26 * u, dy + dh / 2, 40 * u, 56 * u, '›', () => { tier = Math.min(meta.descentUnlocked, tier + 1); refresh(); }, { size: 28 * u });

    const bw = Math.min(W - 60 * u, 320 * u);
    const by = H - ins.bottom - 40 * u - 56 * u;
    const start = button(this, W / 2, by, bw, 60 * u, 'DESCEND', () => {
      const c = CREATURES[ci];
      if (!Progression.hasCreature(c.id)) {
        if (Progression.buyCreature(c.id)) refresh();
        return;
      }
      meta.selected = { creature: c.id, descent: tier };
      SaveManager.save();
      this.scene.start('Game', { creature: c.id, descent: tier });
    }, { style: 'primary', size: 22 * u });
    button(this, W / 2, H - ins.bottom - 30 * u, bw * 0.6, 40 * u, 'Back', () => this.scene.start('Menu'), { style: 'secondary', size: 14 * u });

    const ess = text(this, W / 2, ins.top + 58 * u, '', 11 * u, hex(0xc9a2ff), { bold: true });
    const refresh = () => {
      const c = CREATURES[ci];
      ess.setText(`Essence: ${SaveManager.data.essence}`);
      const owned = Progression.hasCreature(c.id);
      const levels: Record<string, number> = {};
      for (const id of c.start) levels[id] = 1;
      this.visual!.setBuild({ levels, heaven: (c.heaven ?? 0) + (c.start.some((s) => EVOLUTION_MAP[s].affinity === 'heaven') ? 1 : 0), hell: (c.hell ?? 0) + (c.start.some((s) => EVOLUTION_MAP[s].affinity === 'hell') ? 1 : 0), abyss: 0 });
      this.visual!.setSize(c.id === 'golem_seed' ? 1.12 : 1);
      this.visual!.root.setAlpha(owned ? 1 : 0.35);
      glow.setTint(c.tint);
      name.setText(c.name).setColor(owned ? '#fff6e0' : '#8a7f98');
      desc.setText(c.desc);
      if (owned) lock.setText(c.start.length ? `Starts with ${c.start.map((s) => EVOLUTION_MAP[s].name).join(', ')}` : '').setColor('#7affc0');
      else lock.setText(`LOCKED · ${c.cost} Essence${c.achievement ? ' ' + c.achievement.label : ''}`).setColor('#ffb22a');
      const d = DESCENTS[tier];
      dName.setText(`Descent ${tier}: ${d.name}`);
      dAdds.setText(tier === 0 ? d.adds : DESCENTS.slice(1, tier + 1).map((x) => x.adds).join(' '));
      dEss.setText(`Essence ×${descentEffects(tier).essence.toFixed(2)}   ·   ${meta.descentUnlocked < 6 ? `win to unlock Descent ${meta.descentUnlocked + 1}` : 'all Descents unlocked'}`);
      if (owned) start.setLabel('DESCEND');
      else start.setLabel(SaveManager.data.essence >= c.cost ? `UNLOCK · ${c.cost}` : `NEED ${c.cost} ESSENCE`);
      start.setAlpha(owned || SaveManager.data.essence >= c.cost ? 1 : 0.5);
    };
    refresh();
    this.events.once('shutdown', () => { this.visual = null; });
  }

  update(_t: number, dms: number) { this.visual?.update(dms / 1000, false, Math.sin(this.time.now / 1500), 1, 0); }
}
