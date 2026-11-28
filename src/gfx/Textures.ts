import Phaser from 'phaser';

/**
 * Procedural placeholder art. Every texture is generated once at boot from vector drawing code.
 * To replace with real artwork, load an image with the same texture key in BootScene and delete the
 * matching generator here — nothing else in the game needs to change.
 */
type G = Phaser.GameObjects.Graphics;
type P = { x: number; y: number };

const OUT = 0x150c10;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function ell(cx: number, cy: number, rx: number, ry: number, rot = 0, n = 24): P[] {
  const pts: P[] = [];
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    pts.push({ x: cx + x * c - y * s, y: cy + x * s + y * c });
  }
  return pts;
}

function poly(g: G, pts: P[], color: number, alpha = 1, outline = 0, outColor = OUT) {
  g.fillStyle(color, alpha);
  g.fillPoints(pts as Phaser.Types.Math.Vector2Like[], true);
  if (outline > 0) {
    g.lineStyle(outline, outColor, 0.85);
    g.strokePoints(pts as Phaser.Types.Math.Vector2Like[], true);
  }
}

/** Curved horn/claw shape: a tapered crescent from base to tip. */
function crescent(bx: number, by: number, tx: number, ty: number, bend: number, width: number, n = 10): P[] {
  const left: P[] = [], right: P[] = [];
  const dx = tx - bx, dy = ty - by;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len, ny = dx / len;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const curve = Math.sin(t * Math.PI) * bend;
    const cx = bx + dx * t + nx * curve, cy = by + dy * t + ny * curve;
    const w = width * (1 - t) * 0.5;
    left.push({ x: cx + nx * w, y: cy + ny * w });
    right.push({ x: cx - nx * w, y: cy - ny * w });
  }
  return left.concat(right.reverse());
}

function glow(g: G, cx: number, cy: number, r: number, color: number, strength = 0.08, steps = 14) {
  for (let i = 0; i < steps; i++) {
    g.fillStyle(color, strength);
    g.fillCircle(cx, cy, r * (1 - i / steps));
  }
}

function star(cx: number, cy: number, rOut: number, rIn: number, n: number, rot = -Math.PI / 2): P[] {
  const pts: P[] = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = rot + (i / (n * 2)) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function bolt(g: G, pts: P[], color: number, width: number) {
  g.lineStyle(width, color, 1);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.strokePath();
}

export function generateTextures(scene: Phaser.Scene) {
  // ── generic FX ──
  make(scene, 'soft', 64, 64, (g) => glow(g, 32, 32, 32, 0xffffff, 0.07, 16));
  make(scene, 'dot', 12, 12, (g) => { g.fillStyle(0xffffff); g.fillCircle(6, 6, 6); });
  make(scene, 'spark', 16, 16, (g) => poly(g, [{ x: 8, y: 0 }, { x: 11, y: 8 }, { x: 8, y: 16 }, { x: 5, y: 8 }], 0xffffff));
  make(scene, 'ring', 128, 128, (g) => { g.lineStyle(6, 0xffffff, 1); g.strokeCircle(64, 64, 60); });
  make(scene, 'slash', 140, 140, (g) => {
    // crescent arc pointing right
    const outer: P[] = [], inner: P[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = -Math.PI / 2 + (i / 20) * Math.PI;
      outer.push({ x: 70 + Math.cos(a) * 66, y: 70 + Math.sin(a) * 66 });
      const w = Math.sin((i / 20) * Math.PI) * 22;
      inner.push({ x: 70 + Math.cos(a) * (66 - w), y: 70 + Math.sin(a) * (66 - w) });
    }
    poly(g, outer.concat(inner.reverse()), 0xffffff, 1);
  });
  make(scene, 'feather', 14, 30, (g) => { poly(g, ell(7, 15, 5, 14), 0xffffff); g.fillStyle(0xd8c78a); g.fillRect(6, 4, 2, 24); });
  make(scene, 'vignette', 256, 256, (g) => {
    for (let i = 0; i < 40; i++) {
      const t = i / 40;
      g.lineStyle(8, 0x000000, 0.02 + t * t * 0.07);
      g.strokeCircle(128, 128, 128 + 70 - t * 70 + 0 * i);
    }
    for (let i = 0; i < 24; i++) { g.lineStyle(10, 0x000000, 0.05); g.strokeCircle(128, 128, 150 + i * 6); }
  });

  // ── player ──
  make(scene, 'pl_shadow', 80, 30, (g) => { g.fillStyle(0x000000, 0.35); g.fillEllipse(40, 15, 76, 26); });
  make(scene, 'pl_body', 88, 88, (g) => {
    poly(g, ell(44, 46, 38, 35), 0xffffff, 1, 4);
    g.fillStyle(0xcfcfcf, 0.55); g.fillEllipse(46, 58, 64, 30);
    g.fillStyle(0xffffff, 0.85); g.fillEllipse(32, 30, 22, 13);
  });
  make(scene, 'pl_eye', 22, 22, (g) => {
    g.fillStyle(OUT, 0.9); g.fillCircle(11, 11, 10);
    g.fillStyle(0xffffff); g.fillCircle(11, 11, 8);
    g.fillStyle(0x120810); g.fillCircle(13, 11, 4.5);
    g.fillStyle(0xffffff); g.fillCircle(14.5, 9, 1.6);
  });
  make(scene, 'pl_leg', 14, 22, (g) => { g.fillStyle(0xffffff); g.fillRoundedRect(1, 0, 12, 22, 6); g.lineStyle(2, OUT, 0.7); g.strokeRoundedRect(1, 0, 12, 22, 6); });
  make(scene, 'pl_mouth', 22, 12, (g) => { g.fillStyle(0x3a1018); g.fillEllipse(11, 6, 18, 9); });

  // ── mutation parts (white = tinted at runtime) ──
  make(scene, 'pt_wing', 72, 60, (g) => {
    // feathered wing, root at right-bottom (66,52), spreading up-left
    const cols = [0xffffff, 0xf2ead2, 0xe2d6b0];
    for (let i = 0; i < 5; i++) {
      const a = -2.2 + i * 0.28;
      const len = 46 - i * 4;
      poly(g, ell(64 + Math.cos(a) * len * 0.5, 50 + Math.sin(a) * len * 0.5, len * 0.55, 8, a), cols[i % 3], 1, 2.5);
    }
    poly(g, ell(56, 44, 18, 13, -0.6), 0xffffff, 1, 2.5);
  });
  make(scene, 'pt_horn', 36, 48, (g) => poly(g, crescent(22, 46, 10, 2, -8, 16), 0xffffff, 1, 3));
  make(scene, 'pt_halo', 76, 30, (g) => {
    g.lineStyle(10, 0xfff1a8, 0.25); g.strokeEllipse(38, 15, 64, 20);
    g.lineStyle(5, 0xffe27a, 1); g.strokeEllipse(38, 15, 60, 17);
    g.lineStyle(2, 0xffffff, 0.9); g.strokeEllipse(38, 14, 56, 14);
  });
  make(scene, 'pt_claw', 40, 40, (g) => {
    for (let i = 0; i < 3; i++) poly(g, crescent(8, 10 + i * 10, 36, 4 + i * 12, -7, 9), 0xffffff, 1, 2.5);
  });
  make(scene, 'pt_spike', 16, 34, (g) => poly(g, [{ x: 8, y: 0 }, { x: 15, y: 34 }, { x: 1, y: 34 }], 0xffffff, 1, 2.5));
  make(scene, 'pt_antenna', 30, 50, (g) => {
    g.lineStyle(4, OUT, 0.8); g.beginPath(); g.moveTo(6, 50); g.lineTo(10, 30); g.lineTo(20, 10); g.strokePath();
    g.lineStyle(2.5, 0xffffff, 1); g.beginPath(); g.moveTo(6, 50); g.lineTo(10, 30); g.lineTo(20, 10); g.strokePath();
    glow(g, 21, 9, 9, 0xffffff, 0.15, 6); g.fillStyle(0xffffff); g.fillCircle(21, 9, 5);
  });
  make(scene, 'pt_fang', 10, 14, (g) => poly(g, [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 14 }], 0xffffff, 1, 1.5));
  make(scene, 'pt_plate', 30, 20, (g) => {
    g.fillStyle(OUT, 0.8); g.fillRoundedRect(0, 0, 30, 20, 8);
    g.fillStyle(0xffffff); g.fillRoundedRect(2, 2, 26, 16, 7);
    g.fillStyle(0xbdbdbd); g.fillRoundedRect(4, 10, 22, 6, 3);
  });
  make(scene, 'pt_stripe', 24, 10, (g) => poly(g, [{ x: 0, y: 0 }, { x: 24, y: 3 }, { x: 24, y: 7 }, { x: 0, y: 10 }, { x: 8, y: 5 }], 0xffffff));
  make(scene, 'pt_flame', 36, 50, (g) => {
    poly(g, [{ x: 18, y: 0 }, { x: 30, y: 22 }, { x: 34, y: 36 }, { x: 18, y: 50 }, { x: 2, y: 36 }, { x: 6, y: 22 }], 0xff5a1e, 1, 2);
    poly(g, [{ x: 18, y: 14 }, { x: 26, y: 30 }, { x: 18, y: 46 }, { x: 10, y: 30 }], 0xffb23a);
    poly(g, [{ x: 18, y: 28 }, { x: 22, y: 38 }, { x: 18, y: 45 }, { x: 14, y: 38 }], 0xfff1a0);
  });
  make(scene, 'pt_crown', 54, 30, (g) => {
    glow(g, 27, 16, 18, 0xbfe8ff, 0.08, 8);
    bolt(g, [{ x: 4, y: 26 }, { x: 12, y: 6 }, { x: 18, y: 20 }, { x: 27, y: 2 }, { x: 36, y: 20 }, { x: 42, y: 6 }, { x: 50, y: 26 }], 0xdaf3ff, 4);
  });
  make(scene, 'pt_radiance', 180, 180, (g) => {
    glow(g, 90, 90, 90, 0xffe9a0, 0.03, 12);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const l = i % 2 ? 70 : 88;
      poly(g, [{ x: 90 + Math.cos(a - 0.06) * 40, y: 90 + Math.sin(a - 0.06) * 40 }, { x: 90 + Math.cos(a) * l, y: 90 + Math.sin(a) * l }, { x: 90 + Math.cos(a + 0.06) * 40, y: 90 + Math.sin(a + 0.06) * 40 }], 0xffffff, 0.55);
    }
  });
  make(scene, 'pt_maw', 34, 20, (g) => {
    g.fillStyle(OUT); g.fillEllipse(17, 10, 34, 20);
    g.fillStyle(0x5a0a18); g.fillEllipse(17, 11, 28, 14);
    for (let i = 0; i < 5; i++) { poly(g, [{ x: 5 + i * 6, y: 3 }, { x: 10 + i * 6, y: 3 }, { x: 7.5 + i * 6, y: 9 }], 0xffffff); }
    for (let i = 0; i < 4; i++) { poly(g, [{ x: 8 + i * 6, y: 18 }, { x: 13 + i * 6, y: 18 }, { x: 10.5 + i * 6, y: 13 }], 0xffffff); }
  });

  // ── enemies ──
  make(scene, 'en_wisp', 84, 66, (g) => {
    glow(g, 42, 33, 33, 0xdff4ff, 0.05, 10);
    poly(g, ell(24, 26, 20, 13, -0.5), 0xeaf6ff, 0.85, 2.5);
    poly(g, ell(60, 26, 20, 13, 0.5), 0xeaf6ff, 0.85, 2.5);
    poly(g, ell(28, 44, 13, 9, 0.4), 0xcfe7ff, 0.85, 2);
    poly(g, ell(56, 44, 13, 9, -0.4), 0xcfe7ff, 0.85, 2);
    poly(g, ell(42, 34, 9, 15), 0xfff4d0, 1, 2.5);
    g.fillStyle(0x203050); g.fillCircle(38, 28, 2.5); g.fillCircle(46, 28, 2.5);
  });
  make(scene, 'en_mite', 64, 64, (g) => {
    g.lineStyle(3, OUT, 0.9);
    for (let i = 0; i < 3; i++) { const y = 24 + i * 9; g.lineBetween(14, y, 50, y + 2); }
    poly(g, ell(32, 34, 20, 17), 0xe8b93a, 1, 3);
    g.lineStyle(2, 0x8a5a10, 1); g.lineBetween(32, 19, 32, 50);
    g.fillStyle(0xfff1b0, 0.8); g.fillEllipse(25, 27, 9, 5);
    poly(g, ell(32, 16, 9, 7), 0x6a4410, 1, 2.5);
    g.fillStyle(0xff3030); g.fillCircle(28, 14, 2.2); g.fillCircle(36, 14, 2.2);
  });
  make(scene, 'en_sentinel', 104, 116, (g) => {
    glow(g, 52, 60, 46, 0xbfe8ff, 0.05, 10);
    poly(g, ell(20, 50, 18, 9, -0.5), 0xffffff, 0.9, 2.5);
    poly(g, ell(84, 50, 18, 9, 0.5), 0xffffff, 0.9, 2.5);
    poly(g, [{ x: 52, y: 14 }, { x: 74, y: 34 }, { x: 74, y: 80 }, { x: 52, y: 100 }, { x: 30, y: 80 }, { x: 30, y: 34 }], 0xf5ecd2, 1, 3.5);
    poly(g, [{ x: 52, y: 32 }, { x: 64, y: 44 }, { x: 64, y: 72 }, { x: 52, y: 84 }, { x: 40, y: 72 }, { x: 40, y: 44 }], 0x5ab8ff, 1, 2);
    poly(g, ell(52, 60, 7, 12), 0xeaffff);
    g.fillStyle(0xd4a840); g.fillRect(44, 8, 16, 8); g.fillRect(44, 100, 16, 8);
  });
  make(scene, 'en_grub', 76, 52, (g) => {
    const segs = [[16, 30, 11], [28, 27, 13], [42, 26, 14], [56, 27, 13]];
    for (const [x, y, r] of segs) poly(g, ell(x, y, r, r * 0.9), 0xd8572a, 1, 3);
    for (const [x, y, r] of segs) { g.fillStyle(0xffa040, 0.8); g.fillEllipse(x, y - r * 0.35, r, r * 0.4); }
    g.fillStyle(0xffe070); g.fillCircle(62, 22, 3); g.fillCircle(62, 31, 3);
  });
  make(scene, 'en_imp', 70, 70, (g) => {
    poly(g, crescent(22, 22, 12, 2, -4, 9), 0x2a0a0a, 1, 2);
    poly(g, crescent(48, 22, 58, 2, 4, 9), 0x2a0a0a, 1, 2);
    poly(g, [{ x: 35, y: 56 }, { x: 58, y: 66 }, { x: 46, y: 52 }], 0x8a1a1a, 1, 2);
    poly(g, ell(35, 38, 22, 20), 0xb8242a, 1, 3.5);
    g.fillStyle(0xe04a30, 0.7); g.fillEllipse(30, 30, 16, 9);
    g.fillStyle(0xffd23a); g.fillEllipse(28, 37, 8, 6); g.fillEllipse(43, 37, 8, 6);
    g.fillStyle(0x200000); g.fillRect(27, 34, 2, 6); g.fillRect(42, 34, 2, 6);
    poly(g, [{ x: 28, y: 46 }, { x: 44, y: 46 }, { x: 36, y: 52 }], 0x2a0505);
  });
  make(scene, 'en_hound', 112, 90, (g) => {
    g.fillStyle(OUT); [20, 38, 72, 90].forEach((x) => g.fillRoundedRect(x - 5, 58, 11, 26, 5));
    poly(g, ell(54, 50, 42, 24), 0x3a3034, 1, 4);
    poly(g, ell(88, 38, 20, 17), 0x4a3c40, 1, 3.5);
    poly(g, [{ x: 80, y: 24 }, { x: 84, y: 6 }, { x: 92, y: 24 }], 0x2a2024, 1, 2);
    poly(g, [{ x: 92, y: 26 }, { x: 102, y: 10 }, { x: 102, y: 30 }], 0x2a2024, 1, 2);
    for (let i = 0; i < 6; i++) { g.fillStyle(0xff6a1a, 0.9); g.fillCircle(30 + i * 9, 40 + (i % 2) * 8, 3); }
    g.fillStyle(0xff2a1a); g.fillCircle(94, 36, 4);
    poly(g, [{ x: 98, y: 46 }, { x: 110, y: 44 }, { x: 100, y: 52 }], 0xffffff);
  });
  make(scene, 'en_gatekeeper', 260, 260, (g) => {
    glow(g, 130, 130, 128, 0xb080ff, 0.035, 14);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const col = i % 2 ? 0xe8c66a : 0xc8323c;
      poly(g, crescent(130 + Math.cos(a) * 70, 130 + Math.sin(a) * 70, 130 + Math.cos(a + 0.4) * 122, 130 + Math.sin(a + 0.4) * 122, 10, 26), col, 1, 4);
    }
    // half gold / half crimson body
    const top: P[] = [], bot: P[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI + (i / 24) * Math.PI;
      top.push({ x: 130 + Math.cos(a) * 82, y: 130 + Math.sin(a) * 82 });
      bot.push({ x: 130 + Math.cos(a - Math.PI) * 82, y: 130 + Math.sin(a - Math.PI) * 82 });
    }
    poly(g, top, 0xf2dc96, 1, 5);
    poly(g, bot, 0x7a1420, 1, 5);
    g.lineStyle(6, 0x8a5cff, 1); g.lineBetween(48, 130, 212, 130);
    poly(g, ell(130, 130, 40, 30), 0x150a20, 1, 4);
    poly(g, ell(130, 130, 30, 22), 0xffffff);
    g.fillStyle(0x8a5cff); g.fillCircle(130, 130, 15);
    g.fillStyle(0x0a0010); g.fillCircle(130, 130, 7);
    poly(g, star(130, 40, 26, 11, 5), 0xffe27a, 1, 3);
  });

  // ── food ──
  make(scene, 'fd_berry', 40, 40, (g) => {
    glow(g, 20, 22, 18, 0xfff0a0, 0.05, 6);
    poly(g, ell(26, 9, 9, 4, -0.6), 0x7ab84a, 1, 2);
    for (const [x, y] of [[14, 22], [26, 22], [20, 30]]) { poly(g, ell(x, y, 8, 8), 0xffd23a, 1, 2.5); g.fillStyle(0xfff8d0); g.fillCircle(x - 2, y - 3, 2.4); }
  });
  make(scene, 'fd_mushroom', 40, 40, (g) => {
    g.fillStyle(OUT); g.fillRoundedRect(13, 18, 14, 20, 5);
    g.fillStyle(0xf0dcc0); g.fillRoundedRect(15, 18, 10, 18, 4);
    const cap: P[] = [];
    for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; cap.push({ x: 20 + Math.cos(a) * 17, y: 21 + Math.sin(a) * 15 }); }
    poly(g, cap, 0xe84a24, 1, 2.5);
    g.fillStyle(0xffd090); g.fillCircle(13, 13, 2.5); g.fillCircle(24, 10, 3); g.fillCircle(28, 17, 2);
  });
  make(scene, 'fd_nectar', 40, 46, (g) => {
    glow(g, 20, 26, 20, 0xbfe8ff, 0.08, 8);
    poly(g, [{ x: 20, y: 4 }, { x: 31, y: 24 }, { x: 31, y: 32 }, { x: 20, y: 42 }, { x: 9, y: 32 }, { x: 9, y: 24 }], 0x9fdcff, 1, 2.5);
    g.fillStyle(0xffffff, 0.9); g.fillEllipse(15, 26, 5, 9);
  });
  make(scene, 'fd_flesh', 42, 36, (g) => {
    g.fillStyle(0xf0e6d0); g.fillRoundedRect(26, 7, 14, 6, 3); g.fillCircle(38, 6, 4); g.fillCircle(38, 13, 4);
    poly(g, ell(18, 20, 15, 12, -0.3), 0xb02838, 1, 2.5);
    g.fillStyle(0xe85a68); g.fillEllipse(14, 16, 12, 6);
  });
  make(scene, 'fd_crystal', 40, 50, (g) => {
    glow(g, 20, 25, 20, 0xc8a0ff, 0.09, 8);
    poly(g, [{ x: 20, y: 2 }, { x: 34, y: 18 }, { x: 20, y: 48 }, { x: 6, y: 18 }], 0xa070ff, 1, 2.5);
    poly(g, [{ x: 20, y: 2 }, { x: 34, y: 18 }, { x: 20, y: 22 }, { x: 6, y: 18 }], 0xe0ccff);
  });

  // ── projectiles ──
  make(scene, 'pj_fire', 34, 34, (g) => { glow(g, 17, 17, 17, 0xff6a1a, 0.12, 8); g.fillStyle(0xff7a2a); g.fillCircle(17, 17, 9); g.fillStyle(0xfff0a0); g.fillCircle(15, 15, 5); });
  make(scene, 'pj_holy', 30, 30, (g) => { glow(g, 15, 15, 15, 0xfff1a0, 0.14, 8); g.fillStyle(0xffe58a); g.fillCircle(15, 15, 8); g.fillStyle(0xffffff); g.fillCircle(15, 15, 5); });
  make(scene, 'pj_spine', 10, 30, (g) => poly(g, [{ x: 5, y: 0 }, { x: 9, y: 26 }, { x: 5, y: 30 }, { x: 1, y: 26 }], 0xf3ead8, 1, 1.5));
  make(scene, 'pj_holy_enemy', 30, 30, (g) => { glow(g, 15, 15, 15, 0x7ac8ff, 0.12, 8); g.fillStyle(0x0a1a40); g.fillCircle(15, 15, 10); g.fillStyle(0x9fe0ff); g.fillCircle(15, 15, 7.5); g.fillStyle(0xffffff); g.fillCircle(15, 15, 3.5); });
  make(scene, 'pj_fire_enemy', 30, 30, (g) => { glow(g, 15, 15, 15, 0xff3a6a, 0.12, 8); g.fillStyle(0x30000a); g.fillCircle(15, 15, 10); g.fillStyle(0xff4a5a); g.fillCircle(15, 15, 7.5); g.fillStyle(0xffd0d0); g.fillCircle(15, 15, 3.5); });

  // ── world ──
  make(scene, 'gr_heaven', 256, 256, (g) => {
    g.fillStyle(0x8f9b74); g.fillRect(0, 0, 256, 256);
    const rnd = new Phaser.Math.RandomDataGenerator(['heaven']);
    for (let i = 0; i < 26; i++) { g.fillStyle(rnd.pick([0x9aa67e, 0x85916b, 0xa3a87f]), 0.7); g.fillEllipse(rnd.between(0, 256), rnd.between(0, 256), rnd.between(30, 80), rnd.between(18, 46)); }
    for (let i = 0; i < 140; i++) { g.fillStyle(rnd.pick([0xb6bf8c, 0x76835c, 0xc8c896]), 0.8); const x = rnd.between(0, 256), y = rnd.between(0, 256); g.fillRect(x, y, 2, rnd.between(4, 8)); }
    for (let i = 0; i < 14; i++) { g.fillStyle(rnd.pick([0xfff4c0, 0xffffff, 0xe8d8ff]), 0.9); g.fillCircle(rnd.between(4, 252), rnd.between(4, 252), 2); }
  });
  make(scene, 'gr_hell', 256, 256, (g) => {
    g.fillStyle(0x2c1c1e); g.fillRect(0, 0, 256, 256);
    const rnd = new Phaser.Math.RandomDataGenerator(['hell']);
    for (let i = 0; i < 26; i++) { g.fillStyle(rnd.pick([0x34201f, 0x261719, 0x3a2422]), 0.8); g.fillEllipse(rnd.between(0, 256), rnd.between(0, 256), rnd.between(30, 90), rnd.between(18, 50)); }
    for (let i = 0; i < 9; i++) {
      let x = rnd.between(0, 256), y = rnd.between(0, 256);
      g.lineStyle(2, 0x6a2a18, 0.8); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x += rnd.between(-22, 22); y += rnd.between(-22, 22); g.lineTo(x, y); }
      g.strokePath();
    }
    for (let i = 0; i < 40; i++) { g.fillStyle(rnd.pick([0x4a3a38, 0x1a1012]), 0.9); g.fillCircle(rnd.between(0, 256), rnd.between(0, 256), rnd.between(1, 3)); }
    for (let i = 0; i < 8; i++) { g.fillStyle(0xff7a2a, 0.6); g.fillCircle(rnd.between(4, 252), rnd.between(4, 252), 1.5); }
  });
  make(scene, 'pr_cloud', 140, 80, (g) => { for (const [x, y, r] of [[40, 50, 26], [70, 38, 32], [102, 50, 26], [70, 56, 24]]) { g.fillStyle(0xffffff, 0.35); g.fillCircle(x, y, r); } });
  make(scene, 'pr_flower', 34, 34, (g) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; poly(g, ell(17 + Math.cos(a) * 8, 17 + Math.sin(a) * 8, 7, 4.5, a), 0xfff6d8, 1, 1.5); } g.fillStyle(0xf0b030); g.fillCircle(17, 17, 5); });
  make(scene, 'pr_pillar', 56, 100, (g) => {
    g.fillStyle(0x000000, 0.25); g.fillEllipse(28, 92, 54, 14);
    g.fillStyle(0x6a6450); g.fillRect(8, 84, 40, 10);
    poly(g, [{ x: 12, y: 84 }, { x: 12, y: 24 }, { x: 20, y: 14 }, { x: 30, y: 22 }, { x: 44, y: 10 }, { x: 44, y: 84 }], 0xe8e0c8, 1, 3);
    g.fillStyle(0xc8c0a8); for (let i = 0; i < 3; i++) g.fillRect(17 + i * 9, 26, 3, 56);
  });
  make(scene, 'pr_rock', 76, 56, (g) => {
    g.fillStyle(0x000000, 0.3); g.fillEllipse(38, 48, 70, 14);
    poly(g, [{ x: 6, y: 46 }, { x: 14, y: 18 }, { x: 34, y: 6 }, { x: 56, y: 12 }, { x: 70, y: 40 }, { x: 60, y: 50 }, { x: 14, y: 50 }], 0x4a3a3a, 1, 3);
    poly(g, [{ x: 18, y: 22 }, { x: 34, y: 10 }, { x: 50, y: 16 }, { x: 36, y: 26 }], 0x6a5654);
  });
  make(scene, 'pr_bone', 56, 26, (g) => { g.fillStyle(0xd8ccb4); g.fillRoundedRect(10, 9, 36, 8, 4); for (const [x, y] of [[9, 8], [9, 18], [47, 8], [47, 18]]) g.fillCircle(x, y, 6); });
  make(scene, 'pr_vent', 70, 44, (g) => {
    glow(g, 35, 22, 22, 0xff5a1a, 0.06, 8);
    poly(g, ell(35, 22, 30, 14), 0x1a0a0a, 1, 2);
    poly(g, [{ x: 12, y: 22 }, { x: 30, y: 16 }, { x: 40, y: 26 }, { x: 58, y: 20 }, { x: 40, y: 30 }, { x: 28, y: 24 }], 0xff7a2a);
  });
  make(scene, 'pr_grass', 40, 30, (g) => { for (let i = 0; i < 6; i++) poly(g, crescent(8 + i * 5, 30, 4 + i * 6, 2 + (i % 2) * 6, 3, 5), 0xb8c890, 0.95); });

  // ── icons (white glyphs, tinted by card) ──
  const W = 0xffffff;
  make(scene, 'ic_hide', 80, 80, (g) => { poly(g, [{ x: 40, y: 6 }, { x: 70, y: 18 }, { x: 64, y: 52 }, { x: 40, y: 74 }, { x: 16, y: 52 }, { x: 10, y: 18 }], W, 1, 4); g.fillStyle(OUT, 0.5); g.fillRect(24, 32, 32, 6); g.fillRect(28, 46, 24, 6); });
  make(scene, 'ic_legs', 80, 80, (g) => { for (let i = 0; i < 3; i++) poly(g, crescent(20 + i * 18, 20, 12 + i * 22, 72, -8, 10), W, 1, 3); poly(g, ell(40, 22, 26, 14), W, 1, 3); });
  make(scene, 'ic_fang', 80, 80, (g) => { poly(g, crescent(16, 14, 30, 72, 6, 22), W, 1, 3); poly(g, crescent(64, 14, 50, 72, -6, 22), W, 1, 3); });
  make(scene, 'ic_reach', 80, 80, (g) => { g.lineStyle(6, W); g.beginPath(); g.moveTo(30, 76); g.lineTo(24, 40); g.lineTo(12, 12); g.strokePath(); g.beginPath(); g.moveTo(50, 76); g.lineTo(56, 40); g.lineTo(68, 12); g.strokePath(); g.fillStyle(W); g.fillCircle(12, 12, 9); g.fillCircle(68, 12, 9); });
  make(scene, 'ic_halo', 80, 80, (g) => { g.lineStyle(7, W); g.strokeEllipse(40, 22, 60, 20); g.fillStyle(W); g.fillRect(34, 36, 12, 38); g.fillRect(21, 49, 38, 12); });
  make(scene, 'ic_maw', 80, 80, (g) => { poly(g, ell(40, 40, 36, 28), W, 1, 3); g.fillStyle(OUT); g.fillEllipse(40, 42, 56, 34); g.fillStyle(W); for (let i = 0; i < 5; i++) g.fillTriangle(16 + i * 10, 26, 26 + i * 10, 26, 21 + i * 10, 40); for (let i = 0; i < 4; i++) g.fillTriangle(21 + i * 10, 58, 31 + i * 10, 58, 26 + i * 10, 46); });
  make(scene, 'ic_eye', 80, 80, (g) => { poly(g, [{ x: 4, y: 40 }, { x: 22, y: 20 }, { x: 58, y: 20 }, { x: 76, y: 40 }, { x: 58, y: 60 }, { x: 22, y: 60 }], W, 1, 3); g.fillStyle(OUT); g.fillCircle(40, 40, 14); g.fillStyle(W); g.fillCircle(45, 35, 5); });
  make(scene, 'ic_frenzy', 80, 80, (g) => { poly(g, [{ x: 40, y: 4 }, { x: 62, y: 42 }, { x: 62, y: 54 }, { x: 40, y: 76 }, { x: 18, y: 54 }, { x: 18, y: 42 }], W, 1, 3); g.fillStyle(OUT, 0.4); g.fillEllipse(32, 50, 10, 18); });
  make(scene, 'ic_claw', 80, 80, (g) => { for (let i = 0; i < 3; i++) poly(g, crescent(10 + i * 16, 74, 30 + i * 16, 6, -10, 12), W, 1, 3); });
  make(scene, 'ic_orbs', 80, 80, (g) => { g.lineStyle(3, W, 0.6); g.strokeCircle(40, 40, 28); g.fillStyle(W); g.fillCircle(40, 12, 10); g.fillCircle(64, 54, 10); g.fillCircle(16, 54, 10); g.fillCircle(40, 40, 6); });
  make(scene, 'ic_spit', 80, 80, (g) => { poly(g, [{ x: 70, y: 10 }, { x: 46, y: 30 }, { x: 60, y: 30 }, { x: 36, y: 50 }], W, 0.6); g.fillStyle(W); g.fillCircle(30, 52, 20); g.fillStyle(OUT, 0.35); g.fillCircle(25, 56, 9); });
  make(scene, 'ic_spines', 80, 80, (g) => { poly(g, star(40, 40, 38, 12, 8), W, 1, 3); g.fillStyle(OUT, 0.4); g.fillCircle(40, 40, 8); });
  make(scene, 'ic_smite', 80, 80, (g) => poly(g, [{ x: 48, y: 2 }, { x: 18, y: 44 }, { x: 38, y: 44 }, { x: 28, y: 78 }, { x: 62, y: 32 }, { x: 42, y: 32 }], W, 1, 3));
  make(scene, 'ic_wing', 80, 80, (g) => { for (let i = 0; i < 4; i++) poly(g, ell(48 - i * 8, 28 + i * 12, 30 - i * 3, 8, -0.5), W, 1, 3); });
  make(scene, 'ic_horns', 80, 80, (g) => { poly(g, crescent(30, 74, 8, 6, -14, 22), W, 1, 3); poly(g, crescent(50, 74, 72, 6, 14, 22), W, 1, 3); });
  make(scene, 'ic_ember', 80, 80, (g) => poly(g, [{ x: 40, y: 2 }, { x: 64, y: 40 }, { x: 64, y: 58 }, { x: 40, y: 78 }, { x: 16, y: 58 }, { x: 16, y: 40 }, { x: 28, y: 30 }, { x: 32, y: 46 }], W, 1, 3));
  make(scene, 'ic_judgement', 80, 80, (g) => { poly(g, star(40, 40, 38, 18, 12), W, 1, 3); g.fillStyle(OUT, 0.35); g.fillCircle(40, 40, 12); });
  make(scene, 'ic_howl', 80, 80, (g) => { poly(g, crescent(14, 66, 66, 14, -18, 26), W, 1, 3); g.lineStyle(5, W, 0.8); g.beginPath(); g.arc(30, 50, 40, -1.4, -0.2); g.strokePath(); g.beginPath(); g.arc(30, 50, 26, -1.4, -0.2); g.strokePath(); });
  make(scene, 'ic_feast', 80, 80, (g) => { poly(g, ell(40, 46, 28, 26), W, 1, 3); poly(g, ell(50, 14, 12, 6, -0.5), W, 1, 3); g.fillStyle(OUT, 0.35); g.fillCircle(30, 38, 6); });
  make(scene, 'ic_essence', 80, 80, (g) => { poly(g, [{ x: 40, y: 4 }, { x: 70, y: 32 }, { x: 40, y: 76 }, { x: 10, y: 32 }], W, 1, 3); g.fillStyle(OUT, 0.3); g.fillTriangle(40, 4, 70, 32, 40, 36); });
  make(scene, 'ic_pause', 60, 60, (g) => { g.fillStyle(W); g.fillRoundedRect(14, 10, 11, 40, 4); g.fillRoundedRect(35, 10, 11, 40, 4); });
  make(scene, 'ic_dash', 80, 80, (g) => { for (let i = 0; i < 3; i++) poly(g, [{ x: 12 + i * 20, y: 14 }, { x: 34 + i * 20, y: 40 }, { x: 12 + i * 20, y: 66 }, { x: 22 + i * 20, y: 40 }], W, 1 - i * 0.25); });
  make(scene, 'ic_lock', 80, 80, (g) => { g.lineStyle(8, W); g.beginPath(); g.arc(40, 34, 16, Math.PI, 0); g.strokePath(); g.fillStyle(W); g.fillRoundedRect(16, 34, 48, 38, 8); });
}
