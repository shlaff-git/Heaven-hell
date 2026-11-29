import Phaser from 'phaser';
import { hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { CREATURES, descentEffects } from '../data/meta';
import { LADDER, MASTERY_REWARDS, MASTERY_STEPS, SKINS, VARIANTS, HUES, masteryOf } from '../data/replay';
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
    const vy = cy + ch * 0.3;
    const glow = this.add.image(W / 2, vy, 'soft').setDisplaySize(150 * u, 150 * u).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.visual = new PlayerVisual(this, W / 2, vy);
    this.visual.root.setScale(Math.min(3.2 * u, ch / 100));
    const name = text(this, W / 2, cy + ch * 0.52, '', 22 * u, '#fff6e0', { title: true });
    const desc = text(this, W / 2, cy + ch * 0.52 + 22 * u, '', 12 * u, '#cbbfd8', { wrap: cw - 70 * u, origin: [0.5, 0] });
    const lock = text(this, W / 2, cy + ch - 66 * u, '', 11.5 * u, '#ffb22a', { bold: true, wrap: cw - 30 * u });
    const mast = text(this, W / 2, cy + ch - 48 * u, '', 11 * u, '#c9a2ff', { bold: true, wrap: cw - 30 * u });
    const prevC = button(this, (W - cw) / 2 + 26 * u, vy, 40 * u, 56 * u, '‹', () => { ci = (ci + CREATURES.length - 1) % CREATURES.length; refresh(); }, { size: 28 * u });
    const nextC = button(this, (W + cw) / 2 - 26 * u, vy, 40 * u, 56 * u, '›', () => { ci = (ci + 1) % CREATURES.length; refresh(); }, { size: 28 * u });
    void prevC; void nextC;
    // mastery choices: skin and start
    const look = () => { const id = CREATURES[ci].id; return (meta.looks[id] ??= { skin: 'natural', variant: false }); };
    const chipW = (cw - 36 * u) / 2, chipY = cy + ch - 20 * u;
    const skinBtn = button(this, W / 2 - chipW / 2 - 6 * u, chipY, chipW, 28 * u, '', () => {
      const lv = masteryOf(SaveManager.data, CREATURES[ci].id).level;
      const crown = meta.boons.includes('regal_crown');
      const avail = SKINS.filter((k) => lv > k.step || (crown && k.id === 'gilded'));
      const i = avail.findIndex((k) => k.id === look().skin);
      look().skin = avail[(i + 1) % avail.length].id;
      SaveManager.save(); refresh();
    }, { size: 11.5 * u });
    const varBtn = button(this, W / 2 + chipW / 2 + 6 * u, chipY, chipW, 28 * u, '', () => {
      if (masteryOf(SaveManager.data, CREATURES[ci].id).level < 2) return;
      look().variant = !look().variant;
      SaveManager.save(); refresh();
    }, { size: 11.5 * u });

    // ── descent ──
    const dy = cy + ch + 12 * u;
    const dh = 132 * u;
    panel(this, (W - cw) / 2, dy, cw, dh, 0x120e18, 0x3a2e4a, 16 * u, 2 * u);
    text(this, W / 2, dy + 14 * u, 'THE DESCENT LADDER', 11 * u, '#8a7f98', { bold: true });
    // one rung per tier: tap an unlocked rung to choose it
    const rungG = this.add.graphics();
    const rw = (cw - 40 * u) / LADDER.length, ry = dy + 40 * u;
    const rungLabels = LADDER.map((_, i) => text(this, (W - cw) / 2 + 20 * u + rw * (i + 0.5), ry, String(i), 13 * u, '#fff6e0', { title: true }));
    LADDER.forEach((_, i) => {
      const z = this.add.zone((W - cw) / 2 + 20 * u + rw * (i + 0.5), ry, rw, 34 * u).setInteractive({ useHandCursor: true });
      z.on('pointerup', () => { if (i <= meta.descentUnlocked) { tier = i; refresh(); } });
    });
    const dName = text(this, W / 2, dy + 70 * u, '', 16 * u, '#c9a2ff', { title: true, wrap: cw - 30 * u });
    const dAdds = text(this, W / 2, dy + 92 * u, '', 11.5 * u, '#cbbfd8', { wrap: cw - 30 * u });
    const dEss = text(this, W / 2, dy + dh - 13 * u, '', 11 * u, '#ffd27a', { bold: true, wrap: cw - 20 * u });

    const bw = Math.min(W - 60 * u, 320 * u);
    const by = H - ins.bottom - 40 * u - 56 * u;
    const start = button(this, W / 2, by, bw, 60 * u, 'DESCEND', () => {
      const c = CREATURES[ci];
      if (!Progression.hasCreature(c.id)) { this.scene.start('Sanctum'); return; }
      meta.selected = { creature: c.id, descent: tier };
      SaveManager.save();
      const lk = meta.looks[c.id];
      this.scene.start('Game', { creature: c.id, descent: tier, variant: !!lk?.variant && masteryOf(SaveManager.data, c.id).level >= 2 });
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
      const ms = masteryOf(SaveManager.data, c.id);
      const lk = meta.looks[c.id];
      const skin = SKINS.find((k) => k.id === lk?.skin && (ms.level > k.step || (k.id === 'gilded' && meta.boons.includes('regal_crown')))) ?? SKINS[0];
      const variant = !!lk?.variant && ms.level >= 2 ? VARIANTS[c.id] : null;
      if (variant) {
        for (const id of c.start) delete levels[id];
        for (const id of variant.start) levels[id] = 1;
      }
      this.visual!.baseColor = skin.color ?? HUES[c.id] ?? c.tint;
      this.visual!.setBuild({ levels, heaven: variant?.heaven ?? c.heaven ?? 0, hell: variant?.hell ?? c.hell ?? 0, abyss: 0 });
      this.visual!.setSize(c.id === 'golem_seed' ? 1.12 : 1);
      const pips = MASTERY_STEPS.map((_, i) => (i < ms.level ? '●' : '○')).join(' ');
      mast.setText(owned ? `MASTERY ${pips}   ${ms.next ? `${ms.pts} / ${ms.next} → ${MASTERY_REWARDS[ms.level].toLowerCase()}` : 'mastered'}` : '');
      skinBtn.setVisible(owned); varBtn.setVisible(owned);
      skinBtn.setLabel(`Skin: ${skin.name === 'Creature hue' ? 'Hue' : skin.name}${ms.level < 1 && !meta.boons.includes('regal_crown') ? '  🔒' : ''}`);
      skinBtn.setAlpha(ms.level >= 1 || meta.boons.includes('regal_crown') ? 1 : 0.45);
      varBtn.setLabel(ms.level >= 2 ? (variant ? VARIANTS[c.id].name : 'Standard start') : 'Variant  🔒');
      varBtn.setAlpha(ms.level >= 2 ? 1 : 0.45);
      this.visual!.root.setAlpha(owned ? 1 : 0.35);
      glow.setTint(c.tint);
      name.setText(c.name).setColor(owned ? '#fff6e0' : '#8a7f98');
      desc.setText(c.desc);
      const startIds = variant ? variant.start : c.start;
      if (owned) lock.setText(variant ? `${variant.name}: ${variant.desc}` : startIds.length ? `Starts with ${startIds.map((s) => EVOLUTION_MAP[s].name).join(', ')}` : '').setColor('#7affc0');
      else lock.setText('LOCKED · light its star in the Sanctum constellation').setColor('#ffb22a');
      const d = LADDER[tier];
      rungG.clear();
      LADDER.forEach((_, i) => {
        const x = (W - cw) / 2 + 20 * u + rw * (i + 0.5), cleared = meta.cleared.includes(i), open = i <= meta.descentUnlocked;
        const r = 14 * u;
        if (i < LADDER.length - 1) rungG.lineStyle(2 * u, i < meta.descentUnlocked ? 0x8a5cff : 0x3a2e4a, 1).lineBetween(x + r, ry, x + rw - r, ry);
        rungG.fillStyle(i === tier ? 0x8a5cff : cleared ? 0x3a2a5a : 0x0b0812, 1).fillCircle(x, ry, r);
        rungG.lineStyle(2 * u, cleared ? 0xffd27a : open ? 0x8a5cff : 0x3a2e4a, 1).strokeCircle(x, ry, r);
        rungLabels[i].setText(open ? (cleared && i !== tier ? '★' : String(i)) : '·').setColor(open ? (cleared ? '#ffd27a' : '#fff6e0') : '#5a4a6a');
      });
      dName.setText(tier === 0 ? d.name : `${d.name} · ${d.modifier}`);
      dAdds.setText(tier === 0 ? d.desc : `${d.desc}${tier > 1 ? '  (plus every rung above)' : ''}`);
      const cleared = meta.cleared.includes(tier);
      dEss.setText(`Essence ×${descentEffects(tier).essence.toFixed(1)}  ·  ${cleared ? 'cleared ★' : `first clear +${d.firstClear} essence`}${meta.descentUnlocked < 6 && tier === meta.descentUnlocked ? `  ·  win to open rung ${tier + 1}` : ''}`);
      if (owned) start.setLabel('DESCEND');
      else start.setLabel('TO THE SANCTUM');
      start.setAlpha(1);
    };
    refresh();
    this.events.once('shutdown', () => { this.visual = null; });
  }

  update(_t: number, dms: number) { this.visual?.update(dms / 1000, false, Math.sin(this.time.now / 1500), 1, 0); }
}
