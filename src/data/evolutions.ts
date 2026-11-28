import type { Affinity, Category, Rarity } from '../core/types';
import type { Stats } from '../core/Stats';

/**
 * DATA-DRIVEN EVOLUTIONS
 * ----------------------
 * Each evolution is a plain object. To add one, append to EVOLUTIONS:
 *  - `apply(stats, level)` mutates a fresh copy of base stats (pure stat effects)
 *  - `weapon` grants a weapon behaviour (implemented in /weapons) scaled by level
 *  - `ultimate` grants an active ability (implemented in /weapons/ultimates)
 *  - `part` names the visual mutation drawn on the creature (implemented in /gfx/PlayerVisual)
 *  - `requires` / `excludes` / `hidden` control when it can be offered
 */
export interface EvolutionDef {
  id: string;
  name: string;
  category: Category;
  affinity: Affinity;
  rarity: Rarity;
  maxLevel: number;
  /** Description of each level (index 0 = level 1). */
  levels: string[];
  /** Short flavour text shown in the codex. */
  flavor: string;
  icon: string;          // texture key
  part?: string;         // visual part id
  weapon?: string;       // weapon id
  ultimate?: string;     // ultimate id
  apply?: (s: Stats, level: number) => void;
  requires?: string[];   // all must be owned
  excludes?: string[];   // none may be owned
  hidden?: boolean;      // not shown in codex until discovered
  weight?: number;       // offer weight multiplier (default 1)
  minPlayerLevel?: number;
  tags?: string[];
}

export const EVOLUTIONS: EvolutionDef[] = [
  // ───────────── PASSIVE ─────────────
  {
    id: 'thick_hide', name: 'Thick Hide', category: 'passive', affinity: 'neutral', rarity: 'common', maxLevel: 5,
    icon: 'ic_hide', part: 'plates', flavor: 'Bone plates push up through soft skin.',
    levels: ['+25 max health', '+25 max health, +4% armour', '+30 max health', '+30 max health, +6% armour', '+40 max health, +8% armour'],
    apply: (s, l) => {
      s.maxHp += [25, 50, 80, 110, 150][l - 1];
      s.armor += [0, 0.04, 0.04, 0.1, 0.18][l - 1];
      s.size += 0.03 * l;
    },
  },
  {
    id: 'swift_legs', name: 'Skittering Legs', category: 'passive', affinity: 'neutral', rarity: 'common', maxLevel: 5,
    icon: 'ic_legs', part: 'legs', flavor: 'More legs. Faster legs. Unsettling legs.',
    levels: ['+10% movement speed', '+10% movement speed', '+10% movement speed, dash recharges 10% faster', '+12% movement speed', '+14% movement speed, dash recharges 15% faster'],
    apply: (s, l) => {
      s.moveSpeed *= 1 + [0.1, 0.2, 0.3, 0.42, 0.56][l - 1];
      s.dashCooldown *= 1 - [0, 0, 0.1, 0.1, 0.25][l - 1];
    },
  },
  {
    id: 'sharp_instinct', name: 'Serrated Fangs', category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_fang', part: 'fangs', flavor: 'Every tooth grows a second, crueller tooth.',
    levels: ['+12% damage', '+12% damage', '+14% damage', '+14% damage, +10% critical damage', '+18% damage, +25% critical damage'],
    apply: (s, l) => {
      s.damage *= 1 + [0.12, 0.24, 0.38, 0.52, 0.7][l - 1];
      s.critMult += [0, 0, 0, 0.1, 0.35][l - 1];
    },
  },
  {
    id: 'long_reach', name: 'Questing Antennae', category: 'passive', affinity: 'neutral', rarity: 'common', maxLevel: 4,
    icon: 'ic_reach', part: 'antennae', flavor: 'It senses prey long before prey senses it.',
    levels: ['+15% attack range, +15% food magnet', '+15% attack range, +15% food magnet', '+15% attack range, +20% food magnet', '+20% attack range, +30% food magnet'],
    apply: (s, l) => {
      s.range *= 1 + [0.15, 0.3, 0.45, 0.65][l - 1];
      s.pickupRadius *= 1 + [0.15, 0.3, 0.5, 0.8][l - 1];
    },
  },
  {
    id: 'mending_glow', name: 'Mending Halo', category: 'passive', affinity: 'heaven', rarity: 'common', maxLevel: 5,
    icon: 'ic_halo', part: 'halo', flavor: 'A ring of soft light knits torn flesh together.',
    levels: ['Regenerate 0.8 health per second', 'Regenerate 1.5 health per second', 'Regenerate 2.2 health per second, +10% healing', 'Regenerate 3 health per second, +15% healing', 'Regenerate 4.5 health per second, +30% healing'],
    apply: (s, l) => {
      s.regen += [0.8, 1.5, 2.2, 3, 4.5][l - 1];
      s.healing *= 1 + [0, 0, 0.1, 0.15, 0.3][l - 1];
    },
  },
  {
    id: 'hungry_maw', name: 'Bottomless Maw', category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_maw', part: 'maw', flavor: 'It is always hungry. It will always be hungry.',
    levels: ['+12% experience, +25% food magnet', '+12% experience', '+14% experience, +25% food magnet', '+14% experience', '+20% experience, +40% food magnet'],
    apply: (s, l) => {
      s.xpGain *= 1 + [0.12, 0.24, 0.38, 0.52, 0.72][l - 1];
      s.pickupRadius *= 1 + [0.25, 0.25, 0.5, 0.5, 0.9][l - 1];
    },
  },
  {
    id: 'keen_eyes', name: 'Many Eyes', category: 'passive', affinity: 'heaven', rarity: 'rare', maxLevel: 5,
    icon: 'ic_eye', part: 'eyes', flavor: 'Each new eye sees a different weakness.',
    levels: ['+6% critical chance', '+6% critical chance', '+7% critical chance', '+7% critical chance', '+10% critical chance, +30% critical damage'],
    apply: (s, l) => {
      s.critChance += [0.06, 0.12, 0.19, 0.26, 0.36][l - 1];
      s.critMult += [0, 0, 0, 0, 0.3][l - 1];
    },
  },
  {
    id: 'frenzy', name: 'Blood Frenzy', category: 'passive', affinity: 'hell', rarity: 'rare', maxLevel: 5,
    icon: 'ic_frenzy', part: 'markings', flavor: 'Crimson veins pulse with a second heartbeat.',
    levels: ['+12% attack speed', '+12% attack speed', '+12% attack speed, heal 2% of damage dealt', '+14% attack speed', '+16% attack speed, heal 5% of damage dealt'],
    apply: (s, l) => {
      s.attackSpeed *= 1 + [0.12, 0.24, 0.36, 0.5, 0.66][l - 1];
      s.lifesteal += [0, 0, 0.02, 0.02, 0.05][l - 1];
    },
  },

  // ───────────── ATTACK ─────────────
  {
    id: 'rending_claws', name: 'Rending Claws', category: 'attack', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_claw', part: 'claws', flavor: 'The soft nub sharpens into something that wants to tear.',
    levels: [
      'Your bite becomes a claw swipe: +6 damage, wider arc',
      '+6 damage, swipes 10% faster',
      'Bigger claws: +8 damage, +20% swipe reach',
      'Swipes cause bleeding (damage over time)',
      'Claws become huge demonic scythes: double swipe, massive arc',
    ],
  },
  {
    id: 'halo_orbs', name: 'Seraph Orbs', category: 'attack', affinity: 'heaven', rarity: 'common', maxLevel: 5, weapon: 'orbs',
    icon: 'ic_orbs', flavor: 'Little suns that orbit their master and burn the unworthy.',
    levels: ['1 holy orb circles you', '2 orbs, +20% damage', '3 orbs, wider orbit', '4 orbs, +25% damage', '5 orbs that also blind (slow) enemies they touch'],
  },
  {
    id: 'fire_spit', name: 'Hellfire Spit', category: 'attack', affinity: 'hell', rarity: 'common', maxLevel: 5, weapon: 'firespit',
    icon: 'ic_spit', part: 'ember_mouth', flavor: 'A gland in the throat learns to make fire.',
    levels: ['Spit a fireball at the nearest enemy, setting it alight', 'Fireballs fire 20% faster', 'Fireballs explode on impact', '+40% fireball damage, bigger explosions', 'Spit 3 fireballs in a spread'],
  },
  {
    id: 'spine_burst', name: 'Spine Burst', category: 'attack', affinity: 'neutral', rarity: 'common', maxLevel: 5, weapon: 'spines',
    icon: 'ic_spines', part: 'spines', flavor: 'Quills grow, harden, and leave. Then they grow again.',
    levels: ['Periodically fire 6 spines in every direction', '8 spines, +20% damage', '10 spines that pierce one extra enemy', '12 spines, fires 25% more often', '16 spines that pierce three enemies'],
  },
  {
    id: 'smite', name: 'Smite', category: 'attack', affinity: 'heaven', rarity: 'rare', maxLevel: 5, weapon: 'smite',
    icon: 'ic_smite', part: 'crown', flavor: 'Heaven occasionally takes your side. Violently.',
    levels: ['Lightning strikes a nearby enemy every few seconds', 'Lightning chains to 2 more enemies', '+35% damage, strikes more often', 'Chains to 4 more enemies', 'Strikes twice per cast and stuns enemies'],
  },

  // ───────────── MOVEMENT ─────────────
  {
    id: 'feather_wings', name: 'Feathered Wings', category: 'movement', affinity: 'heaven', rarity: 'common', maxLevel: 5,
    icon: 'ic_wing', part: 'wings', flavor: 'Too small to fly. For now.',
    levels: ['+8% speed, dash recharges 15% faster', '+8% speed, dash travels 15% further', 'Dash recharges 15% faster, invulnerable for longer while dashing', '+10% speed, dash travels 20% further', 'Dash releases a burst of holy feathers that damage enemies'],
    apply: (s, l) => {
      s.moveSpeed *= 1 + [0.08, 0.16, 0.16, 0.26, 0.26][l - 1];
      s.dashCooldown *= 1 - [0.15, 0.15, 0.3, 0.3, 0.35][l - 1];
      s.dashPower *= 1 + [0, 0.15, 0.15, 0.35, 0.35][l - 1];
    },
  },
  {
    id: 'ram_horns', name: 'Ram Horns', category: 'movement', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_horns', part: 'horns', flavor: 'Why go around when you can go through?',
    levels: ['Dashing into enemies damages and knocks them back', '+60% ram damage', 'More horns: dash travels 15% further', '+60% ram damage, rams stun briefly', 'Ram impact releases a shockwave'],
    apply: (s, l) => {
      s.dashPower *= 1 + [0, 0, 0.15, 0.15, 0.2][l - 1];
    },
  },
  {
    id: 'ember_trail', name: 'Ember Trail', category: 'movement', affinity: 'hell', rarity: 'rare', maxLevel: 4,
    icon: 'ic_ember', part: 'flame_tail', flavor: 'Wherever it goes, the ground remembers burning.',
    levels: ['Dashing leaves a trail of fire', 'Fire lasts longer and burns hotter', 'While moving, you constantly drip small embers', 'Fire trail is twice as wide'],
  },

  // ───────────── ULTIMATE ─────────────
  {
    id: 'judgement', name: 'Judgement', category: 'ultimate', affinity: 'heaven', rarity: 'epic', maxLevel: 3, ultimate: 'judgement',
    icon: 'ic_judgement', part: 'radiance', minPlayerLevel: 3, flavor: 'For one moment, it becomes a small and furious sun.',
    levels: ['ULTIMATE: Unleash a holy blast that damages and repels everything nearby, healing you', 'Bigger blast, +50% damage, 20% shorter cooldown', 'The blast leaves sacred ground that burns enemies and heals you'],
  },
  {
    id: 'infernal_howl', name: 'Infernal Howl', category: 'ultimate', affinity: 'hell', rarity: 'epic', maxLevel: 3, ultimate: 'howl',
    icon: 'ic_howl', part: 'ember_eyes', minPlayerLevel: 3, flavor: 'The sound it makes has a temperature.',
    levels: ['ULTIMATE: Howl to enter a frenzy: double attack speed and lifesteal for 6s, terrifying nearby enemies', 'Frenzy lasts 8s and you move 30% faster', 'The howl itself erupts in flame, igniting everything nearby'],
  },
];

export const EVOLUTION_MAP: Record<string, EvolutionDef> = Object.fromEntries(EVOLUTIONS.map((e) => [e.id, e]));
