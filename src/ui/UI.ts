import Phaser from 'phaser';
import { FONT_BODY, FONT_TITLE, hex } from '../config';
import { Sfx } from '../core/Audio';
import { t as tr } from '../core/i18n';

export type ButtonStyle = 'primary' | 'secondary' | 'danger' | 'heaven' | 'hell';

const STYLES: Record<ButtonStyle, { fill: number; fill2: number; line: number; text: string }> = {
  primary: { fill: 0x3a2a12, fill2: 0x5a4218, line: 0xe8c66a, text: '#fff2cc' },
  secondary: { fill: 0x1c1626, fill2: 0x2a2236, line: 0x6a5a80, text: '#e6dcf0' },
  danger: { fill: 0x3a0e14, fill2: 0x5a1820, line: 0xe0413a, text: '#ffd8d0' },
  heaven: { fill: 0x4a3a18, fill2: 0x6a5420, line: 0xfff0b0, text: '#fff8e0' },
  hell: { fill: 0x3a0a10, fill2: 0x5a1218, line: 0xff6a3a, text: '#ffe0d0' },
};

export function text(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#f3e6c4', o: { title?: boolean; bold?: boolean; align?: string; wrap?: number; stroke?: boolean; origin?: [number, number] } = {}) {
  const t = scene.add.text(x, y, s, {
    fontFamily: o.title ? FONT_TITLE : FONT_BODY,
    fontStyle: o.title || o.bold ? '800' : '600',
    fontSize: `${Math.round(size)}px`,
    color,
    align: o.align ?? 'center',
    wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined,
    stroke: o.stroke ? '#0a0610' : undefined,
    strokeThickness: o.stroke ? Math.max(2, size * 0.12) : 0,
  });
  t.setOrigin(...(o.origin ?? [0.5, 0.5]));
  return t;
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill: number, line: number, radius: number, lineW = 2, alpha = 0.95) {
  const g = scene.add.graphics();
  g.fillStyle(fill, alpha);
  g.fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(lineW, line, 1);
  g.strokeRoundedRect(x, y, w, h, radius);
  return g;
}

/** A tappable button. Fires on release over the button (so drags off it cancel). */
export function button(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onClick: () => void, o: { style?: ButtonStyle; size?: number; icon?: string; sub?: string } = {}) {
  const st = STYLES[o.style ?? 'secondary'];
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const r = Math.min(h / 2, 14 * (h / 56));
  const draw = (pressed: boolean) => {
    g.clear();
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, r);
    g.fillStyle(pressed ? st.fill2 : st.fill, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.fillStyle(0xffffff, pressed ? 0.02 : 0.06);
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h * 0.45, r * 0.8);
    g.lineStyle(Math.max(2, h * 0.045), st.line, 1);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
  };
  draw(false);
  c.add(g);
  const size = o.size ?? h * 0.36;
  const t = text(scene, 0, o.sub ? -h * 0.1 : 0, label, size, st.text, { title: true });
  c.add(t);
  if (o.sub) c.add(text(scene, 0, h * 0.24, o.sub, size * 0.5, hex(st.line)));
  if (o.icon) {
    const ic = scene.add.image(-w / 2 + h * 0.55, 0, o.icon).setDisplaySize(h * 0.5, h * 0.5).setTint(st.line);
    c.add(ic);
  }
  const zone = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  c.add(zone);
  let down = false;
  zone.on('pointerdown', () => { down = true; draw(true); c.setScale(0.97); });
  zone.on('pointerout', () => { down = false; draw(false); c.setScale(1); });
  zone.on('pointerup', () => {
    if (!down) return;
    down = false; draw(false); c.setScale(1);
    Sfx.unlock();
    Sfx.ui();
    onClick();
  });
  (c as any).setLabel = (s: string) => t.setText(s);
  return c as Phaser.GameObjects.Container & { setLabel: (s: string) => void };
}

export function formatTime(s: number) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, '0')}`;
}

/** Full-screen dim layer that also swallows input to whatever is underneath. */
export function dim(scene: Phaser.Scene, alpha = 0.75, color = 0x05030a) {
  const { width, height } = scene.scale;
  const r = scene.add.rectangle(0, 0, width, height, color, alpha).setOrigin(0).setInteractive();
  return r;
}

/** Soft backdrop shared by menu screens: Heaven above, Hell below, a violet rift between. */
export function realmBackdrop(scene: Phaser.Scene, w: number, h: number) {
  const g = scene.add.graphics();
  g.fillGradientStyle(0x3a3020, 0x3a3020, 0x150f14, 0x150f14, 1, 1, 1, 1);
  g.fillRect(0, 0, w, h * 0.5);
  g.fillGradientStyle(0x150f14, 0x150f14, 0x2a070c, 0x2a070c, 1, 1, 1, 1);
  g.fillRect(0, h * 0.5, w, h * 0.5);
  const rift = scene.add.image(w / 2, h * 0.5, 'soft').setDisplaySize(w * 1.6, h * 0.05).setTint(0x8a5cff).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
  const up = scene.add.particles(0, 0, 'dot', {
    x: { min: 0, max: w }, y: { min: 0, max: h * 0.5 }, lifespan: 4000, speedY: { min: -12, max: -30 }, speedX: { min: -8, max: 8 },
    scale: { start: 0.0, end: 0.5 * (w / 400), ease: 'Sine.easeOut' }, alpha: { start: 0.8, end: 0 }, tint: 0xffe9a0, frequency: 120, blendMode: 'ADD',
  });
  const down = scene.add.particles(0, 0, 'dot', {
    x: { min: 0, max: w }, y: { min: h * 0.5, max: h }, lifespan: 3000, speedY: { min: -40, max: -80 }, speedX: { min: -10, max: 10 },
    scale: { start: 0.5 * (w / 400), end: 0 }, alpha: { start: 0.9, end: 0 }, tint: [0xff5a1a, 0xff9a3a, 0xc8323c], frequency: 90, blendMode: 'ADD',
  });
  return { g, rift, up, down };
}

/** Ornate panel shared by menu screens: rounded body, accent border and small corner diamonds. */
export function frame(scene: Phaser.Scene, x: number, y: number, w: number, h: number, accent: number, u: number, fill = 0x120e18, alpha = 0.92) {
  const g = scene.add.graphics();
  const r = 12 * u;
  g.fillStyle(fill, alpha).fillRoundedRect(x, y, w, h, r);
  g.lineStyle(2 * u, accent, 0.9).strokeRoundedRect(x, y, w, h, r);
  g.lineStyle(1 * u, accent, 0.25).strokeRoundedRect(x + 4 * u, y + 4 * u, w - 8 * u, h - 8 * u, r * 0.7);
  const d = 4 * u;
  g.fillStyle(accent, 1);
  for (const [cx, cy] of [[x + w / 2, y], [x + w / 2, y + h]]) g.fillTriangle(cx - d, cy, cx, cy - d, cx + d, cy).fillTriangle(cx - d, cy, cx, cy + d, cx + d, cy);
  return g;
}

/**
 * A row of tabs. Returns a function that switches the highlighted tab without rebuilding.
 * Each tab: label plus an optional small count line under it.
 */
export function tabs(scene: Phaser.Scene, cx: number, y: number, w: number, h: number, items: { label: string; sub?: string; color: number }[], active: number, onPick: (i: number) => void, u: number) {
  const tw = w / items.length;
  const g = scene.add.graphics();
  const labels: Phaser.GameObjects.Text[] = [];
  const subs: (Phaser.GameObjects.Text | null)[] = [];
  const draw = (a: number) => {
    g.clear();
    g.fillStyle(0x0b0812, 0.85).fillRoundedRect(cx - w / 2, y, w, h, 10 * u);
    g.lineStyle(1.5 * u, 0x3a2e4a, 1).strokeRoundedRect(cx - w / 2, y, w, h, 10 * u);
    const it = items[a];
    g.fillStyle(it.color, 0.18).fillRoundedRect(cx - w / 2 + a * tw + 3 * u, y + 3 * u, tw - 6 * u, h - 6 * u, 8 * u);
    g.lineStyle(2 * u, it.color, 1).strokeRoundedRect(cx - w / 2 + a * tw + 3 * u, y + 3 * u, tw - 6 * u, h - 6 * u, 8 * u);
    items.forEach((t, i) => { labels[i].setColor(i === a ? hex(t.color) : '#8a7f98'); subs[i]?.setColor(i === a ? '#cbbfd8' : '#5a4a6a'); });
  };
  items = items.map((it) => ({ ...it, label: tr(it.label) }));
  items.forEach((t, i) => {
    const x = cx - w / 2 + tw * (i + 0.5);
    labels.push(text(scene, x, y + (t.sub ? h * 0.38 : h / 2), t.label, Math.min(13 * u, tw / (t.label.length * 0.8)), '#8a7f98', { title: true }));
    subs.push(t.sub ? text(scene, x, y + h * 0.72, t.sub, 9.5 * u, '#5a4a6a', { bold: true }) : null);
    const z = scene.add.zone(x, y + h / 2, tw, h).setInteractive({ useHandCursor: true });
    z.on('pointerup', () => { Sfx.ui(); draw(i); onPick(i); });
  });
  draw(active);
  return draw;
}
