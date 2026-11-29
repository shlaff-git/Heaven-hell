import Phaser from 'phaser';
import { AFFINITY_COLORS, RARITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { EVOLUTIONS, EVOLUTION_MAP, type EvolutionDef } from '../data/evolutions';
import { button, panel, realmBackdrop, text } from '../ui/UI';
import { SEED_COSTS } from '../data/meta';
import { SEALED_BY } from '../data/unlocks';
import { EvolutionSystem } from '../systems/EvolutionSystem';
import { ENDINGS } from '../data/replay';
import { BIOMES } from '../data/biomes';
import { ENEMY_MAP } from '../data/enemies';
import { FEATURE_HINT, PER_BIOME } from '../systems/BiomeFeatures';

/** Scrollable encyclopedia of every evolution. Undiscovered entries stay hidden. */
export class CodexScene extends Phaser.Scene {
  constructor() { super('Codex'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    realmBackdrop(this, W, H);
    Music.play('menu');
    this.add.rectangle(0, 0, W, H, 0x05030a, 0.6).setOrigin(0);
    const disc = new Set(SaveManager.data.discovered);
    const headerH = ins.top + 84 * u;
    const footerH = ins.bottom + 80 * u;

    const list = this.add.container(0, 0);
    const cw = Math.min(W - 28 * u, 440 * u);
    let y = headerH + 10 * u;
    const plain = (e: EvolutionDef) => !e.synergy && !e.abyss && !e.relic;
    const sections: [string, string, (e: EvolutionDef) => boolean][] = [
      ['PASSIVE', '#e8c66a', (e) => plain(e) && e.category === 'passive'],
      ['ATTACK', '#e8c66a', (e) => plain(e) && e.category === 'attack'],
      ['MOVEMENT', '#e8c66a', (e) => plain(e) && e.category === 'movement'],
      ['ULTIMATE', '#e8c66a', (e) => plain(e) && e.category === 'ultimate'],
      ['SYNERGIES', '#7affc0', (e) => !!e.synergy],
      ['ABYSS', '#c9a2ff', (e) => !!e.abyss && !e.synergy],
      ['BOSS RELICS', '#ffd23a', (e) => !!e.relic],
    ];
    // endings: how a victorious run ends depends on what you became
    const seen = SaveManager.data.meta.endings;
    list.add(text(this, W / 2, y + 12 * u, `ENDINGS  ${Object.keys(seen).length} / ${ENDINGS.length}`, 16 * u, '#ffd27a', { title: true }));
    y += 32 * u;
    for (const e of ENDINGS) {
      const known = !!seen[e.id];
      const h = 66 * u;
      list.add(panel(this, (W - cw) / 2, y, cw, h, 0x120e18, known ? e.color : 0x3a2e4a, 12 * u, 2 * u, 0.92));
      list.add(text(this, (W - cw) / 2 + 16 * u, y + 18 * u, known ? e.title : e.secret ? '??? (secret)' : '???', 16 * u, known ? hex(e.color) : '#6a5a80', { title: true, origin: [0, 0.5] }));
      if (known) list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 18 * u, `reached ×${seen[e.id]}`, 10 * u, '#9a8fa8', { bold: true, origin: [1, 0.5] }));
      else list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 18 * u, `first time +${e.reward} essence`, 10 * u, '#c9a2ff', { bold: true, origin: [1, 0.5] }));
      list.add(text(this, (W - cw) / 2 + 16 * u, y + 34 * u, known ? e.line : e.hint, 11 * u, known ? '#cbbfd8' : '#8a7f98', { origin: [0, 0], align: 'left', wrap: cw - 32 * u }));
      y += h + 8 * u;
    }
    y += 8 * u;
    // the world: biomes you have walked, with their feature, hazards and guardian
    const walked = new Set(SaveManager.data.meta.biomes ?? []);
    list.add(text(this, W / 2, y + 12 * u, `THE WORLD  ${walked.size} / ${BIOMES.length}`, 16 * u, '#9fd8ff', { title: true }));
    y += 32 * u;
    for (const b of [...BIOMES].sort((a, c) => (a.realm === c.realm ? a.depth - c.depth : a.realm === 'heaven' ? -1 : 1))) {
      const known = walked.has(b.id);
      const h = known ? 92 * u : 52 * u;
      list.add(panel(this, (W - cw) / 2, y, cw, h, 0x120e18, known ? b.color : 0x3a2e4a, 12 * u, 2 * u, 0.92));
      list.add(text(this, (W - cw) / 2 + 16 * u, y + 18 * u, known ? b.name : '???', 16 * u, known ? b.title : '#6a5a80', { title: true, origin: [0, 0.5] }));
      list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 18 * u, `${b.realm.toUpperCase()} · DEPTH ${b.depth}`, 10 * u, b.realm === 'heaven' ? '#e8c66a' : '#ff8a6a', { bold: true, origin: [1, 0.5] }));
      if (known) {
        const feat = PER_BIOME[b.id] ? FEATURE_HINT[PER_BIOME[b.id].kind] : b.id === 'marsh' ? FEATURE_HINT.blood : FEATURE_HINT.lava;
        const lair = ENEMY_MAP[b.lair];
        const lines = [`Feature: ${feat}`, `Hazards: ${b.hazards.join(', ')}${b.ambient ? ` · ${b.ambient.label.toLowerCase()}` : ''}`, `Lair: ${(lair.boss?.title ?? lair.name)}${(SaveManager.data.meta.bosses[b.lair] ?? 0) > 0 ? '  ★ defeated' : ''}`];
        list.add(text(this, (W - cw) / 2 + 16 * u, y + 34 * u, lines.join('\n'), 10.5 * u, '#b8acc8', { origin: [0, 0], align: 'left', wrap: cw - 32 * u }));
      } else list.add(text(this, (W - cw) / 2 + 16 * u, y + 36 * u, 'Not yet explored.', 10.5 * u, '#6a5a80', { origin: [0, 0.5] }));
      y += h + 8 * u;
    }
    y += 8 * u;
    for (const [label, color, filter] of sections) {
      list.add(text(this, W / 2, y + 12 * u, label, 16 * u, color, { title: true }));
      y += 32 * u;
      if (label === 'ABYSS') { list.add(text(this, W / 2, y + 4 * u, 'Awakens when a creature carries 4+ Heaven and 4+ Hell mutations.', 11 * u, '#9a8fa8', { wrap: cw })); y += 26 * u; }
      for (const def of EVOLUTIONS.filter(filter)) {
        const known = disc.has(def.id);
        const ac = AFFINITY_COLORS[def.affinity];
        const h = known ? 118 * u : 56 * u;
        list.add(panel(this, (W - cw) / 2, y, cw, h, 0x120e18, known ? RARITY_COLORS[def.rarity] : 0x3a2e4a, 12 * u, 2 * u, 0.92));
        const ix = (W - cw) / 2 + 30 * u, iy = y + 28 * u;
        list.add(this.add.circle(ix, iy, 19 * u, 0x0b0812).setStrokeStyle(2 * u, known ? ac : 0x3a2e4a));
        list.add(this.add.image(ix, iy, known ? def.icon : 'ic_lock').setDisplaySize(22 * u, 22 * u).setTint(known ? ac : 0x5a4a6a));
        const tx = ix + 30 * u;
        if (!known && SEED_COSTS[def.id] && !SaveManager.data.meta.seeds.includes(def.id)) list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 20 * u, `SEALED · ${SEED_COSTS[def.id]} in the Sanctum`, 10 * u, '#ffb22a', { bold: true, origin: [1, 0.5] }));
        if (!known && SEALED_BY[def.id] && !EvolutionSystem.unlocked(def.id)) list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 20 * u, `SEALED · ${SEALED_BY[def.id].label}`, 10 * u, '#ffb22a', { bold: true, origin: [1, 0.5] }));
        if (!known && def.relic) list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 20 * u, 'Dropped by a boss', 10 * u, '#ffd23a', { bold: true, origin: [1, 0.5] }));
        if (!known && def.synergy) {
          const parts = def.requires!.map((r) => (disc.has(r) ? EVOLUTION_MAP[r].name : '???')).join(' + ');
          list.add(text(this, (W - cw) / 2 + cw - 14 * u, y + 40 * u, parts, 10 * u, '#5a8a70', { bold: true, origin: [1, 0.5] }));
        }
        list.add(text(this, tx, y + 20 * u, known ? def.name : '???', 16 * u, known ? '#fff6e0' : '#6a5a80', { title: true, origin: [0, 0.5] }));
        list.add(text(this, tx, y + 40 * u, `${def.rarity.toUpperCase()}  ·  ${def.affinity.toUpperCase()}  ·  ${def.maxLevel} levels`, 10 * u, known ? hex(ac) : '#5a4a6a', { bold: true, origin: [0, 0.5] }));
        if (known) {
          list.add(text(this, (W - cw) / 2 + 16 * u, y + 58 * u, def.flavor, 12 * u, '#cbbfd8', { origin: [0, 0], align: 'left', wrap: cw - 32 * u }));
          const maxLine = def.branch ? `Paths: ${def.branch.options[0].name} / ${def.branch.options[1].name}` : `Max: ${def.levels[def.levels.length - 1]}`;
          const extra = def.synergy ? `Synergy of ${def.requires!.map((r) => EVOLUTION_MAP[r].name).join(' + ')}` : maxLine;
          list.add(text(this, (W - cw) / 2 + 16 * u, y + 80 * u, `Lv1: ${def.levels[0]}\n${extra}`, 10.5 * u, '#9a8fa8', { origin: [0, 0], align: 'left', wrap: cw - 32 * u }));
        }
        y += h + 8 * u;
      }
      y += 8 * u;
    }
    const contentH = y - headerH;
    const viewH = H - headerH - footerH;

    const maskG = this.make.graphics({}, false);
    maskG.fillStyle(0xffffff).fillRect(0, headerH, W, viewH);
    list.setMask(maskG.createGeometryMask());

    // header & footer drawn over the list
    text(this, W / 2, ins.top + 34 * u, 'CODEX', 30 * u, '#ffe9a0', { title: true, stroke: true });
    text(this, W / 2, ins.top + 64 * u, `${disc.size} / ${EVOLUTIONS.length} evolutions discovered`, 12 * u, '#cbbfd8', { bold: true });
    button(this, W / 2, H - ins.bottom - 44 * u, Math.min(W - 60 * u, 320 * u), 52 * u, 'BACK', () => this.scene.start('Menu'), { style: 'primary' });

    // drag scrolling with inertia
    const minY = Math.min(0, viewH - contentH - 20 * u);
    let vel = 0, dragging = false, lastY = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.y > headerH && p.y < H - footerH) { dragging = true; lastY = p.y; vel = 0; } });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!dragging) return;
      const dy = p.y - lastY; lastY = p.y;
      list.y = Phaser.Math.Clamp(list.y + dy, minY, 0);
      vel = dy;
    });
    this.input.on('pointerup', () => { dragging = false; });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { list.y = Phaser.Math.Clamp(list.y - dy, minY, 0); });
    this.events.on('update', () => {
      if (!dragging && Math.abs(vel) > 0.1) { list.y = Phaser.Math.Clamp(list.y + vel, minY, 0); vel *= 0.92; }
    });
  }
}
