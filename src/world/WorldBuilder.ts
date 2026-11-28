import Phaser from 'phaser';
import { TS, WORLD } from '../config';
import type { Realm } from '../core/types';
import { BIOMES, BAND, biomeAt, bandCenter, type BiomeDef } from '../data/biomes';
import { POI_MAP, type PoiDef } from '../data/pois';
import { Quality } from '../core/Quality';

export function realmAt(y: number): Realm {
  return y < WORLD.RIFT_Y ? 'heaven' : 'hell';
}

/** Ground colours used to blend the seams between biome bands. */
const GROUND_COLOR: Record<string, number> = {
  gardens: 0x8f9b74, sanctuaries: 0xb8a57a, clouds: 0xc8d8ec, crystal: 0x5a6a9a,
  ashen: 0x2c1c1e, forest: 0x2a1210, marsh: 0x3a0c14, volcanic: 0x1a1210,
};

export interface PoolZone { kind: 'blood' | 'lava' | 'cloudhole'; x: number; y: number; r: number; life: number; img: Phaser.GameObjects.Image; }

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
  private cullT = 0;

  constructor(private scene: Phaser.Scene) {}

  addPool(kind: PoolZone['kind'], x: number, y: number, r: number, life = Infinity) {
    const st = POOL_STYLE[kind];
    const img = this.scene.add.image(x, y, 'pool').setDisplaySize(r * 2.2, r * 1.7).setTint(st.tint).setAlpha(st.alpha).setDepth(-880);
    if (kind === 'lava') {
      const gl = this.scene.add.image(x, y, 'soft').setDisplaySize(r * 3, r * 2.4).setTint(0xff6a1a).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(-879);
      this.props.push(gl);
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
    // ground bands
    for (const b of BIOMES) {
      const c = bandCenter(b);
      const top = Math.max(0, c - BAND / 2 - 60), bottom = Math.min(H, c + BAND / 2 + 60);
      scene.add.tileSprite(0, top, W / scale, (bottom - top) / scale, b.ground).setOrigin(0).setScale(scale).setDepth(b.depth === 0 ? -1000 : -1000 + b.depth * 0.1);
    }
    // seams between bands of the same realm
    const g = scene.add.graphics().setDepth(-990);
    for (const realm of ['heaven', 'hell'] as const) {
      for (let d = 1; d <= 3; d++) {
        const a = BIOMES.find((x) => x.realm === realm && x.depth === d - 1)!, b = BIOMES.find((x) => x.realm === realm && x.depth === d)!;
        const edge = realm === 'heaven' ? RIFT_Y - BAND * d : RIFT_Y + BAND * d;
        const ca = GROUND_COLOR[a.id], cb = GROUND_COLOR[b.id];
        const [top, bot] = realm === 'heaven' ? [cb, ca] : [ca, cb];
        g.fillGradientStyle(top, top, bot, bot, 1, 1, 1, 1);
        g.fillRect(0, edge - 70, W, 140);
      }
    }
    // the rift
    const top = GROUND_COLOR.gardens, mid = 0x2a1440, bot = GROUND_COLOR.ashen;
    g.fillGradientStyle(top, top, mid, mid, 1, 1, 1, 1); g.fillRect(0, RIFT_Y - WORLD.RIFT_HALF, W, WORLD.RIFT_HALF);
    g.fillGradientStyle(mid, mid, bot, bot, 1, 1, 1, 1); g.fillRect(0, RIFT_Y, W, WORLD.RIFT_HALF);
    for (let i = 0; i < 40; i++) {
      scene.add.image((i / 40) * W + Phaser.Math.Between(-20, 20), RIFT_Y + Phaser.Math.Between(-12, 12), 'soft')
        .setScale(Phaser.Math.FloatBetween(2, 3.5), 1).setTint(0x8a5cff).setAlpha(0.35).setBlendMode(Phaser.BlendModes.ADD).setDepth(-980);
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
        const flat = key === 'pr_flower' || key === 'pr_grass' || key === 'pr_cloud' || key === 'pr_bone' || key === 'pr_vent' || key === 'pr_reeds';
        const im = scene.add.image(x, y, key).setScale(rnd.realInRange(s0, s1) / TS).setDepth(flat ? -900 : y).setFlipX(rnd.frac() < 0.5);
        if (!flat) im.setOrigin(0.5, 0.9);
        if (key === 'pr_cloud') im.setAlpha(0.8);
        if (key === 'pr_bone') im.setRotation(rnd.realInRange(-1, 1));
        this.props.push(im);
        if (Quality.low) continue;
        if (key === 'pr_vent' || key === 'pr_brazier') this.props.push(scene.add.image(x, y - (key === 'pr_brazier' ? 18 : 0), 'soft').setScale(1.2).setTint(key === 'pr_vent' ? 0xff4a1a : 0xffd86a).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD).setDepth(-899));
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
    const glow = s.add.image(x, y - 10, 'soft').setScale(2.4).setTint(def.glow).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD).setDepth(-870);
    const img = s.add.image(x, y, def.texture).setOrigin(0.5, 0.85).setScale(1 / TS).setDepth(y);
    const marker = s.add.image(x, y - img.displayHeight - 6, 'ic_poi').setScale(0.22).setTint(def.glow).setDepth(y + 1);
    s.tweens.add({ targets: marker, y: marker.y - 6, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    s.tweens.add({ targets: glow, alpha: 0.25, duration: 1100, yoyo: true, repeat: -1 });
    this.pois.push({ def, biome, x, y, used: false, img, glow, marker });
  }
}

export function buildWorld(scene: Phaser.Scene): World {
  const w = new World(scene);
  w.build();
  return w;
}
