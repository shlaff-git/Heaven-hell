import { L } from '../core/i18n';
import Phaser from 'phaser';
import { hex } from '../config';

const darken = (c: number, k: number) => ((((c >> 16) & 255) * k) << 16) | ((((c >> 8) & 255) * k) << 8) | ((c & 255) * k);
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { CREATURES, descentEffects } from '../data/meta';
import { LADDER, MASTERY_REWARDS, MASTERY_STEPS, SKINS, VARIANTS, HUES, masteryOf } from '../data/replay';
import { EVOLUTION_MAP } from '../data/evolutions';
import { PlayerVisual } from '../gfx/PlayerVisual';
import { Progression } from '../meta/Progression';
import { button, frame, realmBackdrop, text } from '../ui/UI';
import { AFFINITY_COLORS } from '../config';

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

    text(this, W / 2, ins.top + 30 * u, 'THE HATCHERY', 28 * u, '#ffe9a0', { title: true, stroke: true });
    const cw = Math.min(W - 28 * u, 440 * u), x0 = (W - cw) / 2;
    const dh = 132 * u;
    const bw = Math.min(W - 60 * u, 320 * u);
    const by = H - ins.bottom - 40 * u - 56 * u;

    // ── the clutch: one egg per creature; tap to choose ──
    const eggY = ins.top + 102 * u, eggW = Math.min(44 * u, (cw - 20 * u) / CREATURES.length - 10 * u), eggH = eggW * 1.28;
    const slot = cw / CREATURES.length;
    const eggG = this.add.graphics();
    const eggLocks = CREATURES.map((_, i) => text(this, x0 + slot * (i + 0.5), eggY, '🔒', 14 * u, '#8a7f98').setVisible(false));
    CREATURES.forEach((_, i) => {
      this.add.zone(x0 + slot * (i + 0.5), eggY + 6 * u, slot, eggH + 26 * u).setInteractive({ useHandCursor: true })
        .on('pointerup', () => { if (ci !== i) { ci = i; refresh(true); } });
    });
    const drawEggs = () => {
      eggG.clear();
      CREATURES.forEach((c, i) => {
        const owned = Progression.hasCreature(c.id), sel = i === ci;
        const x = x0 + slot * (i + 0.5), y = eggY - (sel ? 5 * u : 0);
        const w = eggW * (sel ? 1.12 : 1), h = eggH * (sel ? 1.12 : 1);
        if (sel) eggG.fillStyle(c.tint, 0.14).fillCircle(x, y, h * 0.62);
        eggG.fillStyle(owned ? darken(c.tint, 0.45) : 0x1c1626, 1).fillEllipse(x, y + h * 0.04, w, h);
        if (owned) {
          eggG.fillStyle(c.tint, 0.95).fillEllipse(x, y - h * 0.06, w * 0.86, h * 0.8);
          eggG.fillStyle(0xffffff, 0.25).fillEllipse(x - w * 0.16, y - h * 0.22, w * 0.22, h * 0.26);
          eggG.fillStyle(darken(c.tint, 0.6), 0.7).fillCircle(x + w * 0.14, y + h * 0.08, w * 0.08).fillCircle(x - w * 0.1, y + h * 0.2, w * 0.06);
        }
        eggG.lineStyle((sel ? 2.5 : 1.5) * u, sel ? 0xffe9a0 : owned ? darken(c.tint, 0.7) : 0x3a2e4a, 1).strokeEllipse(x, y + h * 0.04, w, h);
        eggLocks[i].setVisible(!owned);
        // mastery pips under owned eggs
        if (owned) {
          const lv = masteryOf(SaveManager.data, c.id).level, n = MASTERY_STEPS.length;
          for (let k = 0; k < n; k++) {
            const px = x + (k - (n - 1) / 2) * 8 * u, py = eggY + eggH / 2 + 12 * u;
            eggG.fillStyle(k < lv ? 0xc9a2ff : 0x2a2236, 1).fillCircle(px, py, 2.6 * u);
          }
        }
      });
    };

    // ── the incubator: the chosen creature, what it starts with, its mastery ──
    const cy = eggY + eggH / 2 + 26 * u;
    const ch = Math.max(240 * u, Math.min(300 * u, by - 30 * u - 26 * u - dh - cy));
    frame(this, x0, cy, cw, ch, 0x6a5a80, u);
    const vy = cy + ch * 0.22;
    const ped = this.add.graphics();
    const glow = this.add.image(W / 2, vy, 'soft').setDisplaySize(150 * u, 150 * u).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    this.visual = new PlayerVisual(this, W / 2, vy);
    const vScale = Math.min(2.4 * u, ch / 120);
    this.visual.root.setScale(vScale);
    const name = text(this, W / 2, cy + ch * 0.42, '', 22 * u, '#fff6e0', { title: true });
    const desc = text(this, W / 2, cy + ch * 0.42 + 15 * u, '', 12 * u, '#cbbfd8', { wrap: cw - 50 * u, origin: [0.5, 0] });
    const startsY = cy + ch - 92 * u;
    let startObjs: Phaser.GameObjects.GameObject[] = [];
    const mastG = this.add.graphics();
    const mast = text(this, W / 2, cy + ch - 50 * u, '', 10.5 * u, '#c9a2ff', { bold: true, wrap: cw - 30 * u });
    // swipe across the incubator to move along the clutch
    let downX: number | null = null;
    this.add.zone(W / 2, cy + ch * 0.3, cw, ch * 0.6).setInteractive()
      .on('pointerdown', (p: Phaser.Input.Pointer) => { downX = p.x; })
      .on('pointerup', (p: Phaser.Input.Pointer) => {
        if (downX !== null && Math.abs(p.x - downX) > 40 * u) { ci = (ci + (p.x < downX ? 1 : CREATURES.length - 1)) % CREATURES.length; refresh(true); }
        downX = null;
      });
    // mastery choices: skin and start
    const look = () => { const id = CREATURES[ci].id; return (meta.looks[id] ??= { skin: 'natural', variant: false }); };
    const chipW = (cw - 36 * u) / 2, chipY = cy + ch - 22 * u;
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
    frame(this, x0, dy, cw, dh, 0x8a5cff, u);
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

    const start = button(this, W / 2, by, bw, 60 * u, 'DESCEND', () => {
      const c = CREATURES[ci];
      if (!Progression.hasCreature(c.id)) { this.scene.start('Sanctum'); return; }
      meta.selected = { creature: c.id, descent: tier };
      SaveManager.save();
      const lk = meta.looks[c.id];
      this.scene.start('Game', { creature: c.id, descent: tier, variant: !!lk?.variant && masteryOf(SaveManager.data, c.id).level >= 2 });
    }, { style: 'primary', size: 22 * u });
    button(this, W / 2, H - ins.bottom - 30 * u, bw * 0.6, 40 * u, 'Back', () => this.scene.start('Menu'), { style: 'secondary', size: 14 * u });

    const ess = text(this, W / 2, ins.top + 52 * u, '', 11 * u, hex(0xc9a2ff), { bold: true });
    const refresh = (hatch = false) => {
      const c = CREATURES[ci];
      drawEggs();
      ess.setText(L`Essence: ${SaveManager.data.essence}`);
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
      mastG.clear();
      if (owned) {
        const bx = x0 + 28 * u, bw2 = cw - 56 * u, byy = cy + ch - 62 * u;
        const k = ms.next ? Math.min(1, ms.pts / ms.next) : 1;
        mastG.fillStyle(0x0b0812, 1).fillRoundedRect(bx, byy, bw2, 6 * u, 3 * u);
        if (k > 0) mastG.fillStyle(0xc9a2ff, 1).fillRoundedRect(bx, byy, Math.max(6 * u, bw2 * k), 6 * u, 3 * u);
        mast.setText(L`MASTERY ${ms.level}  ·  ${ms.next ? L`${ms.pts} / ${ms.next} → ${MASTERY_REWARDS[ms.level].toLowerCase()}` : 'mastered'}`);
      } else mast.setText('');
      skinBtn.setVisible(owned); varBtn.setVisible(owned);
      skinBtn.setLabel(L`Skin: ${skin.name === 'Creature hue' ? 'Hue' : skin.name}${ms.level < 1 && !meta.boons.includes('regal_crown') ? '  🔒' : ''}`);
      skinBtn.setAlpha(ms.level >= 1 || meta.boons.includes('regal_crown') ? 1 : 0.45);
      varBtn.setLabel(ms.level >= 2 ? (variant ? VARIANTS[c.id].name : 'Standard start') : 'Variant  🔒');
      varBtn.setAlpha(ms.level >= 2 ? 1 : 0.45);
      this.visual!.root.setAlpha(owned ? 1 : 0.35);
      glow.setTint(c.tint);
      name.setText(c.name).setColor(owned ? '#fff6e0' : '#8a7f98');
      desc.setText(c.desc);
      const startIds = variant ? variant.start : c.start;
      if (variant) desc.setText(L`${variant.name}: ${variant.desc}`);
      // what it hatches with, as chips
      for (const o of startObjs) o.destroy();
      startObjs = [];
      if (!owned) startObjs.push(text(this, W / 2, startsY + 6 * u, 'LOCKED · light its star in the Sanctum constellation', 11.5 * u, '#ffb22a', { bold: true, wrap: cw - 30 * u }));
      else if (!startIds.length) startObjs.push(text(this, W / 2, startsY + 6 * u, 'Hatches with nothing. It could become anything.', 11.5 * u, '#8a7f98', { bold: true }));
      else {
        const cg = this.add.graphics();
        const lab = text(this, W / 2, startsY - 8 * u, 'HATCHES WITH', 9 * u, '#8a7f98', { bold: true });
        const chips = startIds.map((id) => {
          const def = EVOLUTION_MAP[id];
          const t = text(this, 0, startsY + 12 * u, def.name, 11.5 * u, hex(AFFINITY_COLORS[def.affinity]), { bold: true, origin: [0, 0.5] });
          return { def, t, w: t.width + 34 * u };
        });
        const gap = 8 * u, total = chips.reduce((a, c2) => a + c2.w, 0) + gap * (chips.length - 1);
        let x = W / 2 - total / 2;
        startObjs.push(lab, cg);
        for (const c2 of chips) {
          const col = AFFINITY_COLORS[c2.def.affinity];
          cg.fillStyle(0x0b0812, 1).fillRoundedRect(x, startsY + 1 * u, c2.w, 22 * u, 11 * u).lineStyle(1.5 * u, col, 1).strokeRoundedRect(x, startsY + 1 * u, c2.w, 22 * u, 11 * u);
          const ic = this.add.image(x + 14 * u, startsY + 12 * u, c2.def.icon).setDisplaySize(15 * u, 15 * u).setTint(col);
          c2.t.setX(x + 26 * u);
          startObjs.push(ic, c2.t);
          x += c2.w + gap;
        }
      }
      ped.clear().fillStyle(c.tint, owned ? 0.18 : 0.06).fillEllipse(W / 2, vy + 30 * vScale / 2.6, 120 * u, 22 * u).lineStyle(1.5 * u, c.tint, owned ? 0.45 : 0.15).strokeEllipse(W / 2, vy + 30 * vScale / 2.6, 120 * u, 22 * u);
      if (hatch) this.tweens.add({ targets: this.visual!.root, scale: { from: vScale * 0.55, to: vScale }, duration: 380, ease: 'Back.easeOut' });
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
      dName.setText(tier === 0 ? d.name : L`${d.name} · ${d.modifier}`);
      dAdds.setText(tier === 0 ? d.desc : L`${d.desc}${tier > 1 ? '  (plus every rung above)' : ''}`);
      const cleared = meta.cleared.includes(tier);
      dEss.setText(L`Essence ×${descentEffects(tier).essence.toFixed(1)}  ·  ${cleared ? 'cleared ★' : L`first clear +${d.firstClear} essence`}${meta.descentUnlocked < 6 && tier === meta.descentUnlocked ? L`  ·  win to open rung ${tier + 1}` : ''}`);
      if (owned) start.setLabel('DESCEND');
      else start.setLabel('TO THE SANCTUM');
      start.setAlpha(1);
    };
    refresh();
    this.input.keyboard?.on('keydown-LEFT', () => { ci = (ci + CREATURES.length - 1) % CREATURES.length; refresh(true); });
    this.input.keyboard?.on('keydown-RIGHT', () => { ci = (ci + 1) % CREATURES.length; refresh(true); });
    this.events.once('shutdown', () => { this.visual = null; });
  }

  update(_t: number, dms: number) { this.visual?.update(dms / 1000, false, Math.sin(this.time.now / 1500), 1, 0); }
}
