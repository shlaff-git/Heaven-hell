import Phaser from 'phaser';
import { TS } from '../config';
import type { BranchKey } from '../data/evoTypes';

/**
 * MODULAR CREATURE RIG
 * The creature is a stack of layers inside a "rig" container. PART_BUILDERS maps an evolution id to a
 * function that attaches images to layers, scaled by level and styled by branch / synergies.
 * New mutation = add one builder. Builders run in PART_ORDER so head features stack upwards.
 */
export interface BuildInfo {
  levels: Record<string, number>;
  branches?: Record<string, BranchKey>;
  heaven: number;
  hell: number;
  abyss: number;
}

type Img = Phaser.GameObjects.Image;
type Layer = 'aura' | 'back' | 'legs' | 'body' | 'decor' | 'face' | 'head' | 'front';
interface Anim { obj: Img; kind: 'flapL' | 'flapR' | 'bob' | 'flicker' | 'spin' | 'sway' | 'leg' | 'pulse' | 'orbit'; base: number; phase: number; amp: number; }

const K = 1 / TS;
const NEUTRAL = 0xe9dcc8, HEAVEN = 0xfff0bf, HELL = 0xd9524c, ABYSS = 0x9a7cff;
const ADD = Phaser.BlendModes.ADD;

function lerpColor(a: number, b: number, t: number): number {
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(
    Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 100, Math.round(Phaser.Math.Clamp(t, 0, 1) * 100));
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}

interface Ctx {
  v: PlayerVisual;
  L: (id: string) => number;
  B: (id: string) => BranchKey | undefined;
  tint: number;
  accent: number;
  headY: number;
  form: number;
  /** dominant affinity and how strongly the build leans into it (0..1) */
  lean: { kind: 'heaven' | 'hell' | 'abyss' | 'none'; k: number };
}

/**
 * BODY AREAS: within each area the highest-level mutation is the dominant feature (drawn larger); lesser ones
 * shrink, and past a limit they are hidden. This keeps big builds readable instead of a cluttered ball.
 */
type Slot = 'aura' | 'back' | 'body' | 'head' | 'arms';
const SLOT: Record<string, Slot> = {};
const slotOf = (slot: Slot, ids: string[]) => ids.forEach((id) => (SLOT[id] = slot));
slotOf('aura', ['judgement', 'infernal_howl', 'aura_of_dread', 'black_sun', 'legion', 'starspawn', 'plague_choir', 'crimson_choir']);
slotOf('back', ['feather_wings', 'eclipse_wings', 'seraph_wings', 'spine_burst', 'iron_shell', 'ember_trail', 'tail_whip', 'writhing_tentacles', 'holy_lance', 'brimstone_mines', 'radiant_pulse', 'abyssal_reach']);
slotOf('body', ['thick_hide', 'gluttons_gut', 'frenzy', 'sanctified_blood', 'mutagenic_blood', 'thorned_skin', 'gilded_scales', 'second_heart', 'blood_nova', 'paradox_heart', 'venom_glands', 'bone_fortress', 'toxic_tendrils', 'sanctified_bastion', 'devourer_gullet']);
slotOf('head', ['long_reach', 'colossus', 'ram_horns', 'vampiric_claws', 'blink', 'horde_call', 'smite', 'inferno_form', 'mending_glow', 'ascension', 'kings_crown', 'imp_artillery']);
slotOf('arms', ['rending_claws', 'thunder_hooves', 'shadow_fangs', 'shadow_step']);
const SLOT_LIMIT: Record<Slot, number> = { aura: 2, back: 3, body: 3, head: 3, arms: 4 };
const RANK_SCALE = [1.22, 0.85, 0.7, 0.7];

/** Body-shape milestones by total evolution levels. */
export const FORMS = [
  { min: 0, name: 'Hatchling', key: 'pl_body' },
  { min: 8, name: 'Juvenile', key: 'pl_body1' },
  { min: 18, name: 'Beast', key: 'pl_body2' },
  { min: 30, name: 'Abomination', key: 'pl_body3' },
];
export const formOf = (levels: Record<string, number>) => {
  const total = Object.values(levels).reduce((a, b) => a + b, 0);
  let f = 0;
  FORMS.forEach((x, i) => { if (total >= x.min) f = i; });
  return f;
};

/** Builders run in this order (head features stack). Keys are evolution ids. */
const PART_BUILDERS: [string, (c: Ctx, l: number) => void][] = [
  // ── aura ──
  ['judgement', (c, l) => { const r = c.v.img('aura', 'pt_radiance', 0, 0, 0.55 + 0.12 * l, 0xffe9a0).setAlpha(0.32).setBlendMode(ADD); c.v.anim(r, 'spin', 0.5); }],
  ['infernal_howl', (c, l) => { const r = c.v.img('aura', 'soft', 0, 2, 1.3 + 0.25 * l, 0xff3a1a).setAlpha(0.3).setBlendMode(ADD); c.v.anim(r, 'pulse', 0.12); }],
  ['aura_of_dread', (c, l) => { const r = c.v.img('aura', 'soft', 0, 4, 1.6 + 0.3 * l, 0x2a0a3a).setAlpha(0.7); c.v.anim(r, 'pulse', 0.08); }],
  ['black_sun', (c, l) => { const r = c.v.img('aura', 'pj_void', 0, -34, 0.4 + 0.1 * l); c.v.anim(r, 'spin', -2); const h = c.v.img('aura', 'soft', 0, -34, 0.9, 0x8a5cff).setBlendMode(ADD).setAlpha(0.6); c.v.anim(h, 'pulse', 0.15); }],
  ['legion', (c) => { for (let i = 0; i < 3; i++) { const f = c.v.img('aura', 'feather', -14 + i * 14, -26, 0.9, 0xfff0b0).setRotation((i - 1) * 0.5).setAlpha(0.8); c.v.anim(f, 'bob', 1.5, i); } }],
  ['inferno_form', (c, l) => { const r = c.v.img('aura', 'soft', 0, 0, 1.4 + 0.2 * l, 0xff5a1a).setAlpha(0.28).setBlendMode(ADD); c.v.anim(r, 'pulse', 0.2); }],
  ['starspawn', (c, l) => { for (let i = 0; i < 2 + l; i++) { const s = c.v.img('aura', 'spark', 0, 0, 0.7, 0xc9a2ff).setBlendMode(ADD); c.v.anim(s, 'orbit', 20 + (i % 2) * 6, i * 1.7); } }],
  ['plague_choir', (c, l) => { for (let i = 0; i < 3 + l; i++) { const d = c.v.img('aura', 'dot', 0, 0, 0.55, 0x7aff4a).setBlendMode(ADD); c.v.anim(d, 'orbit', 22 + (i % 2) * 6, i * 1.6); } }],
  ['seraph_wings', (c) => {
    for (let k = 0; k < 3; k++) {
      const yy = -10 + k * 8, sc = 1.35 - k * 0.3;
      const lw = c.v.img('aura', 'pt_wing', -6, yy, sc, 0xfff0b0).setOrigin(0.9, 0.85).setRotation(-0.3 + k * 0.35);
      const rw = c.v.img('aura', 'pt_wing', 6, yy, sc, 0xfff0b0).setOrigin(0.1, 0.85).setFlipX(true).setRotation(0.3 - k * 0.35);
      c.v.anim(lw, 'flapL', 0.3, k); c.v.anim(rw, 'flapR', 0.3, k);
    }
    c.v.img('aura', 'soft', 0, -10, 2, 0xfff0a0).setBlendMode(ADD).setAlpha(0.22);
  }],
  // ── back ──
  ['feather_wings', (c, l) => {
    const celestial = c.L('celestial_wings'), dive = c.L('hellfire_dive'), eclipse = c.L('eclipse_wings');
    const gale = c.B('feather_wings') === 'b';
    const s = 0.65 + 0.16 * l + (celestial ? 0.25 : 0);
    const wt = eclipse ? 0x2a1a3a : dive ? 0xff9a5a : celestial ? 0xffe27a : gale ? 0xcfefff : l >= 5 ? 0xfff0a8 : 0xffffff;
    const pairs = celestial ? 2 : 1;
    for (let k = 0; k < pairs; k++) {
      const yy = -2 + k * 8, sc = s * (k ? 0.7 : 1);
      const lw = c.v.img('back', 'pt_wing', -6, yy, sc, wt).setOrigin(0.9, 0.85);
      const rw = c.v.img('back', 'pt_wing', 6, yy, sc, eclipse ? 0xffe9a0 : wt).setOrigin(0.1, 0.85).setFlipX(true);
      c.v.anim(lw, 'flapL', 0.35, k); c.v.anim(rw, 'flapR', 0.35, k);
    }
    if (dive) for (const sx of [-1, 1]) { const f = c.v.img('back', 'pt_flame', sx * 22, -18, 0.35, undefined).setRotation(sx * 0.8); c.v.anim(f, 'flicker', 0.3, sx); }
    if (celestial || l >= 5) c.v.layers.back.sendToBack(c.v.img('back', 'soft', 0, -8, 1.4, celestial ? 0xffe27a : 0xfff0a0).setAlpha(0.18).setBlendMode(ADD));
  }],
  ['eclipse_wings', (c, l) => { if (c.L('feather_wings')) return; for (const sx of [-1, 1]) { const w = c.v.img('back', 'pt_wing', sx * 6, -2, 0.7 + 0.12 * l, sx < 0 ? 0x2a1a3a : 0xffe9a0).setOrigin(sx < 0 ? 0.9 : 0.1, 0.85).setFlipX(sx > 0); c.v.anim(w, sx < 0 ? 'flapL' : 'flapR', 0.35); } }],
  ['spine_burst', (c, l) => {
    const bone = c.L('bone_fortress');
    const harpoons = c.B('spine_burst') === 'b';
    const n = harpoons ? 3 : 3 + l + (bone ? 3 : 0) + (c.B('spine_burst') === 'a' ? 4 : 0);
    for (let i = 0; i < n; i++) {
      const a = Phaser.Math.DegToRad(-165 + (150 * i) / (n - 1));
      const sc = harpoons ? 1.25 + 0.08 * l : 0.55 + 0.06 * l + (bone ? 0.15 : 0);
      c.v.img('back', harpoons ? 'pj_harpoon' : 'pt_spike', Math.cos(a) * 10, Math.sin(a) * 10 + 2, sc, bone ? 0xfff6e0 : harpoons ? 0xe8dcc8 : 0xf0e2c4).setRotation(a + Math.PI / 2).setOrigin(0.5, 1);
    }
  }],
  ['iron_shell', (c, l) => { c.v.img('back', 'pt_shell', 0, -3, 0.8 + 0.06 * l, 0x8a9098); }],
  ['ember_trail', (c, l) => {
    const f = c.v.img('back', 'pt_flame', -10, 10, 0.55 + 0.1 * l).setRotation(-2.1).setOrigin(0.5, 0.95); c.v.anim(f, 'flicker', 0.15);
    if (l >= 3) { const f2 = c.v.img('back', 'pt_flame', -13, 4, 0.4 + 0.08 * l).setRotation(-2.5).setOrigin(0.5, 0.95); c.v.anim(f2, 'flicker', 0.2, 1.3); }
  }],
  ['tail_whip', (c, l) => { const t = c.v.img('back', 'pt_tail', -8, 8, 0.6 + 0.1 * l, lerpColor(c.tint, 0x000000, 0.2)).setOrigin(1, 0.5); c.v.anim(t, 'sway', 0.35); }],
  ['writhing_tentacles', (c, l) => {
    const toxic = c.L('toxic_tendrils');
    const n = Math.min(6, 1 + l);
    for (let i = 0; i < n; i++) {
      const sx = i % 2 ? 1 : -1;
      const t = c.v.img('back', 'pt_tentacle', sx * (6 + i * 1.5), 8, 0.35 + 0.05 * l, toxic ? 0x6ad04a : 0x9a5ab0).setOrigin(0.5, 0.95).setRotation(sx * (1.2 + i * 0.25)).setFlipX(sx > 0);
      c.v.anim(t, 'sway', 0.3, i);
    }
  }],
  ['holy_lance', (c, l) => { c.v.img('back', 'pt_lance', 9, -6, 0.5 + 0.08 * l).setRotation(0.5); }],
  ['brimstone_mines', (c, l) => { for (let i = 0; i < Math.min(4, l + 1); i++) { const e = c.v.img('back', 'pj_egg', -10 + i * 4, 6 + (i % 2) * 3, 0.45); c.v.anim(e, 'pulse', 0.06, i); } }],
  ['radiant_pulse', (c, l) => { const d = c.v.img('back', 'pt_radiance', 0, -8, 0.22 + 0.04 * l, 0xffe27a).setBlendMode(ADD); c.v.anim(d, 'spin', 0.8); }],
  // ── legs ──
  ['__legs', (c) => {
    const n = 2 + c.L('swift_legs');
    const hooves = c.L('fleet_hooves');
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const leg = c.v.img('legs', 'pl_leg', -8 + 16 * t, 9, 0.8 + 0.04 * c.L('swift_legs'), hooves ? 0x3a2420 : lerpColor(c.tint, 0x000000, 0.25)).setOrigin(0.5, 0.1);
      leg.setRotation((t - 0.5) * 0.9);
      c.v.anim(leg, 'leg', 1.4, i * 1.7);
      if (hooves) c.v.img('legs', 'dot', leg.x + (t - 0.5) * 6, 15, 0.9, 0x1a0a08);
    }
    if (c.L('zephyr')) for (const sx of [-1, 1]) { const w = c.v.img('legs', 'pt_wing', sx * 9, 14, 0.25 + 0.05 * c.L('zephyr'), 0xdff4ff).setOrigin(sx < 0 ? 0.9 : 0.1, 0.85).setFlipX(sx > 0); c.v.anim(w, sx < 0 ? 'flapL' : 'flapR', 0.5); }
    if (c.L('burrow_dash')) for (const sx of [-1, 1]) c.v.img('legs', 'pt_claw', sx * 9, 13, 0.3 + 0.04 * c.L('burrow_dash'), 0xb08a5a).setFlipX(sx < 0).setRotation(sx * 0.6);
  }],
  // ── body + decor ──
  ['__body', (c) => {
    const key = FORMS[c.form].key;
    const { kind, k } = c.lean;
    if (kind !== 'none' && k > 0.05) {
      const rimColor = kind === 'heaven' ? 0xffd86a : kind === 'hell' ? 0xff4a1a : 0x9a6aff;
      const rim = c.v.img('body', key, 0, -0.5, 1.13, rimColor).setBlendMode(ADD).setAlpha(0.25 + 0.5 * k);
      c.v.anim(rim, 'pulse', 0.03);
    }
    c.v.body = c.v.img('body', key, 0, 0, 1, c.tint);
    if (kind === 'hell' && k > 0.25) {
      for (let i = 0; i < 2 + Math.round(k * 3); i++) {
        const crack = c.v.img('body', 'pt_stripe', -7 + i * 4, 4 - (i % 2) * 8, 0.35, 0xff6a1a).setBlendMode(ADD).setRotation(0.8 + i * 0.9).setAlpha(0.8);
        c.v.anim(crack, 'pulse', 0.15, i);
      }
    }
    if (kind === 'abyss' && k > 0.2) for (let i = 0; i < 3; i++) { const s = c.v.img('body', 'spark', -6 + i * 6, -2 + (i % 2) * 6, 0.35, 0xd8c0ff).setBlendMode(ADD); c.v.anim(s, 'pulse', 0.3, i); }
  }],
  ['thick_hide', (c, l) => {
    const pos = [[0, -8], [-7, -4], [7, -4], [-4, 3], [4, 3]];
    for (let i = 0; i < l; i++) c.v.img('decor', 'pt_plate', pos[i][0], pos[i][1] - 3, 0.5 + 0.05 * l, lerpColor(c.tint, 0x6a5a50, 0.55)).setRotation(pos[i][0] * 0.03);
  }],
  ['gluttons_gut', (c, l) => { c.v.img('decor', 'soft', 0, 6, 0.5 + 0.08 * l, 0xffb090).setAlpha(0.6); }],
  ['frenzy', (c, l) => { for (let i = 0; i < l; i++) { const sd = i % 2 ? 1 : -1; c.v.img('decor', 'pt_stripe', sd * 7, -5 + Math.floor(i / 2) * 5, 0.42, 0xa0101a).setFlipX(sd > 0).setRotation(sd * 0.15); } }],
  ['sanctified_blood', (c, l) => { for (let i = 0; i < l + 1; i++) { const sd = i % 2 ? 1 : -1; c.v.img('decor', 'pt_stripe', sd * 6, -1 + Math.floor(i / 2) * 4, 0.35, 0xffe27a).setFlipX(sd < 0).setRotation(-sd * 0.4).setBlendMode(ADD); } }],
  ['mutagenic_blood', (c, l) => { for (let i = 0; i < l * 2; i++) c.v.img('decor', 'pt_stripe', -8 + i * 3.5, 4 - (i % 2) * 7, 0.25, 0xb060ff).setRotation(1 + i); }],
  ['thorned_skin', (c, l) => { for (let i = 0; i < 4 + l * 2; i++) { const a = (i / (4 + l * 2)) * Math.PI * 2; c.v.img('decor', 'pt_spike', Math.cos(a) * 11, Math.sin(a) * 10, 0.22, 0x5a2a20).setRotation(a + Math.PI / 2).setOrigin(0.5, 1); } }],
  ['gilded_scales', (c, l) => { for (let i = 0; i < 3 + l; i++) c.v.img('decor', 'pt_scale', -7 + (i % 4) * 4.5, 1 + Math.floor(i / 4) * 4, 0.4, 0xffd86a); }],
  ['second_heart', (c, l) => { const h = c.v.img('decor', 'pt_heart', 5, 3, 0.35 + 0.08 * l, 0xff4a6a); c.v.anim(h, 'pulse', 0.15); c.v.img('decor', 'soft', 5, 3, 0.35, 0xff2a4a).setBlendMode(ADD).setAlpha(0.6); }],
  ['blood_nova', (c, l) => { const h = c.v.img('decor', 'pt_heart', -5, 3, 0.3 + 0.06 * l, 0x9a0a1a); c.v.anim(h, 'pulse', 0.2, 1); }],
  ['paradox_heart', (c, l) => {
    const a = c.v.img('decor', 'pt_heart', 0, 4, 0.4 + 0.08 * l, 0xffe27a); c.v.anim(a, 'pulse', 0.15);
    c.v.img('decor', 'pt_heart', 0, 4, 0.4 + 0.08 * l, 0xc8323c).setCrop(0, 0, 15, 30); c.v.img('decor', 'soft', 0, 4, 0.5, 0x8a5cff).setBlendMode(ADD).setAlpha(0.6);
  }],
  ['toxic_tendrils', (c, l) => { for (let i = 0; i < 2 + l; i++) { const d = c.v.img('decor', 'pt_drop', -9 + i * 4.5, 12 + (i % 2) * 2, 0.3, 0x6ad04a); c.v.anim(d, 'bob', 1.5, i * 0.7); } c.v.img('decor', 'soft', 0, 10, 0.6, 0x5aff3a).setBlendMode(ADD).setAlpha(0.5); }],
  ['crimson_choir', (c, l) => { const r = c.v.img('aura', 'ring', 0, 0, 0.32 + 0.04 * l, 0xc8102a).setAlpha(0.7).setBlendMode(ADD); c.v.anim(r, 'pulse', 0.1); for (let i = 0; i < 3; i++) { const d = c.v.img('aura', 'dot', 0, 0, 0.6, 0xff2a3a).setBlendMode(ADD); c.v.anim(d, 'orbit', 24, i * 2.1); } }],
  ['sanctified_bastion', (c) => { c.v.img('decor', 'pt_shell', 0, -1, 0.55, 0xffd86a).setAlpha(0.85); c.v.img('decor', 'pt_sigil', 0, -1, 0.25, 0xffffff).setBlendMode(ADD); }],
  ['devourer_gullet', (c) => { const r = c.v.img('decor', 'ring', 0, 5, 0.17, 0x9a0a1a); c.v.anim(r, 'pulse', 0.1); }],
  ['venom_glands', (c, l) => { for (let i = 0; i < Math.min(3, l); i++) { const d = c.v.img('decor', 'pt_drop', -4 + i * 4, 10, 0.35, 0x7aff4a); c.v.anim(d, 'bob', 1.2, i); } }],
  ['bone_fortress', (c) => { c.v.img('decor', 'pt_plate', 0, -10, 0.7, 0xfff6e0); }],
  // ── face ──
  ['__eyes', (c) => {
    const glow = c.L('infernal_howl') > 0, hunter = c.L('predator_sense') > 0;
    const eyeTint = glow ? 0xffb0a0 : hunter ? 0xffd0a0 : undefined;
    const add = (x: number, y: number, s: number) => {
      const e = c.v.img('face', 'pl_eye', x, y, s, eyeTint); c.v.eyes.push(e);
      if (glow || hunter) c.v.img('face', 'soft', x, y, s * 0.4, glow ? 0xff2a1a : 0xffa030).setBlendMode(ADD).setAlpha(0.7);
    };
    add(-4.5, -3, 1.05); add(4.5, -3, 1.05);
    const ke = c.L('keen_eyes');
    const extra = [[0, -9, 0.75], [-9, -8, 0.6], [9, -8, 0.6], [-6, -13, 0.5], [6, -13, 0.5], [0, -15, 0.55]];
    for (let i = 0; i < ke + (ke >= 5 ? 1 : 0) && i < extra.length; i++) add(extra[i][0], extra[i][1], extra[i][2]);
    if (c.L('void_eye')) { const v = c.v.img('face', 'pj_void', 0, -10, 0.3); c.v.anim(v, 'spin', -2); if (c.L('event_horizon')) { const r = c.v.img('face', 'ring', 0, -10, 0.12, 0xc9a2ff).setBlendMode(ADD); c.v.anim(r, 'pulse', 0.15); } }
    if (c.L('storm_herald')) for (const e of c.v.eyes) c.v.img('face', 'soft', e.x, e.y, 0.25, 0xbfe8ff).setBlendMode(ADD);
  }],
  ['__mouth', (c) => {
    const maw = c.L('hungry_maw') + (c.L('devourer_gullet') ? 4 : 0), vm = c.L('abyssal_hunger');
    if (maw) { const t = c.v.img('face', 'pt_drop', 0, 9 + maw * 0.6, 0.25 + 0.05 * maw, 0xff5a6a); c.v.anim(t, 'bob', 0.8); }
    if (vm) { const gl = c.v.img('face', 'soft', 0, 5, 0.45 + 0.08 * vm, 0x8a5cff).setBlendMode(ADD); c.v.anim(gl, 'pulse', 0.2); for (let i = 0; i < 2 + vm; i++) { const s = c.v.img('face', 'spark', 0, 0, 0.5, 0xc9a2ff).setBlendMode(ADD); c.v.anim(s, 'orbit', 9, i * 2.1); } }
    c.v.mouth = maw || vm ? c.v.img('face', 'pt_maw', 0, 5, 0.42 + 0.06 * Math.max(maw, vm), vm ? 0xd0b0ff : undefined) : c.v.img('face', 'pl_mouth', 0, 4.5, 0.8);
    const fg = c.L('sharp_instinct'), vamp = c.L('vampiric_claws');
    if (fg || vamp) {
      const n = fg >= 3 ? 4 : 2;
      for (let i = 0; i < n; i++) c.v.img('face', 'pt_fang', (i - (n - 1) / 2) * 3.2, 6.5 + (maw ? 2 : 0), 0.45 + 0.07 * Math.max(fg, 2), vamp ? 0xffffff : fg >= 5 ? 0xffd0c0 : 0xffffff).setOrigin(0.5, 0);
    }
    if (c.L('ravenous')) { const d = c.v.img('face', 'pt_drop', 3, 10, 0.3, 0xcfe8ff); c.v.anim(d, 'bob', 1.5); }
    const fs = c.L('fire_spit'), dragon = c.L('infernal_dragon');
    if (fs || dragon) {
      const napalm = c.B('fire_spit') === 'a', bolt = c.B('fire_spit') === 'b';
      for (const sx of [-1, 1]) { const f = c.v.img('face', 'pt_flame', sx * 5, 6, (0.18 + 0.03 * fs + (dragon ? 0.15 : 0)) * (napalm ? 1.5 : bolt ? 1.25 : 1), bolt ? 0xfff6d0 : undefined).setOrigin(0.5, 0.9); c.v.anim(f, 'flicker', 0.3, sx); }
      c.v.img('face', 'soft', 0, 6, (0.4 + 0.05 * fs) * (napalm ? 1.6 : 1), bolt ? 0xfff0b0 : 0xff6a1a).setBlendMode(ADD).setAlpha(0.6);
    }
  }],
  // ── head (stacks upward) ──
  ['long_reach', (c, l) => {
    const s = 0.55 + 0.12 * l;
    const a1 = c.v.img('head', 'pt_antenna', -5, c.headY + 2, s, c.accent).setOrigin(0.2, 1).setRotation(-0.5);
    const a2 = c.v.img('head', 'pt_antenna', 5, c.headY + 2, s, c.accent).setFlipX(true).setOrigin(0.8, 1).setRotation(0.5);
    c.v.anim(a1, 'sway', 0.12, 0); c.v.anim(a2, 'sway', 0.12, 1.4);
  }],
  ['colossus', (c, l) => { c.v.img('head', 'pt_plate', 0, c.headY + 3, 0.5 + 0.08 * l, lerpColor(c.tint, 0x3a3030, 0.5)); }],
  ['ram_horns', (c, l) => {
    const dragon = c.L('infernal_dragon');
    const s = 0.55 + 0.1 * l + (dragon ? 0.3 : 0);
    const imp = c.B('ram_horns') === 'b';
    const ht = dragon ? 0x3a0808 : imp ? 0xe8e0d0 : l >= 5 ? 0x2a0a0a : 0x6a2020;
    c.v.img('head', 'pt_horn', -6, c.headY + 3, s, ht).setOrigin(0.6, 1).setRotation(imp ? -0.1 : -0.35);
    c.v.img('head', 'pt_horn', 6, c.headY + 3, s, ht).setOrigin(0.4, 1).setFlipX(true).setRotation(imp ? 0.1 : 0.35);
    if (l >= 3 || dragon) {
      c.v.img('head', 'pt_horn', -10, c.headY + 7, s * 0.7, ht).setOrigin(0.6, 1).setRotation(-1.0);
      c.v.img('head', 'pt_horn', 10, c.headY + 7, s * 0.7, ht).setOrigin(0.4, 1).setFlipX(true).setRotation(1.0);
    }
    c.headY -= 4 + l + (dragon ? 4 : 0);
  }],
  ['vampiric_claws', (c) => { for (const sx of [-1, 1]) c.v.img('head', 'pt_horn', sx * 9, c.headY + 8, 0.35, 0x3a0a14).setOrigin(0.5, 1).setFlipX(sx > 0).setRotation(sx * 0.9); }],
  ['blink', (c, l) => { const s = c.v.img('head', 'pt_sigil', 0, c.headY - 1, 0.3 + 0.05 * l, 0xfff0a0).setBlendMode(ADD); c.v.anim(s, 'pulse', 0.1); }],
  ['horde_call', (c) => { c.v.img('head', 'pt_sigil', 0, c.headY - 1, 0.35, 0xff3a1a); }],
  ['smite', (c, l) => {
    const storm = c.L('storm_herald');
    const wrath = c.B('smite') === 'b', tempest = c.B('smite') === 'a';
    const cr = c.v.img('head', 'pt_crown', 0, c.headY - 2, (0.5 + 0.08 * l + (storm ? 0.2 : 0)) * (wrath ? 1.4 : 1), wrath ? 0xfff0a0 : undefined).setBlendMode(ADD); c.v.anim(cr, 'pulse', wrath ? 0.14 : 0.08);
    if (wrath) c.v.img('head', 'soft', 0, c.headY - 4, 0.9, 0xfff0a0).setBlendMode(ADD).setAlpha(0.35);
    if (tempest) for (let i = 0; i < 4; i++) { const s = c.v.img('head', 'spark', 0, c.headY - 4, 0.7, 0xbfe8ff).setBlendMode(ADD); c.v.anim(s, 'orbit', 18, i * 1.6); }
    if (storm) for (let i = 0; i < 3; i++) { const s = c.v.img('head', 'spark', 0, c.headY - 4, 0.6, 0xdff4ff).setBlendMode(ADD); c.v.anim(s, 'orbit', 14, i * 2); }
    c.headY -= 6;
  }],
  ['inferno_form', (c, l) => { for (let i = -1; i <= 1; i++) { const f = c.v.img('head', 'pt_flame', i * 6, c.headY, 0.3 + 0.05 * l - Math.abs(i) * 0.08).setOrigin(0.5, 1); c.v.anim(f, 'flicker', 0.3, i); } c.headY -= 8; }],
  ['kings_crown', (c) => {
    const cr = c.v.img('head', 'pt_crown', 0, c.headY - 3, 0.75, 0xffd23a);
    c.v.img('head', 'pt_crown', 0, c.headY - 3, 0.75, 0xc8323c).setCrop(0, 0, 27, 30);
    c.v.anim(cr, 'pulse', 0.05);
    c.headY -= 8;
  }],
  ['imp_artillery', (c) => { c.v.img('head', 'pt_sigil', 10, c.headY + 2, 0.22, 0xff7a2a); }],
  ['mending_glow', (c, l) => {
    const n = c.L('divine_healing') ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const y = c.headY - 6 - k * 5;
      const g = c.v.img('head', 'soft', 0, y, 0.6 + 0.1 * l, 0xfff0a0).setAlpha(0.28).setBlendMode(ADD);
      const h = c.v.img('head', 'pt_halo', 0, y, (0.6 + 0.09 * l) * (k ? 0.75 : 1));
      c.v.anim(h, 'bob', 1.5, k); c.v.anim(g, 'bob', 1.5, k);
    }
  }],
  ['ascension', (c, l) => { const h = c.v.img('head', 'pt_halo', 0, c.headY - 14, 0.9 + 0.15 * l, 0xffffff).setBlendMode(ADD); c.v.anim(h, 'bob', 2); c.v.anim(h, 'pulse', 0.08); }],
  // ── front ──
  ['rending_claws', (c, l) => {
    const br = c.B('rending_claws');
    const vamp = c.L('vampiric_claws');
    const s = 0.45 + 0.12 * l + (l >= 3 && br === 'a' ? 0.4 : 0);
    const ct = vamp ? 0x7a0010 : l >= 3 ? (br === 'a' ? 0x9a0a1a : 0xeaf0ff) : 0xf6efe4;
    const r = c.v.img('front', 'pt_claw', 11, 4, s, ct).setOrigin(0.15, 0.5);
    const lf = c.v.img('front', 'pt_claw', -11, 4, s, ct).setOrigin(0.85, 0.5).setFlipX(true);
    c.v.anim(r, 'sway', br === 'b' ? 0.3 : 0.15, 0); c.v.anim(lf, 'sway', br === 'b' ? 0.3 : 0.15, 2);
  }],
  ['thunder_hooves', (c) => { for (const sx of [-1, 1]) { const s = c.v.img('front', 'spark', sx * 8, 15, 0.8, 0xdff4ff).setBlendMode(ADD); c.v.anim(s, 'pulse', 0.4, sx); } }],
  ['shadow_fangs', (c) => { for (const sx of [-1, 1]) c.v.img('front', 'pt_fang', sx * 3, 7, 0.75, 0x2a0a3a).setOrigin(0.5, 0); }],
  ['abyssal_reach', (c, l) => { for (let i = 0; i < 2 + l; i++) { const t = c.v.img('back', 'pt_tentacle', -12 + i * 8, 0, 0.3, 0x6a3aff).setOrigin(0.5, 0.95).setRotation(-0.8 + i * 0.5).setAlpha(0.85); c.v.anim(t, 'sway', 0.3, i); } }],
  ['shadow_step', (c, l) => { for (let i = 0; i < 2 + l; i++) { const w = c.v.img('front', 'soft', -8 + i * 5, 8 - (i % 2) * 10, 0.3, 0x1a0a2a).setAlpha(0.7); c.v.anim(w, 'bob', 2, i); } }],
];

/** Weapons have no body part in play (the real weapon is visible), so card previews draw a stand-in. */
const PREVIEW_BUILDERS: [string, (c: Ctx, l: number) => void][] = [
  ['halo_orbs', (c, l) => {
    const crimson = c.L('crimson_choir'), eyes = c.B('halo_orbs') === 'b';
    const n = l >= 3 ? (eyes ? 3 : [4, 6, 8][l - 3]) : l;
    for (let i = 0; i < n; i++) { const o = c.v.img('aura', 'pj_holy', 0, 0, 1.6, crimson ? 0xff4a5a : eyes ? 0xbfe8ff : undefined).setBlendMode(ADD); c.v.anim(o, 'orbit', 24, (i / n) * Math.PI * 2); }
  }],
  ['spectral_blades', (c, l) => { const n = [1, 2, 3, 4, 6][l - 1]; for (let i = 0; i < n; i++) { const b = c.v.img('aura', 'pj_blade', 0, 0, 1.1).setBlendMode(ADD); c.v.anim(b, 'orbit', 22, (i / n) * Math.PI * 2); } }],
  ['cherub_familiar', (c) => { const a = c.v.img('aura', 'al_cherub', -22, -12, 0.55); c.v.anim(a, 'bob', 2); }],
  ['imp_familiar', (c) => { const a = c.v.img('aura', 'en_imp', 22, 6, 0.6, 0xffc090); c.v.anim(a, 'bob', 1.5, 1); }],
];
/** Evolutions drawn inside the shared face/leg builders (used to find what to highlight). */
const SHARED_BUILDER: Record<string, string> = {
  keen_eyes: '__eyes', predator_sense: '__eyes', void_eye: '__eyes', storm_herald: '__eyes',
  hungry_maw: '__mouth', sharp_instinct: '__mouth', vampiric_claws: '__mouth', ravenous: '__mouth', fire_spit: '__mouth', infernal_dragon: '__mouth', abyssal_hunger: '__mouth', devourer_gullet: '__mouth',
  swift_legs: '__legs', fleet_hooves: '__legs', zephyr: '__legs', burrow_dash: '__legs',
};

export class PlayerVisual {
  scene: Phaser.Scene;
  root: Phaser.GameObjects.Container;
  rig: Phaser.GameObjects.Container;
  layers: Record<Layer, Phaser.GameObjects.Container>;
  body!: Img;
  shadow: Img;
  shieldImg: Img;
  eyes: Img[] = [];
  mouth!: Img;
  private parts: Phaser.GameObjects.GameObject[] = [];
  private anims: Anim[] = [];
  private t = 0;
  bodyTint = NEUTRAL;
  sizeScale = 1;
  facing = 1;
  private squashT = 0;
  private flashT = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.root = scene.add.container(x, y);
    this.shadow = scene.add.image(0, 10, 'pl_shadow').setScale(K * 0.9);
    this.root.add(this.shadow);
    this.rig = scene.add.container(0, 0);
    this.root.add(this.rig);
    const mk = () => scene.add.container(0, 0);
    this.layers = { aura: mk(), back: mk(), legs: mk(), body: mk(), decor: mk(), face: mk(), head: mk(), front: mk() };
    for (const l of Object.values(this.layers)) this.rig.add(l);
    this.shieldImg = scene.add.image(0, 0, 'ring').setTint(0xffe9a0).setBlendMode(ADD).setAlpha(0.5).setScale(0.3).setVisible(false);
    this.root.add(this.shieldImg);
    this.setBuild({ levels: {}, heaven: 0, hell: 0, abyss: 0 });
  }

  /** size multiplier for the part currently being built (set by body-area ranking) */
  emph = 1;
  /** current body form (Hatchling .. Abomination) */
  form = 0;

  img(layer: Layer, key: string, x: number, y: number, scale = 1, tint?: number): Img {
    const im = this.scene.add.image(x, y, key).setScale(K * scale * this.emph);
    if (tint !== undefined) im.setTint(tint);
    this.layers[layer].add(im);
    this.parts.push(im);
    return im;
  }

  anim(obj: Img, kind: Anim['kind'], amp = 1, phase = 0) {
    const base = kind === 'flicker' || kind === 'pulse' ? obj.scaleY : kind === 'bob' || kind === 'leg' ? obj.y : obj.rotation;
    this.anims.push({ obj, kind, base, phase, amp });
  }

  /** Rebuild every visible mutation from the current evolution build. */
  /**
   * highlight: an evolution whose parts should pulse (card previews).
   * preview: also draw stand-ins for weapon-only evolutions.
   */
  /** body colour before realm tinting (mastery skins change it) */
  baseColor = NEUTRAL;

    setBuild(b: BuildInfo, opts: { highlight?: string; preview?: boolean } = {}) {
    for (const p of this.parts) p.destroy();
    this.parts = [];
    this.anims = [];
    this.eyes = [];
    const L = (id: string) => b.levels[id] || 0;
    const B = (id: string) => b.branches?.[id];

    const total = b.heaven + b.hell + b.abyss;
    const base = this.baseColor;
    let tint = base;
    if (total > 0) {
      const strength = Math.min(1, total / 8);
      const hv = b.heaven / total, hl = b.hell / total, ab = b.abyss / total;
      const target = ab > 0.25 ? lerpColor(ABYSS, hv >= hl ? HEAVEN : HELL, 0.25) : hv >= hl ? lerpColor(HEAVEN, HELL, (hl / (hv + hl)) * 0.6) : lerpColor(HELL, HEAVEN, (hv / (hv + hl)) * 0.6);
      tint = lerpColor(base, target, strength * (base === NEUTRAL ? 1 : 0.55));
    }
    this.bodyTint = tint;
    this.form = formOf(b.levels);
    let lean: Ctx['lean'] = { kind: 'none', k: 0 };
    if (total > 0) {
      const kind = b.abyss > 0 && b.abyss * 2 >= Math.max(b.heaven, b.hell) ? 'abyss' : b.heaven > b.hell ? 'heaven' : b.hell > b.heaven ? 'hell' : 'none';
      const share = kind === 'abyss' ? 1 : kind === 'heaven' ? (b.heaven - b.hell) / total : kind === 'hell' ? (b.hell - b.heaven) / total : 0;
      lean = { kind, k: Math.min(1, total / 10) * Math.max(0.3, share) };
    }
    const c: Ctx = { v: this, L, B, tint, accent: b.hell > b.heaven ? 0xff5a3a : b.heaven > b.hell ? 0xffe27a : 0xffffff, headY: -11, form: this.form, lean };
    // rank owned mutations inside each body area: dominant first
    const rank: Record<string, number> = {};
    const bySlot: Partial<Record<Slot, string[]>> = {};
    for (const id of Object.keys(b.levels)) { const sl = SLOT[id]; if (sl) (bySlot[sl] ||= []).push(id); }
    for (const ids of Object.values(bySlot)) {
      ids!.sort((a, z) => L(z) - L(a) || a.localeCompare(z));
      ids!.forEach((id, i) => (rank[id] = i));
    }
    const hl = opts.highlight;
    const pulseFrom = (start: number) => {
      for (let i = start; i < this.parts.length; i++) { const im = this.parts[i] as Img; if (im.scaleY !== undefined) this.anim(im, 'pulse', 0.16, i); }
    };
    const builders = opts.preview ? [...PART_BUILDERS, ...PREVIEW_BUILDERS] : PART_BUILDERS;
    for (const [id, build] of builders) {
      const start = this.parts.length;
      if (id.startsWith('__')) { this.emph = 1; build(c, 1); if (hl && SHARED_BUILDER[hl] === id) pulseFrom(start); continue; }
      if (!L(id)) continue;
      const sl = SLOT[id];
      if (sl) {
        const r = rank[id];
        if (r >= SLOT_LIMIT[sl] && id !== hl) continue;
        this.emph = sl === 'arms' ? 1.1 : RANK_SCALE[Math.min(r, 3)];
        if (id === hl) this.emph = Math.max(this.emph, 1.1);
      } else this.emph = 1;
      build(c, L(id));
      if (id === hl) pulseFrom(start);
    }
    this.emph = 1;
  }

  setSize(size: number) { this.sizeScale = size; }
  squash() { this.squashT = 0.18; }
  flash() { this.flashT = 0.1; }
  setShield(on: boolean) { this.shieldImg.setVisible(on); }

  update(dt: number, moving: boolean, faceX: number, lookX: number, _lookY: number, alpha = 1) {
    this.t += dt;
    if (Math.abs(faceX) > 0.15) this.facing = faceX > 0 ? 1 : -1;
    const t = this.t;
    const s = this.sizeScale * (1 + this.form * 0.06); // each body form is visibly bigger
    let sx = s, sy = s;
    if (this.squashT > 0) {
      this.squashT -= dt;
      const k = Math.sin((this.squashT / 0.18) * Math.PI) * 0.18;
      sx *= 1 + k; sy *= 1 - k;
    } else if (moving) {
      const k = Math.sin(t * 16) * 0.04;
      sx *= 1 - k; sy *= 1 + k;
    } else {
      const k = Math.sin(t * 3) * 0.025;
      sx *= 1 + k; sy *= 1 - k;
    }
    this.rig.setScale(sx * this.facing, sy);
    this.rig.y = moving ? -Math.abs(Math.sin(t * 16)) * 1.5 : 0;
    this.shadow.setScale(K * 0.9 * s, K * 0.9 * s);
    this.shadow.y = 10 * s;
    this.root.setAlpha(alpha);
    if (this.shieldImg.visible) this.shieldImg.setScale(0.3 * s * (1 + Math.sin(t * 4) * 0.04)).setAlpha(0.35 + Math.sin(t * 4) * 0.1);

    const lx = lookX * this.facing;
    for (const e of this.eyes) e.setFlipX(lx < 0);

    if (this.flashT > 0) { this.flashT -= dt; this.body.setTintFill(0xffffff); }
    else this.body.setTint(this.bodyTint);

    const flapSpeed = moving ? 14 : 5;
    for (const a of this.anims) {
      switch (a.kind) {
        case 'flapL': a.obj.rotation = a.base - Math.abs(Math.sin(t * flapSpeed + a.phase)) * a.amp; break;
        case 'flapR': a.obj.rotation = a.base + Math.abs(Math.sin(t * flapSpeed + a.phase)) * a.amp; break;
        case 'bob': a.obj.y = a.base + Math.sin(t * 2.5 + a.phase) * a.amp; break;
        case 'flicker': a.obj.scaleY = a.base * (1 + Math.sin(t * 22 + a.phase * 3) * a.amp); break;
        case 'pulse': { const k = 1 + Math.sin(t * 4 + a.phase) * a.amp; a.obj.scaleX = Math.abs(a.base) * k * Math.sign(a.obj.scaleX || 1); a.obj.scaleY = a.base * k; break; }
        case 'spin': a.obj.rotation += dt * a.amp; break;
        case 'sway': a.obj.rotation = a.base + Math.sin(t * 3 + a.phase) * a.amp; break;
        case 'leg': a.obj.y = a.base + (moving ? Math.sin(t * 18 + a.phase) * a.amp : 0); break;
        case 'orbit': { const ang = t * 2 + a.phase; a.obj.x = Math.cos(ang) * a.amp; a.obj.y = -6 + Math.sin(ang) * a.amp * 0.5; break; }
      }
    }
  }

  setPosition(x: number, y: number) {
    this.root.setPosition(x, y);
    this.root.setDepth(y);
  }

  destroy() { this.root.destroy(); }
}
