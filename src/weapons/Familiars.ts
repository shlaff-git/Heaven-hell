import { BaseWeapon } from './Weapon';
import type { GameScene } from '../scenes/GameScene';

/** Permanent summons: Cherub Familiar (holy shooters) and Imp Familiar (burning biters). */
export class Cherubs extends BaseWeapon {
  constructor(sc: GameScene) { super('cherubs', sc); }
  update() {
    const sc = this.sc;
    const want = this.lv([1, 1, 2, 2, 3]) + (sc.evo.level('plague_choir') >= 2 ? 1 : 0);
    const o = { damage: this.dmg(9 * (this.level >= 2 ? 1.35 : 1)), cooldown: (this.level >= 4 ? 0.7 : 1.0) / this.haste, pierce: this.level >= 5 ? 1 : 0 };
    while (sc.allies.count('cherubs') < want) sc.allies.summon('cherub', 'cherubs', o);
    sc.allies.configure('cherubs', o);
  }
}

export class Imps extends BaseWeapon {
  constructor(sc: GameScene) { super('imps', sc); }
  update() {
    const sc = this.sc;
    const want = this.lv([1, 2, 2, 3, 4]) + (sc.evo.level('imp_artillery') >= 3 ? 1 : 0);
    const o = { damage: this.dmg(10 * (this.level >= 3 ? 1.4 : 1)), cooldown: 0.55 / this.haste, burn: 6, explodeOnHit: this.level >= 5 };
    while (sc.allies.count('imps') < want) sc.allies.summon('imp', 'imps', o);
    sc.allies.configure('imps', o);
  }
}
