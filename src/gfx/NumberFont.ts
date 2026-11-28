import Phaser from 'phaser';

/**
 * Damage numbers are the most frequently changing text in the game. Phaser Text objects re-render a canvas and
 * re-upload a texture on every change, which is expensive on phones, so numbers use a bitmap font generated
 * once at boot from the game's own typeface (white glyphs with a dark outline, tinted per use).
 */
export const NUM_FONT = 'numfont';
const CHARS = '0123456789+-x!KM. ';
const CW = 30, CH = 44;

export function createNumberFont(scene: Phaser.Scene) {
  if (scene.cache.bitmapFont.exists(NUM_FONT)) return;
  const tex = scene.textures.createCanvas(NUM_FONT, CW * CHARS.length, CH)!;
  const ctx = tex.getContext();
  ctx.font = '800 34px "Nunito", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (let i = 0; i < CHARS.length; i++) {
    const x = i * CW + CW / 2, y = CH / 2 + 1;
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#140a10';
    ctx.strokeText(CHARS[i], x, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(CHARS[i], x, y);
  }
  tex.refresh();
  const data = Phaser.GameObjects.RetroFont.Parse(scene, {
    image: NUM_FONT, width: CW, height: CH, chars: CHARS, charsPerRow: CHARS.length,
    'offset.x': 0, 'offset.y': 0, 'spacing.x': 0, 'spacing.y': 0, lineSpacing: 0,
  } as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig);
  scene.cache.bitmapFont.add(NUM_FONT, data);
}
