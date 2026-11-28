/** Global tuning constants. Gameplay numbers live in /data; this is engine/world level config. */
export const WORLD = {
  W: 3200,
  H: 4800,
  /** y coordinate of the rift. North (smaller y) is Heaven, south is Hell. */
  RIFT_Y: 2400,
  RIFT_HALF: 120,
};

/** World units visible across the narrow (horizontal) axis of the screen on any phone. */
export const VIEW_WIDTH = 440;

/** Seconds until the Gatekeeper rises. Defeating it completes the run. */
export const RUN_LENGTH = 480;

/** Texture pixels per world unit for procedurally generated art (keeps things crisp when zoomed). */
export const TS = 3;

export const FONT_TITLE = '"Cinzel", "Trajan Pro", Georgia, serif';
export const FONT_BODY = '"Nunito", "Segoe UI", system-ui, sans-serif';

export const PALETTE = {
  heaven: { gold: 0xe8c66a, ivory: 0xfff4dc, pale: 0xbfe3ff, white: 0xffffff, deep: 0x8a6a2a },
  hell: { black: 0x0d0507, crimson: 0xc8323c, orange: 0xff7a2a, purple: 0x4a1a4a, deep: 0x3a0a12 },
  abyss: { violet: 0x8a5cff, blue: 0x1a2a6a, cosmic: 0x3affea },
  ui: { bg: 0x0b0812, panel: 0x17111f, line: 0x3a2e4a, text: 0xf3e6c4, dim: 0x9a8fa8 },
};

export const RARITY_COLORS: Record<string, number> = {
  common: 0xa9b2bc,
  rare: 0x4aa8ff,
  epic: 0xc06cff,
  legendary: 0xffb22a,
};

export const AFFINITY_COLORS: Record<string, number> = {
  heaven: 0xe8c66a,
  hell: 0xe0413a,
  abyss: 0x8a5cff,
  neutral: 0x9aa7b8,
};

export const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');
