import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';

/** Starspawn (Abyss): marks enemies, then cosmic tendrils erupt beneath them. */
export class Starspawn extends BaseWeapon {
  private pending: { e: Enemy; x: number; y: number; t: number }[] = [];
  constructor(sc: GameScene) { super('starspawn', sc); this.cd = 1.5; }

  update(dt: number) {
    const sc = this.sc, p = sc.player;
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const m = this.pending[i];
      m.t -= dt;
      if (m.e.active) { m.x = m.e.x; m.y = m.e.y; }
      if (m.t > 0) continue;
      this.pending.splice(i, 1);
      sc.fx.sprite('pt_tentacle', m.x, m.y + 6, { life: 0.45, s0: 0.15, s1: 0.75, tint: 0x9a6aff, alpha: 1, normal: true, depth: m.y + 5 });
      sc.fx.burst(m.x, m.y, 0x8a5cff, 10, true);
      for (const e of sc.enemies.inRadius(m.x, m.y, 24, []).slice()) sc.combat.damageEnemy(e, this.dmg(40 * (this.level >= 3 ? 1.5 : 1)), { stun: 1, color: 0xc9a2ff, source: 'starspawn' });
    }
    this.tickCd(dt);
    if (this.cd > 0) return;
    const cands = sc.enemies.inRadius(p.x, p.y, 260 * p.stats.range, []);
    if (!cands.length) return;
    this.cd = this.level >= 4 ? 2.4 : 3.2;
    const n = this.lv([3, 5, 5, 8]);
    for (let i = 0; i < n && cands.length; i++) {
      const e = cands.splice((Math.random() * cands.length) | 0, 1)[0];
      this.pending.push({ e, x: e.x, y: e.y, t: 0.45 });
      sc.fx.glow(e.x, e.y, 16, 0x8a5cff, 0.45);
    }
  }
}
