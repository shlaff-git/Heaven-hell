import Phaser from 'phaser';
import { TS, WORLD } from '../config';
import type { Realm } from '../core/types';
import { BIOMES, BAND, biomeAt, bandCenter, type BiomeDef } from '../data/biomes';
import { POI_MAP, type PoiDef } from '../data/pois';
import { Quality } from '../core/Quality';

export function realmAt(y: number): Realm {
  return y < WORLD.RIFT_Y ? 'heaven' : 'hell';
}

export interface PoolZone { kind: 'blood' | 'lava' | 'cloudhole'; x: number; y: number; r: number; life: number; img: Phaser.GameObjects.Image; glow?: Phaser.GameObjects.Image; x0?: number; r0?: number; ph?: number; }

export interface PoiInstance {
  def: PoiDef;
  biome: BiomeDef;
  x: number;
  y: number;
  used: boolean;
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  marker: Phaser.GameObjects.Image;
}

const POOL_STYLE: Record<PoolZone['kind'], { tint: number; alpha: number; add: boolean }> = {
  blood: { tint: 0x8a0a1a, alpha: 0.9, add: false },
  lava: { tint: 0xff5a14, alpha: 0.95, add: false },
  cloudhole: { tint: 0x5a78b0, alpha: 0.7, add: false },
};

/** The built world: static scenery plus the gameplay-relevant pools and points of interest. */
export class World {
  pools: PoolZone[] = [];
  pois: PoiInstance[] = [];
  private props: Phaser.GameObjects.Image[] = [];

  /** removes scenery inside a circle (keeps lairs and arenas clear) */
  clearProps(x: number, y: number, r: number) {
    this.props = this.props.filter((p) => {
      if (Math.hypot(p.x - x, p.y - y) > r) return true;
      p.destroy();
      return false;
    });
  }
  private cullT = 0;

  constructor(private scene: Phaser.Scene) {}

  addPool(kind: PoolZone['kind'], x: number, y: number, r: number, life = Infinity) {
    const st = POOL_STYLE[kind];
    const img = this.scene.add.image(x, y, 'pool').setDisplaySize(r * 2.2, r * 1.7).setTint(st.tint).setAlpha(st.alpha).setDepth(-880);
    if (kind === 'lava') {
      const gl = this.scene.add.image(x, y, 'soft').setDisplaySize(r * 3, r * 2.4).setTint(0xff6a1a).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(-879);
      this.props.push(gl);
      const pool: PoolZone = { kind, x, y, r, life, img, glow: gl, x0: x, r0: r, ph: Math.random() * Math.PI * 2 };
      this.pools.push(pool);
      return pool;
    }
    const pool: PoolZone = { kind, x, y, r, life, img };
    this.pools.push(pool);
    return pool;
  }

  removePool(p: PoolZone) {
    p.img.destroy();
    this.pools.splice(this.pools.indexOf(p), 1);
  }

  /** Hide scenery far from the camera (keeps the draw list small on phones). */
  update(dt: number, cam: Phaser.Cameras.Scene2D.Camera) {
    this.cullT -= dt;
    if (this.cullT > 0) return;
    this.cullT = 0.25;
    const v = cam.worldView;
    const m = 160;
    for (const p of this.props) p.setVisible(p.x > v.x - m && p.x < v.right + m && p.y > v.y - m && p.y < v.bottom + m);
    for (const p of this.pools) p.img.setVisible(p.x > v.x - m && p.x < v.right + m && p.y > v.y - m && p.y < v.bottom + m);
  }

  build() {
    const scene = this.scene;
    const { W, H, RIFT_Y } = WORLD;
    const scale = (1 / TS) * 1.6;
    // ground bands: each band's texture crossfades into its neighbours (no hard seams)
    const RH = WORLD.RIFT_HALF;
    const FADE = 150;
    const TEX = 256 * scale; // world size of one texture repeat
    const strip = (key: string, y0: number, y1: number, origin: number, fadeDown: boolean | null, depth: number) => {
      const ts = scene.add.tileSprite(0, y0, W / scale, (y1 - y0) / scale, key).setOrigin(0).setScale(scale).setDepth(depth);
      ts.tilePositionY = (((y0 - origin) % TEX) + TEX) % TEX / scale;
      if (fadeDown === true) ts.setAlpha(1, 1, 0, 0);
      else if (fadeDown === false) ts.setAlpha(0, 0, 1, 1);
      return ts;
    };
    for (const b of BIOMES) {
      const c = bandCenter(b);
      let top = Math.max(0, c - BAND / 2), bottom = Math.min(H, c + BAND / 2);
      if (b.depth === 0) { if (b.realm === 'heaven') bottom = RIFT_Y - RH; else top = RIFT_Y + RH; }
      strip(b.ground, top, bottom, top, null, -1000);
      // one-sided: each band bleeds toward the rift side's neighbour (Heaven downward, Hell upward)
      if (b.realm === 'heaven' && bottom < H) strip(b.ground, bottom, bottom + FADE, top, true, -995);
      if (b.realm === 'hell' && top > 0) strip(b.ground, top - FADE, top, top, false, -995);
    }
    // the rift: a band of open sky between the realms (the Abyss); the realms fade into it from either side
    scene.add.tileSprite(0, RIFT_Y - RH, W / scale, (RH * 2) / scale, 'gr_rift').setOrigin(0).setScale(scale).setDepth(-1001);
    for (let i = 0; i < 24; i++) {
      this.props.push(scene.add.image((i / 24) * W + Phaser.Math.Between(-30, 30), RIFT_Y + Phaser.Math.Between(-10, 10), 'soft')
        .setScale(Phaser.Math.FloatBetween(2.5, 4), 1.1).setTint(i % 3 ? 0x8a5cff : 0x4a6aff).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(-980));
    }
    // void shards drift over the rift
    for (let i = 0; i < 26; i++) {
      const sx = Phaser.Math.Between(60, W - 60), sy = RIFT_Y + Phaser.Math.Between(-RH - 40, RH + 40);
      const shard = scene.add.image(sx, sy, 'pr_void_shard').setScale(Phaser.Math.FloatBetween(0.25, 0.45)).setDepth(sy).setRotation(Phaser.Math.FloatBetween(-0.4, 0.4));
      scene.tweens.add({ targets: shard, y: sy - 8, rotation: shard.rotation + 0.2, duration: Phaser.Math.Between(1800, 3200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.props.push(shard);
    }
    const crack = scene.add.graphics().setDepth(-979);
    crack.lineStyle(3, 0xc9a2ff, 0.9);
    crack.beginPath();
    crack.moveTo(0, RIFT_Y);
    for (let x = 0; x <= W; x += 40) crack.lineTo(x, RIFT_Y + Math.sin(x * 0.013) * 10 + Phaser.Math.Between(-5, 5));
    crack.strokePath();
    // world edge
    const edge = scene.add.graphics().setDepth(9800);
    edge.fillStyle(0x05030a, 1);
    const m = 400;
    edge.fillRect(-m, -m, W + 2 * m, m); edge.fillRect(-m, H, W + 2 * m, m);
    edge.fillRect(-m, 0, m, H); edge.fillRect(W, 0, m, H);

    const rnd = new Phaser.Math.RandomDataGenerator([String(Math.random())]);
    const inBand = (b: BiomeDef, margin: number) => {
      const c = bandCenter(b);
      return { x: rnd.between(40, W - 40), y: rnd.between(Math.max(40, c - BAND / 2 + margin), Math.min(H - 40, c + BAND / 2 - margin)) };
    };
    const nearSpawn = (x: number, y: number, r: number) => Math.hypot(x - W / 2, y - RIFT_Y) < r;

    for (const b of BIOMES) {
      // pools first so props and POIs avoid them
      if (b.pools) for (let i = 0; i < b.pools.count; i++) {
        const { x, y } = inBand(b, 60);
        if (nearSpawn(x, y, 300)) continue;
        this.addPool(b.pools.kind, x, y, rnd.between(b.pools.r[0], b.pools.r[1]));
      }
      // props
      const total = b.props.reduce((s, p) => s + p[1], 0);
      for (let i = 0; i < 150; i++) {
        let r = rnd.frac() * total, pick = b.props[0];
        for (const p of b.props) { r -= p[1]; if (r <= 0) { pick = p; break; } }
        const { x, y } = inBand(b, 20);
        if (nearSpawn(x, y, 120)) continue;
        if (biomeAt(x, y) !== b) continue;
        const [key, , s0, s1] = pick;
        const flat = key === 'pr_flower' || key === 'pr_grass' || key === 'pr_cloud' || key === 'pr_bone' || key === 'pr_vent' || key === 'pr_reeds' || key === 'pr_lily';
        const im = scene.add.image(x, y, key).setScale(rnd.realInRange(s0, s1) / TS).setDepth(flat ? -900 : y).setFlipX(rnd.frac() < 0.5);
        if (!flat) im.setOrigin(0.5, 0.9);
        if (key === 'pr_cloud') im.setAlpha(0.8);
        if (key === 'pr_bone') im.setRotation(rnd.realInRange(-1, 1));
        this.props.push(im);
        if (Quality.low) continue;
        if (key === 'pr_vent' || key === 'pr_brazier') this.props.push(scene.add.image(x, y - (key === 'pr_brazier' ? 18 : 0), 'soft').setScale(1.2).setTint(key === 'pr_vent' ? 0xff4a1a : 0xffd86a).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(-899));
        if (key === 'pr_lantern' || key === 'pr_halo_stone') this.props.push(scene.add.image(x, y - im.displayHeight * 0.75, 'soft').setScale(0.9).setTint(0xfff0a0).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 1));
        if (key === 'pr_ember_rock' || key === 'pr_spire') this.props.push(scene.add.image(x, y - im.displayHeight * 0.3, 'soft').setScale(0.9).setTint(0xff4a1a).setAlpha(0.22).setBlendMode(Phaser.BlendModes.ADD).setDepth(-899));
        if (key === 'pr_crystal') this.props.push(scene.add.image(x, y - 14, 'soft').setScale(1).setTint(0x9ab8ff).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(-899));
      }
      // points of interest: two per biome, one close to the start in the first band of each realm
      const ids = Phaser.Utils.Array.Shuffle([...b.pois]);
      for (let k = 0; k < 2; k++) {
        const def = POI_MAP[ids[k % ids.length]];
        for (let tries = 0; tries < 40; tries++) {
          let { x, y } = inBand(b, 90);
          if (b.depth === 0 && k === 0) { x = W / 2 + rnd.between(-450, 450); y = b.realm === 'heaven' ? RIFT_Y - rnd.between(320, 480) : RIFT_Y + rnd.between(320, 480); }
          if (nearSpawn(x, y, 260)) continue;
          if (biomeAt(x, y) !== b) continue;
          if (this.pois.some((p) => Math.hypot(p.x - x, p.y - y) < 500)) continue;
          if (this.pools.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 70)) continue;
          this.addPoi(def, b, x, y);
          break;
        }
      }
    }
  }

  private addPoi(def: PoiDef, biome: BiomeDef, x: number, y: number) {
    const s = this.scene;
    const glow = s.add.image(x, y - 10, 'soft').setScale(2.2).setTint(def.glow).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD).setDepth(-870);
    const img = s.add.image(x, y, def.texture).setOrigin(0.5, 0.85).setScale(1 / TS).setDepth(y);
    const marker = s.add.image(x, y - img.displayHeight - 6, 'ic_poi').setScale(0.22).setTint(def.glow).setDepth(y + 1);
    s.tweens.add({ targets: marker, y: marker.y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    s.tweens.add({ targets: glow, alpha: 0.15, duration: 1100, yoyo: true, repeat: -1 });
    this.pois.push({ def, biome, x, y, used: false, img, glow, marker });
  }
}

export function buildWorld(scene: Phaser.Scene): World {
  const w = new World(scene);
  w.build();
  return w;
}
