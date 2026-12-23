import { L } from '../core/i18n';
import Phaser from 'phaser';
import { AFFINITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { Sfx } from '../core/Audio';
import { Haptics } from '../core/Haptics';
import { BLESSING_MAP, CREATURE_MAP } from '../data/meta';
import { EVOLUTION_MAP } from '../data/evolutions';
import { BOONS, MILESTONES, STARS, STAR_MAP, TROPHIES, rewardText, type StarDef } from '../data/constellation';
import { Progression, type StarState } from '../meta/Progression';
import { ScrollList } from '../ui/ScrollList';
import { button, panel, realmBackdrop, text } from '../ui/UI';

type Tab = 'constellation' | 'trophies';
interface Data { tab?: Tab; sel?: string; scroll?: number; lit?: string }

const BRANCH_COLOR: Record<StarDef['branch'], number> = { heaven: 0xffd86a, hell: 0xff5a3a, abyss: 0x9a7cff, heart: 0xe6d0ff };
const BLESSING_ICON: Record<string, string> = { vitality: 'ic_heart', insight: 'ic_eye', appetite: 'ic_maw', swiftness: 'ic_legs', fortune: 'ic_reroll', favour: 'ic_divine' };
const CREATURE_ICON: Record<string, string> = { cherub_larva: 'ic_cherub', imp_spawn: 'ic_imp', rift_mite: 'ic_dash', golem_seed: 'ic_colossus', void_grub: 'ic_void' };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];

export function starName(s: StarDef): string {
  switch (s.kind) {
    case 'heart': return 'The Altar';
    case 'blessing': return L`${BLESSING_MAP[s.ref].name} ${ROMAN[s.rank ?? 1]}`;
    case 'seed': return EVOLUTION_MAP[s.ref].name;
    case 'creature': return CREATURE_MAP[s.ref].name;
    case 'boon': return BOONS[s.ref].name;
  }
}
function starIcon(s: StarDef): string {
  switch (s.kind) {
    case 'heart': return 'ic_essence';
    case 'blessing': return BLESSING_ICON[s.ref] ?? 'ic_star';
    case 'seed': return EVOLUTION_MAP[s.ref].icon;
    case 'creature': return CREATURE_ICON[s.ref] ?? 'ic_star';
    case 'boon': return BOONS[s.ref].icon;
  }
}
function starKind(s: StarDef): string {
  return { heart: 'ALTAR', blessing: 'BLESSING', seed: 'SEALED EVOLUTION', creature: 'CREATURE', boon: 'BOON' }[s.kind];
}
function starDesc(s: StarDef): string {
  switch (s.kind) {
    case 'heart': return 'Every path of the constellation begins at the altar. Light linked stars to spread outward.';
    case 'blessing': return L`${BLESSING_MAP[s.ref].desc(s.rank ?? 1)} (permanent).`;
    case 'seed': { const d = EVOLUTION_MAP[s.ref]; return L`Unseals ${d.name} so it can appear in runs. ${d.flavor}`; }
    case 'creature': return L`New starting creature. ${CREATURE_MAP[s.ref].desc}${TROPHIES.some((t) => t.reward.creature === s.ref) ? ' (Also a trophy reward.)' : ''}`;
    case 'boon': return L`${BOONS[s.ref].desc} (permanent).`;
  }
}

/** The Sanctum: a constellation of permanent unlocks around an altar, plus trophies with real rewards. */
export class SanctumScene extends Phaser.Scene {
  private tab: Tab = 'constellation';
  constructor() { super('Sanctum'); }

  create(data: Data = {}) {
    this.tab = data.tab ?? this.tab;
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    Progression.checkAchievements();
    realmBackdrop(this, W, H);
    Music.play('menu');
    this.add.rectangle(0, 0, W, H, 0x05030a, 0.72).setOrigin(0);
    text(this, W / 2, ins.top + 30 * u, 'THE SANCTUM', 28 * u, '#c9a2ff', { title: true, stroke: true });
    text(this, W / 2, ins.top + 56 * u, L`${SaveManager.data.essence} Essence`, 15 * u, '#e6d0ff', { bold: true });

    const claim = Progression.claimableTrophies().length;
    const tabs: [Tab, string][] = [['constellation', 'CONSTELLATION'], ['trophies', claim ? L`TROPHIES (${claim})` : 'TROPHIES']];
    const tw = Math.min(W - 24 * u, 420 * u) / tabs.length;
    tabs.forEach(([t, label], i) => {
      const b = button(this, W / 2 - (tw * tabs.length) / 2 + tw * (i + 0.5), ins.top + 86 * u, tw - 8 * u, 34 * u, label, () => this.scene.restart({ tab: t }), { style: t === this.tab ? 'primary' : 'secondary', size: 11.5 * u });
      if (t === 'trophies' && claim && this.tab !== t) this.tweens.add({ targets: b, scale: 1.05, duration: 600, yoyo: true, repeat: -1 });
    });

    if (this.tab === 'constellation') this.constellation(data, W, H, u);
    else this.trophies(W, H, u);
    button(this, W / 2, H - ins.bottom - 32 * u, Math.min(W - 60 * u, 320 * u), 46 * u, 'BACK', () => this.scene.start('Menu'), { style: 'secondary' });
  }

  // ───────────────────────── constellation ─────────────────────────
  private constellation(data: Data, W: number, H: number, u: number) {
    const ins = Layout.insets;
    const detailH = 112 * u;
    const top = ins.top + 108 * u, bottom = H - ins.bottom - 62 * u - detailH;
    const colW = Math.min(72 * u, (W - 30 * u) / 5), rowH = 70 * u;
    const map = this.add.container(0, 0);
    const mask = this.make.graphics({}, false);
    mask.fillStyle(0xffffff).fillRect(0, top, W, bottom - top);
    map.setMask(mask.createGeometryMask());
    const pos = (s: StarDef) => ({ x: W / 2 + s.x * colW, y: s.y * rowH });
    const ext = 9.2 * rowH;

    // the place: two realms meeting at an altar, under a field of stars
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x3a2e14, 0x3a2e14, 0x0a0710, 0x0a0710, 0.85).fillRect(0, -ext - 40 * u, W, ext + 40 * u);
    sky.fillGradientStyle(0x0a0710, 0x0a0710, 0x3a0c0c, 0x3a0c0c, 0.85).fillRect(0, 0, W, ext + 40 * u);
    map.add(sky);
    const rnd = new Phaser.Math.RandomDataGenerator(['sanctum']);
    for (let i = 0; i < 90; i++) {
      const dot = this.add.circle(rnd.between(0, W), rnd.realInRange(-ext, ext), rnd.realInRange(0.6, 1.6) * u, 0xffffff, rnd.realInRange(0.15, 0.6));
      map.add(dot);
      this.tweens.add({ targets: dot, alpha: 0.05, duration: rnd.between(900, 2600), yoyo: true, repeat: -1, delay: rnd.between(0, 2000) });
    }
    map.add(text(this, W / 2, -ext + 6 * u, '✦  HEAVEN  ✦', 14 * u, '#ffe9a0', { title: true }));
    map.add(text(this, W / 2, ext - 6 * u, '✦  HELL  ✦', 14 * u, '#ff8a6a', { title: true }));
    const altarGlow = this.add.image(W / 2, 0, 'soft').setDisplaySize(170 * u, 170 * u).setTint(0xb080ff).setAlpha(0.4).setBlendMode(Phaser.BlendModes.ADD);
    map.add(altarGlow);
    this.tweens.add({ targets: altarGlow, alpha: 0.2, duration: 1800, yoyo: true, repeat: -1 });
    // a slowly turning ring of runes around the altar
    const runes = this.add.container(W / 2, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      runes.add(this.add.circle(Math.cos(a) * 38 * u, Math.sin(a) * 38 * u, (i % 3 === 0 ? 2.4 : 1.4) * u, 0xc9a2ff, 0.8));
    }
    map.add(runes);
    this.tweens.add({ targets: runes, angle: 360, duration: 24000, repeat: -1 });

    // links
    const state: Record<string, StarState> = Object.fromEntries(STARS.map((s) => [s.id, Progression.starState(s)]));
    const lines = this.add.graphics();
    map.add(lines);
    for (const s of STARS) for (const l of s.links) {
      const a = pos(s), b = pos(STAR_MAP[l]);
      const sa = state[s.id], sb = state[l];
      if (sa === 'hidden' || sb === 'hidden') { lines.lineStyle(1 * u, 0x5a4a7a, 0.25); }
      else if (sa === 'owned' && sb === 'owned') lines.lineStyle(3 * u, BRANCH_COLOR[s.branch === 'heart' ? STAR_MAP[l].branch : s.branch], 0.9);
      else if (sa === 'owned' || sb === 'owned') lines.lineStyle(2 * u, 0xb8a8d8, 0.45);
      else lines.lineStyle(1.5 * u, 0x5a4a7a, 0.35);
      lines.lineBetween(a.x, a.y, b.x, b.y);
    }

    // stars
    const featured = Progression.featuredStar();
    let sel = data.sel && STAR_MAP[data.sel] ? data.sel : featured?.id ?? 'heart';
    const selRing = this.add.circle(0, 0, 26 * u).setStrokeStyle(2.5 * u, 0xffffff, 0.9).setFillStyle(0, 0);
    let dragMoved = 0;
    const r = 19 * u;
    for (const s of STARS) {
      const p = pos(s), st = state[s.id], col = BRANCH_COLOR[s.branch];
      if (st === 'hidden') {
        map.add(this.add.circle(p.x, p.y, r * 0.6, 0x0b0812, 0.8).setStrokeStyle(1.5 * u, 0x5a4a7a, 0.5));
        map.add(text(this, p.x, p.y, '?', 12 * u, '#6a5a80', { bold: true }));
        continue;
      }
      if (st === 'owned') {
        const glow = this.add.image(p.x, p.y, 'soft').setDisplaySize(r * 4.2, r * 4.2).setTint(col).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
        map.add(glow);
      }
      const node = this.add.circle(p.x, p.y, s.kind === 'heart' ? r * 1.25 : r, st === 'owned' ? 0x2a1e3a : 0x0b0812, 1)
        .setStrokeStyle((st === 'available' ? 3 : 2) * u, st === 'locked' ? 0x4a3e5a : col, st === 'locked' ? 0.8 : 1);
      map.add(node);
      const icon = this.add.image(p.x, p.y, starIcon(s)).setDisplaySize(r * 1.1, r * 1.1).setTint(st === 'owned' ? col : st === 'available' ? 0xffffff : 0x5a4a6a);
      map.add(icon);
      if (st === 'available') this.tweens.add({ targets: node, scale: 1.12, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const label = st === 'owned' ? starName(s) : L`${starName(s)}\n${s.cost}`;
      map.add(text(this, p.x, p.y + r + (s.kind === 'heart' ? 10 : 4) * u, label, 9 * u, st === 'owned' ? hex(col) : st === 'available' ? '#fff6e0' : '#7a6a90', { bold: true, stroke: true, origin: [0.5, 0] }));
      if (featured?.id === s.id) map.add(text(this, p.x + r * 0.9, p.y - r * 0.9, '★', 13 * u, '#ffd27a', { bold: true }));
      const z = this.add.zone(p.x, p.y, colW, rowH * 0.9).setInteractive({ useHandCursor: true });
      z.on('pointerup', (ptr: Phaser.Input.Pointer) => { if (dragMoved > 12 || ptr.y < top || ptr.y > bottom) return; sel = s.id; Sfx.ui(); showDetail(); });
      map.add(z);
    }
    map.add(selRing);

    // vertical panning
    const viewMid = (top + bottom) / 2;
    const minY = bottom - ext - 30 * u, maxY = top + ext + 30 * u;
    map.y = Phaser.Math.Clamp(data.scroll ?? viewMid - (STAR_MAP[sel] ? pos(STAR_MAP[sel]).y : 0), minY, maxY);
    let dragging = false, lastY = 0, vel = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (p.y > top && p.y < bottom) { dragging = true; lastY = p.y; vel = 0; dragMoved = 0; } });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!dragging || !p.isDown) return;
      const dy = p.y - lastY; lastY = p.y; dragMoved += Math.abs(dy);
      map.y = Phaser.Math.Clamp(map.y + dy, minY, maxY); vel = dy;
    });
    this.input.on('pointerup', () => { dragging = false; });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => { map.y = Phaser.Math.Clamp(map.y - dy, minY, maxY); });
    this.events.on('update', () => { if (!dragging && Math.abs(vel) > 0.1) { map.y = Phaser.Math.Clamp(map.y + vel, minY, maxY); vel *= 0.92; } });

    // detail panel: the selected star (the featured next unlock by default)
    const cw = Math.min(W - 24 * u, 440 * u), x0 = (W - cw) / 2, dy = bottom + 8 * u;
    const detail = this.add.container(0, 0);
    const showDetail = () => {
      detail.removeAll(true);
      const s = STAR_MAP[sel], st = state[s.id], col = BRANCH_COLOR[s.branch];
      const p = pos(s); selRing.setPosition(p.x, p.y);
      detail.add(panel(this, x0, dy, cw, detailH - 12 * u, 0x120e18, st === 'owned' ? col : 0x3a2e4a, 14 * u, 2 * u, 0.96));
      const isFeat = featured?.id === s.id && st === 'available';
      detail.add(text(this, x0 + 16 * u, dy + 18 * u, L`${isFeat ? '★ NEXT  ·  ' : ''}${starKind(s)}  ·  ${s.branch.toUpperCase()}`, 10 * u, isFeat ? '#ffd27a' : hex(col), { bold: true, origin: [0, 0.5] }));
      detail.add(text(this, x0 + 16 * u, dy + 38 * u, starName(s), 18 * u, '#fff6e0', { title: true, origin: [0, 0.5] }));
      detail.add(text(this, x0 + 16 * u, dy + 52 * u, starDesc(s), 11 * u, '#cbbfd8', { origin: [0, 0], align: 'left', wrap: cw - 130 * u }));
      const block = st === 'owned' ? 'Lit' : Progression.starBlocker(s);
      const ess = SaveManager.data.essence;
      if (st === 'owned') detail.add(text(this, x0 + cw - 58 * u, dy + 40 * u, '✓ LIT', 14 * u, hex(col), { title: true }));
      else if (block) {
        const isMile = s.milestone && block === MILESTONES[s.milestone].label;
        detail.add(text(this, x0 + cw - 58 * u, dy + 40 * u, L`${isMile ? 'MILESTONE\n' : ''}${block}`, 10 * u, '#ffb22a', { bold: true, wrap: 100 * u }));
      } else {
        const b = button(this, x0 + cw - 58 * u, dy + 42 * u, 96 * u, 40 * u, ess >= s.cost ? L`LIGHT · ${s.cost}` : `${s.cost}`, () => {
          if (!Progression.buyStar(s.id)) return;
          this.lightUp(p.x, map.y + p.y, col, u, () => this.scene.restart({ tab: 'constellation', sel: s.id, scroll: map.y }));
        }, { style: ess >= s.cost ? 'primary' : 'secondary', size: 12 * u });
        if (ess < s.cost) { b.setAlpha(0.5); detail.add(text(this, x0 + cw - 58 * u, dy + 72 * u, L`need ${s.cost - ess} more`, 9.5 * u, '#9a8fa8', { bold: true })); }
        detail.add(b);
      }
    };
    showDetail();
  }

  /** unlock moment: a ring and burst at the star, then the scene redraws with it lit */
  private lightUp(x: number, y: number, col: number, u: number, done: () => void) {
    Sfx.relic(); Haptics.pulse([20, 30, 60]);
    this.input.enabled = false;
    const ring = this.add.circle(x, y, 10 * u).setStrokeStyle(4 * u, col, 1).setDepth(50);
    this.tweens.add({ targets: ring, scale: 6, alpha: 0, duration: 520, ease: 'Cubic.easeOut' });
    const flash = this.add.image(x, y, 'soft').setDisplaySize(60 * u, 60 * u).setTint(col).setBlendMode(Phaser.BlendModes.ADD).setDepth(50);
    this.tweens.add({ targets: flash, displayWidth: 260 * u, displayHeight: 260 * u, alpha: 0, duration: 600 });
    const em = this.add.particles(x, y, 'spark', { speed: { min: 60 * u, max: 220 * u }, lifespan: 600, scale: { start: 0.8 * u, end: 0 }, tint: col, blendMode: 'ADD', emitting: false }).setDepth(51);
    em.explode(36);
    this.time.delayedCall(620, done);
  }

  // ───────────────────────── trophies ─────────────────────────
  private trophies(W: number, H: number, u: number) {
    const ins = Layout.insets;
    const top = ins.top + 108 * u, bottom = H - ins.bottom - 62 * u;
    const list = new ScrollList(this, top, bottom);
    const cw = Math.min(W - 24 * u, 440 * u), x0 = (W - cw) / 2;
    let y = top + 8 * u;
    const d = SaveManager.data;
    const order = [...TROPHIES].sort((a, b) => {
      const rank = (t: typeof a) => (!Progression.trophyClaimed(t.id) && t.test(d) ? 0 : Progression.trophyClaimed(t.id) ? 2 : 1);
      return rank(a) - rank(b);
    });
    for (const t of order) {
      const claimed = Progression.trophyClaimed(t.id), earned = t.test(d);
      const h = 84 * u, col = claimed ? 0xffd23a : earned ? 0x7affc0 : 0x3a2e4a;
      list.add(panel(this, x0, y, cw, h, 0x120e18, col, 12 * u, 2 * u, 0.94));
      list.add(this.add.circle(x0 + 30 * u, y + h / 2, 19 * u, 0x0b0812).setStrokeStyle(2 * u, col));
      list.add(text(this, x0 + 30 * u, y + h / 2, claimed ? '★' : earned ? '!' : '☆', 18 * u, hex(claimed ? 0xffd23a : earned ? 0x7affc0 : 0x6a5a80), { bold: true }));
      const tx = x0 + 58 * u;
      list.add(text(this, tx, y + 16 * u, t.name, 15 * u, claimed || earned ? '#fff6e0' : '#b8acc8', { title: true, origin: [0, 0.5] }));
      const prog = t.progress && !earned ? `  (${t.progress(d)[0]} / ${t.progress(d)[1]})` : '';
      list.add(text(this, tx, y + 32 * u, L`${t.desc}${prog}`, 11 * u, '#b8acc8', { origin: [0, 0], align: 'left', wrap: cw - 170 * u }));
      list.add(text(this, tx, y + h - 14 * u, L`Reward: ${rewardText(t.reward, { creature: (id) => CREATURE_MAP[id].name })}`, 10.5 * u, claimed ? '#8a7f98' : '#c9a2ff', { bold: true, origin: [0, 0.5], wrap: cw - 80 * u }));
      if (!claimed && earned) {
        const b = button(this, x0 + cw - 52 * u, y + 30 * u, 88 * u, 36 * u, 'CLAIM', () => {
          if (list.wasDrag || !Progression.claimTrophy(t.id)) return;
          Sfx.relic(); Haptics.pulse([20, 30, 60]);
          this.scene.restart({ tab: 'trophies' });
        }, { style: 'primary', size: 12 * u });
        this.tweens.add({ targets: b, scale: 1.06, duration: 500, yoyo: true, repeat: -1 });
        list.add(b);
      } else list.add(text(this, x0 + cw - 52 * u, y + 30 * u, claimed ? 'CLAIMED' : 'LOCKED', 11 * u, claimed ? '#ffd23a' : '#6a5a80', { bold: true }));
      y += h + 8 * u;
    }
    list.setContentBottom(y);
    void AFFINITY_COLORS;
  }
}
