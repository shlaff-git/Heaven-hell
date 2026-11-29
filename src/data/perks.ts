import type { Rarity } from '../core/types';
import type { Stats } from '../core/Stats';
import type { EvolutionDef } from './evoTypes';

/**
 * RARITY PERKS
 * ------------
 * Epic and legendary rolls do more than make an evolution stronger: each one also grants a small
 * extra perk, so a high roll feels different, not just bigger. Perks stack if taken more than once.
 *  - attack / ultimate cards: that attack recharges faster (legendary also adds crit chance)
 *  - every other card: a boon themed on the card's realm
 */
export interface Perk {
  id: string;
  name: string;
  desc: string;
  /** recharge speed bonus for the evolution's own attack */
  haste?: number;
  apply?: (s: Stats) => void;
}

const P = (id: string, name: string, desc: string, extra: Partial<Perk> = {}): Perk => ({ id, name, desc, ...extra });

export const PERKS: Record<string, Perk> = {
  quickened: P('quickened', 'Quickened', 'attacks 15% faster', { haste: 0.15 }),
  exalted: P('exalted', 'Exalted', 'attacks 25% faster, +5% crit chance', { haste: 0.25, apply: (s) => { s.critChance += 0.05; } }),
  blessed: P('blessed', 'Blessed', '+20 max health', { apply: (s) => { s.maxHp += 20; } }),
  haloed: P('haloed', 'Haloed', '+1 recharging holy shield', { apply: (s) => { s.shieldCharges += 1; } }),
  savage: P('savage', 'Savage', '+6% damage', { apply: (s) => { s.damage *= 1.06; } }),
  bloodthirst: P('bloodthirst', 'Bloodthirst', 'heal 3% of damage dealt', { apply: (s) => { s.lifesteal += 0.03; } }),
  fleet: P('fleet', 'Fleet', '+6% movement speed', { apply: (s) => { s.moveSpeed *= 1.06; } }),
  phasing: P('phasing', 'Phasing', '+1 dash charge', { apply: (s) => { s.dashCharges += 1; } }),
  voidtouched: P('voidtouched', 'Voidtouched', '+8% attack speed', { apply: (s) => { s.attackSpeed *= 1.08; } }),
  unbound: P('unbound', 'Unbound', '+1 dash charge, +5% movement speed', { apply: (s) => { s.dashCharges += 1; s.moveSpeed *= 1.05; } }),
};

/** The perk an evolution grants when taken at this rarity (none below epic). */
export function perkFor(def: EvolutionDef | undefined, rarity: Rarity): Perk | null {
  if (!def || (rarity !== 'epic' && rarity !== 'legendary')) return null;
  const leg = rarity === 'legendary';
  if (def.weapon || def.ultimate) return PERKS[leg ? 'exalted' : 'quickened'];
  switch (def.affinity) {
    case 'heaven': return PERKS[leg ? 'haloed' : 'blessed'];
    case 'hell': return PERKS[leg ? 'bloodthirst' : 'savage'];
    case 'abyss': return PERKS[leg ? 'unbound' : 'voidtouched'];
    default: return PERKS[leg ? 'phasing' : 'fleet'];
  }
}
