import Phaser from 'phaser';
import type { FoodDef } from '../data/foods';

export class Food {
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  def!: FoodDef;
  active = false;
  x = 0;
  y = 0;
  phase = 0;
  magnet = false;
  speed = 0;
  age = 0;
  /** dropped food expires so the world doesn't fill up */
  life = Infinity;
  /** xp multiplier from the biome it grew in */
  rich = 1;

  constructor(scene: Phaser.Scene) {
    this.glow = scene.add.image(0, 0, 'soft').setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    this.shadow = scene.add.image(0, 0, 'pl_shadow').setVisible(false).setDepth(-46).setAlpha(0.3);
    this.sprite = scene.add.image(0, 0, 'dot').setVisible(false);
  }
}
