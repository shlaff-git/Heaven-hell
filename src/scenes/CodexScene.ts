import { L as F, LANG, done, stripThe, t as tr } from '../core/i18n';
import Phaser from 'phaser';
import { AFFINITY_COLORS, RARITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { EVOLUTIONS, EVOLUTION_MAP, SYNERGIES_OF, type EvolutionDef } from '../data/evolutions';
import { button, dim, frame, realmBackdrop, tabs, text } from '../ui/UI';
import { SEED_COSTS } from '../data/meta';
import { SEALED_BY } from '../data/unlocks';
import { EvolutionSystem } from '../systems/EvolutionSystem';
import { ENDINGS } from '../data/replay';
import { BIOMES, type BiomeDef } from '../data/biomes';
import { ENEMY_MAP } from '../data/enemies';
import { FEATURE_HINT, PER_BIOME } from '../systems/BiomeFeatures';

type Tab = 'evolutions' | 'combos' | 'world' | 'endings';
const TABS: Tab[] = ['evolutions', 'combos', 'world', 'endings'];
interface Hit { x: number; y: number; w: number; h: number; on: () => void; }

const CATEGORY_NAME: Record<string, string> = { passive: 'Passive', attack: 'Attack', movement: 'Movement', ultimate: 'Ultimate' };

/**
 * THE CODEX — a grimoire in four tabs:
 *  - Evolutions: an icon grid per realm (silhouettes until discovered, a lock while sealed). Tap for details.
 *  - Combinations: recipes, A + B → result.
 *  - World: the eight biomes stacked as the world is (Heaven above the rift, Hell below).
 *  - Endings: four cards.
 */
export class CodexScene extends Phaser.Scene {
  private static tab: Tab = 'evolutions';
  private list!: Phaser.GameObjects.Container;
  private hits: Hit[] = [];
  private sheetOpen = false;
  constructor() { super('Codex'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    realmBackdrop(this, W, H);
    Music.play('menu');
    this.add.rectangle(0, 0, W, H, 0x05030a, 0.55).setOrigin(0);
    this.sheetOpen = false;
    const disc = new Set(SaveManager.data.discovered);
    const cw = Math.min(W - 24 * u, 460 * u);
    const tabH = 44 * u;
    const headerH = ins.top + 72 * u + tabH + 10 * u;
    const footerH = ins.bottom + 76 * u;
    const viewH = H - headerH - footerH;

    // counts per tab
    const plainEvos = EVOLUTIONS.filter((e) => !e.synergy);
    const combos = EVOLUTIONS.filter((e) => !!e.synergy);
    const walked = new Set(SaveManager.data.meta.biomes ?? []);
    const endings = SaveManager.data.meta.endings;
    const count = (arr: EvolutionDef[]) => arr.filter((e) => disc.has(e.id)).length;
    const total = disc.size + walked.size + Object.keys(endings).length;
    const totalMax = EVOLUTIONS.length + BIOMES.length + ENDINGS.length;

    this.list = this.add.container(0, 0);
    const maskG = this.make.graphics({}, false);
    maskG.fillStyle(0xffffff).fillRect(0, headerH, W, viewH);
    this.list.setMask(maskG.createGeometryMask());

    // header
    text(this, W / 2, ins.top + 30 * u, 'CODEX', 30 * u, '#ffe9a0', { title: true, stroke: true });
    const pct = Math.round((total / totalMax) * 100);
    const barW = Math.min(cw * 0.6, 220 * u), barY = ins.top + 58 * u;
    const bar = this.add.graphics();
    bar.fillStyle(0x0b0812, 1).fillRoundedRect(W / 2 - barW / 2, barY - 4 * u, barW, 8 * u, 4 * u);
    bar.fillStyle(0xe8c66a, 1).fillRoundedRect(W / 2 - barW / 2, barY - 4 * u, Math.max(8 * u, barW * (total / totalMax)), 8 * u, 4 * u);
    text(this, W / 2 + barW / 2 + 8 * u, barY, `${pct}%`, 11 * u, '#e8c66a', { bold: true, origin: [0, 0.5] });

    let minY = 0;
    const build = (tab: Tab) => {
      CodexScene.tab = tab;
      this.list.removeAll(true);
      this.hits = [];
      this.list.y = 0;
      let h = 0;
      const top = headerH + 12 * u;
      if (tab === 'evolutions') h = this.buildEvolutions(top, W, cw, u, disc);
      else if (tab === 'combos') h = this.buildCombos(top, W, cw, u, disc);
      else if (tab === 'world') h = this.buildWorld(top, W, cw, u, walked);
      else h = this.buildEndings(top, W, cw, u);
      minY = Math.min(0, viewH - h - 24 * u);
    };
    tabs(this, W / 2, ins.top + 72 * u, cw, tabH, [
      { label: 'EVOLUTIONS', sub: `${count(plainEvos)} / ${plainEvos.length}`, color: 0xe8c66a },
      { label: 'COMBOS', sub: `${count(combos)} / ${combos.length}`, color: 0x7affc0 },
      { label: 'WORLD', sub: `${walked.size} / ${BIOMES.length}`, color: 0x9fd8ff },
      { label: 'ENDINGS', sub: `${Object.keys(endings).length} / ${ENDINGS.length}`, color: 0xff9a7a },
    ], TABS.indexOf(CodexScene.tab), (i) => build(TABS[i]), u);
    build(CodexScene.tab);

    button(this, W / 2, H - ins.bottom - 42 * u, Math.min(W - 60 * u, 300 * u), 50 * u, 'BACK', () => this.scene.start('Menu'), { style: 'primary' });

    // drag scrolling with inertia; a tap (little movement) opens whatever is under the finger
    let vel = 0, dragging = false, lastY = 0, moved = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.sheetOpen) return;
      if (p.y > headerH && p.y < H - footerH) { dragging = true; lastY = p.y; vel = 0; moved = 0; }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!dragging) return;
      const dy = p.y - lastY; lastY = p.y; moved += Math.abs(dy);
      this.list.y = Phaser.Math.Clamp(this.list.y + dy, minY, 0);
      vel = dy;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!dragging) return;
      dragging = false;
      if (moved < 8 * u) {
        vel = 0;
        const ly = p.y - this.list.y;
        this.hits.find((h) => p.x >= h.x && p.x <= h.x + h.w && ly >= h.y && ly <= h.y + h.h)?.on();
      }
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { this.list.y = Phaser.Math.Clamp(this.list.y - dy, minY, 0); });
    this.events.on('update', () => {
      if (!dragging && Math.abs(vel) > 0.1) { this.list.y = Phaser.Math.Clamp(this.list.y + vel, minY, 0); vel *= 0.92; }
    });
  }

  // ───────────────────────────── evolutions: icon grids per realm ─────────────────────────────
  private buildEvolutions(top: number, W: number, cw: number, u: number, disc: Set<string>): number {
    const L = this.list;
    const groups: [string, number, (e: EvolutionDef) => boolean, string?][] = [
      ['HEAVEN', AFFINITY_COLORS.heaven, (e) => e.affinity === 'heaven' && !e.synergy && !e.relic],
      ['HELL', AFFINITY_COLORS.hell, (e) => e.affinity === 'hell' && !e.synergy && !e.relic],
      ['NEUTRAL', AFFINITY_COLORS.neutral, (e) => e.affinity === 'neutral' && !e.synergy && !e.relic],
      ['ABYSS', AFFINITY_COLORS.abyss, (e) => e.affinity === 'abyss' && !e.synergy && !e.relic, 'Wakes when a Heaven and a Hell attack reach level 5 (Void Grub: 4)'],
      ['BOSS RELICS', 0xffd23a, (e) => !!e.relic, 'Dropped by the realm bosses and the Fallen King'],
    ];
    const tile = 58 * u, gap = 10 * u;
    const per = Math.max(4, Math.floor((cw - 24 * u + gap) / (tile + gap)));
    let y = top;
    for (const [label, color, filter, note] of groups) {
      const items = EVOLUTIONS.filter(filter);
      const got = items.filter((e) => disc.has(e.id)).length;
      const rows = Math.ceil(items.length / per);
      const ph = 46 * u + (note ? 16 * u : 0) + rows * (tile + gap + 4 * u) + 4 * u;
      L.add(frame(this, (W - cw) / 2, y, cw, ph, color, u));
      L.add(text(this, (W - cw) / 2 + 16 * u, y + 22 * u, label, 16 * u, hex(color), { title: true, origin: [0, 0.5] }));
      // progress pips
      const bw = 90 * u, bx = (W + cw) / 2 - 16 * u - bw;
      const g = this.add.graphics();
      g.fillStyle(0x0b0812, 1).fillRoundedRect(bx, y + 19 * u, bw, 6 * u, 3 * u);
      if (got) g.fillStyle(color, 1).fillRoundedRect(bx, y + 19 * u, Math.max(6 * u, (bw * got) / items.length), 6 * u, 3 * u);
      L.add(g);
      L.add(text(this, bx - 8 * u, y + 22 * u, `${got} / ${items.length}`, 11 * u, '#cbbfd8', { bold: true, origin: [1, 0.5] }));
      let gy = y + 44 * u;
      if (note) { L.add(text(this, W / 2, gy + 4 * u, note, 10 * u, '#8a7f98', { bold: true, wrap: cw - 32 * u })); gy += 16 * u; }
      const rowW = Math.min(per, items.length) * (tile + gap) - gap;
      items.forEach((def, i) => {
        const cx = W / 2 - rowW / 2 + (i % per) * (tile + gap) + tile / 2;
        const cy = gy + Math.floor(i / per) * (tile + gap + 4 * u) + tile / 2;
        this.evoTile(def, cx, cy, tile, u, disc.has(def.id));
        this.hits.push({ x: cx - tile / 2, y: cy - tile / 2, w: tile, h: tile, on: () => this.evoSheet(def, disc) });
      });
      y += ph + 12 * u;
    }
    return y - top;
  }

  private evoTile(def: EvolutionDef, cx: number, cy: number, s: number, u: number, known: boolean) {
    const L = this.list;
    const ac = AFFINITY_COLORS[def.affinity];
    const sealed = !known && !EvolutionSystem.unlocked(def.id);
    const g = this.add.graphics();
    g.fillStyle(0x0b0812, 1).fillCircle(cx, cy, s / 2);
    g.lineStyle(2.5 * u, known ? RARITY_COLORS[def.rarity] : 0x2e2440, 1).strokeCircle(cx, cy, s / 2);
    if (known) g.lineStyle(1 * u, ac, 0.5).strokeCircle(cx, cy, s / 2 - 4 * u);
    L.add(g);
    // undiscovered: a dark silhouette of the icon, so you can see the shape of what is missing
    L.add(this.add.image(cx, cy, def.icon).setDisplaySize(s * 0.58, s * 0.58).setTint(known ? ac : 0x2a2236).setAlpha(known ? 1 : 0.9));
    if (sealed) {
      const bx = cx + s * 0.34, by = cy + s * 0.34;
      const b = this.add.graphics();
      b.fillStyle(0x0b0812, 1).fillCircle(bx, by, 9 * u).lineStyle(1.5 * u, 0xffb22a, 1).strokeCircle(bx, by, 9 * u);
      L.add(b);
      L.add(this.add.image(bx, by, 'ic_lock').setDisplaySize(11 * u, 11 * u).setTint(0xffb22a));
    }
  }

  /** how to find an evolution you have not discovered yet */
  private howToFind(def: EvolutionDef): string {
    if (SEED_COSTS[def.id] && !SaveManager.data.meta.seeds.includes(def.id)) return F`Sealed. Light its star in the Sanctum (${SEED_COSTS[def.id]} essence).`;
    if (SEALED_BY[def.id] && !EvolutionSystem.unlocked(def.id)) return F`Sealed. ${SEALED_BY[def.id].label} to unseal it.`;
    if (def.relic) return 'Dropped by a boss as its spoils.';
    if (def.synergy) return 'Own both of its halves in one run.';
    if (def.abyss) return 'Appears once the Abyss wakes: raise a Heaven attack and a Hell attack to level 5 in the same run (level 4 for the Void Grub or with the Crown of Two Thrones).';
    return 'Waiting to be offered in a run.';
  }

  // ───────────────────────────── detail sheet ─────────────────────────────
  private sheet(accent: number, build: (c: Phaser.GameObjects.Container, w: number, u: number) => number) {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    this.sheetOpen = true;
    const shade = dim(this, 0.7).setDepth(50);
    const w = Math.min(W - 28 * u, 420 * u);
    const c = this.add.container(W / 2, 0).setDepth(51);
    const h = build(c, w, u);
    const y0 = H / 2 - h / 2;
    c.addAt(frame(this, -w / 2, 0, w, h, accent, u, 0x120e18, 0.98), 0);
    c.add(text(this, 0, h - 16 * u, 'tap anywhere to close', 10 * u, '#6a5a80', { bold: true }));
    c.y = H;
    this.tweens.add({ targets: c, y: y0, duration: 220, ease: 'Back.easeOut' });
    shade.once('pointerup', () => {
      this.tweens.add({ targets: c, y: H, duration: 160, ease: 'Sine.easeIn', onComplete: () => { c.destroy(); shade.destroy(); this.sheetOpen = false; } });
    });
  }

  private evoSheet(def: EvolutionDef, disc: Set<string>) {
    const known = disc.has(def.id);
    const ac = AFFINITY_COLORS[def.affinity];
    this.sheet(known ? RARITY_COLORS[def.rarity] : 0x3a2e4a, (c, w, u) => {
      const x0 = -w / 2 + 18 * u;
      const s = 64 * u;
      const g = this.add.graphics();
      g.fillStyle(0x0b0812, 1).fillCircle(x0 + s / 2, 18 * u + s / 2, s / 2).lineStyle(3 * u, known ? RARITY_COLORS[def.rarity] : 0x3a2e4a, 1).strokeCircle(x0 + s / 2, 18 * u + s / 2, s / 2);
      c.add(g);
      c.add(this.add.image(x0 + s / 2, 18 * u + s / 2, def.icon).setDisplaySize(s * 0.6, s * 0.6).setTint(known ? ac : 0x2a2236));
      const tx = x0 + s + 14 * u;
      c.add(text(this, tx, 34 * u, known ? def.name : '???', tr(def.name).length > 18 ? 17 * u : 20 * u, known ? '#fff6e0' : '#6a5a80', { title: true, origin: [0, 0.5] }));
      c.add(text(this, tx, 58 * u, F`${def.rarity.toUpperCase()} · ${def.affinity.toUpperCase()} · ${CATEGORY_NAME[def.category] ?? def.category}`, 10.5 * u, known ? hex(ac) : '#5a4a6a', { bold: true, origin: [0, 0.5] }));
      let y = 18 * u + s + 14 * u;
      const para = (s: string, size: number, color: string) => { const t = text(this, x0, y, s, size, color, { origin: [0, 0], align: 'left', wrap: w - 36 * u }); c.add(t); y += t.height + 10 * u; };
      if (known) {
        para(def.flavor, 12.5 * u, '#cbbfd8');
        para(F`Level 1: ${def.levels[0]}`, 11.5 * u, '#f3e6c4');
        if (def.branch) para(F`At level ${def.branch.at}, choose a path:\n${def.branch.options.map((o) => F`• ${o.name}: ${o.levels[0]}`).join('\n')}`, 11 * u, '#e8c66a');
        else para(F`Level ${def.maxLevel}: ${def.levels[def.levels.length - 1]}`, 11.5 * u, '#f3e6c4');
        if (def.synergy) para(F`Born from ${def.requires!.map((r) => EVOLUTION_MAP[r].name).join(' + ')}`, 11 * u, '#7affc0');
        const syn = (SYNERGIES_OF[def.id] ?? []).map((sd) => {
          const partner = sd.requires!.find((r) => r !== def.id)!;
          return F`+ ${disc.has(partner) ? EVOLUTION_MAP[partner].name : '???'} → ${disc.has(sd.id) ? sd.name : '???'}`;
        });
        if (syn.length) para(F`Combines into:\n${syn.join('\n')}`, 11 * u, '#7affc0');
      } else {
        para(this.howToFind(def), 12.5 * u, EvolutionSystem.unlocked(def.id) ? '#cbbfd8' : '#ffb22a');
      }
      return y + 22 * u;
    });
  }

  // ───────────────────────────── combinations: recipes ─────────────────────────────
  private buildCombos(top: number, W: number, cw: number, u: number, disc: Set<string>): number {
    const L = this.list;
    let y = top;
    L.add(text(this, W / 2, y + 8 * u, 'Own both halves in one run and the combination is offered.', 11 * u, '#8a7f98', { bold: true, wrap: cw - 20 * u }));
    y += 28 * u;
    const s = 44 * u, rowH = 78 * u;
    for (const def of EVOLUTIONS.filter((e) => !!e.synergy)) {
      const known = disc.has(def.id);
      L.add(frame(this, (W - cw) / 2, y, cw, rowH, known ? RARITY_COLORS[def.rarity] : 0x2e2440, u));
      const parts = [...def.requires!, def.id];
      const span = cw - 40 * u;
      const xs = [W / 2 - span / 2 + s / 2, W / 2 - span / 2 + s * 1.5 + 34 * u, W / 2 + span / 2 - s / 2];
      parts.forEach((id, k) => {
        const d = EVOLUTION_MAP[id], k2 = disc.has(id);
        const cx = xs[k], cy = y + 30 * u;
        const g = this.add.graphics();
        g.fillStyle(0x0b0812, 1).fillCircle(cx, cy, s / 2).lineStyle(2 * u, k2 ? AFFINITY_COLORS[d.affinity] : 0x2e2440, 1).strokeCircle(cx, cy, s / 2);
        L.add(g);
        L.add(this.add.image(cx, cy, d.icon).setDisplaySize(s * 0.6, s * 0.6).setTint(k2 ? AFFINITY_COLORS[d.affinity] : 0x2a2236));
        const nm = k2 ? d.name : '???';
        L.add(text(this, cx, y + 64 * u, tr(nm).length > 14 ? (LANG === 'fr' ? done(tr(nm).split(' ')[0]) : nm.split(' ').slice(-1)[0]) : nm, 10 * u, k2 ? (k === 2 ? '#7affc0' : '#cbbfd8') : '#5a4a6a', { bold: true }));
        this.hits.push({ x: cx - s / 2, y: cy - s / 2, w: s, h: s, on: () => this.evoSheet(d, disc) });
      });
      L.add(text(this, (xs[0] + xs[1]) / 2, y + 30 * u, '+', 22 * u, '#8a7f98', { title: true }));
      L.add(text(this, (xs[1] + xs[2]) / 2, y + 30 * u, '→', 22 * u, known ? '#7affc0' : '#5a4a6a', { title: true }));
      y += rowH + 8 * u;
    }
    return y - top;
  }

  // ───────────────────────────── world: Heaven above the rift, Hell below ─────────────────────────────
  private buildWorld(top: number, W: number, cw: number, u: number, walked: Set<string>): number {
    const L = this.list;
    let y = top;
    const heaven = BIOMES.filter((b) => b.realm === 'heaven').sort((a, b) => b.depth - a.depth);
    const hell = BIOMES.filter((b) => b.realm === 'hell').sort((a, b) => a.depth - b.depth);
    const bandH = 64 * u;
    const band = (b: BiomeDef) => {
      const known = walked.has(b.id);
      const g = this.add.graphics();
      g.fillStyle(known ? b.color : 0x15101c, known ? 0.55 : 0.9).fillRoundedRect((W - cw) / 2, y, cw, bandH, 10 * u);
      g.lineStyle(2 * u, known ? Phaser.Display.Color.HexStringToColor(b.title).color : 0x2e2440, 1).strokeRoundedRect((W - cw) / 2, y, cw, bandH, 10 * u);
      L.add(g);
      L.add(text(this, (W - cw) / 2 + 16 * u, y + 22 * u, known ? b.name : '???', 16 * u, known ? b.title : '#5a4a6a', { title: true, origin: [0, 0.5], stroke: known }));
      L.add(text(this, (W - cw) / 2 + 16 * u, y + 44 * u, F`DEPTH ${b.depth + 1}`, 10 * u, known ? '#f3e6c4' : '#5a4a6a', { bold: true, origin: [0, 0.5] }));
      const lair = ENEMY_MAP[b.lair];
      const beaten = (SaveManager.data.meta.bosses[b.lair] ?? 0) > 0;
      L.add(text(this, (W + cw) / 2 - 16 * u, y + bandH / 2, beaten ? F`★ ${stripThe(lair.name)}` : known ? stripThe(lair.name) : '', 11 * u, beaten ? '#ffd27a' : '#cbbfd8', { bold: true, origin: [1, 0.5], stroke: true }));
      this.hits.push({ x: (W - cw) / 2, y, w: cw, h: bandH, on: () => this.biomeSheet(b, known) });
      y += bandH + 6 * u;
    };
    L.add(text(this, W / 2, y + 10 * u, '▲ HEAVEN', 13 * u, '#ffe9a0', { title: true }));
    y += 26 * u;
    heaven.forEach(band);
    const rift = this.add.image(W / 2, y + 14 * u, 'soft').setDisplaySize(cw * 1.2, 30 * u).setTint(0x8a5cff).setAlpha(0.7).setBlendMode(Phaser.BlendModes.ADD);
    L.add(rift);
    L.add(text(this, W / 2, y + 14 * u, 'THE RIFT', 12 * u, '#c9a2ff', { title: true, stroke: true }));
    y += 34 * u;
    hell.forEach(band);
    L.add(text(this, W / 2, y + 10 * u, '▼ HELL', 13 * u, '#ff8a6a', { title: true }));
    y += 30 * u;
    return y - top;
  }

  private biomeSheet(b: BiomeDef, known: boolean) {
    this.sheet(known ? Phaser.Display.Color.HexStringToColor(b.title).color : 0x3a2e4a, (c, w, u) => {
      const x0 = -w / 2 + 18 * u;
      let y = 22 * u;
      c.add(text(this, x0, y + 8 * u, known ? b.name : '???', 20 * u, known ? b.title : '#6a5a80', { title: true, origin: [0, 0.5] }));
      c.add(text(this, x0, y + 32 * u, F`${b.realm.toUpperCase()} · DEPTH ${b.depth + 1}`, 10.5 * u, b.realm === 'heaven' ? '#e8c66a' : '#ff8a6a', { bold: true, origin: [0, 0.5] }));
      y += 52 * u;
      const lines = known ? [
        F`Feature: ${PER_BIOME[b.id] ? FEATURE_HINT[PER_BIOME[b.id].kind] : b.id === 'marsh' ? FEATURE_HINT.blood : FEATURE_HINT.lava}`,
        F`Hazards: ${b.hazards.map((z) => tr(z)).join(', ')}${b.ambient ? F` · ${b.ambient.label.toLowerCase()}` : ''}`,
        F`Lair: ${ENEMY_MAP[b.lair].boss?.title ?? ENEMY_MAP[b.lair].name}${(SaveManager.data.meta.bosses[b.lair] ?? 0) > 0 ? '  ★ defeated' : ''}`,
      ] : ['Not yet explored. Break the seal above it by slaying the guardian of the band before.'];
      const t = text(this, x0, y, lines.join('\n\n'), 12 * u, '#cbbfd8', { origin: [0, 0], align: 'left', wrap: w - 36 * u });
      c.add(t);
      return y + t.height + 40 * u;
    });
  }

  // ───────────────────────────── endings ─────────────────────────────
  private buildEndings(top: number, W: number, cw: number, u: number): number {
    const L = this.list;
    const seen = SaveManager.data.meta.endings;
    let y = top;
    L.add(text(this, W / 2, y + 8 * u, 'How a victory ends depends on what you became.', 11 * u, '#8a7f98', { bold: true, wrap: cw - 20 * u }));
    y += 28 * u;
    const gap = 10 * u, cardW = (cw - gap) / 2, cardH = 150 * u;
    ENDINGS.forEach((e, i) => {
      const known = !!seen[e.id];
      const x = (W - cw) / 2 + (i % 2) * (cardW + gap), cy = y + Math.floor(i / 2) * (cardH + gap);
      L.add(frame(this, x, cy, cardW, cardH, known ? e.color : 0x2e2440, u));
      const glow = this.add.image(x + cardW / 2, cy + 40 * u, 'soft').setDisplaySize(90 * u, 90 * u).setTint(known ? e.color : 0x3a2e4a).setAlpha(known ? 0.5 : 0.2).setBlendMode(Phaser.BlendModes.ADD);
      L.add(glow);
      L.add(text(this, x + cardW / 2, cy + 40 * u, known ? e.title : e.secret ? 'SECRET' : '???', 15 * u, known ? hex(e.color) : '#6a5a80', { title: true, stroke: true, wrap: cardW - 16 * u }));
      L.add(text(this, x + cardW / 2, cy + 74 * u, known ? e.line : e.hint, 10 * u, known ? '#cbbfd8' : '#8a7f98', { origin: [0.5, 0], wrap: cardW - 20 * u }));
      L.add(text(this, x + cardW / 2, cy + cardH - 14 * u, known ? F`reached ×${seen[e.id]}` : F`first time +${e.reward}`, 9.5 * u, known ? '#9a8fa8' : '#c9a2ff', { bold: true }));
    });
    y += Math.ceil(ENDINGS.length / 2) * (cardH + gap);
    return y - top;
  }
}
