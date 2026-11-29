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
  make(scene, 'fx_chevron', 26, 30, (g) => poly(g, [{ x: 2, y: 2 }, { x: 24, y: 15 }, { x: 2, y: 28 }, { x: 8, y: 15 }], 0xffffff));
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
  // body forms (Juvenile, Beast, Abomination): drawn white/grey so the affinity tint applies
  make(scene, 'pl_body1', 92, 96, (g) => {
    for (const [x, y, r] of [[34, 16, 8], [46, 12, 9], [58, 16, 8]]) poly(g, ell(x, y, r, r * 1.2), 0xffffff, 1, 3);
    poly(g, ell(46, 52, 37, 39), 0xffffff, 1, 4);
    g.fillStyle(0xcfcfcf, 0.55); g.fillEllipse(48, 66, 62, 30);
    g.fillStyle(0xffffff, 0.85); g.fillEllipse(33, 34, 22, 13);
    g.lineStyle(3, OUT, 0.35); g.beginPath(); g.arc(46, 40, 24, Math.PI * 1.15, Math.PI * 1.85); g.strokePath();
  });
  make(scene, 'pl_body2', 104, 100, (g) => {
    poly(g, ell(20, 46, 13, 16, -0.4), 0xffffff, 1, 3);
    poly(g, ell(84, 46, 13, 16, 0.4), 0xffffff, 1, 3);
    const pts: P[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r = a > 0 && a < Math.PI ? 44 : 36; // fuller lower half: a heavy, pear-shaped beast
      pts.push({ x: 52 + Math.cos(a) * r * 0.98, y: 54 + Math.sin(a) * r * 0.88 });
    }
    poly(g, pts, 0xffffff, 1, 4);
    g.fillStyle(0xc4c4c4, 0.6); g.fillEllipse(52, 74, 70, 30);
    g.fillStyle(0xb0b0b0, 0.5); g.fillEllipse(52, 60, 44, 10);
    g.fillStyle(0xffffff, 0.85); g.fillEllipse(36, 32, 24, 13);
  });
  make(scene, 'pl_body3', 116, 112, (g) => {
    for (let i = 0; i < 7; i++) {
      const x = 22 + i * 12, h = 14 + (i % 2) * 10 + (i === 3 ? 8 : 0);
      poly(g, [{ x: x - 7, y: 30 }, { x, y: 30 - h }, { x: x + 7, y: 30 }], 0xe8e8e8, 1, 3);
    }
    for (const [x, y, r] of [[22, 64, 16], [94, 62, 17], [36, 88, 14], [80, 90, 13]]) poly(g, ell(x, y, r, r * 0.9), 0xf2f2f2, 1, 3);
    poly(g, ell(58, 60, 46, 40), 0xffffff, 1, 4);
    g.fillStyle(0xc0c0c0, 0.6); g.fillEllipse(58, 82, 76, 30);
    g.lineStyle(2.5, OUT, 0.3);
    for (const [x0, y0, x1, y1] of [[30, 72, 44, 64], [84, 70, 72, 64], [50, 92, 62, 86]]) g.lineBetween(x0, y0, x1, y1);
    g.fillStyle(0xffffff, 0.85); g.fillEllipse(40, 40, 26, 14);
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


  // ── Phase 4 bosses ──
  make(scene, 'en_seraphim', 230, 210, (g) => {
    glow(g, 115, 105, 100, 0xfff0a0, 0.035, 12);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
      const a = sx * (0.5 + i * 0.55);
      for (let k = 0; k < 3; k++) poly(g, ell(115 + Math.sin(a) * (50 + k * 14), 100 - Math.cos(a) * (50 + k * 14) * 0.6 + i * 10, 30 - k * 6, 9, a + sx * 1.2), k === 1 ? 0xfff6dc : 0xffffff, 1, 3);
    }
    poly(g, ell(115, 108, 28, 36), 0xfff2cc, 1, 4);
    for (let i = 0; i < 3; i++) { g.fillStyle(OUT); g.fillEllipse(100 + i * 15, 98, 12, 14); g.fillStyle(0x9fe0ff); g.fillEllipse(100 + i * 15, 98, 8, 10); g.fillStyle(0xffffff); g.fillCircle(102 + i * 15, 95, 2); }
    g.lineStyle(6, 0xffe27a); g.strokeEllipse(115, 50, 64, 18); g.lineStyle(2, 0xffffff); g.strokeEllipse(115, 49, 58, 14);
    poly(g, [{ x: 115, y: 126 }, { x: 126, y: 140 }, { x: 115, y: 150 }, { x: 104, y: 140 }], 0xffe27a, 1, 2);
  });
  make(scene, 'en_devourer', 250, 230, (g) => {
    glow(g, 125, 120, 110, 0xff3a2a, 0.03, 12);
    for (let i = 4; i >= 0; i--) poly(g, ell(125 + Math.sin(i) * 16, 150 + i * 14, 70 - i * 8, 40 - i * 4), i % 2 ? 0x5a1418 : 0x6a1a1c, 1, 4);
    poly(g, ell(125, 105, 92, 84), 0x7a1c20, 1, 5);
    g.fillStyle(0x1a0004); g.fillCircle(125, 105, 58);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; poly(g, [{ x: 125 + Math.cos(a - 0.12) * 58, y: 105 + Math.sin(a - 0.12) * 58 }, { x: 125 + Math.cos(a) * 32, y: 105 + Math.sin(a) * 32 }, { x: 125 + Math.cos(a + 0.12) * 58, y: 105 + Math.sin(a + 0.12) * 58 }], 0xf4ead8, 1, 1.5); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; poly(g, [{ x: 125 + Math.cos(a - 0.15) * 30, y: 105 + Math.sin(a - 0.15) * 30 }, { x: 125 + Math.cos(a) * 14, y: 105 + Math.sin(a) * 14 }, { x: 125 + Math.cos(a + 0.15) * 30, y: 105 + Math.sin(a + 0.15) * 30 }], 0xd8c8b0); }
    for (const [x, y] of [[60, 60], [190, 60], [48, 120], [202, 120]]) { g.fillStyle(0xffd23a); g.fillCircle(x, y, 8); g.fillStyle(0x1a0000); g.fillEllipse(x, y, 4, 10); }
  });
  make(scene, 'en_fallenking', 270, 280, (g) => {
    glow(g, 135, 150, 128, 0xb080ff, 0.035, 14);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; poly(g, crescent(135 + Math.cos(a) * 70, 150 + Math.sin(a) * 70, 135 + Math.cos(a + 0.4) * 122, 150 + Math.sin(a + 0.4) * 122, 10, 26), i % 2 ? 0xe8c66a : 0xc8323c, 1, 4); }
    const top: P[] = [], bot: P[] = [];
    for (let i = 0; i <= 24; i++) { const a = Math.PI + (i / 24) * Math.PI; top.push({ x: 135 + Math.cos(a) * 82, y: 150 + Math.sin(a) * 82 }); bot.push({ x: 135 + Math.cos(a - Math.PI) * 82, y: 150 + Math.sin(a - Math.PI) * 82 }); }
    poly(g, top, 0xf2dc96, 1, 5); poly(g, bot, 0x7a1420, 1, 5);
    g.lineStyle(6, 0x8a5cff, 1); g.lineBetween(53, 150, 217, 150);
    poly(g, ell(135, 150, 40, 30), 0x150a20, 1, 4); poly(g, ell(135, 150, 30, 22), 0xffffff); g.fillStyle(0x8a5cff); g.fillCircle(135, 150, 15); g.fillStyle(0x0a0010); g.fillCircle(135, 150, 7);
    poly(g, [{ x: 85, y: 66 }, { x: 85, y: 20 }, { x: 105, y: 44 }, { x: 135, y: 4 }, { x: 165, y: 44 }, { x: 185, y: 20 }, { x: 185, y: 66 }], 0xffd23a, 1, 4);
    g.fillStyle(0xc8323c); g.fillRect(135, 20, 50, 46); g.lineStyle(4, OUT, 0.85); g.strokeRect(135, 20, 50, 46);
    g.fillStyle(0x9fe0ff); g.fillCircle(110, 50, 6); g.fillStyle(0xff3a1a); g.fillCircle(160, 50, 6);
  });
  make(scene, 'en_archfiend', 300, 280, (g) => {
    glow(g, 150, 150, 140, 0xff2a1a, 0.03, 14);
    for (const sx of [-1, 1]) poly(g, [{ x: 150 + sx * 40, y: 120 }, { x: 150 + sx * 140, y: 40 }, { x: 150 + sx * 128, y: 110 }, { x: 150 + sx * 146, y: 150 }, { x: 150 + sx * 110, y: 160 }, { x: 150 + sx * 120, y: 210 }, { x: 150 + sx * 60, y: 170 }], 0x2a0810, 1, 4);
    poly(g, [{ x: 100, y: 260 }, { x: 96, y: 130 }, { x: 120, y: 90 }, { x: 180, y: 90 }, { x: 204, y: 130 }, { x: 200, y: 260 }], 0x5a0c14, 1, 5);
    poly(g, ell(150, 92, 44, 40), 0x7a1018, 1, 5);
    poly(g, crescent(124, 70, 84, 6, -16, 22), 0x1a0a0a, 1, 3); poly(g, crescent(176, 70, 216, 6, 16, 22), 0x1a0a0a, 1, 3);
    g.fillStyle(0xffd23a); g.fillEllipse(132, 90, 16, 10); g.fillEllipse(168, 90, 16, 10); g.fillStyle(0x1a0000); g.fillRect(130, 85, 4, 10); g.fillRect(166, 85, 4, 10);
    poly(g, [{ x: 128, y: 112 }, { x: 172, y: 112 }, { x: 150, y: 128 }], 0x1a0004, 1, 2);
    for (let i = 0; i < 5; i++) { g.fillStyle(0xff6a1a); g.fillCircle(120 + i * 15, 170 + (i % 2) * 18, 4); }
    g.lineStyle(4, 0xff6a1a, 0.9); g.lineBetween(150, 140, 150, 240);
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
  // every enemy attack shares one hostile look: hot crimson-magenta, a dark rim and a bright core
  const hostile = (key: string, body: number, core: number) => make(scene, key, 40, 40, (g) => {
    glow(g, 20, 20, 20, body, 0.1, 8);
    g.fillStyle(0x16000a); g.fillCircle(20, 20, 12.5);
    g.fillStyle(body); g.fillCircle(20, 20, 10);
    g.fillStyle(core); g.fillCircle(20, 20, 5);
    g.fillStyle(0xffffff); g.fillCircle(18, 18, 2.2);
  });
  hostile('pj_holy_enemy', 0xff2ab0, 0xffc8ee);
  hostile('pj_fire_enemy', 0xff3a96, 0xffd0e4);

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

  // ── Phase 2: parts ──
  make(scene, 'pt_shell', 64, 50, (g) => {
    poly(g, ell(32, 26, 30, 22), 0xffffff, 1, 3);
    g.lineStyle(2.5, OUT, 0.6); g.lineBetween(32, 6, 32, 46); g.lineBetween(10, 22, 54, 22); g.lineBetween(14, 34, 50, 34);
    g.fillStyle(0xffffff, 0.35); g.fillEllipse(22, 14, 16, 6);
  });
  make(scene, 'pt_heart', 30, 30, (g) => { g.fillStyle(0xffffff); g.fillCircle(10, 11, 8); g.fillCircle(20, 11, 8); g.fillTriangle(3, 14, 27, 14, 15, 28); });
  make(scene, 'pt_tentacle', 40, 90, (g) => {
    const L: P[] = [], R: P[] = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; const x = 20 + Math.sin(t * 5) * 9 * t; const w = 9 * (1 - t) + 1; L.push({ x: x - w, y: 88 - t * 86 }); R.push({ x: x + w, y: 88 - t * 86 }); }
    poly(g, L.concat(R.reverse()), 0xffffff, 1, 2.5);
    for (let i = 1; i < 6; i++) { g.fillStyle(0xd8c0e8); g.fillCircle(20 + Math.sin((i / 7) * 5) * 9 * (i / 7) - 3, 88 - (i / 7) * 86, 2.2); }
  });
  make(scene, 'pt_tail', 70, 30, (g) => {
    const L: P[] = [], R: P[] = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; const y = 15 + Math.sin(t * 4) * 6; const w = 7 * (1 - t) + 1; L.push({ x: 70 - t * 58, y: y - w }); R.push({ x: 70 - t * 58, y: y + w }); }
    poly(g, L.concat(R.reverse()), 0xffffff, 1, 2.5);
    poly(g, [{ x: 14, y: 14 }, { x: 0, y: 4 }, { x: 4, y: 16 }, { x: 0, y: 28 }], 0xffffff, 1, 2.5);
  });
  make(scene, 'pt_lance', 16, 80, (g) => { g.fillStyle(0xd8b060); g.fillRect(6, 20, 4, 60); poly(g, [{ x: 8, y: 0 }, { x: 15, y: 22 }, { x: 8, y: 18 }, { x: 1, y: 22 }], 0xfff6d0, 1, 2); glow(g, 8, 10, 8, 0xfff0a0, 0.1, 5); });
  make(scene, 'pt_sigil', 40, 40, (g) => { g.lineStyle(3, 0xffffff); g.strokeCircle(20, 20, 16); poly(g, star(20, 20, 13, 5, 5), 0xffffff, 0.9); });
  make(scene, 'pt_drop', 16, 22, (g) => poly(g, [{ x: 8, y: 0 }, { x: 15, y: 13 }, { x: 8, y: 21 }, { x: 1, y: 13 }], 0xffffff, 1, 1.5));
  make(scene, 'pt_scale', 16, 14, (g) => { poly(g, [{ x: 8, y: 14 }, { x: 1, y: 6 }, { x: 4, y: 0 }, { x: 12, y: 0 }, { x: 15, y: 6 }], 0xffffff, 1, 1.5); });
  make(scene, 'beam', 64, 16, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle(0xffffff, 0.12 + i * 0.1); g.fillRect(0, i, 64, 16 - i * 2); } });
  // ── Phase 2: projectiles & allies ──
  make(scene, 'pj_bolt', 18, 44, (g) => { glow(g, 9, 22, 9, 0xff6a1a, 0.12, 6); poly(g, [{ x: 9, y: 0 }, { x: 15, y: 20 }, { x: 9, y: 44 }, { x: 3, y: 20 }], 0xff7a2a); poly(g, [{ x: 9, y: 6 }, { x: 12, y: 20 }, { x: 9, y: 34 }, { x: 6, y: 20 }], 0xfff0a0); });
  make(scene, 'pj_harpoon', 18, 60, (g) => { g.fillStyle(0x8a7a60); g.fillRect(7, 16, 4, 44); poly(g, [{ x: 9, y: 0 }, { x: 17, y: 18 }, { x: 9, y: 13 }, { x: 1, y: 18 }], 0xf3ead8, 1, 2); });
  make(scene, 'pj_blade', 16, 50, (g) => { glow(g, 8, 20, 8, 0xbfd8ff, 0.12, 6); poly(g, [{ x: 8, y: 0 }, { x: 13, y: 30 }, { x: 8, y: 36 }, { x: 3, y: 30 }], 0xdfeaff, 1, 1.5); g.fillStyle(0x8aa0d0); g.fillRect(1, 34, 14, 4); g.fillRect(6, 38, 4, 12); });
  make(scene, 'pj_egg', 30, 36, (g) => { glow(g, 15, 20, 15, 0xff5a1a, 0.06, 6); poly(g, ell(15, 20, 11, 14), 0x6a1a10, 1, 2.5); g.fillStyle(0xff7a2a); g.fillCircle(11, 15, 3); g.fillCircle(18, 23, 2.5); g.fillCircle(13, 27, 2); });
  make(scene, 'pj_void', 48, 48, (g) => { glow(g, 24, 24, 24, 0x8a5cff, 0.08, 10); g.fillStyle(0x05000a); g.fillCircle(24, 24, 13); g.lineStyle(2.5, 0xc9a2ff, 1); g.strokeCircle(24, 24, 14); g.lineStyle(1.5, 0x8a5cff, 0.8); g.beginPath(); g.arc(24, 24, 18, 0.3, 2.2); g.strokePath(); g.beginPath(); g.arc(24, 24, 18, 3.4, 5.3); g.strokePath(); });
  make(scene, 'al_cherub', 56, 50, (g) => {
    glow(g, 28, 28, 22, 0xfff0a0, 0.05, 6);
    poly(g, ell(12, 26, 11, 7, -0.5), 0xffffff, 1, 2); poly(g, ell(44, 26, 11, 7, 0.5), 0xffffff, 1, 2);
    poly(g, ell(28, 30, 12, 12), 0xffd8c0, 1, 2.5);
    g.fillStyle(0x203050); g.fillCircle(24, 29, 2); g.fillCircle(32, 29, 2);
    g.lineStyle(3, 0xffe27a, 1); g.strokeEllipse(28, 12, 18, 6);
  });
  make(scene, 'al_angel', 80, 84, (g) => {
    glow(g, 40, 44, 34, 0xfff0a0, 0.05, 8);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) poly(g, ell(40 + sx * (16 + i * 6), 38 + i * 6, 16 - i * 2, 6, sx * (0.6 + i * 0.25)), 0xffffff, 1, 2);
    poly(g, [{ x: 40, y: 30 }, { x: 54, y: 78 }, { x: 26, y: 78 }], 0xf6eed8, 1, 2.5);
    poly(g, ell(40, 26, 9, 10), 0xffe0c8, 1, 2.5);
    g.lineStyle(3, 0xffe27a, 1); g.strokeEllipse(40, 11, 22, 7);
    g.fillStyle(0xd8b060); g.fillRect(56, 18, 3, 50); poly(g, [{ x: 57.5, y: 8 }, { x: 62, y: 20 }, { x: 53, y: 20 }], 0xfff6d0);
  });

  // ── Phase 2: icons ──
  const I = (key: string, draw: (g: G) => void) => make(scene, key, 80, 80, draw);
  I('ic_shell', (g) => { poly(g, ell(40, 44, 34, 26), W, 1, 3); g.lineStyle(4, OUT, 0.6); g.lineBetween(40, 18, 40, 70); g.lineBetween(8, 40, 72, 40); });
  I('ic_gut', (g) => { poly(g, ell(40, 46, 30, 26), W, 1, 3); g.fillStyle(OUT, 0.4); g.fillCircle(40, 50, 6); poly(g, ell(40, 16, 10, 8), W, 1, 3); });
  I('ic_sanct', (g) => { poly(g, [{ x: 40, y: 6 }, { x: 62, y: 44 }, { x: 62, y: 54 }, { x: 40, y: 76 }, { x: 18, y: 54 }, { x: 18, y: 44 }], W, 1, 3); g.fillStyle(OUT, 0.5); g.fillRect(36, 34, 8, 30); g.fillRect(28, 42, 24, 8); });
  I('ic_thorn', (g) => { poly(g, ell(40, 40, 18, 18), W, 1, 3); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; poly(g, [{ x: 40 + Math.cos(a - 0.2) * 16, y: 40 + Math.sin(a - 0.2) * 16 }, { x: 40 + Math.cos(a) * 38, y: 40 + Math.sin(a) * 38 }, { x: 40 + Math.cos(a + 0.2) * 16, y: 40 + Math.sin(a + 0.2) * 16 }], W); } });
  I('ic_heart', (g) => { g.fillStyle(W); g.fillCircle(28, 30, 16); g.fillCircle(52, 30, 16); g.fillTriangle(13, 36, 67, 36, 40, 72); g.fillStyle(OUT, 0.5); g.fillRect(24, 38, 32, 6); g.fillRect(37, 26, 6, 30); });
  I('ic_predator', (g) => { poly(g, [{ x: 4, y: 40 }, { x: 40, y: 18 }, { x: 76, y: 40 }, { x: 40, y: 62 }], W, 1, 3); g.fillStyle(OUT); g.fillEllipse(40, 40, 8, 30); });
  I('ic_dread', (g) => { for (let i = 0; i < 3; i++) { g.lineStyle(5, W, 1 - i * 0.3); g.strokeCircle(40, 40, 12 + i * 12); } g.fillStyle(W); g.fillCircle(40, 40, 7); });
  I('ic_mutagen', (g) => { g.lineStyle(6, W); g.beginPath(); for (let i = 0; i <= 20; i++) { const y = 6 + i * 3.4; const x = 40 + Math.sin(i * 0.6) * 16; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); g.beginPath(); for (let i = 0; i <= 20; i++) { const y = 6 + i * 3.4; const x = 40 - Math.sin(i * 0.6) * 16; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); });
  I('ic_scales', (g) => { for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) poly(g, [{ x: 16 + c * 22 + (r % 2) * 6, y: 30 + r * 16 }, { x: 8 + c * 22 + (r % 2) * 6, y: 18 + r * 16 }, { x: 24 + c * 22 + (r % 2) * 6, y: 18 + r * 16 }], W, 1, 2); });
  I('ic_ravenous', (g) => { poly(g, crescent(10, 20, 70, 20, 30, 20), W, 1, 3); for (let i = 0; i < 5; i++) g.fillTriangle(16 + i * 11, 22, 26 + i * 11, 22, 21 + i * 11, 36); poly(g, [{ x: 40, y: 56 }, { x: 46, y: 68 }, { x: 40, y: 76 }, { x: 34, y: 68 }], W); });
  I('ic_colossus', (g) => { poly(g, ell(40, 48, 32, 28), W, 1, 3); poly(g, ell(40, 20, 16, 12), W, 1, 3); g.fillStyle(OUT, 0.4); g.fillRect(14, 46, 52, 6); });
  I('ic_venom', (g) => { poly(g, [{ x: 40, y: 4 }, { x: 62, y: 42 }, { x: 62, y: 54 }, { x: 40, y: 76 }, { x: 18, y: 54 }, { x: 18, y: 42 }], W, 1, 3); g.fillStyle(OUT, 0.45); g.fillCircle(34, 48, 6); g.fillCircle(46, 58, 4); });
  I('ic_tentacle', (g) => { g.lineStyle(9, W); g.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20; const x = 20 + t * 40 + Math.sin(t * 9) * 10; const y = 74 - t * 66; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.strokePath(); });
  I('ic_lance', (g) => { g.lineStyle(6, W); g.lineBetween(12, 68, 60, 20); poly(g, [{ x: 74, y: 6 }, { x: 64, y: 30 }, { x: 50, y: 16 }], W, 1, 3); });
  I('ic_nova', (g) => { g.lineStyle(7, W); g.strokeCircle(40, 40, 30); g.fillStyle(W); g.fillCircle(32, 36, 9); g.fillCircle(48, 36, 9); g.fillTriangle(23, 40, 57, 40, 40, 60); });
  I('ic_blades', (g) => { for (const r of [-0.5, 0, 0.5]) { const c = Math.cos(r - Math.PI / 2), s = Math.sin(r - Math.PI / 2); poly(g, [{ x: 40 + c * 36, y: 70 + s * 64 }, { x: 40 + c * 6 - s * 5, y: 70 + s * 6 + c * 5 }, { x: 40 + c * 6 + s * 5, y: 70 + s * 6 - c * 5 }], W, 1, 2); } });
  I('ic_cherub', (g) => { poly(g, ell(18, 40, 16, 9, -0.5), W, 1, 3); poly(g, ell(62, 40, 16, 9, 0.5), W, 1, 3); poly(g, ell(40, 46, 16, 16), W, 1, 3); g.lineStyle(5, W); g.strokeEllipse(40, 18, 26, 9); });
  I('ic_imp', (g) => { poly(g, crescent(26, 30, 12, 6, -6, 12), W, 1, 3); poly(g, crescent(54, 30, 68, 6, 6, 12), W, 1, 3); poly(g, ell(40, 48, 24, 22), W, 1, 3); g.fillStyle(OUT); g.fillEllipse(32, 46, 8, 6); g.fillEllipse(48, 46, 8, 6); });
  I('ic_tail', (g) => { g.lineStyle(9, W); g.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20; const a = t * 4.5; const r = 30 - t * 18; if (i) g.lineTo(40 + Math.cos(a) * r, 40 + Math.sin(a) * r); else g.moveTo(40 + Math.cos(a) * r, 40 + Math.sin(a) * r); } g.strokePath(); poly(g, [{ x: 70, y: 40 }, { x: 78, y: 24 }, { x: 60, y: 32 }], W); });
  I('ic_mine', (g) => { poly(g, ell(40, 44, 22, 28), W, 1, 3); g.fillStyle(OUT, 0.45); g.fillCircle(34, 36, 5); g.fillCircle(46, 50, 4); g.fillCircle(36, 58, 3); });
  I('ic_pulse', (g) => { g.fillStyle(W); g.fillCircle(40, 40, 10); for (let i = 1; i <= 2; i++) { g.lineStyle(6, W, 1 - i * 0.3); g.strokeCircle(40, 40, 10 + i * 13); } });
  I('ic_blink', (g) => { g.lineStyle(5, W, 0.5); g.strokeCircle(22, 50, 12); g.fillStyle(W); g.fillCircle(56, 28, 14); for (let i = 0; i < 3; i++) g.fillCircle(30 + i * 8, 44 - i * 6, 2.5); });
  I('ic_shadow', (g) => { poly(g, ell(40, 44, 22, 28), W, 0.35, 0); poly(g, ell(48, 38, 18, 24), W, 1, 3); g.fillStyle(OUT); g.fillEllipse(44, 34, 5, 7); g.fillEllipse(54, 34, 5, 7); });
  I('ic_burrow', (g) => { g.fillStyle(W); g.fillRect(6, 52, 68, 6); poly(g, crescent(30, 52, 42, 14, -10, 14), W, 1, 3); for (let i = 0; i < 4; i++) g.fillCircle(16 + i * 16, 66 + (i % 2) * 4, 4); });
  I('ic_hoof', (g) => { poly(g, [{ x: 20, y: 14 }, { x: 60, y: 14 }, { x: 66, y: 66 }, { x: 14, y: 66 }], W, 1, 3); g.fillStyle(OUT); g.fillRect(37, 40, 6, 28); });
  I('ic_zephyr', (g) => { poly(g, ell(30, 56, 16, 10), W, 1, 3); for (let i = 0; i < 3; i++) poly(g, ell(52 + i * 5, 34 - i * 8, 18 - i * 3, 5, -0.6), W, 1, 2); });
  I('ic_legion', (g) => { for (const x of [18, 40, 62]) { poly(g, [{ x, y: 30 }, { x: x + 10, y: 70 }, { x: x - 10, y: 70 }], W, 1, 2); g.fillStyle(W); g.fillCircle(x, 24, 7); } g.lineStyle(4, W); g.strokeEllipse(40, 10, 20, 6); });
  I('ic_horde', (g) => { poly(g, star(40, 42, 34, 14, 5, Math.PI / 2), W, 1, 3); g.lineStyle(4, W); g.strokeCircle(40, 42, 36); });
  I('ic_inferno', (g) => { poly(g, [{ x: 40, y: 2 }, { x: 50, y: 24 }, { x: 66, y: 14 }, { x: 64, y: 50 }, { x: 40, y: 78 }, { x: 16, y: 50 }, { x: 14, y: 14 }, { x: 30, y: 24 }], W, 1, 3); g.fillStyle(OUT, 0.35); g.fillEllipse(40, 54, 18, 22); });
  I('ic_ascend', (g) => { g.lineStyle(5, W); g.strokeEllipse(40, 14, 40, 12); poly(g, [{ x: 40, y: 26 }, { x: 60, y: 54 }, { x: 46, y: 50 }, { x: 46, y: 76 }, { x: 34, y: 76 }, { x: 34, y: 50 }, { x: 20, y: 54 }], W, 1, 3); });
  I('ic_void', (g) => { g.lineStyle(5, W); g.strokeCircle(40, 40, 30); g.fillStyle(W); g.fillCircle(40, 40, 16); g.fillStyle(OUT); g.fillCircle(40, 40, 8); });
  I('ic_star', (g) => { poly(g, star(40, 34, 30, 10, 4), W, 1, 3); g.lineStyle(5, W); g.beginPath(); g.moveTo(26, 76); g.lineTo(32, 58); g.lineTo(40, 66); g.lineTo(48, 58); g.lineTo(54, 76); g.strokePath(); });
  I('ic_paradox', (g) => { g.fillStyle(W); g.fillCircle(28, 30, 16); g.fillCircle(52, 30, 16); g.fillTriangle(13, 36, 67, 36, 40, 72); g.fillStyle(OUT, 0.55); g.fillRect(40, 10, 30, 64); });
  I('ic_hunger', (g) => { g.lineStyle(6, W); g.strokeCircle(40, 40, 32); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; poly(g, [{ x: 40 + Math.cos(a - 0.2) * 30, y: 40 + Math.sin(a - 0.2) * 30 }, { x: 40 + Math.cos(a) * 14, y: 40 + Math.sin(a) * 14 }, { x: 40 + Math.cos(a + 0.2) * 30, y: 40 + Math.sin(a + 0.2) * 30 }], W); } });
  I('ic_eclipse', (g) => { g.fillStyle(W); g.fillCircle(40, 40, 30); g.fillStyle(OUT); g.fillCircle(50, 34, 26); g.lineStyle(3, W); g.strokeCircle(40, 40, 30); });
  I('ic_blacksun', (g) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; poly(g, [{ x: 40 + Math.cos(a - 0.15) * 24, y: 40 + Math.sin(a - 0.15) * 24 }, { x: 40 + Math.cos(a) * 38, y: 40 + Math.sin(a) * 38 }, { x: 40 + Math.cos(a + 0.15) * 24, y: 40 + Math.sin(a + 0.15) * 24 }], W); } g.fillStyle(OUT); g.fillCircle(40, 40, 20); g.lineStyle(4, W); g.strokeCircle(40, 40, 22); });
  I('ic_celestial', (g) => { for (let i = 0; i < 4; i++) poly(g, ell(48 - i * 8, 28 + i * 12, 30 - i * 3, 8, -0.5), W, 1, 3); poly(g, star(16, 16, 12, 5, 4), W); });
  I('ic_dragon', (g) => { poly(g, [{ x: 8, y: 30 }, { x: 54, y: 18 }, { x: 74, y: 30 }, { x: 54, y: 44 }, { x: 30, y: 48 }], W, 1, 3); poly(g, crescent(40, 20, 30, 2, -6, 10), W, 1, 2); poly(g, [{ x: 70, y: 36 }, { x: 78, y: 60 }, { x: 60, y: 76 }, { x: 64, y: 50 }], W, 0.6); });
  I('ic_vamp', (g) => { poly(g, [{ x: 4, y: 30 }, { x: 24, y: 20 }, { x: 40, y: 34 }, { x: 56, y: 20 }, { x: 76, y: 30 }, { x: 60, y: 46 }, { x: 40, y: 40 }, { x: 20, y: 46 }], W, 1, 3); g.fillTriangle(32, 44, 38, 44, 35, 66); g.fillTriangle(42, 44, 48, 44, 45, 66); });
  I('ic_divine', (g) => { g.lineStyle(5, W); g.strokeEllipse(40, 14, 40, 10); g.strokeEllipse(40, 26, 30, 8); g.fillStyle(W); g.fillRect(34, 38, 12, 38); g.fillRect(22, 50, 36, 12); });
  I('ic_toxic', (g) => { g.lineStyle(8, W); g.beginPath(); for (let i = 0; i <= 20; i++) { const t = i / 20; if (i) g.lineTo(14 + t * 30 + Math.sin(t * 8) * 8, 74 - t * 60); else g.moveTo(14, 74); } g.strokePath(); poly(g, [{ x: 60, y: 22 }, { x: 72, y: 44 }, { x: 60, y: 56 }, { x: 48, y: 44 }], W, 1, 3); });
  I('ic_dive', (g) => { poly(g, ell(30, 28, 26, 8, -0.6), W, 1, 3); poly(g, [{ x: 50, y: 40 }, { x: 70, y: 62 }, { x: 54, y: 78 }, { x: 38, y: 62 }], W, 1, 3); });
  I('ic_fortress', (g) => { poly(g, [{ x: 10, y: 74 }, { x: 10, y: 30 }, { x: 22, y: 8 }, { x: 34, y: 30 }, { x: 40, y: 12 }, { x: 46, y: 30 }, { x: 58, y: 8 }, { x: 70, y: 30 }, { x: 70, y: 74 }], W, 1, 3); });
  I('ic_storm', (g) => { poly(g, [{ x: 8, y: 40 }, { x: 24, y: 22 }, { x: 56, y: 22 }, { x: 72, y: 40 }, { x: 56, y: 58 }, { x: 24, y: 58 }], W, 1, 3); poly(g, [{ x: 44, y: 24 }, { x: 32, y: 42 }, { x: 42, y: 42 }, { x: 34, y: 58 }, { x: 52, y: 36 }, { x: 42, y: 36 }], OUT, 0.7); });
  I('ic_choir', (g) => { g.lineStyle(3, W, 0.6); g.strokeCircle(40, 40, 28); g.fillStyle(W); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; g.fillCircle(40 + Math.cos(a) * 28, 40 + Math.sin(a) * 28, 9); } g.fillCircle(34, 38, 7); g.fillCircle(46, 38, 7); g.fillTriangle(27, 41, 53, 41, 40, 56); });
  I('ic_horizon', (g) => { g.lineStyle(5, W); g.strokeEllipse(40, 40, 72, 26); g.fillStyle(W); g.fillCircle(40, 40, 18); g.fillStyle(OUT); g.fillCircle(40, 40, 12); });
  I('ic_reroll', (g) => { g.lineStyle(7, W); g.beginPath(); g.arc(40, 40, 26, -2.6, 1.8); g.strokePath(); poly(g, [{ x: 8, y: 22 }, { x: 28, y: 18 }, { x: 16, y: 38 }], W); });


  // ═════ Biome grounds (art pass) ═════
  // Heaven: stained glass & illuminated manuscript. Hell: woodcut over embers. All mid-value and low-contrast
  // so outlined creatures stay readable on top. Every pattern is built to tile seamlessly (edge points fixed).
  const T = 256;
  /** jittered grid whose border points stay on the tile edge, so the pattern tiles */
  const cells = (rnd: Phaser.Math.RandomDataGenerator, n: number, jitter: number) => {
    const step = T / n;
    const pt: P[][] = [];
    for (let j = 0; j <= n; j++) {
      pt.push([]);
      for (let i = 0; i <= n; i++) {
        const edge = i === 0 || j === 0 || i === n || j === n;
        pt[j].push({ x: i * step + (edge ? 0 : rnd.realInRange(-jitter, jitter)), y: j * step + (edge ? 0 : rnd.realInRange(-jitter, jitter)) });
      }
    }
    const quads: P[][] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) quads.push([pt[j][i], pt[j][i + 1], pt[j + 1][i + 1], pt[j + 1][i]]);
    return quads;
  };
  const shrink = (q: P[], k: number) => { const cx = q.reduce((a, p) => a + p.x, 0) / q.length, cy = q.reduce((a, p) => a + p.y, 0) / q.length; return q.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k })); };
  const hatch = (g: G, rnd: Phaser.Math.RandomDataGenerator, clusters: number, color: number, alpha: number) => {
    g.lineStyle(1.5, color, alpha);
    for (let c = 0; c < clusters; c++) {
      const x = rnd.between(8, T - 24), y = rnd.between(8, T - 24), len = rnd.between(6, 12);
      for (let k = 0; k < 5; k++) g.lineBetween(x + k * 3, y + len, x + k * 3 + len * 0.6, y);
    }
  };
  const crack = (g: G, rnd: Phaser.Math.RandomDataGenerator, n: number, color: number, alpha: number, width: number) => {
    for (let i = 0; i < n; i++) {
      let x = rnd.between(20, T - 20), y = rnd.between(20, T - 20);
      g.lineStyle(width, color, alpha); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { x = Phaser.Math.Clamp(x + rnd.between(-22, 22), 4, T - 4); y = Phaser.Math.Clamp(y + rnd.between(-22, 22), 4, T - 4); g.lineTo(x, y); }
      g.strokePath();
    }
  };
  const tile = (key: string, base: number, draw: (g: G, rnd: Phaser.Math.RandomDataGenerator) => void) =>
    make(scene, key, T, T, (g) => { const rnd = new Phaser.Math.RandomDataGenerator([key + 'v2']); g.fillStyle(base); g.fillRect(0, 0, T, T); draw(g, rnd); });

  // ── HEAVEN ──
  tile('gr_gardens', 0x9aab90, (g, r) => {
    // a meadow seen through leaded glass: soft panes, thin lead lines, scattered blossoms
    const panes = cells(r, 4, 14);
    for (const q of panes) { g.fillStyle(r.pick([0xa6b69a, 0x93a68c, 0xaebc9e, 0x9eb2a6]), 0.55); g.fillPoints(shrink(q, 0.96) as Phaser.Types.Math.Vector2Like[], true); }
    g.lineStyle(2, 0x6f8066, 0.22);
    for (const q of panes) g.strokePoints(q as Phaser.Types.Math.Vector2Like[], true);
    for (let i = 0; i < 40; i++) { g.fillStyle(r.pick([0xbac8a6, 0x86987e]), 0.7); g.fillRect(r.between(0, T), r.between(0, T), 2, r.between(4, 7)); }
    for (let i = 0; i < 10; i++) { g.fillStyle(r.pick([0xfff0c0, 0xdcecff, 0xffffff]), 0.8); g.fillCircle(r.between(6, T - 6), r.between(6, T - 6), 1.8); }
  });
  tile('gr_sanctuary', 0xbcab84, (g, r) => {
    // gold-inlaid marble: veined tiles, inlay rings, a small cross-star where tiles meet
    for (let x = 0; x < T; x += 64) for (let y = 0; y < T; y += 64) { g.fillStyle(r.pick([0xc4b48c, 0xb6a47c, 0xc8b892]), 0.5); g.fillRect(x + 2, y + 2, 60, 60); }
    g.lineStyle(1.5, 0x98886a, 0.35);
    for (let i = 0; i < 8; i++) { const x = r.between(10, T - 30), y = r.between(10, T - 30); g.lineBetween(x, y, x + r.between(10, 26), y + r.between(-8, 8)); }
    g.lineStyle(2, 0x7e6e50, 0.3); for (let x = 0; x <= T; x += 64) { g.lineBetween(x, 0, x, T); g.lineBetween(0, x, T, x); }
    for (let x = 0; x <= T; x += 64) for (let y = 0; y <= T; y += 64) poly(g, star(x, y, 7, 2.5, 4), 0xffd86a, 0.45);
    g.lineStyle(2, 0xffe27a, 0.28); for (let x = 32; x < T; x += 64) for (let y = 32; y < T; y += 64) g.strokeCircle(x, y, 12);
  });
  tile('gr_clouds', 0xa9bcd6, (g, r) => {
    // the tops of clouds: soft billows with pale-blue shadow and warm light on top
    for (let i = 0; i < 16; i++) { const x = r.between(20, T - 20), y = r.between(20, T - 20), rr = r.between(16, 34); g.fillStyle(0x8ea3c2, 0.25); g.fillCircle(x + 4, y + 5, rr); g.fillStyle(0xc4d4ea, 0.45); g.fillCircle(x, y, rr); g.fillStyle(0xe6eef8, 0.25); g.fillCircle(x - rr * 0.3, y - rr * 0.35, rr * 0.5); }
    for (let i = 0; i < 6; i++) { g.fillStyle(0xfff0c0, 0.6); g.fillCircle(r.between(6, T - 6), r.between(6, T - 6), 1.6); }
  });
  tile('gr_crystal', 0x56679a, (g, r) => {
    // a cathedral floor of crystal: faceted panes, dark leading, cold highlights on one edge
    const facets = cells(r, 5, 12);
    for (const q of facets) {
      g.fillStyle(r.pick([0x6276aa, 0x4c5c90, 0x6668a6, 0x5a78ae]), 0.6); g.fillPoints(shrink(q, 0.94) as Phaser.Types.Math.Vector2Like[], true);
      g.lineStyle(1.5, 0xcfe0ff, 0.16); g.lineBetween(q[0].x + 3, q[0].y + 3, q[1].x - 3, q[1].y + 3);
    }
    g.lineStyle(2.5, 0x34406a, 0.35);
    for (const q of facets) g.strokePoints(q as Phaser.Types.Math.Vector2Like[], true);
  });

  // ── HELL ──
  tile('gr_ashen', 0x2a2224, (g, r) => {
    // charcoal ground carved like a woodcut, faint embers glowing in the cracks
    for (let i = 0; i < 10; i++) { g.fillStyle(r.pick([0x332a2c, 0x241c1e]), 0.6); g.fillEllipse(r.between(0, T), r.between(0, T), r.between(60, 120), r.between(30, 60)); }
    hatch(g, r, 16, 0x3e3436, 0.55);
    crack(g, r, 5, 0x1a1214, 0.8, 3);
    crack(g, r, 3, 0xb4461c, 0.4, 1.5);
    for (let i = 0; i < 26; i++) { g.fillStyle(r.pick([0x5a5052, 0x1a1214]), 0.8); g.fillCircle(r.between(0, T), r.between(0, T), 1.2); }
    for (let i = 0; i < 5; i++) { g.fillStyle(0xff7a2a, 0.55); g.fillCircle(r.between(4, T - 4), r.between(4, T - 4), 1.4); }
  });
  tile('gr_forest', 0x291513, (g, r) => {
    // a forest floor of roots, carved in dark relief
    g.lineStyle(4, 0x3e1c14, 0.6);
    for (let i = 0; i < 7; i++) {
      let x = r.between(0, T), y = r.between(0, T); g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += r.between(-26, 26); y += r.between(8, 26); g.lineTo(x, y); }
      g.strokePath();
    }
    hatch(g, r, 12, 0x3a1a14, 0.5);
    for (let i = 0; i < 16; i++) { g.fillStyle(0x4a2216, 0.5); g.fillEllipse(r.between(0, T), r.between(0, T), 9, 4); }
    for (let i = 0; i < 6; i++) { g.fillStyle(0xff5a1a, 0.55); g.fillCircle(r.between(4, T - 4), r.between(4, T - 4), 1.3); }
  });
  tile('gr_marsh', 0x380c14, (g, r) => {
    // a still, oxblood mire: ripple rings, dark eddies, a few bubbles
    for (let i = 0; i < 9; i++) { g.fillStyle(r.pick([0x420f18, 0x2c0810]), 0.55); g.fillEllipse(r.between(0, T), r.between(0, T), r.between(50, 110), r.between(24, 50)); }
    for (let i = 0; i < 6; i++) { const x = r.between(30, T - 30), y = r.between(30, T - 30); for (let k = 1; k <= 3; k++) { g.lineStyle(1.5, 0x6a1a26, 0.35 - k * 0.08); g.strokeEllipse(x, y, k * 16, k * 7); } }
    hatch(g, r, 8, 0x22060c, 0.5);
    for (let i = 0; i < 10; i++) { g.fillStyle(0x8a2a3a, 0.6); g.fillCircle(r.between(4, T - 4), r.between(4, T - 4), r.between(1, 2)); }
  });
  tile('gr_volcanic', 0x161010, (g, r) => {
    // cooled basalt: dark polygonal columns with lava glowing in some seams
    const qs = cells(r, 5, 13);
    for (const q of qs) { g.fillStyle(r.pick([0x221a18, 0x1c1514, 0x281e1a]), 1); g.fillPoints(shrink(q, 0.9) as Phaser.Types.Math.Vector2Like[], true); }
    for (const q of qs) {
      if (r.frac() < 0.35) { g.lineStyle(2.5, 0xff5a1a, 0.5); g.lineBetween(q[0].x, q[0].y, q[1].x, q[1].y); g.lineStyle(6, 0xff3a0a, 0.12); g.lineBetween(q[0].x, q[0].y, q[1].x, q[1].y); }
    }
    for (let i = 0; i < 8; i++) { g.fillStyle(0xffa040, 0.55); g.fillCircle(r.between(4, T - 4), r.between(4, T - 4), 1.3); }
  });

  // ── THE RIFT (Abyss) ──
  tile('gr_rift', 0x150c2a, (g, r) => {
    for (let i = 0; i < 8; i++) { g.fillStyle(r.pick([0x2a1650, 0x1a2a5a, 0x3a1a5a]), 0.35); const x = r.between(0, T), y = r.between(0, T), w = r.between(70, 140), h = r.between(30, 60); for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) g.fillEllipse(x + dx, y + dy, w, h); }
    for (let i = 0; i < 70; i++) { g.fillStyle(r.pick([0xffffff, 0xd8c0ff, 0xa8d0ff]), r.realInRange(0.3, 0.9)); g.fillCircle(r.between(0, T), r.between(0, T), r.frac() < 0.85 ? 0.9 : 1.8); }
    for (let i = 0; i < 4; i++) poly(g, star(r.between(10, T - 10), r.between(10, T - 10), 4, 1, 4), 0xffffff, 0.8);
  });
  make(scene, 'pool', 128, 96, (g) => { g.fillStyle(0xffffff, 0.35); g.fillEllipse(64, 48, 124, 92); g.fillStyle(0xffffff, 0.75); g.fillEllipse(64, 48, 108, 78); g.fillStyle(0xffffff, 1); g.fillEllipse(62, 46, 90, 62); });

  // ═════ Phase 3: props ═════
  make(scene, 'pr_column', 44, 110, (g) => { g.fillStyle(0x000000, 0.25); g.fillEllipse(22, 104, 42, 10); g.fillStyle(0xd8c89a); g.fillRect(4, 94, 36, 10); g.fillRect(6, 8, 32, 8); poly(g, [{ x: 10, y: 16 }, { x: 34, y: 16 }, { x: 32, y: 94 }, { x: 12, y: 94 }], 0xf2e8cc, 1, 3); g.fillStyle(0xd8c89a); for (let i = 0; i < 3; i++) g.fillRect(15 + i * 6, 20, 2, 72); g.fillStyle(0xffe27a); g.fillRect(6, 8, 32, 3); });
  make(scene, 'pr_brazier', 40, 60, (g) => { glow(g, 20, 14, 18, 0xffd86a, 0.08, 6); g.fillStyle(0x8a6a2a); g.fillRect(17, 24, 6, 32); poly(g, [{ x: 4, y: 16 }, { x: 36, y: 16 }, { x: 28, y: 28 }, { x: 12, y: 28 }], 0xd8b060, 1, 2); poly(g, [{ x: 20, y: 0 }, { x: 28, y: 14 }, { x: 12, y: 14 }], 0xfff0a0); });
  make(scene, 'pr_harp', 50, 70, (g) => { g.lineStyle(5, 0xffe27a); g.beginPath(); g.arc(30, 40, 26, Math.PI * 0.8, Math.PI * 1.7); g.strokePath(); g.lineBetween(10, 62, 44, 10); g.lineStyle(1.5, 0xfff6e0, 0.8); for (let i = 0; i < 5; i++) g.lineBetween(14 + i * 6, 56 - i * 8, 14 + i * 6, 24 + i * 2); });
  make(scene, 'pr_crystal', 60, 90, (g) => { g.fillStyle(0x000000, 0.25); g.fillEllipse(30, 84, 50, 10); poly(g, [{ x: 30, y: 2 }, { x: 44, y: 30 }, { x: 40, y: 84 }, { x: 20, y: 84 }, { x: 16, y: 30 }], 0x9ab8ff, 0.95, 3); poly(g, [{ x: 30, y: 2 }, { x: 44, y: 30 }, { x: 30, y: 40 }], 0xe0ecff, 0.9); poly(g, [{ x: 14, y: 50 }, { x: 22, y: 60 }, { x: 18, y: 84 }, { x: 6, y: 84 }], 0xc8a0ff, 0.9, 2); poly(g, [{ x: 48, y: 46 }, { x: 56, y: 84 }, { x: 40, y: 84 }], 0xbfe8ff, 0.9, 2); });
  make(scene, 'pr_deadtree', 80, 120, (g) => {
    g.fillStyle(0x000000, 0.3); g.fillEllipse(40, 114, 50, 12);
    poly(g, [{ x: 34, y: 116 }, { x: 36, y: 60 }, { x: 18, y: 30 }, { x: 24, y: 28 }, { x: 40, y: 52 }, { x: 46, y: 18 }, { x: 52, y: 20 }, { x: 48, y: 56 }, { x: 64, y: 40 }, { x: 68, y: 44 }, { x: 48, y: 70 }, { x: 46, y: 116 }], 0x2a1410, 1, 3);
    for (let i = 0; i < 6; i++) { g.fillStyle(0xff5a1a, 0.9); g.fillCircle(18 + i * 9, 26 + (i % 3) * 14, 2.5); }
  });
  make(scene, 'pr_reeds', 50, 60, (g) => { for (let i = 0; i < 7; i++) { poly(g, crescent(10 + i * 5, 60, 6 + i * 6, 4 + (i % 2) * 10, 3, 5), 0x5a1018, 1, 1.5); } for (let i = 0; i < 3; i++) poly(g, ell(12 + i * 12, 10 + i * 4, 3, 7), 0x8a2a1a, 1, 1.5); });
  make(scene, 'pr_obsidian', 70, 80, (g) => { g.fillStyle(0x000000, 0.3); g.fillEllipse(35, 74, 60, 12); poly(g, [{ x: 10, y: 74 }, { x: 18, y: 20 }, { x: 34, y: 4 }, { x: 52, y: 24 }, { x: 60, y: 74 }], 0x140a10, 1, 3); poly(g, [{ x: 34, y: 4 }, { x: 52, y: 24 }, { x: 36, y: 34 }], 0x4a3a5a); g.lineStyle(2, 0xff5a1a, 0.8); g.lineBetween(24, 70, 30, 40); });

  // ═════ Art-pass props ═════
  // Heaven (stained glass / manuscript): ivory and gold with pale-blue shadows
  make(scene, 'pr_halo_stone', 50, 96, (g) => {
    g.fillStyle(0x6a7aa0, 0.35); g.fillEllipse(25, 90, 44, 10);
    poly(g, [{ x: 12, y: 88 }, { x: 10, y: 40 }, { x: 18, y: 26 }, { x: 32, y: 26 }, { x: 40, y: 40 }, { x: 38, y: 88 }], 0xf2ead2, 1, 3);
    g.fillStyle(0xc8d6ec, 0.6); g.fillRect(30, 40, 6, 46);
    g.lineStyle(2, 0xd8b060, 0.8); g.lineBetween(16, 50, 34, 50); g.lineBetween(16, 70, 34, 70);
    glow(g, 25, 12, 12, 0xfff0a0, 0.1, 6);
    g.lineStyle(3.5, 0xffd86a, 1); g.strokeEllipse(25, 12, 26, 8);
  });
  make(scene, 'pr_lantern', 34, 90, (g) => {
    g.fillStyle(0x6a7aa0, 0.3); g.fillEllipse(17, 86, 26, 7);
    g.fillStyle(0xb08a40); g.fillRect(15, 30, 4, 56);
    glow(g, 17, 18, 16, 0xfff0a0, 0.12, 6);
    poly(g, [{ x: 8, y: 10 }, { x: 26, y: 10 }, { x: 24, y: 30 }, { x: 10, y: 30 }], 0xfff6d8, 1, 2.5);
    poly(g, [{ x: 6, y: 10 }, { x: 17, y: 2 }, { x: 28, y: 10 }], 0xd8b060, 1, 2);
    g.fillStyle(0xffe27a); g.fillCircle(17, 20, 4);
  });
  make(scene, 'pr_glass', 60, 70, (g) => {
    g.fillStyle(0x6a7aa0, 0.3); g.fillEllipse(30, 64, 50, 10);
    const panes: [P[], number][] = [
      [[{ x: 14, y: 62 }, { x: 20, y: 16 }, { x: 30, y: 62 }], 0x9fd0ff],
      [[{ x: 26, y: 62 }, { x: 34, y: 6 }, { x: 44, y: 62 }], 0xffe27a],
      [[{ x: 40, y: 62 }, { x: 48, y: 28 }, { x: 54, y: 62 }], 0xd8a0ff],
    ];
    for (const [pts, col] of panes) poly(g, pts, col, 0.75, 2.5, 0x3a3020);
    g.lineStyle(1.5, 0x3a3020, 0.6); g.lineBetween(22, 40, 26, 44); g.lineBetween(36, 30, 40, 36);
  });
  make(scene, 'pr_lily', 40, 36, (g) => {
    for (const [x, y, s] of [[12, 22, 1], [26, 18, 1.2], [20, 28, 0.9]]) {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; poly(g, ell(x + Math.cos(a) * 4 * s, y + Math.sin(a) * 4 * s, 4.5 * s, 2.2 * s, a), 0xffffff, 1, 1.2); }
      g.fillStyle(0xffd86a); g.fillCircle(x, y, 1.8 * s);
    }
  });
  // Hell (woodcut over embers): near-black, jagged, light only from cracks
  make(scene, 'pr_spire', 64, 110, (g) => {
    g.fillStyle(0x000000, 0.35); g.fillEllipse(32, 104, 56, 12);
    poly(g, [{ x: 8, y: 104 }, { x: 18, y: 40 }, { x: 24, y: 70 }, { x: 32, y: 4 }, { x: 40, y: 60 }, { x: 46, y: 30 }, { x: 56, y: 104 }], 0x120a0c, 1, 3);
    g.lineStyle(1.5, 0x3a2a30, 0.9); for (let i = 0; i < 6; i++) g.lineBetween(22 + i * 4, 96, 28 + i * 3, 60 - i * 4);
    g.lineStyle(2, 0xff5a1a, 0.85); g.lineBetween(31, 20, 29, 60); g.lineBetween(29, 60, 34, 96);
  });
  make(scene, 'pr_ember_rock', 76, 56, (g) => {
    g.fillStyle(0x000000, 0.35); g.fillEllipse(38, 50, 70, 12);
    poly(g, [{ x: 6, y: 48 }, { x: 12, y: 22 }, { x: 30, y: 8 }, { x: 52, y: 12 }, { x: 70, y: 36 }, { x: 62, y: 50 }, { x: 14, y: 52 }], 0x1c1416, 1, 3);
    g.lineStyle(1.5, 0x3a2e30, 0.9); for (let i = 0; i < 5; i++) g.lineBetween(18 + i * 8, 44, 24 + i * 8, 24);
    g.lineStyle(2.5, 0xff6a1a, 0.9); g.beginPath(); g.moveTo(22, 46); g.lineTo(32, 30); g.lineTo(44, 34); g.lineTo(54, 18); g.strokePath();
    g.lineStyle(6, 0xff3a0a, 0.18); g.beginPath(); g.moveTo(22, 46); g.lineTo(32, 30); g.lineTo(44, 34); g.lineTo(54, 18); g.strokePath();
  });
  make(scene, 'pr_thornbush', 70, 54, (g) => {
    g.fillStyle(0x000000, 0.3); g.fillEllipse(35, 50, 60, 10);
    g.lineStyle(3.5, 0x1a0c0a, 1);
    for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(35, 48); g.lineTo(35 + Math.cos(a) * 20, 48 + Math.sin(a) * 18); g.lineTo(35 + Math.cos(a) * 32, 48 + Math.sin(a) * 30); g.strokePath(); }
    for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI; const x = 35 + Math.cos(a) * 26, y = 48 + Math.sin(a) * 24; poly(g, [{ x: x - 3, y }, { x: x + Math.cos(a) * 7, y: y + Math.sin(a) * 7 }, { x: x + 3, y }], 0x2a1410); }
    for (let i = 0; i < 4; i++) { g.fillStyle(0xc8323c, 0.9); g.fillCircle(20 + i * 10, 26 + (i % 2) * 8, 2.5); }
  });
  // Abyss: floating violet shard
  make(scene, 'pr_void_shard', 40, 70, (g) => {
    glow(g, 20, 30, 20, 0x8a5cff, 0.08, 8);
    poly(g, [{ x: 20, y: 4 }, { x: 32, y: 30 }, { x: 20, y: 60 }, { x: 8, y: 30 }], 0x3a1a6a, 1, 2.5, 0x0a0418);
    poly(g, [{ x: 20, y: 4 }, { x: 32, y: 30 }, { x: 20, y: 28 }], 0x9a6aff, 0.9);
    g.fillStyle(0xffffff, 0.9); g.fillCircle(17, 22, 1.5);
  });

  // ═════ Phase 3: creatures ═════
  make(scene, 'en_warden', 80, 74, (g) => {
    glow(g, 40, 40, 30, 0xfff0a0, 0.05, 8);
    poly(g, ell(16, 34, 15, 8, -0.5), 0xffffff, 1, 2.5); poly(g, ell(64, 34, 15, 8, 0.5), 0xffffff, 1, 2.5);
    poly(g, ell(40, 42, 16, 18), 0xf4e6c8, 1, 3); g.fillStyle(0xd8b060); g.fillRect(32, 46, 16, 6);
    poly(g, ell(40, 22, 10, 10), 0xffd8c0, 1, 2.5); g.fillStyle(0x203050); g.fillCircle(36, 22, 2); g.fillCircle(44, 22, 2);
    g.lineStyle(3, 0xffe27a); g.strokeEllipse(40, 8, 20, 6);
    g.lineStyle(4, 0x7aff9a, 0.8); g.lineBetween(40, 54, 40, 70); g.lineBetween(32, 62, 48, 62);
  });
  make(scene, 'en_seraph', 90, 70, (g) => {
    glow(g, 45, 36, 30, 0xbfe8ff, 0.06, 8);
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) poly(g, ell(45 + sx * (16 + i * 8), 26 + i * 8, 18 - i * 3, 5, sx * (0.4 + i * 0.3)), i === 1 ? 0xdff4ff : 0xffffff, 1, 2);
    poly(g, ell(45, 38, 9, 12), 0xeaf4ff, 1, 2.5); g.fillStyle(0x3a6aff); g.fillCircle(45, 36, 4);
    g.lineStyle(2, 0xfff0a0); g.lineBetween(38, 50, 52, 50);
  });
  make(scene, 'en_golem', 130, 120, (g) => {
    g.fillStyle(0x000000, 0.25); g.fillEllipse(65, 112, 100, 14);
    poly(g, [{ x: 20, y: 100 }, { x: 14, y: 50 }, { x: 34, y: 20 }, { x: 66, y: 8 }, { x: 98, y: 22 }, { x: 116, y: 52 }, { x: 110, y: 100 }], 0x8aa0d8, 1, 4);
    poly(g, [{ x: 34, y: 20 }, { x: 66, y: 8 }, { x: 98, y: 22 }, { x: 66, y: 44 }], 0xc8d8ff); poly(g, [{ x: 14, y: 50 }, { x: 34, y: 20 }, { x: 40, y: 70 }], 0x6a80c0);
    poly(g, star(44, 36, 12, 5, 4), 0xe0ecff); g.fillStyle(0x203070); g.fillRect(48, 56, 34, 8); g.fillStyle(0x9fe0ff); g.fillRect(52, 58, 8, 4); g.fillRect(70, 58, 8, 4);
  });
  make(scene, 'en_prism', 60, 66, (g) => { glow(g, 30, 32, 28, 0xc8a0ff, 0.07, 8); poly(g, [{ x: 30, y: 4 }, { x: 52, y: 32 }, { x: 30, y: 62 }, { x: 8, y: 32 }], 0xbfe0ff, 0.95, 3); poly(g, [{ x: 30, y: 4 }, { x: 52, y: 32 }, { x: 30, y: 32 }], 0xffffff, 0.8); g.fillStyle(0x6a3aff); g.fillCircle(30, 34, 6); });
  make(scene, 'en_stalker', 100, 80, (g) => {
    g.fillStyle(OUT); [24, 40, 64, 80].forEach((x) => g.fillRoundedRect(x - 4, 52, 8, 24, 4));
    poly(g, ell(52, 44, 38, 20), 0x3a1a14, 1, 4);
    for (let i = 0; i < 9; i++) poly(g, [{ x: 22 + i * 8, y: 30 }, { x: 26 + i * 8, y: 12 + (i % 2) * 6 }, { x: 30 + i * 8, y: 30 }], 0x5a2a1a, 1, 2);
    g.fillStyle(0x7aff3a); g.fillCircle(80, 40, 3.5); g.fillCircle(88, 42, 3);
  });
  make(scene, 'en_crow', 70, 54, (g) => {
    poly(g, ell(20, 24, 18, 8, -0.4), 0x1a1214, 1, 2.5); poly(g, ell(50, 24, 18, 8, 0.4), 0x1a1214, 1, 2.5);
    poly(g, ell(35, 30, 13, 11), 0xe8dcc8, 1, 3); g.fillStyle(0x1a1214); g.fillCircle(31, 26, 4); g.fillCircle(40, 26, 4);
    g.fillStyle(0xff3a1a); g.fillCircle(31, 26, 1.5); g.fillCircle(40, 26, 1.5); poly(g, [{ x: 32, y: 34 }, { x: 40, y: 34 }, { x: 36, y: 46 }], 0x8a7a60, 1, 1.5);
  });
  make(scene, 'en_leech', 54, 40, (g) => { const segs = [[12, 22, 9], [24, 20, 11], [38, 20, 10]]; for (const [x, y, r] of segs) poly(g, ell(x, y, r, r * 0.85), 0x7a0a1a, 1, 2.5); g.fillStyle(0xff4a5a); g.fillCircle(45, 18, 5); g.fillStyle(0x1a0004); g.fillCircle(47, 18, 2.5); for (let i = 0; i < 3; i++) { g.fillStyle(0xff8a9a, 0.6); g.fillEllipse(14 + i * 12, 16, 6, 3); } });
  make(scene, 'en_bog', 120, 110, (g) => {
    g.fillStyle(0x000000, 0.3); g.fillEllipse(60, 100, 100, 18);
    poly(g, [{ x: 12, y: 100 }, { x: 18, y: 50 }, { x: 40, y: 18 }, { x: 80, y: 16 }, { x: 102, y: 48 }, { x: 108, y: 100 }], 0x4a1018, 1, 4);
    for (let i = 0; i < 6; i++) poly(g, [{ x: 18 + i * 16, y: 100 }, { x: 24 + i * 16, y: 112 }, { x: 30 + i * 16, y: 100 }], 0x3a0810, 1, 2);
    g.fillStyle(0xffe070); g.fillCircle(46, 44, 6); g.fillCircle(74, 44, 6); g.fillStyle(0x1a0000); g.fillCircle(46, 44, 2.5); g.fillCircle(74, 44, 2.5);
    g.fillStyle(0x1a0004); g.fillEllipse(60, 70, 40, 14); g.fillStyle(0x8aff5a, 0.5); g.fillCircle(30, 60, 5); g.fillCircle(88, 76, 4);
  });
  make(scene, 'en_magma', 130, 120, (g) => {
    glow(g, 65, 62, 54, 0xff5a1a, 0.04, 8);
    poly(g, [{ x: 14, y: 104 }, { x: 10, y: 60 }, { x: 30, y: 26 }, { x: 64, y: 10 }, { x: 100, y: 26 }, { x: 120, y: 62 }, { x: 114, y: 104 }], 0x2a1410, 1, 4);
    g.lineStyle(4, 0xff6a1a, 0.95); g.lineBetween(30, 40, 50, 80); g.lineBetween(50, 80, 44, 100); g.lineBetween(80, 30, 90, 70); g.lineBetween(90, 70, 104, 90);
    g.fillStyle(0xffd23a); g.fillCircle(52, 44, 6); g.fillCircle(78, 44, 6);
  });
  make(scene, 'en_wyrm', 90, 60, (g) => {
    const L: P[] = [], R: P[] = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; const x = 10 + t * 64, y = 32 + Math.sin(t * 6) * 8; const w = 4 + t * 7; L.push({ x, y: y - w }); R.push({ x, y: y + w }); }
    poly(g, L.concat(R.reverse()), 0xb8241a, 1, 3);
    poly(g, ell(76, 30, 12, 10), 0xd8341a, 1, 3); poly(g, crescent(74, 22, 64, 6, -4, 6), 0x3a0a0a, 1, 1.5);
    g.fillStyle(0xffd23a); g.fillCircle(80, 27, 2.5); for (let i = 0; i < 5; i++) { g.fillStyle(0xff9a3a); g.fillCircle(20 + i * 11, 30 + Math.sin(i) * 6, 2); }
  });
  make(scene, 'en_pup', 66, 56, (g) => {
    g.fillStyle(OUT); [18, 28, 40, 50].forEach((x) => g.fillRoundedRect(x - 3, 36, 6, 16, 3));
    poly(g, ell(34, 32, 22, 14), 0x6a2a1a, 1, 3); poly(g, ell(52, 22, 12, 11), 0x7a3220, 1, 3);
    poly(g, [{ x: 46, y: 14 }, { x: 46, y: 2 }, { x: 52, y: 12 }], 0x3a1a10, 1, 1.5); poly(g, [{ x: 56, y: 12 }, { x: 60, y: 2 }, { x: 62, y: 14 }], 0x3a1a10, 1, 1.5);
    g.fillStyle(0xffd23a); g.fillCircle(55, 20, 2.5); g.fillStyle(0xff7a2a); g.fillCircle(12, 26, 4); g.fillCircle(8, 22, 3);
  });
  make(scene, 'en_mimic', 100, 90, (g) => {
    poly(g, [{ x: 10, y: 80 }, { x: 10, y: 42 }, { x: 90, y: 42 }, { x: 90, y: 80 }], 0x5a2a14, 1, 4);
    poly(g, [{ x: 8, y: 40 }, { x: 18, y: 10 }, { x: 82, y: 10 }, { x: 92, y: 40 }], 0x6a3218, 1, 4);
    g.fillStyle(0x1a0004); g.fillRect(12, 38, 76, 10);
    for (let i = 0; i < 9; i++) { g.fillStyle(0xffffff); g.fillTriangle(14 + i * 8, 38, 20 + i * 8, 38, 17 + i * 8, 46); }
    g.fillStyle(0xd8b060); g.fillRect(44, 50, 12, 14); g.fillStyle(0xff3a1a); g.fillCircle(30, 24, 4); g.fillCircle(70, 24, 4);
  });

  // ═════ Phase 3: foods ═════
  make(scene, 'fd_apple', 40, 42, (g) => { glow(g, 20, 24, 18, 0xffe080, 0.07, 6); poly(g, ell(20, 25, 14, 13), 0xffc823, 1, 2.5); g.fillStyle(0xfff6c0); g.fillCircle(15, 20, 3.5); g.fillStyle(0x6a4a20); g.fillRect(19, 6, 3, 8); poly(g, ell(27, 9, 7, 3, -0.4), 0x7ab84a, 1, 1.5); });
  make(scene, 'fd_puff', 40, 32, (g) => { for (const [x, y, r] of [[14, 18, 9], [24, 14, 11], [30, 20, 8], [20, 22, 9]]) { g.fillStyle(OUT, 0.5); g.fillCircle(x, y, r + 1.5); } for (const [x, y, r] of [[14, 18, 9], [24, 14, 11], [30, 20, 8], [20, 22, 9]]) { g.fillStyle(0xffffff); g.fillCircle(x, y, r); } g.fillStyle(0xbfe0ff); g.fillCircle(22, 22, 3); });
  make(scene, 'fd_prism', 40, 48, (g) => { glow(g, 20, 24, 20, 0xa0c8ff, 0.09, 8); poly(g, [{ x: 20, y: 2 }, { x: 34, y: 18 }, { x: 28, y: 44 }, { x: 12, y: 44 }, { x: 6, y: 18 }], 0x9ab8ff, 1, 2.5); poly(g, [{ x: 20, y: 2 }, { x: 34, y: 18 }, { x: 20, y: 22 }], 0xffffff, 0.85); poly(g, [{ x: 6, y: 18 }, { x: 20, y: 22 }, { x: 12, y: 44 }], 0xc8a0ff, 0.9); });
  make(scene, 'fd_hellshroom', 40, 42, (g) => {
    g.fillStyle(OUT); g.fillRoundedRect(14, 20, 12, 20, 5); g.fillStyle(0xd8c8e0); g.fillRoundedRect(16, 20, 8, 18, 4);
    const cap: P[] = []; for (let i = 0; i <= 16; i++) { const a = Math.PI + (i / 16) * Math.PI; cap.push({ x: 20 + Math.cos(a) * 17, y: 22 + Math.sin(a) * 16 }); }
    poly(g, cap, 0x8a2ad0, 1, 2.5); g.fillStyle(0x6aff3a); g.fillCircle(12, 14, 2.5); g.fillCircle(24, 10, 3); g.fillCircle(29, 17, 2);
  });
  make(scene, 'fd_heart', 40, 38, (g) => { glow(g, 20, 20, 18, 0xff3a4a, 0.07, 6); g.fillStyle(OUT); g.fillCircle(13, 15, 10); g.fillCircle(27, 15, 10); g.fillTriangle(3, 18, 37, 18, 20, 36); g.fillStyle(0xd01a2a); g.fillCircle(13, 15, 8); g.fillCircle(27, 15, 8); g.fillTriangle(6, 18, 34, 18, 20, 33); g.fillStyle(0xff8a9a); g.fillCircle(11, 12, 3); });
  make(scene, 'fd_core', 40, 40, (g) => { glow(g, 20, 20, 20, 0xff6a1a, 0.12, 8); poly(g, ell(20, 20, 13, 13), 0x2a0a06, 1, 2.5); g.lineStyle(3, 0xff8a1a); g.lineBetween(12, 14, 20, 22); g.lineBetween(20, 22, 28, 16); g.lineBetween(20, 22, 18, 30); g.fillStyle(0xfff0a0); g.fillCircle(20, 22, 3); });

  // ═════ Phase 3: points of interest ═════
  make(scene, 'poi_shrine', 110, 120, (g) => {
    glow(g, 55, 60, 50, 0xfff0a0, 0.04, 8); g.fillStyle(0x000000, 0.3); g.fillEllipse(55, 112, 100, 14);
    g.fillStyle(0xc8bc98); g.fillRect(15, 96, 80, 16); g.fillStyle(0xe8dcc0); g.fillRect(20, 90, 70, 8);
    for (const sx of [-1, 1]) poly(g, ell(55 + sx * 22, 46, 24, 10, sx * 0.9), 0xf6eed8, 1, 3);
    poly(g, [{ x: 55, y: 34 }, { x: 70, y: 90 }, { x: 40, y: 90 }], 0xf2e8cc, 1, 3); poly(g, ell(55, 28, 9, 10), 0xf2e8cc, 1, 3);
    g.lineStyle(3, 0xffe27a); g.strokeEllipse(55, 12, 24, 7);
  });
  make(scene, 'poi_altar', 110, 100, (g) => {
    glow(g, 55, 50, 48, 0xff3a2a, 0.04, 8); g.fillStyle(0x000000, 0.35); g.fillEllipse(55, 92, 104, 14);
    poly(g, [{ x: 12, y: 90 }, { x: 18, y: 50 }, { x: 92, y: 50 }, { x: 98, y: 90 }], 0x2a1416, 1, 3);
    g.fillStyle(0x3a1a1c); g.fillRect(14, 44, 82, 10); g.fillStyle(0xa0101a); g.fillEllipse(55, 47, 50, 6);
    for (const x of [20, 90]) { poly(g, crescent(x, 44, x + (x < 55 ? -10 : 10), 8, x < 55 ? 6 : -6, 10), 0xe8dcc8, 1, 2); }
    poly(g, star(55, 72, 14, 6, 5, Math.PI / 2), 0xff3a2a, 0.9);
  });
  make(scene, 'poi_temple', 140, 120, (g) => {
    g.fillStyle(0x000000, 0.3); g.fillEllipse(70, 112, 130, 14);
    g.fillStyle(0xc8b48a); g.fillRect(8, 98, 124, 14);
    for (let i = 0; i < 5; i++) { g.fillStyle(0xf0e4c4); g.fillRect(16 + i * 25, 40, 12, 58); g.fillStyle(0xd0c09a); g.fillRect(18 + i * 25, 42, 2, 54); }
    poly(g, [{ x: 4, y: 40 }, { x: 70, y: 6 }, { x: 136, y: 40 }], 0xe0d0a8, 1, 3); g.fillStyle(0xffe27a); g.fillCircle(70, 28, 6);
  });
  make(scene, 'poi_tree', 120, 140, (g) => {
    glow(g, 60, 60, 50, 0xa04aff, 0.035, 8); g.fillStyle(0x000000, 0.35); g.fillEllipse(60, 132, 70, 14);
    poly(g, [{ x: 50, y: 134 }, { x: 52, y: 70 }, { x: 22, y: 40 }, { x: 30, y: 36 }, { x: 56, y: 60 }, { x: 60, y: 14 }, { x: 68, y: 16 }, { x: 66, y: 58 }, { x: 94, y: 30 }, { x: 100, y: 36 }, { x: 70, y: 76 }, { x: 70, y: 134 }], 0x1a0e18, 1, 3);
    for (const [x, y] of [[26, 46], [60, 20], [96, 40], [40, 64], [82, 58]]) { g.fillStyle(OUT); g.fillCircle(x, y + 6, 7); g.fillStyle(0x2a0a2a); g.fillCircle(x, y + 6, 6); g.fillStyle(0xa04aff, 0.8); g.fillCircle(x - 2, y + 4, 2); }
  });
  make(scene, 'poi_pool', 140, 90, (g) => {
    g.fillStyle(0xd8d0b8); g.fillEllipse(70, 48, 136, 80); g.fillStyle(0xb8b098); g.fillEllipse(70, 50, 120, 66);
    g.fillStyle(0x5ab8ff); g.fillEllipse(70, 50, 108, 56); g.fillStyle(0x9fe0ff, 0.8); g.fillEllipse(60, 44, 60, 22); g.fillStyle(0xffffff, 0.8); g.fillEllipse(52, 40, 20, 6);
  });
  const egg = (key: string, c1: number, c2: number) => make(scene, key, 70, 84, (g) => { g.fillStyle(0x000000, 0.3); g.fillEllipse(35, 78, 56, 10); g.fillStyle(0x6a5a40); g.fillEllipse(35, 74, 60, 14); poly(g, ell(35, 44, 24, 32), c1, 1, 3); for (let i = 0; i < 5; i++) { g.fillStyle(c2, 0.8); g.fillCircle(24 + (i % 3) * 10, 30 + i * 7, 4); } g.fillStyle(0xffffff, 0.5); g.fillEllipse(27, 30, 8, 12); });
  egg('poi_egg', 0xfff0c8, 0xffd86a);
  egg('poi_egg_hell', 0x6a2a1a, 0xff6a2a);
  make(scene, 'poi_statue', 140, 90, (g) => {
    g.fillStyle(0x000000, 0.3); g.fillEllipse(70, 80, 130, 14);
    poly(g, [{ x: 12, y: 74 }, { x: 30, y: 56 }, { x: 110, y: 52 }, { x: 128, y: 72 }], 0xe0d8c0, 1, 3);
    poly(g, ell(36, 52, 14, 12), 0xe8e0c8, 1, 3); poly(g, ell(90, 40, 34, 12, -0.3), 0xf2ecd8, 1, 3); poly(g, ell(104, 30, 26, 9, -0.6), 0xf2ecd8, 1, 3);
    g.lineStyle(2, 0x8a8270, 0.7); g.lineBetween(50, 60, 60, 70); g.lineBetween(70, 56, 64, 66); poly(g, [{ x: 120, y: 70 }, { x: 132, y: 60 }, { x: 136, y: 76 }], 0xd0c8b0, 1, 2);
  });
  make(scene, 'poi_chest', 100, 80, (g) => {
    glow(g, 50, 40, 40, 0xffb030, 0.04, 6); g.fillStyle(0x000000, 0.35); g.fillEllipse(50, 74, 90, 12);
    poly(g, [{ x: 10, y: 72 }, { x: 10, y: 38 }, { x: 90, y: 38 }, { x: 90, y: 72 }], 0x5a2a14, 1, 3);
    poly(g, [{ x: 8, y: 38 }, { x: 18, y: 14 }, { x: 82, y: 14 }, { x: 92, y: 38 }], 0x6a3218, 1, 3);
    g.fillStyle(0x3a3a40); g.fillRect(10, 36, 80, 6); g.fillRect(22, 14, 6, 58); g.fillRect(72, 14, 6, 58);
    g.fillStyle(0xd8b060); g.fillRect(44, 42, 12, 14); g.fillStyle(0xe8dcc8); g.fillCircle(50, 26, 6); g.fillStyle(OUT); g.fillCircle(48, 25, 1.5); g.fillCircle(52, 25, 1.5);
  });

  // ═════ Phase 3: hazards & HUD ═════
  make(scene, 'hz_sigil', 128, 128, (g) => { g.lineStyle(5, 0xffffff, 1); g.strokeCircle(64, 64, 58); g.lineStyle(3, 0xffffff, 0.8); g.strokeCircle(64, 64, 40); poly(g, star(64, 64, 38, 16, 6), 0xffffff, 0.4); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillStyle(0xffffff); g.fillRect(64 + Math.cos(a) * 49 - 2, 64 + Math.sin(a) * 49 - 2, 4, 4); } });
  make(scene, 'hz_meteor', 50, 50, (g) => { glow(g, 25, 25, 25, 0xff6a1a, 0.12, 8); g.fillStyle(0x3a1a10); g.fillCircle(25, 25, 12); g.fillStyle(0xff8a2a); g.fillCircle(21, 21, 5); });
  make(scene, 'hz_spike', 40, 70, (g) => { poly(g, [{ x: 20, y: 0 }, { x: 32, y: 66 }, { x: 8, y: 66 }], 0xbfe0ff, 1, 2.5); poly(g, [{ x: 20, y: 0 }, { x: 32, y: 66 }, { x: 20, y: 60 }], 0xffffff, 0.7); });
  I('ic_sun', (g) => { g.fillStyle(W); g.fillCircle(40, 40, 16); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.fillTriangle(40 + Math.cos(a - 0.2) * 22, 40 + Math.sin(a - 0.2) * 22, 40 + Math.cos(a) * 36, 40 + Math.sin(a) * 36, 40 + Math.cos(a + 0.2) * 22, 40 + Math.sin(a + 0.2) * 22); } });
  I('ic_moon', (g) => { g.fillStyle(W); g.fillCircle(40, 40, 30); g.fillStyle(OUT); g.fillCircle(54, 30, 26); });
  I('ic_poi', (g) => { poly(g, [{ x: 40, y: 4 }, { x: 70, y: 40 }, { x: 40, y: 76 }, { x: 10, y: 40 }], W, 1, 3); g.fillStyle(OUT, 0.5); g.fillCircle(40, 40, 10); });


  // ── Phase 4 icons ──
  I('ic_thunderhoof', (g) => { poly(g, [{ x: 16, y: 40 }, { x: 52, y: 40 }, { x: 58, y: 76 }, { x: 10, y: 76 }], W, 1, 3); poly(g, [{ x: 56, y: 4 }, { x: 40, y: 26 }, { x: 52, y: 26 }, { x: 42, y: 44 }, { x: 70, y: 18 }, { x: 58, y: 18 }], W, 1, 2); });
  I('ic_plague', (g) => { poly(g, ell(40, 46, 16, 16), W, 1, 3); g.lineStyle(5, W); g.strokeEllipse(40, 20, 26, 8); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.fillStyle(W); g.fillCircle(40 + Math.cos(a) * 30, 46 + Math.sin(a) * 26, 4); } });
  I('ic_artillery', (g) => { poly(g, ell(28, 48, 18, 16), W, 1, 3); poly(g, crescent(20, 36, 12, 18, -4, 8), W, 1, 2); g.fillStyle(W); g.fillCircle(62, 24, 10); g.fillCircle(48, 34, 5); });
  I('ic_shadowfang', (g) => { poly(g, ell(40, 40, 34, 26), W, 0.35, 0); poly(g, crescent(26, 14, 34, 72, 6, 20), W, 1, 3); poly(g, crescent(54, 14, 46, 72, -6, 20), W, 1, 3); });
  I('ic_bastion', (g) => { poly(g, [{ x: 40, y: 4 }, { x: 72, y: 16 }, { x: 66, y: 54 }, { x: 40, y: 76 }, { x: 14, y: 54 }, { x: 8, y: 16 }], W, 1, 3); poly(g, star(40, 38, 16, 7, 4), OUT, 0.5); });
  I('ic_reach_void', (g) => { g.fillStyle(W); g.fillCircle(24, 56, 14); g.fillStyle(OUT); g.fillCircle(24, 56, 7); g.lineStyle(7, W); g.beginPath(); for (let i = 0; i <= 16; i++) { const t = i / 16; if (i) g.lineTo(24 + t * 48 + Math.sin(t * 8) * 6, 56 - t * 48); else g.moveTo(24, 56); } g.strokePath(); });
  I('ic_sixwings', (g) => { for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) poly(g, ell(40 + sx * (14 + i * 6), 22 + i * 18, 18 - i * 2, 6, sx * (0.3 + i * 0.3)), W, 1, 2); g.fillStyle(W); g.fillCircle(40, 42, 6); });
  I('ic_gullet', (g) => { g.lineStyle(7, W); g.strokeCircle(40, 40, 32); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; poly(g, [{ x: 40 + Math.cos(a - 0.15) * 30, y: 40 + Math.sin(a - 0.15) * 30 }, { x: 40 + Math.cos(a) * 18, y: 40 + Math.sin(a) * 18 }, { x: 40 + Math.cos(a + 0.15) * 30, y: 40 + Math.sin(a + 0.15) * 30 }], W); } });
  I('ic_twocrown', (g) => { poly(g, [{ x: 8, y: 66 }, { x: 8, y: 26 }, { x: 22, y: 44 }, { x: 40, y: 14 }, { x: 58, y: 44 }, { x: 72, y: 26 }, { x: 72, y: 66 }], W, 1, 3); g.fillStyle(OUT, 0.55); g.fillRect(40, 16, 32, 52); });

  make(scene, 'ic_lock', 80, 80, (g) => { g.lineStyle(8, W); g.beginPath(); g.arc(40, 34, 16, Math.PI, 0); g.strokePath(); g.fillStyle(W); g.fillRoundedRect(16, 34, 48, 38, 8); });
}
