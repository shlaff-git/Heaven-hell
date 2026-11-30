import Phaser from 'phaser';

export type ProjectileKind = 'fire' | 'spine' | 'holy' | 'feather' | 'enemy';

export class Projectile {
  sprite: Phaser.GameObjects.Image;
  active = false;
  kind: ProjectileKind = 'fire';
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  r = 4;
  damage = 0;
  /** enemy id that fired an enemy shot (for the results screen) */
  by = '';
  life = 0;
  pierce = 0;
  explode = 0;  // explosion radius (0 = none)
  burn = 0;     // burn dps applied
  pool = 0;     // napalm: burning pool radius left on explosion
  pull = false; // harpoon: drags enemies toward the player
  hit: Set<number> = new Set();
  spin = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'dot').setVisible(false);
  }
}

/** Lingering ground effect: fire patches, sacred ground. */
export class Hazard {
  sprite: Phaser.GameObjects.Image;
  active = false;
  kind: 'fire' | 'sacred' | 'poison' = 'fire';
  x = 0;
  y = 0;
  r = 10;
  dps = 0;
  life = 0;
  maxLife = 1;
  tick = 0;
  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'soft').setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
  }
}
