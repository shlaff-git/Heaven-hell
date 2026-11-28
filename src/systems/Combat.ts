import { FOOD_MAP } from '../data/foods';
import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import { Sfx } from '../core/Audio';

export interface HitOpts {
  raw?: boolean;       // skip damage multiplier (already-scaled DOT ticks)
  crit?: boolean;      // can crit (default true)
  kx?: number;         // knockback direction
  ky?: number;
  knock?: number;      // knockback strength
  color?: number;
  burn?: number;       // burn dps to apply (3s)
  bleed?: number;      // bleed dps to apply (4s)
  slow?: number;       // seconds
  stun?: number;       // seconds
  source?: string;
}

/** Central damage pipeline: every hit on an enemy or the player goes through here. */
export class Combat {
  constructor(private sc: GameScene) {}

  damageEnemy(e: Enemy, amount: number, o: HitOpts = {}) {
    if (!e.active || amount <= 0) return;
    const p = this.sc.player;
    const s = p.stats;
    let dmg = o.raw ? amount : amount * s.damage;
    let crit = false;
    if (o.crit !== false && Math.random() < s.critChance) { dmg *= s.critMult; crit = true; }
    e.hp -= dmg;
    this.sc.run.damageDealt += dmg;
    const isBoss = e.def.behaviour === 'boss';
    if (o.source !== 'burn' && o.source !== 'bleed') e.flash = 0.07;
    if (o.knock && o.kx !== undefined && o.ky !== undefined) {
      const k = o.knock * (isBoss ? 0.08 : e.elite ? 0.4 : 1);
      e.kx += o.kx * k; e.ky += o.ky * k;
    }
    if (o.burn) { e.burn = Math.max(e.burn, o.burn * s.damage); e.burnT = 3; }
    if (o.bleed) { e.bleed = Math.max(e.bleed, o.bleed * s.damage); e.bleedT = 4; }
    if (o.slow) e.slow = Math.max(e.slow, o.slow);
    if (o.stun && !isBoss) e.stun = Math.max(e.stun, o.stun);
    const ls = s.lifesteal + p.buffs.lifesteal;
    if (ls > 0) p.heal(dmg * ls);
    this.sc.fx.number(e.x, e.y - e.r, dmg, crit, o.color);
    if (o.source !== 'burn' && o.source !== 'bleed') Sfx.hit();
    if (e.hp <= 0) this.kill(e);
  }

  kill(e: Enemy) {
    const sc = this.sc;
    const def = e.def;
    sc.run.kills++;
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
    sc.enemies.despawn(e);
    if (wasBoss) sc.onBossDefeated(e.x, e.y);
  }

  hurtPlayer(amount: number, sx: number, sy: number) {
    const p = this.sc.player;
    if (!p.alive || p.invuln > 0 || p.hurtCooldown > 0) return;
    const dmg = amount * (1 - p.stats.armor);
    p.hp -= dmg;
    p.hurtCooldown = 0.6;
    this.sc.run.damageTaken += dmg;
    const dx = p.x - sx, dy = p.y - sy;
    const d = Math.hypot(dx, dy) || 1;
    p.vx += (dx / d) * 260; p.vy += (dy / d) * 260;
    p.visual.flash();
    this.sc.fx.number(p.x, p.y - 16, dmg, false, 0xff4a4a);
    this.sc.fx.shake(140, 0.008);
    this.sc.hud?.hurtFlash();
    Sfx.hurt();
    if (p.hp <= 0) { p.hp = 0; this.sc.onPlayerDeath(); }
  }
}
