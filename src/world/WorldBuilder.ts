import Phaser from 'phaser';
import { TS, WORLD } from '../config';
import type { Realm } from '../core/types';

export function realmAt(y: number): Realm {
  if (y < WORLD.RIFT_Y - WORLD.RIFT_HALF) return 'heaven';
  if (y > WORLD.RIFT_Y + WORLD.RIFT_HALF) return 'hell';
  return Math.random() < (WORLD.RIFT_Y - y + WORLD.RIFT_HALF) / (2 * WORLD.RIFT_HALF) ? 'heaven' : 'hell';
}

export const BIOME_NAMES: Record<Realm, { realm: string; biome: string; color: string }> = {
  heaven: { realm: 'HEAVEN', biome: 'Celestial Gardens', color: '#ffe9a0' },
  hell: { realm: 'HELL', biome: 'Ashen Wasteland', color: '#ff7a5a' },
};

/** Builds the static world: two realms split by the rift, with scattered decoration. */
export function buildWorld(scene: Phaser.Scene) {
  const { W, H, RIFT_Y, RIFT_HALF } = WORLD;
  const scale = 1 / TS * 1.6;
  scene.add.tileSprite(0, 0, W / scale, RIFT_Y / scale, 'gr_heaven').setOrigin(0).setScale(scale).setDepth(-1000);
  scene.add.tileSprite(0, RIFT_Y, W / scale, (H - RIFT_Y) / scale, 'gr_hell').setOrigin(0).setScale(scale).setDepth(-1000);

  // rift band: heaven fades into violet glow into hell
  const g = scene.add.graphics().setDepth(-990);
  const top = 0x8f9b74, mid = 0x2a1440, bot = 0x2c1c1e;
  g.fillGradientStyle(top, top, mid, mid, 1, 1, 1, 1);
  g.fillRect(0, RIFT_Y - RIFT_HALF, W, RIFT_HALF);
  g.fillGradientStyle(mid, mid, bot, bot, 1, 1, 1, 1);
  g.fillRect(0, RIFT_Y, W, RIFT_HALF);
  for (let i = 0; i < 40; i++) {
    const x = (i / 40) * W + Phaser.Math.Between(-20, 20);
    scene.add.image(x, RIFT_Y + Phaser.Math.Between(-12, 12), 'soft').setScale(Phaser.Math.FloatBetween(2, 3.5), 1).setTint(0x8a5cff).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(-980);
  }
  const crack = scene.add.graphics().setDepth(-979);
  crack.lineStyle(3, 0xc9a2ff, 0.9);
  crack.beginPath();
  crack.moveTo(0, RIFT_Y);
  for (let x = 0; x <= W; x += 40) crack.lineTo(x, RIFT_Y + Math.sin(x * 0.013) * 10 + Phaser.Math.Between(-5, 5));
  crack.strokePath();

  // world edge: darkness
  const edge = scene.add.graphics().setDepth(9800);
  edge.fillStyle(0x05030a, 1);
  const m = 400;
  edge.fillRect(-m, -m, W + 2 * m, m); edge.fillRect(-m, H, W + 2 * m, m);
  edge.fillRect(-m, 0, m, H); edge.fillRect(W, 0, m, H);
  edge.lineStyle(10, 0x000000, 0.5); edge.strokeRect(0, 0, W, H);

  // props
  const rnd = new Phaser.Math.RandomDataGenerator([String(Math.random())]);
  const prop = (key: string, x: number, y: number, s: number, flat = false) => {
    const im = scene.add.image(x, y, key).setScale(s / TS).setDepth(flat ? -900 : y).setFlipX(rnd.frac() < 0.5);
    if (!flat) im.setOrigin(0.5, 0.9);
    return im;
  };
  for (let i = 0; i < 220; i++) {
    const x = rnd.between(40, W - 40), y = rnd.between(40, RIFT_Y - RIFT_HALF - 20);
    const r = rnd.frac();
    if (r < 0.45) prop('pr_flower', x, y, rnd.realInRange(0.7, 1.2), true);
    else if (r < 0.8) prop('pr_grass', x, y, rnd.realInRange(0.8, 1.3), true);
    else if (r < 0.9) prop('pr_pillar', x, y, rnd.realInRange(0.9, 1.4));
    else prop('pr_cloud', x, y, rnd.realInRange(1, 1.8), true).setAlpha(0.8);
  }
  for (let i = 0; i < 220; i++) {
    const x = rnd.between(40, W - 40), y = rnd.between(RIFT_Y + RIFT_HALF + 20, H - 40);
    const r = rnd.frac();
    if (r < 0.4) prop('pr_bone', x, y, rnd.realInRange(0.7, 1.1), true).setRotation(rnd.realInRange(-1, 1));
    else if (r < 0.75) prop('pr_rock', x, y, rnd.realInRange(0.7, 1.4));
    else {
      prop('pr_vent', x, y, rnd.realInRange(0.8, 1.3), true);
      scene.add.image(x, y, 'soft').setScale(1.2).setTint(0xff4a1a).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(-899);
    }
  }
}
