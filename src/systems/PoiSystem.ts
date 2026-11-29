import { BOUNDS } from '../world/Bounds';
import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { PoiInstance } from '../world/WorldBuilder';
import { Sfx } from '../core/Audio';

const RADIUS = 46;
const HOLD = 0.7;

/** Stand on a point of interest for a moment to open its choices. */
export class PoiSystem {
  private progress = 0;
  private current: PoiInstance | null = null;
  /** a declined POI won't reopen until you step away */
  private declined: PoiInstance | null = null;
  private ring: Phaser.GameObjects.Graphics;

  constructor(private sc: GameScene) {
    this.ring = sc.add.graphics().setDepth(9300);
  }

  nearestUnused(): PoiInstance | null {
    const p = this.sc.player;
    let best: PoiInstance | null = null, bd = Infinity;
    for (const poi of this.sc.world.pois) {
      if (poi.used || poi.y < BOUNDS.top || poi.y > BOUNDS.bottom) continue;
      const d = Math.hypot(poi.x - p.x, poi.y - p.y);
      if (d < bd) { bd = d; best = poi; }
    }
    return best;
  }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    this.ring.clear();
    if (!p.alive) return;
    let here: PoiInstance | null = null;
    for (const poi of sc.world.pois) if (!poi.used && Math.hypot(poi.x - p.x, poi.y - p.y) < RADIUS) { here = poi; break; }
    if (this.declined && here !== this.declined) this.declined = null;
    if (!here || here === this.declined) { this.current = null; this.progress = 0; return; }
    if (here !== this.current) { this.current = here; this.progress = 0; }
    this.progress += dt;
    this.ring.lineStyle(3, here.def.glow, 0.9);
    this.ring.beginPath();
    this.ring.arc(here.x, here.y - 8, RADIUS * 0.8, -Math.PI / 2, -Math.PI / 2 + (this.progress / HOLD) * Math.PI * 2);
    this.ring.strokePath();
    if (this.progress >= HOLD) {
      this.progress = 0;
      this.open(here);
    }
  }

  private open(poi: PoiInstance) {
    const sc = this.sc;
    Sfx.poi();
    sc.hud?.controls?.reset();
    sc.scene.pause();
    sc.scene.launch('Poi', { index: sc.world.pois.indexOf(poi) });
  }

  /** Called by the POI scene. choice = -1 means "leave". */
  resolve(index: number, choice: number) {
    const sc = this.sc;
    const poi = sc.world.pois[index];
    if (!poi) return;
    if (choice < 0) { this.declined = poi; return; }
    const c = poi.def.choices[choice];
    poi.used = true;
    poi.img.setTint(0x6a6070);
    poi.glow.setVisible(false);
    poi.marker.setVisible(false);
    sc.run.poisUsed++;
    sc.fx.ring(poi.x, poi.y - 10, 8, 80, poi.def.glow, 0.5);
    sc.fx.burst(poi.x, poi.y - 10, poi.def.glow, 24, true);
    const msg = c.apply(sc, poi.x, poi.y);
    sc.hud?.toast(msg, c.tone === 'good' ? '#9affc0' : c.tone === 'risky' ? '#ffd27a' : '#ff8a8a');
  }
}
