import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Writhing Tentacles: lashes the nearest enemies. Toxic Tendrils synergy adds poison. */
export class Tentacles extends BaseWeapon {
  constructor(sc: GameScene) { super('tentacles', sc); }

  update(dt: number) {
    this.tickCd(dt);
    if (this.cd > 0) return;
    const sc = this.sc, p = sc.player;
    const toxic = sc.evo.level('toxic_tendrils');
    const n = this.lv([1, 2, 3, 3, 4]) + (toxic ? 1 : 0);
    const reach = (70 + (this.level >= 3 ? 22 : 0)) * p.stats.range * (0.7 + 0.3 * p.stats.size);
    const targets = sc.enemies.inRadius(p.x, p.y, reach, []).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, n);
    if (!targets.length) return;
    this.cd = 1.0;
    const color = toxic ? 0x7aff4a : 0xb070d0;
    for (const e of targets) {
      sc.fx.lash(p.x, p.y, e.x, e.y, color);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      const hits = this.level >= 5 ? 2 : 1;
      for (let h = 0; h < hits; h++) {
        sc.combat.damageEnemy(e, this.dmg(12), { slow: 0.6, poison: toxic ? 4 : 0, source: 'tentacles', color: toxic ? 0xa8ff8a : 0xe0b0ff });
        if (!e.active) break;
      }
      if (e.active && this.level >= 4 && e.def.behaviour !== 'boss') { e.kx += (dx / d) * 240; e.ky += (dy / d) * 240; }
      if (toxic >= 2 && Math.random() < 0.3) sc.projectiles.hazard('poison', e.x, e.y, 18, 10, 2);
    }
  }
}
