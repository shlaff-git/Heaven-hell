import Phaser from 'phaser';
import { AFFINITY_COLORS, RARITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Sfx } from '../core/Audio';
import { SaveManager } from '../core/SaveManager';
import { EVOLUTION_MAP, type EvolutionDef } from '../data/evolutions';
import { FILLERS, type Offer } from '../systems/EvolutionSystem';
import { dim, text } from '../ui/UI';
import type { GameScene } from './GameScene';

interface Data { offers: Offer[]; level: number; heaven: number; hell: number; }

const CATEGORY_LABEL: Record<string, string> = { passive: 'PASSIVE', attack: 'ATTACK', movement: 'MOVEMENT', ultimate: 'ULTIMATE' };
const PART_LABEL: Record<string, string> = {
  plates: 'bone plates', legs: 'extra legs', fangs: 'fangs', antennae: 'antennae', halo: 'a halo', maw: 'a gaping maw', eyes: 'extra eyes',
  markings: 'blood markings', claws: 'claws', ember_mouth: 'a fire gland', spines: 'spines', crown: 'a storm crown', wings: 'wings',
  horns: 'horns', flame_tail: 'a burning tail', radiance: 'a radiant aura', ember_eyes: 'burning eyes',
};

const CARD_BG: Record<string, [number, number]> = {
  heaven: [0x3a3018, 0x5a4a22],
  hell: [0x2a0a0e, 0x4a1218],
  abyss: [0x140c2e, 0x2a1a5a],
  neutral: [0x18161f, 0x2a2836],
};

export class LevelUpScene extends Phaser.Scene {
  private picked = false;
  constructor() { super('LevelUp'); }

  create(data: Data) {
    this.picked = false;
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    const game = this.scene.get('Game') as GameScene;

    const bg = dim(this, 0.0);
    this.tweens.add({ targets: bg, fillAlpha: 0.82, duration: 200 });

    const top = ins.top + 24 * u;
    const title = text(this, W / 2, top + 20 * u, 'EVOLVE', 36 * u, '#ffe9a0', { title: true, stroke: true });
    text(this, W / 2, top + 52 * u, `Level ${data.level}  ·  choose a mutation`, 14 * u, '#cbbfd8', { bold: true });
    this.tweens.add({ targets: title, scale: { from: 1.3, to: 1 }, alpha: { from: 0, to: 1 }, duration: 300, ease: 'Back.easeOut' });

    // affinity balance meter
    const mw = Math.min(W - 80 * u, 300 * u), mx = (W - mw) / 2, my = top + 74 * u;
    const g = this.add.graphics();
    const tot = data.heaven + data.hell;
    const hk = tot ? data.heaven / tot : 0.5;
    g.fillStyle(0x000000, 0.6).fillRoundedRect(mx - 2 * u, my - 2 * u, mw + 4 * u, 10 * u, 5 * u);
    g.fillStyle(AFFINITY_COLORS.heaven, 1).fillRoundedRect(mx, my, mw * hk, 6 * u, 3 * u);
    g.fillStyle(AFFINITY_COLORS.hell, 1).fillRoundedRect(mx + mw * hk, my, mw * (1 - hk), 6 * u, 3 * u);
    text(this, mx - 6 * u, my + 3 * u, `${data.heaven}`, 12 * u, hex(AFFINITY_COLORS.heaven), { bold: true, origin: [1, 0.5] });
    text(this, mx + mw + 6 * u, my + 3 * u, `${data.hell}`, 12 * u, hex(AFFINITY_COLORS.hell), { bold: true, origin: [0, 0.5] });
    text(this, W / 2, my + 18 * u, 'HEAVEN  ·  affinity  ·  HELL', 10 * u, '#8a7f98', { bold: true });

    const areaTop = my + 34 * u;
    const areaBottom = H - ins.bottom - 20 * u;
    const n = data.offers.length;
    const gap = 12 * u;
    const cw = Math.min(W - 28 * u, 440 * u);
    const ch = Math.min(178 * u, (areaBottom - areaTop - gap * (n - 1)) / n);
    const startY = areaTop + (areaBottom - areaTop - (ch * n + gap * (n - 1))) / 2;

    data.offers.forEach((offer, i) => {
      const cy = startY + i * (ch + gap) + ch / 2;
      const card = this.makeCard(offer, W / 2, cy, cw, ch, u, game);
      card.setAlpha(0).setY(cy + 60 * u);
      this.tweens.add({ targets: card, alpha: 1, y: cy, delay: 80 + i * 90, duration: 320, ease: 'Back.easeOut' });
      // guard against the thumb that was steering immediately hitting a card
      this.time.delayedCall(420 + i * 90, () => (card as any).arm());
    });
  }

  private makeCard(offer: Offer, x: number, y: number, w: number, h: number, u: number, game: GameScene) {
    const c = this.add.container(x, y);
    const def: EvolutionDef | undefined = offer.def ?? EVOLUTION_MAP[offer.id];
    const rarity = def?.rarity ?? 'common';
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

    // rarity ribbon
    const rib = this.add.graphics();
    const rw = 84 * u, rh = 18 * u;
    rib.fillStyle(rc, 1).fillRoundedRect(w / 2 - rw - 12 * u, -h / 2 - rh / 2, rw, rh, 6 * u);
    c.add(rib);
    c.add(text(this, w / 2 - rw / 2 - 12 * u, -h / 2, rarity.toUpperCase(), 10 * u, '#140a10', { bold: true }));

    // icon
    const iconR = Math.min(34 * u, h * 0.24);
    const ix = -w / 2 + 18 * u + iconR, iy = -h / 2 + 18 * u + iconR;
    const ig = this.add.graphics();
    ig.fillStyle(0x0b0812, 0.9).fillCircle(ix, iy, iconR);
    ig.lineStyle(3 * u, ac, 1).strokeCircle(ix, iy, iconR);
    c.add(ig);
    const glow = this.add.image(ix, iy, 'soft').setDisplaySize(iconR * 3, iconR * 3).setTint(ac).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD);
    c.add(glow);
    const iconKey = def?.icon ?? FILLERS[offer.id]?.icon ?? 'ic_feast';
    c.add(this.add.image(ix, iy, iconKey).setDisplaySize(iconR * 1.25, iconR * 1.25).setTint(ac));
    this.tweens.add({ targets: glow, alpha: 0.15, duration: 900, yoyo: true, repeat: -1 });

    const tx = ix + iconR + 14 * u;
    const textW = w / 2 - tx - 16 * u;
    const name = def?.name ?? FILLERS[offer.id].name;
    c.add(text(this, tx, -h / 2 + 22 * u, name, 19 * u, '#fff6e0', { title: true, origin: [0, 0.5] }));
    const cat = def ? `${CATEGORY_LABEL[def.category]}  ·  ${aff.toUpperCase()}` : 'BOON';
    c.add(text(this, tx, -h / 2 + 44 * u, cat, 10.5 * u, hex(ac), { bold: true, origin: [0, 0.5] }));

    // level pips / NEW badge
    if (def) {
      const lvl = offer.nextLevel;
      const pipY = -h / 2 + 62 * u;
      for (let i = 0; i < def.maxLevel; i++) {
        const px = tx + i * 14 * u + 5 * u;
        const pg = this.add.graphics();
        const filled = i < lvl - 1, next = i === lvl - 1;
        pg.fillStyle(filled ? ac : next ? 0xffffff : 0x000000, filled ? 1 : next ? 1 : 0.5).fillCircle(px, pipY, 4.5 * u);
        pg.lineStyle(1.2 * u, ac, 1).strokeCircle(px, pipY, 4.5 * u);
        c.add(pg);
        if (next) this.tweens.add({ targets: pg, alpha: 0.35, duration: 380, yoyo: true, repeat: -1 });
      }
      const tag = lvl === 1 ? (SaveManager.data.discovered.includes(def.id) ? 'NEW' : 'UNDISCOVERED!') : lvl === def.maxLevel ? `MAX LV ${lvl}` : `LV ${lvl - 1} → ${lvl}`;
      c.add(text(this, tx + def.maxLevel * 14 * u + 8 * u, pipY, tag, 11 * u, lvl === 1 ? '#7affc0' : '#ffe9a0', { bold: true, origin: [0, 0.5] }));
    }

    // description
    const desc = def ? def.levels[offer.nextLevel - 1] : FILLERS[offer.id].desc;
    const descY = Math.max(iy + iconR + 10 * u, -h / 2 + 76 * u);
    const descSize = h < 150 * u ? 13 * u : 14.5 * u;
    c.add(text(this, -w / 2 + 18 * u, descY, desc, descSize, '#f3e6c4', { origin: [0, 0], align: 'left', wrap: w - 36 * u }));

    // footer: why it matters (mutation / upcoming level / ultimate note)
    if (def) {
      const notes: string[] = [];
      if (def.part && offer.nextLevel === 1) notes.push(`Grows ${PART_LABEL[def.part] ?? def.part}`);
      if (def.category === 'ultimate') notes.push('Adds the ULT button');
      const nextNext = def.levels[offer.nextLevel];
      if (nextNext) notes.push(`Next: ${nextNext}`);
      const footer = notes.join('  ·  ');
      if (footer) {
        const ft = text(this, -w / 2 + 18 * u, h / 2 - 12 * u, footer, 10.5 * u, '#9a8fa8', { origin: [0, 1], align: 'left', wrap: w - 36 * u });
        c.add(ft);
      }
    }
    void textW;

    const zone = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    c.add(zone);
    let armed = false;
    let down = false;
    (c as any).arm = () => { armed = true; };
    zone.on('pointerdown', () => { if (!armed || this.picked) return; down = true; draw(true); c.setScale(0.98); });
    zone.on('pointerout', () => { down = false; draw(false); c.setScale(1); });
    zone.on('pointerup', () => {
      if (!down || this.picked) return;
      this.picked = true;
      Sfx.select();
      draw(true);
      this.tweens.add({ targets: c, scale: 1.06, duration: 120, yoyo: true });
      this.children.list.forEach((o) => { if (o !== c && o instanceof Phaser.GameObjects.Container) this.tweens.add({ targets: o, alpha: 0, duration: 180 }); });
      this.time.delayedCall(260, () => {
        game.applyChoice(offer);
        this.scene.resume('Game');
        this.scene.stop();
      });
    });
    return c;
  }
}
