import { FOOD_MAP } from '../data/foods';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';

export interface HitOpts {
  raw?: boolean;       // skip the player's damage multipliers (already-scaled ticks)
  crit?: boolean;      // can crit (default true)
  kx?: number;
  ky?: number;
  knock?: number;
  color?: number;
  burn?: number;       // burn dps (3s)
  bleed?: number;      // bleed dps (4s)
  poison?: number;     // poison stacks (dps, 4s)
  slow?: number;       // seconds
  stun?: number;       // seconds
  /** what dealt the hit: 'bite', 'hook', 'burn', 'bleed', 'poison', weapon ids... Hooks use it to avoid loops. */
  source?: string;
}

const DOT = new Set(['burn', 'bleed', 'poison']);

/** Central damage pipeline: every hit on an enemy or the player goes through here. */
export class Combat {
  constructor(private sc: GameScene) {}

  damageEnemy(e: Enemy, amount: number, o: HitOpts = {}) {
    if (!e.active || amount <= 0) return;
    const sc = this.sc;
    const p = sc.player;
    const s = p.stats;
    const src = o.source ?? 'attack';
    const dot = DOT.has(src);
    let dmg = o.raw ? amount : amount * s.damage * p.buffs.damage;
    let crit = false;
    if (o.crit !== false && !dot) {
      if (p.guaranteedCrits > 0) { crit = true; p.guaranteedCrits--; }
      else crit = Math.random() < s.critChance;
      if (crit) dmg *= s.critMult;
    }
    if (!dot) sc.evo.each('modifyDamage', (h, l) => { dmg = h(sc, l, e, dmg); });
    e.hp -= dmg;
    sc.run.damageDealt += dmg;
    const isBoss = e.def.behaviour === 'boss';
    if (!dot) e.flash = 0.07;
    if (o.knock && o.kx !== undefined && o.ky !== undefined) {
      const k = o.knock * (isBoss ? 0.08 : e.elite ? 0.4 : 1);
      e.kx += o.kx * k; e.ky += o.ky * k;
    }
    if (o.burn) { e.burn = Math.max(e.burn, o.burn * s.damage); e.burnT = 3; }
    if (o.bleed) { e.bleed = Math.max(e.bleed, o.bleed * s.damage); e.bleedT = 4; }
    if (o.poison) { e.poison = Math.min(e.poison + o.poison, 40); e.poisonT = 4; }
    if (o.slow) e.slow = Math.max(e.slow, o.slow);
    if (o.stun && !isBoss) e.stun = Math.max(e.stun, o.stun);
    const ls = s.lifesteal + p.buffs.lifesteal;
    if (ls > 0 && !dot) this.heal(dmg * ls);
    sc.fx.number(e.x, e.y - e.r, dmg, crit, o.color);
    if (!dot) Sfx.hit();
    if (src !== 'hook') sc.evo.each('onHit', (h, l) => { if (e.active) h(sc, l, e, dmg, crit, src); });
    if (e.active && e.hp <= 0) this.kill(e);
  }

  /** Heals the player and notifies healing hooks. */
  heal(amount: number): number {
    return this.sc.player.heal(amount);
  }

  kill(e: Enemy) {
    if (!e.active) return;
    const sc = this.sc;
    const def = e.def;
    sc.run.kills++;
    e.hp = 0;
    const color = def.realm === 'heaven' ? 0xffe9a0 : def.realm === 'hell' ? 0xff6a3a : 0xb080ff;
    sc.fx.burst(e.x, e.y, color, e.elite || def.behaviour === 'boss' ? 40 : 10);
    Sfx.kill();
    for (const [foodId, chance] of def.drops) {
      if (Math.random() < chance) {
        const f = FOOD_MAP[foodId];
        if (f) sc.food.spawn(f, e.x + (Math.random() - 0.5) * e.r * 1.6, e.y + (Math.random() - 0.5) * e.r * 1.6, true);
      }
    }
    if (e.elite) {
      for (let i = 0; i < 3; i++) sc.food.spawn(FOOD_MAP.crystal, e.x + (Math.random() - 0.5) * 40, e.y + (Math.random() - 0.5) * 40, true);
      sc.run.essence += 3;
    }
    if (def.essence) sc.run.essence += def.essence;
    sc.gainXp(def.xp * sc.richness);
    const wasBoss = def.behaviour === 'boss';
    const x = e.x, y = e.y;
    sc.evo.each('onKill', (h, l) => h(sc, l, e));
    sc.enemies.despawn(e);
    if (wasBoss) sc.onBossDefeated(x, y);
  }

  hurtPlayer(amount: number, sx: number, sy: number) {
    const sc = this.sc;
    const p = sc.player;
    if (!p.alive || p.invuln > 0 || p.hurtCooldown > 0) return;
    if (p.shield > 0) {
      p.shield--;
      p.hurtCooldown = 0.6;
      sc.fx.ring(p.x, p.y, 10, 40, 0xfff0a0, 0.35);
      sc.fx.burst(p.x, p.y, 0xfff0a0, 14, true);
      if (sc.evo.level('gilded_scales') >= 4) for (const e of sc.enemies.inRadius(p.x, p.y, 90, [])) e.slow = Math.max(e.slow, 2);
      Sfx.zap();
      return;
    }
    const dmg = amount * (1 - p.stats.armor);
    p.hp -= dmg;
    p.hurtCooldown = 0.6;
    sc.run.damageTaken += dmg;
    const dx = p.x - sx, dy = p.y - sy;
    const d = Math.hypot(dx, dy) || 1;
    const kb = sc.evo.level('iron_shell') >= 3 ? 130 : 260;
    p.vx += (dx / d) * kb; p.vy += (dy / d) * kb;
    p.visual.flash();
    sc.fx.number(p.x, p.y - 16, dmg, false, 0xff4a4a);
    sc.fx.shake(140, 0.008);
    sc.hud?.hurtFlash();
    Sfx.hurt();
    if (p.hp <= 0) {
      let saved = false;
      sc.evo.each('onLethal', (h, l) => { if (!saved) saved = h(sc, l); });
      if (!saved) { p.hp = 0; sc.onPlayerDeath(); return; }
    }
    sc.evo.each('onHurt', (h, l) => h(sc, l, dmg, sx, sy));
  }
}
