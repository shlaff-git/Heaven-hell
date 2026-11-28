import Phaser from 'phaser';
import type { EnemyDef } from '../data/enemies';

/** Runtime enemy instance. Pooled: `active=false` objects are reused by EnemyManager. */
export class Enemy {
  sprite: Phaser.GameObjects.Image;
  def!: EnemyDef;
  active = false;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  kx = 0; // knockback velocity
  ky = 0;
  r = 10;
  hp = 1;
  maxHp = 1;
  speed = 1;
  damage = 1;
  state = 'idle';
  timer = 0;
  shotTimer = 0;
  wanderA = 0;
  flash = 0;
  slow = 0;     // seconds slowed
  stun = 0;     // seconds stunned
  fear = 0;     // seconds fleeing
  burn = 0;     // burn dps
  burnT = 0;
  bleed = 0;
  bleedT = 0;
  poison = 0;   // stacking poison dps
  poisonT = 0;
  /** set by abilities that drag enemies (void, tentacles) */
  pullX = 0;
  pullY = 0;
  tick = 0;
  /** per-source hit cooldowns (orbs, auras) */
  hitCd: Record<string, number> = {};
  elite = false;
  phase = 0;
  baseScale = 1;
  id = 0;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(0, 0, 'dot').setVisible(false).setActive(false);
  }
}
