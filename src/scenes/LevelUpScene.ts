import { L, LANG, done, t } from '../core/i18n';
import Phaser from 'phaser';
import { AFFINITY_COLORS, RARITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Sfx } from '../core/Audio';
import { SaveManager } from '../core/SaveManager';
import { EVOLUTION_MAP, SYNERGIES_OF, type EvolutionDef } from '../data/evolutions';
import { levelText, type BranchKey, type BranchOption } from '../data/evoTypes';
import { EvolutionSystem, FILLERS, RARITY_POTENCY, type Offer } from '../systems/EvolutionSystem';
import { button, dim, text } from '../ui/UI';
import { PlayerVisual } from '../gfx/PlayerVisual';
import type { GameScene } from './GameScene';

interface Data { offers: Offer[]; level: number; heaven: number; hell: number; abyss: boolean; title?: string; special?: boolean; }

const CATEGORY_LABEL: Record<string, string> = { passive: 'PASSIVE', attack: 'ATTACK', movement: 'MOVEMENT', ultimate: 'ULTIMATE' };
const CARD_BG: Record<string, [number, number]> = {
  heaven: [0x3a3018, 0x5a4a22],
  hell: [0x2a0a0e, 0x4a1218],
  abyss: [0x140c2e, 0x2a1a5a],
  neutral: [0x18161f, 0x2a2836],
};

/** Scales the "+N" / "+N%" bonuses in a level description by an evolution's potency (counts and charges are left alone). */
function boostText(desc: string, k: number): string {
  if (k <= 1.0001) return desc;
  const swaps: (string | null)[] = [];
  const en = desc.replace(/\+(\d+(?:\.\d+)?)(%?)(\s+\w+)?/g, (m, n: string, pctSign: string, word = '') => {
    if (/dash|shield|charge|orb|reroll|extra|level|projectile|blade|imp|cherub|mine/i.test(word)) { swaps.push(null); return m; }
    const v = parseFloat(n) * k;
    const out = n.includes('.') ? v.toFixed(1) : String(Math.round(v));
    swaps.push(out);
    return `+${out}${pctSign}${word}`;
  });
  if (LANG === 'en') return en;
  // translated text: boost the same "+N" numbers, which appear in the same order
  const fr = t(desc);
  const holes = fr.match(/\+\d+(?:,\d+)?/g) ?? [];
  if (fr === desc || holes.length !== swaps.length) return fr;
  let i = 0;
  return done(fr.replace(/\+\d+(?:,\d+)?/g, (m) => { const s = swaps[i++]; return s === null ? m : '+' + s.replace('.', ','); }));
}

export class LevelUpScene extends Phaser.Scene {
  private picked = false;
  private game2!: GameScene;
  private data2!: Data;
  constructor() { super('LevelUp'); }

  create(data: Data) {
    this.picked = false;
    this.previews = [];
    this.data2 = data;
    this.game2 = this.scene.get('Game') as GameScene;
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;

    const bg = dim(this, 0.0);
    this.tweens.add({ targets: bg, fillAlpha: 0.9, duration: 200 });

    const top = ins.top + 24 * u;
    const title = text(this, W / 2, top + 20 * u, data.title ?? 'EVOLVE', (data.title ? 26 : 36) * u, data.special ? '#c9a2ff' : '#ffe9a0', { title: true, stroke: true, wrap: W - 30 * u });
    text(this, W / 2, top + 52 * u, data.special ? 'a gift: choose one' : L`Level ${data.level}  ·  choose a mutation`, 14 * u, '#cbbfd8', { bold: true });
    this.tweens.add({ targets: title, scale: { from: 1.3, to: 1 }, alpha: { from: 0, to: 1 }, duration: 300, ease: 'Back.easeOut' });

    // affinity balance meter
    const mw = Math.min(W - 80 * u, 300 * u), mx = (W - mw) / 2, my = top + 74 * u;
    const g = this.add.graphics();
    const tot = data.heaven + data.hell;
    const hk = tot ? data.heaven / tot : 0.5;
    g.fillStyle(0x000000, 0.6).fillRoundedRect(mx - 2 * u, my - 2 * u, mw + 4 * u, 10 * u, 5 * u);
    g.fillStyle(AFFINITY_COLORS.heaven, 1).fillRoundedRect(mx, my, mw * hk, 6 * u, 3 * u);
    g.fillStyle(AFFINITY_COLORS.hell, 1).fillRoundedRect(mx + mw * hk, my, mw * (1 - hk), 6 * u, 3 * u);
    if (data.abyss) { g.lineStyle(2 * u, AFFINITY_COLORS.abyss, 1).strokeRoundedRect(mx - 4 * u, my - 4 * u, mw + 8 * u, 14 * u, 6 * u); }
    text(this, mx - 6 * u, my + 3 * u, `${data.heaven}`, 12 * u, hex(AFFINITY_COLORS.heaven), { bold: true, origin: [1, 0.5] });
    text(this, mx + mw + 6 * u, my + 3 * u, `${data.hell}`, 12 * u, hex(AFFINITY_COLORS.hell), { bold: true, origin: [0, 0.5] });
    // the Abyss stirs once one realm's attack is at the waking level and the other's is close
    const ap = this.game2.evo.abyssProgress();
    const stirs = Math.max(ap.heaven, ap.hell) >= this.game2.evo.abyssNeed && Math.min(ap.heaven, ap.hell) >= this.game2.evo.abyssNeed - 2;
    const meterLabel = data.abyss ? 'THE ABYSS IS AWAKE' : L`HEAVEN  ·  affinity  ·  HELL${stirs ? '   (the Abyss stirs...)' : ''}`;
    text(this, W / 2, my + 18 * u, meterLabel, 10 * u, data.abyss ? '#c9a2ff' : '#8a7f98', { bold: true });

    const rerolls = this.game2.run.rerolls;
    const footerH = 52 * u;
    const areaTop = my + 34 * u;
    const areaBottom = H - ins.bottom - 16 * u - footerH;
    const n = data.offers.length;
    const gap = 12 * u;
    const cw = Math.min(W - 28 * u, 440 * u);
    const ch = Math.min(186 * u, (areaBottom - areaTop - gap * (n - 1)) / n);
    const startY = areaTop + (areaBottom - areaTop - (ch * n + gap * (n - 1))) / 2;

    data.offers.forEach((offer, i) => {
      const cy = startY + i * (ch + gap) + ch / 2;
      const card = this.makeCard(offer, W / 2, cy, cw, ch, u, i);
      card.setAlpha(0).setY(cy + 60 * u);
      this.tweens.add({ targets: card, alpha: 1, y: cy, delay: 80 + i * 90, duration: 320, ease: 'Back.easeOut' });
      (card as any).armAt = performance.now() + 420 + i * 90;
      if (offer.rarity === 'legendary' || offer.def?.synergy) this.time.delayedCall(400 + i * 90, () => this.sparkle(card, cw, ch, offer.def?.synergy ? 0x7affc0 : RARITY_COLORS.legendary));
    });

    if (data.special) return;
    const banishes = this.game2.run.banishes;
    const fy = H - ins.bottom - 16 * u - footerH / 2;
    const rbx = banishes > 0 ? W / 2 - 70 * u : W / 2;
    if (banishes > 0) text(this, W / 2 + 95 * u, fy, L`✕ banish a card\n${banishes} left this run`, 11 * u, '#ff9a9a', { bold: true });
    const rb = button(this, rbx, fy, Math.min(banishes > 0 ? 170 * u : 220 * u, W * 0.6), 42 * u,
      rerolls > 0 ? L`REROLL  (${rerolls})` : 'NO REROLLS', () => {
        if (this.picked) return;
        const fresh = this.game2.reroll();
        if (!fresh) return;
        Sfx.select();
        this.scene.restart({ ...this.data2, offers: fresh });
      }, { style: 'secondary', icon: 'ic_reroll', size: 14 * u });
    if (rerolls <= 0) rb.setAlpha(0.4);
  }

  private sparkle(card: Phaser.GameObjects.Container, w: number, h: number, color: number) {
    const em = this.add.particles(0, 0, 'spark', {
      x: { min: card.x - w / 2, max: card.x + w / 2 }, y: { min: card.y - h / 2, max: card.y + h / 2 },
      lifespan: 900, scale: { start: 0.9 * (w / 400), end: 0 }, alpha: { start: 1, end: 0 }, tint: color, frequency: 70, blendMode: 'ADD', quantity: 1,
    });
    em.setDepth(5);
  }

  private makeCard(offer: Offer, x: number, y: number, w: number, h: number, u: number, index: number) {
    const game = this.game2;
    const c = this.add.container(x, y);
    const def: EvolutionDef | undefined = offer.def ?? EVOLUTION_MAP[offer.id];
    const rarity = offer.rarity;
    const aff = def?.affinity ?? 'neutral';
    const rc = RARITY_COLORS[rarity];
    const ac = AFFINITY_COLORS[aff];
    const [b1, b2] = CARD_BG[aff];
    const g = this.add.graphics();
    const r = 14 * u;
    const draw = (hl: boolean) => {
      g.clear();
      g.fillStyle(0x000000, 0.5).fillRoundedRect(-w / 2, -h / 2 + 5 * u, w, h, r);
      g.fillStyle(hl ? b2 : b1, 1).fillRoundedRect(-w / 2, -h / 2, w, h, r);
      g.fillStyle(b2, 0.6).fillRoundedRect(-w / 2, -h / 2, w, h * 0.42, { tl: r, tr: r, bl: 0, br: 0 });
      g.lineStyle((rarity === 'legendary' ? 4 : 3) * u, rc, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
      g.lineStyle(1 * u, 0xffffff, 0.12).strokeRoundedRect(-w / 2 + 5 * u, -h / 2 + 5 * u, w - 10 * u, h - 10 * u, r * 0.7);
    };
    draw(false);
    c.add(g);

    // ribbons: rarity (+ potency) and synergy / abyss
    const ribbon = (label: string, color: number, xRight: number, dark = true) => {
      label = done(t(label));
      const rw = Math.max(70 * u, label.length * 7.2 * u + 16 * u), rh = 18 * u;
      const rib = this.add.graphics().fillStyle(color, 1).fillRoundedRect(xRight - rw, -h / 2 - rh / 2, rw, rh, 6 * u);
      c.add(rib);
      c.add(text(this, xRight - rw / 2, -h / 2, label, 10 * u, dark ? '#140a10' : '#ffffff', { bold: true }));
      return rw;
    };
    const pot = def && RARITY_POTENCY[rarity] > 0 ? `  +${Math.round(RARITY_POTENCY[rarity] * 100)}%` : '';
    const rw = ribbon(done(t(rarity.toUpperCase()) + pot), rc, w / 2 - 12 * u);
    if (def?.synergy) ribbon('SYNERGY', 0x7affc0, w / 2 - 20 * u - rw);
    else if (def?.abyss) ribbon('ABYSS', AFFINITY_COLORS.abyss, w / 2 - 20 * u - rw, false);

    // icon
    // live preview: your creature wearing this mutation (the icon becomes a small badge)
    const iconR = Math.min(44 * u, h * 0.28);
    const ix = -w / 2 + 16 * u + iconR, iy = -h / 2 + 14 * u + iconR;
    const ig = this.add.graphics();
    ig.fillStyle(0x0b0812, 0.9).fillCircle(ix, iy, iconR);
    ig.lineStyle(3 * u, ac, 1).strokeCircle(ix, iy, iconR);
    c.add(ig);
    const glow = this.add.image(ix, iy, 'soft').setDisplaySize(iconR * 2.6, iconR * 2.6).setTint(ac).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD);
    c.add(glow);
    this.tweens.add({ targets: glow, alpha: 0.12, duration: 900, yoyo: true, repeat: -1 });
    const iconKey = def?.icon ?? FILLERS[offer.id]?.icon ?? 'ic_feast';
    if (def) {
      c.add(this.preview(def, offer.nextLevel, offer.branchPick ? undefined : game.evo.branch(def.id), ix, iy + iconR * 0.08, iconR));
      const br = iconR * 0.36, bx = ix + iconR * 0.72, by = iy + iconR * 0.72;
      const badge = this.add.graphics();
      badge.fillStyle(0x0b0812, 1).fillCircle(bx, by, br);
      badge.lineStyle(2 * u, ac, 1).strokeCircle(bx, by, br);
      c.add(badge);
      c.add(this.add.image(bx, by, iconKey).setDisplaySize(br * 1.3, br * 1.3).setTint(ac));
    } else {
      c.add(this.add.image(ix, iy, iconKey).setDisplaySize(iconR * 1.1, iconR * 1.1).setTint(ac));
    }

    const tx = ix + iconR + 14 * u;
    const name = t(def?.name ?? FILLERS[offer.id].name);
    c.add(text(this, tx, -h / 2 + 22 * u, name, name.length > 17 ? 16 * u : 19 * u, '#fff6e0', { title: true, origin: [0, 0.5] }));
    const cat = def ? L`${CATEGORY_LABEL[def.category]}  ·  ${aff.toUpperCase()}` : 'BOON';
    c.add(text(this, tx, -h / 2 + 44 * u, cat, 11.5 * u, hex(ac), { bold: true, origin: [0, 0.5] }));

    if (def) {
      const lvl = offer.nextLevel;
      const pipY = -h / 2 + 62 * u;
      for (let i = 0; i < def.maxLevel; i++) {
        const px = tx + i * 14 * u + 5 * u;
        const pg = this.add.graphics();
        const filled = i < lvl - 1, next = i === lvl - 1;
        const isBranch = def.branch && i === def.branch.at - 1;
        pg.fillStyle(filled ? ac : next ? 0xffffff : 0x000000, filled || next ? 1 : 0.5);
        if (isBranch) pg.fillRect(px - 4.5 * u, pipY - 4.5 * u, 9 * u, 9 * u); else pg.fillCircle(px, pipY, 4.5 * u);
        pg.lineStyle(1.2 * u, ac, 1);
        if (isBranch) pg.strokeRect(px - 4.5 * u, pipY - 4.5 * u, 9 * u, 9 * u); else pg.strokeCircle(px, pipY, 4.5 * u);
        c.add(pg);
        if (next) this.tweens.add({ targets: pg, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
      }
      const tag = offer.branchPick ? 'SPECIALISE!' : lvl === 1 ? (SaveManager.data.discovered.includes(def.id) ? 'NEW' : 'UNDISCOVERED!') : lvl === def.maxLevel ? L`MAX LV ${lvl}` : L`LV ${lvl - 1} → ${lvl}`;
      c.add(text(this, tx + def.maxLevel * 14 * u + 8 * u, pipY, tag, 11 * u, offer.branchPick ? '#ffb22a' : lvl === 1 ? '#7affc0' : '#ffe9a0', { bold: true, origin: [0, 0.5] }));
    }

    // description
    const branch = def ? game.evo.branch(def.id) : undefined;
    const desc = !def ? FILLERS[offer.id].desc : offer.branchPick
      ? L`Choose a permanent path:  ${def.branch!.options[0].name}  or  ${def.branch!.options[1].name}`
      : levelText(def, offer.nextLevel, branch);
    const descSize = h < 150 * u ? 12.5 * u : 13.5 * u;
    // stat evolutions: the description's numbers include this card's rarity bonus, tinted in the rarity colour
    const boosted = def && !offer.branchPick && rarity !== 'common' && def.apply && !def.weapon && !def.ultimate;
    const shown = boosted ? boostText(desc, game.evo.potency(def!.id) + RARITY_POTENCY[rarity]) : desc;
    const descT = text(this, tx, -h / 2 + 74 * u, shown, descSize, boosted && shown !== desc ? hex(rc) : '#f3e6c4', { origin: [0, 0], align: 'left', wrap: w / 2 - tx - 14 * u });
    c.add(descT);

    // footer (bottom up): why it matters, then the rarity perk stacked above it — never overlapping
    let footBottom = h / 2 - 11 * u;
    const perk = def ? EvolutionSystem.perkOf(def, rarity) : null;
    if (def) {
      const notes: string[] = [];
      // the pick that completes the pair wakes the Abyss
      const ap = game.evo.abyssProgress();
      const wakes = !game.evo.abyssAwake && def.category === 'attack' && (def.affinity === 'heaven' || def.affinity === 'hell') && !offer.branchPick
        && offer.nextLevel >= game.evo.abyssNeed && ap[def.affinity === 'heaven' ? 'hell' : 'heaven'] >= game.evo.abyssNeed;
      if (wakes) notes.push('✦ Wakes the Abyss');
      if (def.synergy) notes.push(L`Born from ${def.requires!.map((r) => EVOLUTION_MAP[r].name).join(' + ')}`);
      // combination hints only when you already own one of the pair (this evolution or its partner)
      const ownSelf = game.evo.level(def.id) > 0;
      const syns = (SYNERGIES_OF[def.id] ?? []).filter((s) => {
        const partner = s.requires!.find((r) => r !== def.id)!;
        if (game.evo.level(s.id) || !EvolutionSystem.unlocked(s.id)) return false;
        return game.evo.level(partner) > 0 || (ownSelf && EvolutionSystem.unlocked(partner));
      });
      for (const s of syns.slice(0, 2)) {
        const partner = s.requires!.find((r) => r !== def.id)!;
        const owned = game.evo.level(partner) > 0;
        const known = SaveManager.data.discovered.includes(s.id);
        notes.push(L`${owned ? '★ ' : ''}+ ${EVOLUTION_MAP[partner].name} → ${known ? s.name : '???'}`);
      }
      if (def.excludes?.length && offer.nextLevel === 1) notes.push(L`Blocks ${def.excludes.map((x) => EVOLUTION_MAP[x].name).join(', ')}`);
      if (def.category === 'ultimate' && offer.nextLevel === 1) notes.push('Adds the ULT button');
      if (!offer.branchPick && !notes.length && !perk) { const nn = levelText(def, offer.nextLevel + 1, branch); if (nn && offer.nextLevel < def.maxLevel) notes.push(L`Next: ${nn}`); }
      const footer = notes.join('  ·  ');
      if (footer) {
        const ft = text(this, -w / 2 + 18 * u, footBottom, footer, 12 * u, wakes ? hex(AFFINITY_COLORS.abyss) : syns.some((s) => game.evo.level(s.requires!.find((r) => r !== def.id)!) > 0) ? '#7affc0' : '#b8acc8', { origin: [0, 1], align: 'left', wrap: w - 76 * u });
        c.add(ft);
        footBottom -= ft.height + 3 * u;
      }
    }
    // rarity: one short perk line on epic / legendary cards (the numbers above already include the bonus)
    if (perk) {
      const tt = text(this, -w / 2 + 18 * u, footBottom, L`✦ ${perk.name}: ${perk.desc}`, 12 * u, rarity === 'legendary' ? '#ffd27a' : '#e0b0ff', { bold: true, origin: [0, 1], align: 'left' });
      const maxW = w - 70 * u;
      if (tt.width > maxW) tt.setScale(maxW / tt.width);
      c.add(tt);
      footBottom -= tt.displayHeight + 2 * u;
    }
    // longer translations: shrink the description until it clears the footer lines
    for (let fs = descSize; descT.y + descT.height > footBottom - 2 * u && fs > 9.5 * u; ) { fs -= 0.5 * u; descT.setFontSize(Math.round(fs)); }

    const zone = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    c.add(zone);
    let down = false;
    (c as any).arm = () => { (c as any).armAt = 0; };
    // banish: this evolution never appears again this run, and the card is replaced
    if (def && !this.data2.special && game.run.banishes > 0) {
      const br = 15 * u, bx = w / 2 - 22 * u, by = h / 2 - 20 * u;
      const bg2 = this.add.graphics();
      const drawB = (p: boolean) => { bg2.clear(); bg2.fillStyle(p ? 0x5a1a22 : 0x0b0812, 0.9).fillCircle(bx, by, br); bg2.lineStyle(1.5 * u, 0xff8a8a, 0.8).strokeCircle(bx, by, br); bg2.lineStyle(2.5 * u, 0xff8a8a, 1).lineBetween(bx - 5 * u, by - 5 * u, bx + 5 * u, by + 5 * u).lineBetween(bx + 5 * u, by - 5 * u, bx - 5 * u, by + 5 * u); };
      drawB(false);
      c.add(bg2);
      const bz = this.add.zone(bx, by, br * 2.6, br * 2.6).setInteractive({ useHandCursor: true });
      bz.on('pointerdown', () => drawB(true));
      bz.on('pointerout', () => drawB(false));
      bz.on('pointerup', () => {
        if (this.picked || performance.now() < ((c as any).armAt ?? 0)) return;
        const fresh = game.banish(this.data2.offers, index);
        if (!fresh) return;
        Sfx.select();
        this.scene.restart({ ...this.data2, offers: fresh });
      });
      c.addAt(bz, c.length);
      (c as any).banishZone = bz;
    }
    // guard against the steering thumb landing on a card the instant the screen opens
    zone.on('pointerdown', () => { if (performance.now() < ((c as any).armAt ?? 0) || this.picked) return; down = true; draw(true); c.setScale(0.98); });
    zone.on('pointerout', () => { down = false; draw(false); c.setScale(1); });
    zone.on('pointerup', () => {
      if (!down || this.picked) return;
      this.picked = true;
      Sfx.select();
      draw(true);
      if (offer.branchPick && def?.branch) { this.showBranches(offer, def); return; }
      this.finish(c, offer);
    });
    return c;
  }

  private previews: PlayerVisual[] = [];

  /** Builds a small live creature showing the current build plus this evolution. */
  private preview(def: EvolutionDef, level: number, branch: BranchKey | undefined, x: number, y: number, r: number) {
    const b = this.game2.evo.buildInfo();
    b.levels[def.id] = Math.max(b.levels[def.id] ?? 0, level);
    if (branch) b.branches = { ...(b.branches ?? {}), [def.id]: branch };
    if (def.affinity === 'heaven') b.heaven++; else if (def.affinity === 'hell') b.hell++; else if (def.affinity === 'abyss') b.abyss++;
    const v = new PlayerVisual(this, x, y);
    v.setBuild(b, { highlight: def.id, preview: true });
    v.root.setScale(r / 20);
    v.shadow.setVisible(false);
    this.previews.push(v);
    return v.root;
  }

  update(_t: number, dms: number) {
    for (const v of this.previews) if (v.root.active) v.update(dms / 1000, false, 1, 1, 0);
  }

  private finish(card: Phaser.GameObjects.Container, offer: Offer, branch?: BranchKey) {
    this.tweens.add({ targets: card, scale: 1.06, duration: 120, yoyo: true });
    if (!branch) this.children.list.forEach((o) => { if (o !== card && o instanceof Phaser.GameObjects.Container) this.tweens.add({ targets: o, alpha: 0, duration: 180 }); });
    this.time.delayedCall(260, () => {
      this.game2.applyChoice(offer, branch, this.data2.special);
      this.scene.resume('Game');
      this.scene.stop();
    });
  }

  /** Specialisation: two full-height path cards. */
  private showBranches(offer: Offer, def: EvolutionDef) {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    const layer = this.add.container(0, 0).setDepth(20).setAlpha(0);
    layer.add(this.add.rectangle(0, 0, W, H, 0x05030a, 0.94).setOrigin(0).setInteractive());
    layer.add(text(this, W / 2, ins.top + 50 * u, 'SPECIALISE', 32 * u, '#ffb22a', { title: true, stroke: true }));
    layer.add(text(this, W / 2, ins.top + 82 * u, L`${def.name}: this choice is permanent for the run`, 13 * u, '#cbbfd8', { bold: true, wrap: W - 40 * u }));
    const ac = AFFINITY_COLORS[def.affinity];
    const cw = Math.min(W - 28 * u, 440 * u);
    const top = ins.top + 108 * u, bottom = H - ins.bottom - 24 * u;
    const ch = Math.min(250 * u, (bottom - top - 16 * u) / 2);
    def.branch!.options.forEach((opt: BranchOption, i) => {
      const cy = top + (bottom - top - ch * 2 - 16 * u) / 2 + ch / 2 + i * (ch + 16 * u);
      const c = this.add.container(W / 2, cy);
      const g = this.add.graphics();
      const col = opt.tint ?? ac;
      const draw = (hl: boolean) => {
        g.clear();
        g.fillStyle(hl ? 0x2a2236 : 0x17111f, 1).fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 16 * u);
        g.lineStyle(3 * u, col, 1).strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 16 * u);
      };
      draw(false);
      c.add(g);
      c.add(text(this, -cw / 2 + 20 * u, -ch / 2 + 26 * u, L`PATH ${opt.key.toUpperCase()}`, 11 * u, hex(col), { bold: true, origin: [0, 0.5] }));
      c.add(text(this, -cw / 2 + 20 * u, -ch / 2 + 52 * u, opt.name, 22 * u, '#fff6e0', { title: true, origin: [0, 0.5] }));
      opt.levels.forEach((lt, k) => {
        c.add(text(this, -cw / 2 + 20 * u, -ch / 2 + 80 * u + k * 44 * u * (ch / (250 * u)), L`Lv ${def.branch!.at + k}  ${lt}`, (k === 0 ? 14 : 12) * u, k === 0 ? '#f3e6c4' : '#b8acc8', { origin: [0, 0], align: 'left', wrap: cw - (k === 0 ? 150 : 40) * u }));
      });
      const pr = Math.min(52 * u, ch * 0.3);
      const pg = this.add.graphics();
      pg.fillStyle(0x0b0812, 0.9).fillCircle(cw / 2 - pr - 16 * u, -ch / 2 + pr + 16 * u, pr);
      pg.lineStyle(2.5 * u, col, 1).strokeCircle(cw / 2 - pr - 16 * u, -ch / 2 + pr + 16 * u, pr);
      c.add(pg);
      c.add(this.preview(def, def.branch!.at, opt.key, cw / 2 - pr - 16 * u, -ch / 2 + pr * 1.08 + 16 * u, pr));
      const zone = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
      c.add(zone);
      let down = false;
      const armAt = performance.now() + 450;
      zone.on('pointerdown', () => { if (performance.now() >= armAt) { down = true; draw(true); } });
      zone.on('pointerout', () => { down = false; draw(false); });
      zone.on('pointerup', () => {
        if (!down) return;
        Sfx.select();
        this.finish(c, offer, opt.key);
      });
      layer.add(c);
    });
    this.tweens.add({ targets: layer, alpha: 1, duration: 200 });
  }
}
