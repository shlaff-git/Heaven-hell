import Phaser from 'phaser';
import { TS, WORLD } from '../config';
import { FOOD_MAP, type FoodDef } from '../data/foods';
import { biomeAt } from '../data/biomes';
import { Quality } from '../core/Quality';
import { Food } from '../entities/Food';
import type { GameScene } from '../scenes/GameScene';

const NATURAL_TARGET = 64;
const MAX_FOOD = 260;

export class FoodManager {
  private sc: GameScene;
  private pool: Food[] = [];
  active: Food[] = [];
  private naturalCount = 0;
  private spawnTimer = 0;

  constructor(sc: GameScene) { this.sc = sc; }

  spawn(def: FoodDef, x: number, y: number, dropped = false, rich = 1): Food | null {
    if (this.active.length >= MAX_FOOD) {
      // recycle the oldest natural food far from the player
      const old = this.active.find((f) => f.life === Infinity);
      if (!old) return null;
      this.release(old);
    }
    const f = this.pool.pop() || new Food(this.sc);
    f.def = def;
    f.active = true;
    f.x = Phaser.Math.Clamp(x, 20, WORLD.W - 20);
    f.y = Phaser.Math.Clamp(y, 20, WORLD.H - 20);
    f.phase = Math.random() * 10;
    f.magnet = false;
    f.speed = 0;
    f.age = 0;
    f.life = dropped ? 25 : Infinity;
    f.rich = rich;
    const scale = def.rarity === 'epic' ? 1.1 : def.rarity === 'rare' ? 1.0 : 0.92;
    f.sprite.setTexture(def.texture).setVisible(true).setScale((scale / TS) * 0.2).setAlpha(1).setPosition(f.x, f.y).setDepth(f.y - 5);
    f.shadow.setVisible(true).setScale(0.13).setPosition(f.x, f.y + 5);
    f.glow.setVisible(def.rarity !== 'common' && !Quality.low).setTint(def.color).setScale(def.rarity === 'epic' ? 0.7 : 0.45).setAlpha(0.28).setPosition(f.x, f.y).setDepth(-40);
    (f as any).targetScale = scale / TS;
    if (!dropped) this.naturalCount++;
    this.active.push(f);
    return f;
  }

  release(f: Food) {
    if (!f.active) return;
    f.active = false;
    f.sprite.setVisible(false);
    f.glow.setVisible(false);
    f.shadow.setVisible(false);
    if (f.life === Infinity) this.naturalCount--;
    const i = this.active.indexOf(f);
    if (i >= 0) this.active.splice(i, 1);
    this.pool.push(f);
  }

  /** Natural food growth: clusters appear in a ring around the player, matching the local realm. */
  private grow(nearPlayerFirst = false) {
    const p = this.sc.player;
    const a = Math.random() * Math.PI * 2;
    const d = nearPlayerFirst ? Phaser.Math.Between(150, 520) : Phaser.Math.Between(320, 900);
    const cx = Phaser.Math.Clamp(p.x + Math.cos(a) * d, 60, WORLD.W - 60);
    const cy = Phaser.Math.Clamp(p.y + Math.sin(a) * d, 60, WORLD.H - 60);
    const biome = biomeAt(cx, cy);
    const options = Object.entries(biome.foods);
    const total = options.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    let def = FOOD_MAP[options[0][0]];
    for (const [id, w] of options) { r -= w; if (r <= 0) { def = FOOD_MAP[id]; break; } }
    const n = Phaser.Math.Between(def.cluster[0], def.cluster[1]);
    for (let i = 0; i < n; i++) this.spawn(def, cx + Phaser.Math.Between(-26, 26), cy + Phaser.Math.Between(-26, 26), false, biome.riches);
  }

  seed() {
    for (let i = 0; i < 16; i++) this.grow(true);
  }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.naturalCount < NATURAL_TARGET) {
      this.spawnTimer = 0.35;
      this.grow();
    }
    const pr = p.stats.pickupRadius;
    const eatR = p.radius + 6;
    const t = sc.run.time;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const f = this.active[i];
      f.age += dt;
      const dx = p.x - f.x, dy = p.y - f.y;
      const d = Math.hypot(dx, dy);
      if (f.life !== Infinity) {
        f.life -= dt;
        if (f.life <= 0) { this.release(f); continue; }
      } else if (d > 1250) { this.release(f); continue; }
      if (!f.magnet && d < pr && f.age > 0.25 && p.alive) f.magnet = true;
      if (f.magnet) {
        f.speed = Math.min(900, f.speed + 1400 * dt);
        const step = Math.min(d, f.speed * dt);
        f.x += (dx / (d || 1)) * step;
        f.y += (dy / (d || 1)) * step;
      }
      if (d < eatR && p.alive) { sc.eat(f.def, f.x, f.y, f.rich); this.release(f); continue; }
      const ts = (f as any).targetScale as number;
      const grow = Math.min(1, f.age * 5);
      const pulse = f.def.rarity !== 'common' ? 1 + Math.sin(t * 4 + f.phase) * 0.08 : 1;
      f.sprite.setScale(ts * (0.2 + 0.8 * grow) * pulse);
      f.sprite.setPosition(f.x, f.y + Math.sin(t * 3 + f.phase) * 1.5);
      f.sprite.setDepth(f.y - 5);
      if (f.life < 4) f.sprite.setAlpha(Math.floor(f.life * 6) % 2 ? 0.4 : 1);
      if (f.glow.visible) f.glow.setPosition(f.x, f.y);
      f.shadow.setPosition(f.x, f.y + 5).setScale(0.13 * (0.2 + 0.8 * grow));
    }
  }
}
