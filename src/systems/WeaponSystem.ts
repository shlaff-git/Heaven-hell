import { EVOLUTION_MAP } from '../data/evolutions';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { SaveManager } from '../core/SaveManager';
import type { Weapon } from '../weapons/Weapon';
import { Bite } from '../weapons/Bite';
import { Orbs } from '../weapons/Orbs';
import { FireSpit } from '../weapons/FireSpit';
import { Spines } from '../weapons/Spines';
import { Smite } from '../weapons/Smite';
import { EmberTrail } from '../weapons/EmberTrail';
import { Tentacles } from '../weapons/Tentacles';
import { HolyLance } from '../weapons/HolyLance';
import { BloodNova } from '../weapons/BloodNova';
import { SpectralBlades } from '../weapons/SpectralBlades';
import { Cherubs, Imps } from '../weapons/Familiars';
import { TailWhip } from '../weapons/TailWhip';
import { Mines } from '../weapons/Mines';
import { RadiantPulse } from '../weapons/RadiantPulse';
import { VoidEye } from '../weapons/VoidEye';
import { Starspawn } from '../weapons/Starspawn';
import { DragonBreath } from '../weapons/DragonBreath';
import { ULTIMATES, type Ultimate } from '../weapons/Ultimates';

/** Registry: evolution `weapon` id → implementation. Add new weapons here. */
const WEAPONS: Record<string, new (sc: GameScene) => Weapon> = {
  orbs: Orbs, firespit: FireSpit, spines: Spines, smite: Smite, tentacles: Tentacles, lance: HolyLance,
  bloodnova: BloodNova, blades: SpectralBlades, cherubs: Cherubs, imps: Imps, tail: TailWhip, mines: Mines,
  pulse: RadiantPulse, voideye: VoidEye, starspawn: Starspawn, dragon: DragonBreath,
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
    // drop weapons whose evolution was lost (demon altar trades)
    for (const [wid, w] of this.weapons) {
      const owner = evo.order.find((id) => EVOLUTION_MAP[id].weapon === wid);
      if (!owner) { w.destroy?.(); this.weapons.delete(wid); }
    }
    if (this.ult && !evo.order.some((id) => EVOLUTION_MAP[id].ultimate === this.ult!.id)) this.ult = null;
    for (const id of evo.order) {
      const def = EVOLUTION_MAP[id];
      const lvl = evo.level(id);
      if (def.weapon && WEAPONS[def.weapon]) {
        let w = this.weapons.get(def.weapon);
        if (!w) { w = new WEAPONS[def.weapon](this.sc); this.weapons.set(def.weapon, w); }
        w.level = lvl;
        w.branch = evo.branch(id);
        w.power = evo.potency(id);
        w.haste = evo.haste(id);
      }
      if (def.ultimate && ULTIMATES[def.ultimate]) {
        if (!this.ult || this.ult.id !== def.ultimate) this.ult = new ULTIMATES[def.ultimate](this.sc);
        this.ult.level = lvl;
        this.ult.power = evo.potency(id);
        this.ult.haste = evo.haste(id);
      }
    }
    const el = evo.level('ember_trail');
    if (el && !this.ember) this.ember = new EmberTrail(this.sc);
    if (this.ember) this.ember.level = el;
    this.ramLevel = evo.level('ram_horns');
    const p = this.sc.player;
    p.teleportDash = evo.level('blink') > 0;
    p.burrowDash = evo.level('burrow_dash') > 0;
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
    // focus a boss in range unless something is right on top of you
    const boss = sc.enemies.boss;
    if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) < range + boss.r && !sc.enemies.nearest(p.x, p.y, 50, (e) => e !== boss && e.damage > 0)) {
      return Math.atan2(boss.y - p.y, boss.x - p.x);
    }
    const t = sc.enemies.nearest(p.x, p.y, range);
    return t ? Math.atan2(t.y - p.y, t.x - p.x) : null;
  }

  private onDashStart() {
    const sc = this.sc, p = sc.player;
    this.rammed.clear();
    this.shockwaveUsed = false;
    const wl = sc.evo.level('feather_wings'), wb = sc.evo.branch('feather_wings');
    if (wl >= 3 && wb === 'a') p.invuln = Math.max(p.invuln, 0.55);
    if (wl >= 5 && wb === 'a') {
      for (let i = 0; i < 10; i++) sc.projectiles.playerShot('feather', p.x, p.y, (i / 10) * Math.PI * 2, 260, 12 * sc.evo.potency('feather_wings'), { pierce: 1, texture: 'feather', r: 5, life: 0.5, scale: 1.2 });
    }
    if (wl >= 3 && wb === 'b') {
      const r = wl >= 4 ? 95 : 75;
      sc.fx.ring(p.x, p.y, 10, r, 0xbfe8ff, 0.3);
      for (const e of sc.enemies.inRadius(p.x, p.y, r, this.tmp).slice()) {
        const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
        sc.combat.damageEnemy(e, wl >= 5 ? 30 : 4, { kx: dx / d, ky: dy / d, knock: wl >= 4 ? 560 : 420, slow: wl >= 5 ? 1.5 : 0, color: 0xdff4ff, source: 'hook' });
      }
    }
    sc.evo.each('onDashStart', (h, l, def) => h(sc, l, sc.evo.branch(def.id)));
  }

  ram(e: Enemy) {
    if (this.rammed.has(e.id)) return;
    this.rammed.add(e.id);
    const sc = this.sc, p = sc.player;
    const l = this.ramLevel, b = sc.evo.branch('ram_horns');
    let dmg = 18 * (1 + (l >= 2 ? 0.6 : 0)) * (0.8 + 0.2 * p.stats.size) * sc.evo.potency('ram_horns');
    if (l >= 3 && b === 'a') dmg *= 2;
    sc.combat.damageEnemy(e, dmg, { kx: p.dashDX, ky: p.dashDY, knock: 420, stun: l >= 3 && b === 'a' ? 0.7 : 0.15, bleed: l >= 3 && b === 'b' ? 14 : 0, color: 0xffb0a0, source: 'ram' });
    sc.fx.burst(e.x, e.y, 0xff8a6a, 8, true);
    sc.fx.shake(70, 0.004);
    if (l >= 5 && b === 'b' && !e.active) {
      sc.fx.glow(e.x, e.y, 40, 0xc8102a, 0.3);
      for (const o of sc.enemies.inRadius(e.x, e.y, 45, this.tmp).slice()) sc.combat.damageEnemy(o, dmg * 0.6, { bleed: 10, source: 'hook', color: 0xff6070 });
    }
    if (l >= 5 && b === 'a' && !this.shockwaveUsed) {
      this.shockwaveUsed = true;
      sc.fx.ring(p.x, p.y, 10, 80, 0xff6a3a, 0.3);
      for (const o of sc.enemies.inRadius(p.x, p.y, 80, this.tmp).slice()) {
        if (o === e) continue;
        const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1;
        sc.combat.damageEnemy(o, dmg * 0.6, { kx: dx / d, ky: dy / d, knock: 300, stun: 0.5, source: 'hook' });
      }
    }
  }

  update(dt: number) {
    const sc = this.sc;
    const p = sc.player;
    if (p.dashing && !this.wasDashing) this.onDashStart();
    if (!p.dashing && this.wasDashing) sc.evo.each('onDashEnd', (h, l, def) => h(sc, l, sc.evo.branch(def.id)));
    this.wasDashing = p.dashing;
    this.bite.update(dt);
    for (const w of this.weapons.values()) w.update(dt);
    this.ember?.update(dt);
    if (this.ult) {
      this.ult.update(dt);
      if (sc.inputState.ultQueued) this.ult.tryCast();
    }
    sc.inputState.ultQueued = false;
  }
}
