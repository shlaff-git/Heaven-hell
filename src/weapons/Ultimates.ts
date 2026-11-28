import type { GameScene } from '../scenes/GameScene';
import type { Enemy } from '../entities/Enemy';
import { Sfx } from '../core/Audio';

/** Active ultimate abilities (one per run). Triggered by the ULT button. */
export abstract class Ultimate {
  level = 1;
  timer = 0;
  constructor(public id: string, protected sc: GameScene) {}
  abstract baseCooldown(): number;
  get cooldown() { return this.baseCooldown() * this.sc.player.stats.cooldownMult; }
  get ready() { return this.timer <= 0; }
  get progress() { return this.ready ? 1 : 1 - this.timer / this.cooldown; }
  update(dt: number) { if (this.timer > 0) this.timer -= dt; }
  tryCast(): boolean {
    if (!this.ready || !this.sc.player.alive) return false;
    this.timer = this.cooldown;
    this.cast();
    this.sc.run.ultsCast++;
    Sfx.ult();
    return true;
  }
  protected abstract cast(): void;
}

export class Judgement extends Ultimate {
  private tmp: Enemy[] = [];
  constructor(sc: GameScene) { super('judgement', sc); this.timer = 4; }
  baseCooldown() { return this.level >= 2 ? 22 : 28; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const R = (this.level >= 2 ? 190 : 150) * p.stats.range;
    const dmg = this.level >= 2 ? 90 : 60;
    sc.fx.glow(p.x, p.y, R * 0.9, 0xfff0a0, 0.6, 1);
    sc.fx.ring(p.x, p.y, 10, R, 0xffe9a0, 0.5);
    sc.fx.ring(p.x, p.y, 10, R * 0.7, 0xffffff, 0.4);
    sc.fx.burst(p.x, p.y, 0xfff0a0, 40, true);
    sc.fx.shake(300, 0.01);
    for (const e of sc.enemies.inRadius(p.x, p.y, R, this.tmp).slice()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
      sc.combat.damageEnemy(e, dmg, { kx: dx / d, ky: dy / d, knock: 520, stun: 0.4, color: 0xfff0a0 });
    }
    // purify enemy projectiles
    for (const pr of sc.projectiles.active) if (pr.kind === 'enemy' && Math.hypot(pr.x - p.x, pr.y - p.y) < R) pr.life = 0.01;
    p.heal(p.stats.maxHp * 0.15);
    if (this.level >= 3) sc.projectiles.hazard('sacred', p.x, p.y, 90 * p.stats.range, 22, 5);
  }
}

export class Howl extends Ultimate {
  private tmp: Enemy[] = [];
  constructor(sc: GameScene) { super('howl', sc); this.timer = 4; }
  baseCooldown() { return 26; }
  protected cast() {
    const sc = this.sc, p = sc.player;
    const dur = this.level >= 2 ? 8 : 6;
    p.buffs = { attackSpeed: 2, lifesteal: 0.08, speed: this.level >= 2 ? 1.3 : 1, timer: dur };
    sc.fx.ring(p.x, p.y, 10, 170, 0xff3a1a, 0.5);
    sc.fx.burst(p.x, p.y, 0xff5a2a, 30, true);
    sc.fx.shake(250, 0.009);
    for (const e of sc.enemies.inRadius(p.x, p.y, 170 * p.stats.range, this.tmp).slice()) {
      e.fear = 2.5;
      if (this.level >= 3) sc.combat.damageEnemy(e, 40, { burn: 10, color: 0xff8a3a });
    }
  }
}

export const ULTIMATES: Record<string, new (sc: GameScene) => Ultimate> = {
  judgement: Judgement,
  howl: Howl,
};
