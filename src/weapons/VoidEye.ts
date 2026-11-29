import Phaser from 'phaser';
import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { FOOD_MAP } from '../data/foods';
import { TS } from '../config';

/** Void Eye (Abyss): orbiting singularities. Event Horizon synergy: bigger, food-eating, food-dropping. */
export class VoidEye extends BaseWeapon {
  private orbs: { img: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image }[] = [];
  private a = 0;
  private tick = 0;
  private collapse = 4;
  private tmp: Enemy[] = [];
  private lash = 0;
  constructor(sc: GameScene) { super('voideye', sc); }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    const eh = sc.evo.level('event_horizon');
    const n = this.level >= 3 ? 2 : 1;
    while (this.orbs.length < n) {
      const halo = sc.add.image(p.x, p.y, 'soft').setTint(0x8a5cff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6);
      const img = sc.add.image(p.x, p.y, 'pj_void');
      this.orbs.push({ img, halo });
    }
    const size = (1 + (eh ? 0.6 : 0) + (eh >= 3 ? 0.6 : 0)) * p.stats.range;
    const coreR = 14 * size, pullR = 90 * size;
    const pull = this.level >= 2 ? 150 : 100;
    const dps = this.dmg(this.level >= 2 ? 30 : 20);
    this.a += dt * 1.2;
    this.tick -= dt * this.haste;
    const doTick = this.tick <= 0;
    if (doTick) this.tick = 0.25;
    const reach = sc.evo.level('abyssal_reach');
    this.lash -= dt;
    const doLash = reach > 0 && this.lash <= 0;
    if (doLash) this.lash = 0.8;
    this.collapse -= dt;
    const doCollapse = this.level >= 4 && this.collapse <= 0;
    if (doCollapse) this.collapse = 4;
    this.orbs.forEach((o, i) => {
      const ang = this.a + (i / n) * Math.PI * 2;
      const x = p.x + Math.cos(ang) * 72, y = p.y + Math.sin(ang) * 60;
      o.img.setPosition(x, y).setDepth(y + 2).setScale((size * (1 + Math.sin(sc.run.time * 5) * 0.06)) / TS).setRotation(-sc.run.time * 3);
      o.halo.setPosition(x, y).setScale(size * 1.3).setDepth(-20);
      for (const e of sc.enemies.inRadius(x, y, pullR, this.tmp).slice()) {
        if (e.def.behaviour === 'boss') continue;
        const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy) || 1;
        e.pullX += (dx / d) * pull; e.pullY += (dy / d) * pull;
        if (doTick && d < coreR + e.r) {
          sc.combat.damageEnemy(e, dps * 0.25, { crit: false, color: 0xc9a2ff, source: 'void' });
          if (!e.active && eh >= 2 && Math.random() < 0.5) sc.food.spawn(FOOD_MAP[Math.random() < 0.5 ? 'berry' : 'flesh'], x, y, true);
        }
      }
      if (doLash) {
        const targets = sc.enemies.inRadius(x, y, 110, this.tmp).slice().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, reach >= 2 ? 2 : 1);
        for (const e of targets) {
          sc.fx.lash(x, y, e.x, e.y, 0x9a6aff);
          const ddx = x - e.x, ddy = y - e.y, dd = Math.hypot(ddx, ddy) || 1;
          sc.combat.damageEnemy(e, this.dmg(14 * (reach >= 3 ? 1.5 : 1)), { kx: ddx / dd, ky: ddy / dd, knock: e.def.behaviour === 'boss' ? 0 : 260, color: 0xc9a2ff, source: 'void' });
        }
      }
      if (doCollapse) {
        sc.fx.ring(x, y, 6, 70 * size, 0x8a5cff, 0.35);
        for (const e of sc.enemies.inRadius(x, y, 70 * size, this.tmp).slice()) {
          const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
          sc.combat.damageEnemy(e, this.dmg(60), { kx: dx / d, ky: dy / d, knock: 300, color: 0xc9a2ff, source: 'void' });
        }
      }
      if (eh) for (const f of sc.food.active) if (!f.magnet && Math.hypot(f.x - x, f.y - y) < 60 * size) f.magnet = true;
    });
  }

  destroy() { this.orbs.forEach((o) => { o.img.destroy(); o.halo.destroy(); }); }
}
