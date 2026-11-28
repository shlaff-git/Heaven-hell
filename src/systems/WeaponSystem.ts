import { EVOLUTION_MAP } from '../data/evolutions';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { SaveManager } from '../core/SaveManager';
import { Sfx } from '../core/Audio';
import type { Weapon } from '../weapons/Weapon';
import { Bite } from '../weapons/Bite';
import { Orbs } from '../weapons/Orbs';
import { FireSpit } from '../weapons/FireSpit';
import { Spines } from '../weapons/Spines';
import { Smite } from '../weapons/Smite';
import { EmberTrail } from '../weapons/EmberTrail';
import { ULTIMATES, type Ultimate } from '../weapons/Ultimates';

/** Registry: evolution `weapon` id → implementation. Add new weapons here. */
const WEAPONS: Record<string, new (sc: GameScene) => Weapon> = {
  orbs: Orbs,
  firespit: FireSpit,
  spines: Spines,
  smite: Smite,
};

export class WeaponSystem {
  private sc: GameScene;
  bite: Bite;
  weapons = new Map<string, Weapon>();
  ember: EmberTrail | null = null;
  ult: Ultimate | null = null;
  ramLevel = 0;
  private rammed = new Set<number>();
  private shockwaveUsed = false;
  private tmp: Enemy[] = [];
  private wasDashing = false;

  constructor(sc: GameScene) {
    this.sc = sc;
    this.bite = new Bite(sc);
  }

  /** Re-create weapon instances from the current evolution build. */
  sync() {
    const evo = this.sc.evo;
    for (const id of evo.order) {
      const def = EVOLUTION_MAP[id];
      const lvl = evo.level(id);
      if (def.weapon && WEAPONS[def.weapon]) {
        let w = this.weapons.get(def.weapon);
        if (!w) { w = new WEAPONS[def.weapon](this.sc); this.weapons.set(def.weapon, w); }
        w.level = lvl;
      }
      if (def.ultimate && ULTIMATES[def.ultimate]) {
        if (!this.ult || this.ult.id !== def.ultimate) this.ult = new ULTIMATES[def.ultimate](this.sc);
        this.ult.level = lvl;
      }
    }
    const el = evo.level('ember_trail');
    if (el && !this.ember) this.ember = new EmberTrail(this.sc);
    if (this.ember) this.ember.level = el;
    this.ramLevel = evo.level('ram_horns');
  }

  /**
   * Direction for directional attacks: manual aim if the right thumb is aiming, otherwise the nearest
   * enemy (auto-attack). Returns null when nothing should be attacked.
   */
  aim(range: number): number | null {
    const sc = this.sc;
    const inp = sc.inputState;
    const p = sc.player;
    if (inp.aiming) return Math.atan2(inp.aimY, inp.aimX);
    if (!SaveManager.settings.autoAttack) return null;
    const t = sc.enemies.nearest(p.x, p.y, range);
    return t ? Math.atan2(t.y - p.y, t.x - p.x) : null;
  }

  onDashStart() {
    const sc = this.sc, p = sc.player;
    this.rammed.clear();
    this.shockwaveUsed = false;
    if (sc.evo.level('feather_wings') >= 5) {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        sc.projectiles.playerShot('feather', p.x, p.y, a, 260, 12, { pierce: 1, texture: 'feather', r: 5, life: 0.5, scale: 1.2 });
      }
    }
    if (sc.evo.level('feather_wings') >= 3) p.invuln = Math.max(p.invuln, 0.45);
  }

  ram(e: Enemy) {
    if (this.rammed.has(e.id)) return;
    this.rammed.add(e.id);
    const sc = this.sc, p = sc.player;
    const l = this.ramLevel;
    const dmg = 18 * (1 + (l >= 2 ? 0.6 : 0) + (l >= 4 ? 0.6 : 0)) * (0.8 + 0.2 * p.stats.size);
    sc.combat.damageEnemy(e, dmg, { kx: p.dashDX, ky: p.dashDY, knock: 420, stun: l >= 4 ? 0.6 : 0.15, color: 0xffb0a0 });
    sc.fx.burst(e.x, e.y, 0xff8a6a, 8, true);
    sc.fx.shake(70, 0.004);
    if (l >= 5 && !this.shockwaveUsed) {
      this.shockwaveUsed = true;
      sc.fx.ring(p.x, p.y, 10, 70, 0xff6a3a, 0.3);
      for (const o of sc.enemies.inRadius(p.x, p.y, 70, this.tmp).slice()) {
        if (o === e) continue;
        const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
        sc.combat.damageEnemy(o, dmg * 0.6, { kx: dx / d, ky: dy / d, knock: 300 });
      }
    }
  }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    if (p.dashing && !this.wasDashing) this.onDashStart();
    this.wasDashing = p.dashing;
    this.bite.update(dt);
    for (const w of this.weapons.values()) w.update(dt);
    this.ember?.update(dt);
    if (this.ult) {
      this.ult.update(dt);
      if (sc.inputState.ultQueued) this.ult.tryCast();
    }
    sc.inputState.ultQueued = false;
    void Sfx;
  }
}
