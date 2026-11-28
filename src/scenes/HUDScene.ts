import Phaser from 'phaser';
import { AFFINITY_COLORS, FONT_TITLE, hex } from '../config';
import { Layout } from '../core/Layout';
import { EVOLUTION_MAP } from '../data/evolutions';
import { Controls, type ControlLayout } from '../ui/Controls';
import { formatTime, text } from '../ui/UI';
import type { GameScene } from './GameScene';
import { RUN_LENGTH, WORLD } from '../config';
import { BIOMES, bandCenter, BAND, biomeAt } from '../data/biomes';
import { CYCLE } from '../systems/Environment';
import { Quality } from '../core/Quality';
import { Sfx } from '../core/Audio';

export class HUDScene extends Phaser.Scene {
  game2!: GameScene;
  controls: Controls | null = null;
  private u = 1;
  private L!: ControlLayout;
  private g!: Phaser.GameObjects.Graphics;
  private lvlText!: Phaser.GameObjects.Text;
  private hpText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private killText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private bossName!: Phaser.GameObjects.Text;
  private ultIcon!: Phaser.GameObjects.Image;
  private dashIcon!: Phaser.GameObjects.Image;
  private vignette!: Phaser.GameObjects.Graphics;
  private redVignette!: Phaser.GameObjects.Graphics;
  private hurt!: Phaser.GameObjects.Rectangle;
  private buildIcons: Phaser.GameObjects.GameObject[] = [];
  private toasts: Phaser.GameObjects.Text[] = [];
  private hpShown = 1;
  private night!: Phaser.GameObjects.Rectangle;
  private cycleIcon!: Phaser.GameObjects.Image;
  private biomeText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private poiArrow!: Phaser.GameObjects.Image;
  private map = { x: 0, y: 0, h: 0 };
  private bars = { x: 0, y: 0, w: 0 };

  constructor() { super('HUD'); }

  create() {
    this.game2 = this.scene.get('Game') as GameScene;
    this.game2.hud = this;
    this.build();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      this.controls?.destroy();
      this.controls = null;
      if (this.game2.hud === this) this.game2.hud = null;
    });
  }

  private onResize() {
    this.controls?.destroy();
    this.children.removeAll(true);
    this.buildIcons = [];
    this.toasts = [];
    this.build();
  }

  private build() {
    const W = this.scale.width, H = this.scale.height;
    const u = (this.u = Layout.unit(W, H));
    const ins = Layout.insets;
    const top = ins.top + 10 * u;
    const bottom = H - ins.bottom - 14 * u;

    // edge-only vignette: four gradient strips instead of a full-screen translucent image (much cheaper to fill)
    const edges = (color: number, a: number) => {
      const v = this.add.graphics().setDepth(-10);
      const ty = H * 0.16, tx = W * 0.14;
      v.fillGradientStyle(color, color, color, color, a, a, 0, 0).fillRect(0, 0, W, ty);
      v.fillGradientStyle(color, color, color, color, 0, 0, a, a).fillRect(0, H - ty, W, ty);
      v.fillGradientStyle(color, color, color, color, a * 0.8, 0, a * 0.8, 0).fillRect(0, ty, tx, H - ty * 2);
      v.fillGradientStyle(color, color, color, color, 0, a * 0.8, 0, a * 0.8).fillRect(W - tx, ty, tx, H - ty * 2);
      return v;
    };
    this.vignette = edges(0x000000, 0.55).setVisible(!Quality.low);
    this.redVignette = edges(0xff1010, 0.6).setVisible(false);
    this.hurt = this.add.rectangle(0, 0, W, H, 0xff0000, 0).setOrigin(0).setDepth(-9).setVisible(false);
    this.night = this.add.rectangle(0, 0, W, H, 0x0a0626, 0).setOrigin(0).setDepth(-11);
    this.cycleIcon = this.add.image(W / 2 - 46 * u, top + 54 * u, 'ic_sun').setDisplaySize(18 * u, 18 * u);
    this.map = { x: W - ins.right - 12 * u, y: top + 150 * u, h: Math.min(190 * u, H * 0.26) };
    this.biomeText = text(this, this.map.x - 10 * u, this.map.y, '', 10 * u, '#f3e6c4', { bold: true, stroke: true, origin: [1, 0.5] });
    this.statusText = text(this, W / 2, H - ins.bottom - 196 * u, '', 12 * u, '#ffb08a', { bold: true, stroke: true, wrap: W * 0.8 });
    this.poiArrow = this.add.image(0, 0, 'ic_poi').setDisplaySize(20 * u, 20 * u).setVisible(false);

    const dashR = 40 * u;
    this.L = {
      u, w: W, h: H,
      topReserved: top + 80 * u,
      dash: { x: W - ins.right - 22 * u - dashR, y: bottom - dashR - 8 * u, r: dashR },
      ult: { x: W - ins.right - 22 * u - dashR - 92 * u, y: bottom - dashR + 6 * u, r: 32 * u },
      pause: { x: W - ins.right - 30 * u, y: top + 22 * u, r: 20 * u },
      stickHome: { x: ins.left + 96 * u, y: bottom - 84 * u },
    };
    this.g = this.add.graphics();
    this.bars = { x: ins.left + 58 * u, y: top + 6 * u, w: W - ins.left - ins.right - 58 * u - 66 * u };

    this.lvlText = text(this, ins.left + 30 * u, top + 22 * u, '1', 20 * u, '#fff2cc', { title: true, stroke: true });
    this.hpText = text(this, this.bars.x + this.bars.w / 2, this.bars.y + 9 * u, '', 12 * u, '#ffffff', { bold: true, stroke: true });
    this.timeText = text(this, W / 2, top + 54 * u, '0:00', 17 * u, '#f3e6c4', { title: true, stroke: true });
    this.killText = text(this, W - ins.right - 18 * u, top + 54 * u, '', 13 * u, '#d8c8e0', { bold: true, stroke: true, origin: [1, 0.5] });
    this.comboText = text(this, ins.left + 18 * u, top + 54 * u, '', 13 * u, '#ffe27a', { bold: true, stroke: true, origin: [0, 0.5] });
    this.bossName = text(this, W / 2, top + 98 * u, '', 14 * u, '#e6d0ff', { title: true, stroke: true }).setVisible(false);
    this.add.image(this.L.pause.x, this.L.pause.y, 'ic_pause').setDisplaySize(20 * u, 20 * u).setTint(0xf3e6c4);
    this.dashIcon = this.add.image(this.L.dash.x, this.L.dash.y, 'ic_dash').setDisplaySize(40 * u, 40 * u);
    this.ultIcon = this.add.image(this.L.ult.x, this.L.ult.y, 'ic_judgement').setDisplaySize(34 * u, 34 * u).setVisible(false);
    this.g.setDepth(-1);

    this.controls = new Controls(this, this.game2.inputState, this.L);
    this.controls.onPause = () => this.game2.openPause();
    this.refreshBuild();
  }

  refreshBuild() {
    for (const o of this.buildIcons) o.destroy();
    this.buildIcons = [];
    const u = this.u;
    const ins = Layout.insets;
    const order = this.game2.evo.order;
    const avail = this.scale.width - ins.left - ins.right - 28 * u;
    // never more than two rows: shrink icons for big builds, then summarise the rest
    let size = 22 * u, gap = 4 * u;
    while (size > 15 * u && Math.floor(avail / (size + gap)) * 2 < order.length) { size -= 1 * u; gap = size * 0.18; }
    const perRow = Math.floor(avail / (size + gap));
    const maxShown = perRow * 2;
    const shown = order.length > maxShown ? order.slice(0, maxShown - 1) : order;
    const startX = ins.left + 14 * u + size / 2;
    const y = Layout.insets.top + 10 * u + 76 * u;
    if (shown.length < order.length) {
      const i = shown.length;
      const x = startX + (i % perRow) * (size + gap), yy = y + Math.floor(i / perRow) * (size + gap + 4 * u);
      this.buildIcons.push(text(this, x, yy, `+${order.length - shown.length}`, 10 * u, '#f3e6c4', { bold: true, stroke: true }));
    }
    shown.forEach((id, i) => {
      const def = EVOLUTION_MAP[id];
      const x = startX + (i % perRow) * (size + gap);
      const yy = y + Math.floor(i / perRow) * (size + gap + 4 * u);
      const bg = this.add.circle(x, yy, size / 2, 0x0b0812, 0.7).setStrokeStyle(1.5 * u, AFFINITY_COLORS[def.affinity]);
      const ic = this.add.image(x, yy, def.icon).setDisplaySize(size * 0.66, size * 0.66).setTint(AFFINITY_COLORS[def.affinity]);
      const lv = text(this, x + size * 0.38, yy + size * 0.38, String(this.game2.evo.level(id)), 9 * u, '#ffffff', { bold: true, stroke: true });
      this.buildIcons.push(bg, ic, lv);
    });
    const ult = this.game2.weapons.ult;
    if (ult && this.ultIcon) {
      const def = Object.values(EVOLUTION_MAP).find((d) => d.ultimate === ult.id);
      if (def) this.ultIcon.setTexture(def.icon);
    }
  }

  toast(msg: string, color = '#f3e6c4') {
    const u = this.u;
    while (this.toasts.length >= 2) { const old = this.toasts.pop()!; this.tweens.killTweensOf(old); old.destroy(); }
    const base = this.scale.height * 0.28;
    const size = msg.length > 34 ? 13 * u : msg.length > 24 ? 15 * u : 17 * u;
    const t = text(this, this.scale.width / 2, base, msg, size, color, { title: true, stroke: true, wrap: this.scale.width * 0.9 });
    // push older toasts down so nothing overlaps
    let y = base + t.height / 2 + 6 * u;
    for (const o of this.toasts) {
      this.tweens.add({ targets: o, y: y + o.height / 2, duration: 150 });
      y += o.height + 6 * u;
    }
    t.setAlpha(0).setScale(0.9);
    this.toasts.unshift(t);
    this.tweens.add({ targets: t, alpha: 1, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: t, alpha: 0, delay: 2400, duration: 500,
      onComplete: () => { t.destroy(); this.toasts = this.toasts.filter((o) => o !== t); },
    });
  }

  bossIntro(name: string, sub: string) {
    const W = this.scale.width, H = this.scale.height, u = this.u;
    const band = this.add.rectangle(0, H * 0.4, W, 90 * u, 0x000000, 0.65).setOrigin(0, 0.5).setAlpha(0);
    const t1 = text(this, W / 2, H * 0.4 - 12 * u, name, 30 * u, '#e6d0ff', { title: true, stroke: true }).setAlpha(0);
    const t2 = text(this, W / 2, H * 0.4 + 22 * u, sub, 14 * u, '#bfa8d8', { bold: true }).setAlpha(0);
    this.tweens.add({ targets: [band, t1, t2], alpha: 1, duration: 400 });
    this.tweens.add({ targets: [band, t1, t2], alpha: 0, delay: 2600, duration: 600, onComplete: () => { band.destroy(); t1.destroy(); t2.destroy(); } });
  }

  /** full-screen colour flash (boss deaths) */
  flash(color: number) {
    this.hurt.setFillStyle(color, 0.55).setVisible(true);
    this.tweens.killTweensOf(this.hurt);
    this.tweens.add({ targets: this.hurt, fillAlpha: 0, duration: 700, onComplete: () => this.hurt.setVisible(false) });
  }

  hurtFlash() {
    this.hurt.setFillStyle(0xff0000, 0.22).setVisible(true);
    this.tweens.killTweensOf(this.hurt);
    this.tweens.add({ targets: this.hurt, fillAlpha: 0, duration: 260, onComplete: () => this.hurt.setVisible(false) });
  }

  update(_t: number, deltaMs: number) {
    const sc = this.game2;
    if (!sc || !sc.player || !this.controls || !sc.cameras?.main || !sc.run) return;
    const dt = deltaMs / 1000;
    this.controls.ultEnabled = !!sc.weapons.ult;
    this.controls.update(dt);
    const u = this.u;
    const p = sc.player, r = sc.run;
    const g = this.g;
    g.clear();
    const { x, y, w } = this.bars;
    const ins = Layout.insets;
    const top = ins.top + 10 * u;

    // level badge
    const bx = ins.left + 30 * u, by = top + 22 * u;
    g.fillStyle(0x0b0812, 0.85).fillCircle(bx, by, 21 * u);
    g.lineStyle(3 * u, 0xe8c66a, 1).strokeCircle(bx, by, 21 * u);
    const xpk = Phaser.Math.Clamp(r.xp / r.xpNext, 0, 1);
    g.lineStyle(3.5 * u, 0xb47cff, 1);
    g.beginPath(); g.arc(bx, by, 25 * u, -Math.PI / 2, -Math.PI / 2 + xpk * Math.PI * 2); g.strokePath();
    this.lvlText.setText(String(r.level));

    // HP bar
    const hpK = Phaser.Math.Clamp(p.hp / p.stats.maxHp, 0, 1);
    this.hpShown += (hpK - this.hpShown) * Math.min(1, dt * 4);
    const bh = 18 * u;
    g.fillStyle(0x000000, 0.55).fillRoundedRect(x - 2 * u, y - 2 * u, w + 4 * u, bh + 4 * u, 6 * u);
    g.fillStyle(0x3a0a12, 1).fillRoundedRect(x, y, w, bh, 5 * u);
    if (this.hpShown > hpK) g.fillStyle(0xffd0a0, 0.8).fillRoundedRect(x, y, Math.max(6 * u, w * this.hpShown), bh, 5 * u);
    const hpCol = hpK < 0.3 ? 0xff3a3a : hpK < 0.6 ? 0xe86a3a : 0x5ad06a;
    if (hpK > 0) g.fillStyle(hpCol, 1).fillRoundedRect(x, y, Math.max(6 * u, w * hpK), bh, 5 * u);
    g.fillStyle(0xffffff, 0.18).fillRoundedRect(x + 2 * u, y + 2 * u, Math.max(0, w * hpK - 4 * u), bh * 0.35, 3 * u);
    this.hpText.setText(`${Math.min(Math.ceil(p.hp), Math.round(p.stats.maxHp))} / ${Math.round(p.stats.maxHp)}`);

    // XP bar
    const xy = y + bh + 6 * u, xh = 8 * u;
    g.fillStyle(0x000000, 0.55).fillRoundedRect(x - 1 * u, xy - 1 * u, w + 2 * u, xh + 2 * u, 4 * u);
    g.fillStyle(0x1a1030, 1).fillRoundedRect(x, xy, w, xh, 3 * u);
    if (xpk > 0) {
      g.fillGradientStyle(0x8a5cff, 0xe8c66a, 0x8a5cff, 0xe8c66a, 1);
      g.fillRect(x, xy, Math.max(2, w * xpk), xh);
    }

    // timer / kills / combo
    const remain = RUN_LENGTH - r.time;
    this.timeText.setText(r.bossDefeated ? 'VICTORY' : sc.enemies.boss ? 'BOSS' : formatTime(r.time));
    const nextBoss = sc.director.nextBossIn();
    this.timeText.setColor(nextBoss !== null && nextBoss < 20 && !sc.enemies.boss ? '#c9a2ff' : '#f3e6c4');
    void remain;
    this.killText.setText(`${r.kills} slain`);
    this.comboText.setText(r.combo >= 3 && r.comboTimer > 0 ? `feast x${r.combo}` : '');

    // pause button ring
    g.fillStyle(0x0b0812, 0.6).fillCircle(this.L.pause.x, this.L.pause.y, this.L.pause.r);
    g.lineStyle(2 * u, 0x6a5a80, 1).strokeCircle(this.L.pause.x, this.L.pause.y, this.L.pause.r);

    // boss bar
    const boss = sc.enemies.boss;
    this.bossName.setVisible(!!boss);
    if (boss) {
      this.bossName.setText(boss.def.name.toUpperCase() + (boss.phase ? ' — ENRAGED' : ''));
      const bw = this.scale.width * 0.8, bx2 = (this.scale.width - bw) / 2, byy = top + 110 * u;
      g.fillStyle(0x000000, 0.6).fillRoundedRect(bx2 - 2 * u, byy - 2 * u, bw + 4 * u, 12 * u, 4 * u);
      g.fillGradientStyle(0xe8c66a, 0x8a5cff, 0xe8c66a, 0x8a5cff, 1);
      g.fillRect(bx2, byy, bw * Math.max(0, boss.hp / boss.maxHp), 8 * u);
      this.bossName.setY(top + 98 * u);
    }

    // dash button
    const D = this.L.dash;
    const dashK = p.charges > 0 ? 1 : p.dashProgress;
    const pressedD = this.controls.pressed.dash > 0 ? 0.92 : 1;
    g.fillStyle(0x0b0812, 0.55).fillCircle(D.x, D.y, D.r * pressedD);
    g.lineStyle(3 * u, dashK >= 1 ? 0xf3e6c4 : 0x5a5068, 1).strokeCircle(D.x, D.y, D.r * pressedD);
    if (dashK < 1) {
      g.lineStyle(5 * u, 0xe8c66a, 0.9);
      g.beginPath(); g.arc(D.x, D.y, D.r + 5 * u, -Math.PI / 2, -Math.PI / 2 + dashK * Math.PI * 2); g.strokePath();
    }
    if (p.stats.dashCharges > 1) {
      for (let i = 0; i < p.stats.dashCharges; i++) {
        const a = -Math.PI / 2 - 0.5 + (i / Math.max(1, p.stats.dashCharges - 1)) * 1.0;
        const px = D.x + Math.cos(a - Math.PI / 2 + Math.PI / 2) * 0 + Math.cos(a) * (D.r + 12 * u), py = D.y + Math.sin(a) * (D.r + 12 * u);
        g.fillStyle(i < p.charges ? 0xe8c66a : 0x3a3048, 1).fillCircle(px, py, 4.5 * u);
      }
      if (p.charges < p.stats.dashCharges && p.charges > 0) {
        g.lineStyle(3 * u, 0xe8c66a, 0.5);
        g.beginPath(); g.arc(D.x, D.y, D.r + 4 * u, -Math.PI / 2, -Math.PI / 2 + p.dashProgress * Math.PI * 2); g.strokePath();
      }
    }
    // holy shields
    for (let i = 0; i < p.stats.shieldCharges; i++) {
      const sx = this.bars.x + this.bars.w - i * 14 * u - 6 * u, sy = this.bars.y + 40 * u;
      g.fillStyle(i < p.shield ? 0xffe27a : 0x3a3048, 1).fillCircle(sx, sy, 5 * u);
      g.lineStyle(1.5 * u, 0xffffff, 0.6).strokeCircle(sx, sy, 5 * u);
    }
    this.dashIcon.setAlpha(dashK >= 1 ? 1 : 0.4).setScale(this.dashIcon.scaleX > 0 ? this.dashIcon.scaleX : 1);

    // ultimate button
    const ult = sc.weapons.ult;
    this.ultIcon.setVisible(!!ult);
    if (ult) {
      const U = this.L.ult;
      const k = ult.progress;
      const def = Object.values(EVOLUTION_MAP).find((d) => d.ultimate === ult.id);
      const col = def ? AFFINITY_COLORS[def.affinity] : 0xffffff;
      const pulse = ult.ready ? 1 + Math.sin(r.time * 6) * 0.05 : 1;
      g.fillStyle(ult.ready ? col : 0x0b0812, ult.ready ? 0.25 : 0.55).fillCircle(U.x, U.y, U.r * pulse);
      g.lineStyle(3 * u, ult.ready ? col : 0x5a5068, 1).strokeCircle(U.x, U.y, U.r * pulse);
      if (!ult.ready) {
        g.lineStyle(5 * u, col, 0.9);
        g.beginPath(); g.arc(U.x, U.y, U.r + 5 * u, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); g.strokePath();
      }
      this.ultIcon.setTint(ult.ready ? 0xffffff : 0x7a7088).setAlpha(ult.ready ? 1 : 0.6);
    }

    // ── environment: night, cycle, depth map, warnings, POI compass ──
    const env = sc.env;
    this.night.setFillStyle(0x0a0626, env.night * 0.38).setVisible(env.night > 0.01);
    this.cycleIcon.setTexture(env.phase === 'night' ? 'ic_moon' : 'ic_sun').setTint(env.phase === 'night' ? 0xff8a6a : 0xffe27a);
    const cyc = (env.time % CYCLE) / CYCLE;
    g.lineStyle(2 * u, env.phase === 'night' ? 0xff8a6a : 0xffe27a, 0.7);
    g.beginPath(); g.arc(this.cycleIcon.x, this.cycleIcon.y, 13 * u, -Math.PI / 2, -Math.PI / 2 + cyc * Math.PI * 2); g.strokePath();

    const M = this.map;
    const toMap = (wy: number) => M.y + (wy / WORLD.H - 0.5) * M.h;
    for (const b of BIOMES) {
      const c = bandCenter(b);
      g.fillStyle(b.color, 0.9).fillRect(M.x - 4 * u, toMap(c - BAND / 2), 8 * u, (BAND / WORLD.H) * M.h);
    }
    g.lineStyle(1.5 * u, 0x000000, 0.8).strokeRect(M.x - 4 * u, M.y - M.h / 2, 8 * u, M.h);
    g.fillStyle(0x8a5cff, 1).fillRect(M.x - 6 * u, toMap(WORLD.RIFT_Y) - 1 * u, 12 * u, 2 * u);
    for (const poi of sc.world.pois) if (!poi.used) g.fillStyle(poi.def.glow, 0.9).fillRect(M.x + 6 * u, toMap(poi.y) - 1 * u, 4 * u, 2 * u);
    const py = toMap(p.y);
    g.fillStyle(0xffffff, 1).fillCircle(M.x, py, 4 * u);
    g.lineStyle(1.5 * u, 0x000000, 1).strokeCircle(M.x, py, 4 * u);
    const here = biomeAt(p.x, p.y);
    this.biomeText.setText(here.name).setY(py).setColor(here.title);

    const status: string[] = [];
    if (env.warning) status.push(`${env.warning.label}  −${env.warning.dps.toFixed(1)}/s`);
    if (p.furyT > 0) status.push(`FURY ${Math.ceil(p.furyT)}s`);
    if (p.swiftT > 0) status.push(`SWIFT ${Math.ceil(p.swiftT)}s`);
    if (p.slowT > 0) status.push('SLOWED');
    for (const m of r.timed) status.push(`${m.label} ${Math.ceil(m.t)}s`);
    this.statusText.setText(status.join('\n'));

    const poi = sc.poi.nearestUnused();
    const cam = sc.cameras.main;
    if (poi && !cam.worldView.contains(poi.x, poi.y - 20)) {
      const ang = Math.atan2(poi.y - p.y, poi.x - p.x);
      const ax = this.scale.width / 2 + Math.cos(ang) * this.scale.width * 0.42;
      const ay = this.scale.height * 0.5 + Math.sin(ang) * this.scale.height * 0.36;
      this.poiArrow.setVisible(true).setPosition(ax, ay).setTint(poi.def.glow).setAlpha(0.65 + Math.sin(r.time * 4) * 0.25);
      g.fillStyle(poi.def.glow, 0.8);
      const tx = ax + Math.cos(ang) * 16 * u, ty = ay + Math.sin(ang) * 16 * u;
      g.fillTriangle(tx + Math.cos(ang) * 8 * u, ty + Math.sin(ang) * 8 * u, tx + Math.cos(ang + 2.4) * 6 * u, ty + Math.sin(ang + 2.4) * 6 * u, tx + Math.cos(ang - 2.4) * 6 * u, ty + Math.sin(ang - 2.4) * 6 * u);
    } else this.poiArrow.setVisible(false);

    // low health pulse
    const low = hpK < 0.3 && p.alive;
    this.redVignette.setVisible(low);
    if (low) Sfx.heartbeat();
    if (low) this.redVignette.setAlpha(0.6 + Math.sin(r.time * 6) * 0.35);
    void hex; void FONT_TITLE;
  }
}
