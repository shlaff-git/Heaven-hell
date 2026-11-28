import Phaser from 'phaser';
import { AFFINITY_COLORS, RARITY_COLORS, hex } from '../config';
import { Layout } from '../core/Layout';
import { Music } from '../core/Music';
import { SaveManager } from '../core/SaveManager';
import { Sfx } from '../core/Audio';
import { BLESSINGS, CREATURES, SEED_COSTS } from '../data/meta';
import { EVOLUTION_MAP } from '../data/evolutions';
import { ENEMY_MAP } from '../data/enemies';
import { Progression } from '../meta/Progression';
import { ScrollList } from '../ui/ScrollList';
import { button, panel, realmBackdrop, text } from '../ui/UI';

type Tab = 'creatures' | 'blessings' | 'seeds' | 'trophies';

/** The Sanctum: spend Essence on permanent unlocks. */
export class SanctumScene extends Phaser.Scene {
  private tab: Tab = 'creatures';
  constructor() { super('Sanctum'); }

  create(data: { tab?: Tab } = {}) {
    this.tab = data.tab ?? this.tab;
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    Progression.checkAchievements();
    realmBackdrop(this, W, H);
    Music.play('menu');
    this.add.rectangle(0, 0, W, H, 0x05030a, 0.6).setOrigin(0);
    text(this, W / 2, ins.top + 34 * u, 'THE SANCTUM', 28 * u, '#c9a2ff', { title: true, stroke: true });
    text(this, W / 2, ins.top + 62 * u, `${SaveManager.data.essence} Essence`, 15 * u, '#e6d0ff', { bold: true });

    const tabs: [Tab, string][] = [['creatures', 'CREATURES'], ['blessings', 'BLESSINGS'], ['seeds', 'SEEDS'], ['trophies', 'TROPHIES']];
    const tw = (Math.min(W - 20 * u, 460 * u)) / tabs.length;
    tabs.forEach(([t, label], i) => {
      const b = button(this, W / 2 - (tw * tabs.length) / 2 + tw * (i + 0.5), ins.top + 92 * u, tw - 6 * u, 34 * u, label, () => this.scene.restart({ tab: t }), { style: t === this.tab ? 'primary' : 'secondary', size: 10.5 * u });
      void b;
    });

    const top = ins.top + 116 * u, bottom = H - ins.bottom - 70 * u;
    const list = new ScrollList(this, top, bottom);
    const cw = Math.min(W - 24 * u, 440 * u), x0 = (W - cw) / 2;
    let y = top + 8 * u;
    const row = (title: string, sub: string, color: number, action: { label: string; enabled: boolean; style?: 'primary' | 'secondary' | 'heaven' | 'hell'; onClick?: () => void }, h = 76 * u, icon?: string) => {
      list.add(panel(this, x0, y, cw, h, 0x120e18, color, 12 * u, 2 * u, 0.94));
      const tx = icon ? x0 + 56 * u : x0 + 14 * u;
      if (icon) {
        list.add(this.add.circle(x0 + 30 * u, y + h / 2, 19 * u, 0x0b0812).setStrokeStyle(2 * u, color));
        list.add(this.add.image(x0 + 30 * u, y + h / 2, icon).setDisplaySize(22 * u, 22 * u).setTint(color));
      }
      list.add(text(this, tx, y + 18 * u, title, 15 * u, '#fff6e0', { title: true, origin: [0, 0.5] }));
      list.add(text(this, tx, y + 38 * u, sub, 11 * u, '#b8acc8', { origin: [0, 0], align: 'left', wrap: cw - (tx - x0) - 110 * u }));
      const b = button(this, x0 + cw - 52 * u, y + h / 2, 88 * u, 36 * u, action.label, () => {
        if (list.wasDrag || !action.enabled || !action.onClick) return;
        action.onClick();
        Sfx.select();
        this.scene.restart({ tab: this.tab });
      }, { style: action.style ?? (action.enabled ? 'primary' : 'secondary'), size: 11 * u });
      if (!action.enabled) b.setAlpha(0.5);
      list.add(b);
      y += h + 8 * u;
    };
    const ess = SaveManager.data.essence;

    if (this.tab === 'creatures') {
      for (const c of CREATURES) {
        const owned = Progression.hasCreature(c.id);
        const sub = c.desc + (c.achievement && !owned ? ` (Free if you ${c.achievement.label.replace('or ', '')}.)` : '');
        row(c.name, sub, c.tint, owned ? { label: 'OWNED', enabled: false, style: 'secondary' } : { label: `${c.cost}`, enabled: ess >= c.cost, onClick: () => Progression.buyCreature(c.id) }, 88 * u);
      }
    } else if (this.tab === 'blessings') {
      for (const b of BLESSINGS) {
        const r = Progression.blessingRank(b.id);
        const cost = Progression.nextBlessingCost(b.id);
        const pips = '●'.repeat(r) + '○'.repeat(b.costs.length - r);
        row(`${b.name}  ${pips}`, r ? `Now: ${b.desc(r)}${cost !== null ? `  ·  Next: ${b.desc(r + 1)}` : ''}` : `Next: ${b.desc(1)}`, 0xe8c66a,
          cost === null ? { label: 'MAX', enabled: false, style: 'secondary' } : { label: `${cost}`, enabled: ess >= cost, onClick: () => Progression.buyBlessing(b.id) });
      }
    } else if (this.tab === 'seeds') {
      list.add(text(this, W / 2, y + 12 * u, 'Sealed evolutions never appear until you unlock them here.', 11 * u, '#9a8fa8', { wrap: cw }));
      y += 30 * u;
      for (const [id, cost] of Object.entries(SEED_COSTS).sort((a, b) => a[1] - b[1])) {
        const def = EVOLUTION_MAP[id];
        const owned = Progression.hasSeed(id);
        row(def.name, `${def.rarity.toUpperCase()} ${def.category.toUpperCase()} · ${def.flavor}`, owned ? AFFINITY_COLORS[def.affinity] : RARITY_COLORS[def.rarity],
          owned ? { label: 'UNSEALED', enabled: false, style: 'secondary' } : { label: `${cost}`, enabled: ess >= cost, onClick: () => Progression.buySeed(id) }, 84 * u, def.icon);
      }
    } else {
      const meta = SaveManager.data.meta, st = SaveManager.data.stats;
      for (const id of ['seraphim', 'devourer', 'fallen_king', 'archfiend']) {
        const def = ENEMY_MAP[id], n = meta.bosses[id] ?? 0;
        row(n ? def.name : '???', n ? `${def.boss!.sub}  ·  defeated ${n}×` : 'Not yet defeated.', n ? 0xffd23a : 0x3a2e4a, { label: n ? '★' : '—', enabled: false, style: 'secondary' }, 70 * u);
      }
      row('The Abyss', meta.abyssAwakened ? 'You have stared into it.' : 'Carry 4 Heaven and 4 Hell mutations at once.', meta.abyssAwakened ? 0x8a5cff : 0x3a2e4a, { label: meta.abyssAwakened ? '★' : '—', enabled: false, style: 'secondary' }, 70 * u);
      row('Deepest Descent won', meta.bestDescentWon >= 0 ? `Descent ${meta.bestDescentWon}` : 'No victories yet.', 0xc9a2ff, { label: `${Math.max(0, meta.bestDescentWon)}`, enabled: false, style: 'secondary' }, 64 * u);
      row('Records', `${st.runs} runs · ${st.victories} victories · ${st.totalKills} slain · ${st.totalEaten} eaten`, 0x6a5a80, { label: '', enabled: false, style: 'secondary' }, 64 * u);
    }
    list.setContentBottom(y);
    button(this, W / 2, H - ins.bottom - 36 * u, Math.min(W - 60 * u, 320 * u), 50 * u, 'BACK', () => this.scene.start('Menu'), { style: 'primary' });
    void hex;
  }
}
