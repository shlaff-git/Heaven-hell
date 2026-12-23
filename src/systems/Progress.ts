import { L } from '../core/i18n';
import Phaser from 'phaser';
import { FONT_BODY, FONT_TITLE, WORLD } from '../config';
import { BIOMES, BAND, type BiomeDef } from '../data/biomes';
import { ENEMY_MAP } from '../data/enemies';
import type { Realm } from '../core/types';
import { BOUNDS } from '../world/Bounds';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';
import { Haptics } from '../core/Haptics';

export type LairState = 'dormant' | 'awake' | 'cleared';
export interface Lair {
  boss: string;
  biome: BiomeDef | null;   // null = the Rift
  x: number; y: number;
  state: LairState;
  color: number;
  ring: Phaser.GameObjects.Graphics;
  glow: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}
interface Seal { realm: Realm; depth: number; y: number; objs: Phaser.GameObjects.GameObject[]; }

const LAIR_R = 95;
/** creatures to slay in a band before its lair answers (by depth) */
export const SOULS_NEEDED = [60, 140, 230, 320];

/**
 * THE DESCENT
 * Each realm is four bands deep. Only the shallowest band of each realm is open at the start;
 * every other band is sealed. A guardian's lair sits at the deep edge of each band: wake it, kill it,
 * and the seal beyond breaks. The realm bosses wait at the bottom; when both have fallen the Fallen King
 * waits in the Rift, and the Archfiend follows.
 */
export class Progress {
  open: Record<Realm, number> = { heaven: 1, hell: 1 };
  lairs: Lair[] = [];
  private seals: Seal[] = [];
  private bumpT = 0;
  /** creatures slain in each biome this run */
  souls: Record<string, number> = {};

  constructor(private sc: GameScene) {
    const { W, RIFT_Y } = WORLD;
    const rnd = (a: number, b: number) => Phaser.Math.Between(a, b);
    for (const b of BIOMES) {
      const edge = b.realm === 'heaven' ? RIFT_Y - BAND * (b.depth + 1) : RIFT_Y + BAND * (b.depth + 1);
      const y = b.realm === 'heaven' ? edge + 175 : edge - 175;
      // keep lairs away from points of interest
      let x = rnd(520, W - 520);
      for (let k = 0; k < 12 && sc.world.pois.some((p) => Math.hypot(p.x - x, p.y - y) < 260); k++) x = rnd(520, W - 520);
      this.lairs.push(this.makeLair(b.lair, b, x, y));
      if (b.depth < 3) this.seals.push(this.makeSeal(b.realm, b.depth + 1, edge, ENEMY_MAP[b.lair].name));
    }
    this.applyBounds();
  }

  private makeLair(boss: string, b: BiomeDef | null, x: number, y: number): Lair {
    const sc = this.sc;
    const def = ENEMY_MAP[boss];
    sc.world.clearProps(x, y, LAIR_R + 30);
    const color = def.guardian?.color ?? (def.realm === 'heaven' ? 0xffe9a0 : def.realm === 'hell' ? 0xff6a3a : 0xc9a2ff);
    const ring = sc.add.graphics().setDepth(-890);
    const glow = sc.add.image(x, y, 'soft').setScale((LAIR_R * 2.4) / 64).setTint(color).setAlpha(0.18).setBlendMode(Phaser.BlendModes.ADD).setDepth(-889);
    const label = sc.add.text(x, y, def.name.toUpperCase(), { fontFamily: FONT_TITLE, fontSize: '15px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5).setAlign('center').setResolution(3).setDepth(9500).setTint(color);
    const lair: Lair = { boss, biome: b, x, y, state: 'dormant', color, ring, glow, label };
    this.drawLair(lair);
    this.labelLair(lair);
    sc.tweens.add({ targets: glow, scale: glow.scale * 1.15, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return lair;
  }

  private drawLair(l: Lair) {
    const g = l.ring;
    g.clear();
    const col = l.state === 'cleared' ? 0x5a5068 : l.color;
    const a = l.state === 'cleared' ? 0.5 : 0.85;
    g.fillStyle(0x000000, 0.18).fillCircle(l.x, l.y, LAIR_R);
    g.lineStyle(4, col, a).strokeCircle(l.x, l.y, LAIR_R);
    g.lineStyle(2, col, a * 0.6).strokeCircle(l.x, l.y, LAIR_R - 12);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2;
      const cx = l.x + Math.cos(t) * (LAIR_R - 6), cy = l.y + Math.sin(t) * (LAIR_R - 6);
      g.fillStyle(col, a).fillTriangle(cx + Math.cos(t) * 10, cy + Math.sin(t) * 10, cx + Math.cos(t + 2.3) * 7, cy + Math.sin(t + 2.3) * 7, cx + Math.cos(t - 2.3) * 7, cy + Math.sin(t - 2.3) * 7);
    }
    if (l.state === 'cleared') { l.glow.setVisible(false); l.label.setAlpha(0.45).setText(L`✓ ${ENEMY_MAP[l.boss].name}`); }
  }

  private makeSeal(realm: Realm, depth: number, y: number, guardianName: string): Seal {
    const sc = this.sc;
    const W = WORLD.W;
    const col = realm === 'heaven' ? 0xffe27a : 0xff5a2a;
    const dir = realm === 'heaven' ? -1 : 1;   // the sealed side
    const g = sc.add.graphics().setDepth(-880);
    g.fillGradientStyle(col, col, col, col, dir < 0 ? 0 : 0.55, dir < 0 ? 0 : 0.55, dir < 0 ? 0.55 : 0, dir < 0 ? 0.55 : 0);
    g.fillRect(0, dir < 0 ? y - 70 : y, W, 70);
    g.fillStyle(0x000000, 0.35).fillRect(0, dir < 0 ? y - 260 : y + 70, W, 190);
    g.lineStyle(3, col, 0.95).lineBetween(0, y, W, y);
    for (let x = 20; x < W; x += 60) {
      g.lineStyle(2, col, 0.7);
      g.strokeCircle(x, y, 7);
      g.lineBetween(x - 4, y - 4, x + 4, y + 4); g.lineBetween(x + 4, y - 4, x - 4, y + 4);
    }
    const objs: Phaser.GameObjects.GameObject[] = [g];
    sc.tweens.add({ targets: g, alpha: 0.65, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (let x = 400; x < W; x += 800) {
      const t = sc.add.text(x, y + dir * 34, L`SEALED  ·  defeat ${guardianName}`, { fontFamily: FONT_BODY, fontStyle: 'bold', fontSize: '13px', color: realm === 'heaven' ? '#ffe9a0' : '#ffb08a', stroke: '#000000', strokeThickness: 4 })
        .setOrigin(0.5).setResolution(3).setDepth(9400);
      objs.push(t);
    }
    return { realm, depth, y, objs };
  }

  private applyBounds() {
    const { RIFT_Y, H } = WORLD;
    BOUNDS.top = Math.max(30, RIFT_Y - BAND * this.open.heaven + (this.open.heaven < 4 ? 16 : 0));
    BOUNDS.bottom = Math.min(H - 30, RIFT_Y + BAND * this.open.hell - (this.open.hell < 4 ? 16 : 0));
  }

  need(l: Lair) { return l.biome ? Math.round(SOULS_NEEDED[l.biome.depth] * this.sc.descent.souls) : 0; }
  have(l: Lair) { return l.biome ? this.souls[l.biome.id] ?? 0 : 0; }
  ready(l: Lair) { return this.have(l) >= this.need(l); }

  /** a creature died: it counts toward the lair of the biome it died in */
  onKill(biome: BiomeDef) {
    const had = this.souls[biome.id] ?? 0;
    this.souls[biome.id] = had + 1;
    const l = this.lairs.find((x) => x.biome === biome && x.state === 'dormant');
    if (!l) return;
    const need = this.need(l);
    if (had < need && had + 1 >= need) {
      this.labelLair(l);
      this.sc.fx.ring(l.x, l.y, 10, LAIR_R * 1.4, l.color, 0.6);
      this.sc.hud?.toast(L`${ENEMY_MAP[l.boss].name} stirs. Its lair awaits you.`, '#' + l.color.toString(16).padStart(6, '0'), 1);
    } else if (had < need) this.labelLair(l);
  }

  private labelLair(l: Lair) {
    if (l.state !== 'dormant') return;
    const name = ENEMY_MAP[l.boss].name.toUpperCase();
    l.label.setText(this.ready(l) ? L`${name}\nenter to challenge` : L`${name}\n${Math.min(this.have(l), this.need(l))} / ${this.need(l)} slain here`);
    l.glow.setAlpha(this.ready(l) ? 0.3 : 0.1);
  }

  /** current lair to head for (nearest ready one; otherwise the nearest still gathering souls) */
  objective(): Lair | null {
    if (this.sc.enemies.boss) return null;
    let best: Lair | null = null, bd = Infinity;
    const p = this.sc.player;
    for (const l of this.lairs) {
      if (l.state === 'cleared' || !this.reachable(l)) continue;
      const d = Math.hypot(l.x - p.x, l.y - p.y) + (this.ready(l) ? 0 : 5000);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  /** test hook: break every seal */
  debugOpenAll() {
    this.open = { heaven: 4, hell: 4 };
    for (const s of this.seals) for (const o of s.objs) o.destroy();
    this.seals = [];
    this.applyBounds();
  }

  reachable(l: Lair) { return l.y >= BOUNDS.top - 1 && l.y <= BOUNDS.bottom + 1; }

  /** fraction of the descent completed (for the game-over screen) */
  get fraction() { return this.lairs.filter((l) => l.state === 'cleared').length / 10; }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    if (!p.alive) return;
    this.bumpT -= dt;
    // pressing against a seal explains itself
    if (this.bumpT <= 0 && (p.y <= BOUNDS.top + 1 || p.y >= BOUNDS.bottom - 1)) {
      const realm: Realm = p.y < WORLD.RIFT_Y ? 'heaven' : 'hell';
      const holder = this.lairs.find((l) => l.biome && l.biome.realm === realm && l.biome.depth === this.open[realm] - 1);
      if (holder && this.open[realm] < 4) { sc.hud?.toast(L`Sealed. Defeat ${ENEMY_MAP[holder.boss].name} to open the way`, realm === 'heaven' ? '#ffe9a0' : '#ffb08a'); this.bumpT = 6; }
    }
    if (sc.enemies.boss) return;
    for (const l of this.lairs) {
      if (l.state !== 'dormant' || !this.reachable(l)) continue;
      if (Math.hypot(p.x - l.x, p.y - l.y) < LAIR_R - 10) {
        if (this.ready(l)) this.awaken(l);
        else if (this.bumpT <= 0) { this.bumpT = 5; sc.hud?.toast(L`The lair sleeps. Slay ${this.need(l) - this.have(l)} more creatures of ${l.biome!.name}.`, '#cbbfd8'); }
      }
    }
  }

  private awaken(l: Lair) {
    const sc = this.sc;
    l.state = 'awake';
    l.label.setVisible(false);
    sc.fx.ring(l.x, l.y, 10, LAIR_R * 1.6, l.color, 0.8);
    sc.fx.shake(300, 0.008);
    Haptics.pulse(40);
    const def = ENEMY_MAP[l.boss];
    const final = !!def.boss?.final;
    sc.after(0.8, () => {
      if (!sc.player.alive) return;
      const a = Math.atan2(sc.player.y - l.y, sc.player.x - l.x) + Math.PI;
      sc.director.spawnBoss(l.boss, final, l.x + Math.cos(a) * 40, l.y + Math.sin(a) * 40);
    });
  }

  /** called by GameScene when any boss dies */
  onBossDefeated(id: string) {
    const sc = this.sc;
    const l = this.lairs.find((x) => x.boss === id && x.state !== 'cleared');
    if (l) { l.state = 'cleared'; this.drawLair(l); }
    const def = ENEMY_MAP[id];
    if (def.guardian && l?.biome) {
      const realm = l.biome.realm;
      this.open[realm] = Math.max(this.open[realm], l.biome.depth + 2);
      const seal = this.seals.find((s) => s.realm === realm && s.depth === l.biome!.depth + 1);
      if (seal) this.breakSeal(seal);
      this.applyBounds();
      const next = BIOMES.find((b) => b.realm === realm && b.depth === l.biome!.depth + 1)!;
      sc.after(1.6, () => sc.hud?.toast(L`THE WAY TO ${next.name.toUpperCase()} OPENS`, next.title, 2));
    }
    if ((id === 'seraphim' || id === 'devourer')) {
      const both = ['seraphim', 'devourer'].every((b) => this.lairs.some((x) => x.boss === b && x.state === 'cleared'));
      if (both && !this.lairs.some((x) => x.boss === 'fallen_king')) {
        this.lairs.push(this.makeLair('fallen_king', null, WORLD.W / 2, WORLD.RIFT_Y));
        sc.after(2.5, () => sc.hud?.toast('Both thrones stand empty. The Fallen King waits in the Rift.', '#c9a2ff', 2));
      } else if (!both) {
        const other = id === 'seraphim' ? 'The Devourer still feeds at the bottom of Hell' : 'The Seraphim still sings at the top of Heaven';
        sc.after(2.5, () => sc.hud?.toast(other, '#c9a2ff', 1));
      }
    }
    if (id === 'fallen_king') {
      sc.after(3.2, () => {
        if (!sc.player.alive) return;
        sc.hud?.toast('THE RIFT TEARS OPEN', '#c9a2ff', 2);
        sc.fx.shake(800, 0.015);
        sc.director.spawnBoss('archfiend', true);
      });
    }
  }

  private breakSeal(s: Seal) {
    const sc = this.sc;
    this.seals = this.seals.filter((x) => x !== s);
    const col = s.realm === 'heaven' ? 0xffe27a : 0xff5a2a;
    const v = sc.cameras.main.worldView;
    for (let x = v.x; x < v.right; x += 40) sc.fx.burst(x, s.y, col, 3, true);
    sc.fx.shake(500, 0.012);
    Sfx.relic();
    Haptics.pulse([40, 30, 80]);
    for (const o of s.objs) { sc.tweens.killTweensOf(o); sc.tweens.add({ targets: o, alpha: 0, duration: 900, onComplete: () => o.destroy() }); }
  }
}
