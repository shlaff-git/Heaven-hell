import type { Enemy } from '../entities/Enemy';
import type { GameScene } from '../scenes/GameScene';
import type { EvolutionDef } from './evoTypes';
import { Sfx } from '../core/Audio';

export type { EvolutionDef } from './evoTypes';

/**
 * DATA-DRIVEN EVOLUTIONS
 * ----------------------
 * Each evolution is a plain object (see evoTypes.ts):
 *  - `apply(stats, level, branch)`  pure stat effects (scaled by rarity potency automatically)
 *  - `weapon` / `ultimate`          behaviour classes in /weapons, scaled by level/branch/potency
 *  - `hooks`                        reactions to kills, hits, damage, eating, dashing...
 *  - `part`                         visible mutation drawn by gfx/PlayerVisual
 *  - `branch`                       a permanent two-way specialisation at a given level
 *  - `requires` / `excludes` / `synergy` / `abyss` control when it can appear
 */

const buf: Enemy[] = [];
const near = (sc: GameScene, r: number) => sc.enemies.inRadius(sc.player.x, sc.player.y, r, buf).slice();
const state = (sc: GameScene) => sc.run.hookState;
const push = (sc: GameScene, e: Enemy, k: number) => {
  const dx = e.x - sc.player.x, dy = e.y - sc.player.y, d = Math.hypot(dx, dy) || 1;
  return { kx: dx / d, ky: dy / d, knock: k };
};

export const EVOLUTIONS: EvolutionDef[] = [
  // ═════════════════════════ PASSIVE ═════════════════════════
  {
    id: 'thick_hide', name: 'Thick Hide', category: 'passive', affinity: 'neutral', rarity: 'common', maxLevel: 5,
    icon: 'ic_hide', part: 'plates', flavor: 'Bone plates push up through soft skin.',
    levels: ['+25 max health', '+25 max health, +4% armour', '+30 max health', '+30 max health, +6% armour', '+40 max health, +8% armour'],
    apply: (s, l) => { s.maxHp += [25, 50, 80, 110, 150][l - 1]; s.armor += [0, 0.04, 0.04, 0.1, 0.18][l - 1]; s.size += 0.03 * l; },
  },
  {
    id: 'swift_legs', name: 'Skittering Legs', category: 'passive', affinity: 'neutral', rarity: 'common', maxLevel: 5,
    icon: 'ic_legs', part: 'legs', flavor: 'More legs. Faster legs. Unsettling legs.', excludes: ['iron_shell'],
    levels: ['+10% movement speed', '+10% movement speed', '+10% movement speed, dash recharges 10% faster', '+12% movement speed', '+14% movement speed, dash recharges 15% faster'],
    apply: (s, l) => { s.moveSpeed *= 1 + [0.1, 0.2, 0.3, 0.42, 0.56][l - 1]; s.dashCooldown *= 1 - [0, 0, 0.1, 0.1, 0.25][l - 1]; },
  },
  {
    id: 'sharp_instinct', name: 'Serrated Fangs', category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_fang', part: 'fangs', flavor: 'Every tooth grows a second, crueller tooth.',
    levels: ['+12% damage', '+12% damage', '+14% damage', '+14% damage, +10% critical damage', '+18% damage, +25% critical damage'],
    apply: (s, l) => { s.damage *= 1 + [0.12, 0.24, 0.38, 0.52, 0.7][l - 1]; s.critMult += [0, 0, 0, 0.1, 0.35][l - 1]; },
  },
  {
    id: 'long_reach', name: 'Questing Antennae', category: 'passive', affinity: 'neutral', rarity: 'common', maxLevel: 4,
    icon: 'ic_reach', part: 'antennae', flavor: 'It senses prey long before prey senses it.',
    levels: ['+15% attack range, +15% food magnet', '+15% attack range, +15% food magnet', '+15% attack range, +20% food magnet', '+20% attack range, +30% food magnet'],
    apply: (s, l) => { s.range *= 1 + [0.15, 0.3, 0.45, 0.65][l - 1]; s.pickupRadius *= 1 + [0.15, 0.3, 0.5, 0.8][l - 1]; },
  },
  {
    id: 'mending_glow', name: 'Mending Halo', category: 'passive', affinity: 'heaven', rarity: 'common', maxLevel: 5,
    icon: 'ic_halo', part: 'halo', flavor: 'A ring of soft light knits torn flesh together.',
    levels: ['Regenerate 0.8 health per second', 'Regenerate 1.5 health per second', 'Regenerate 2.2 health per second, +10% healing', 'Regenerate 3 health per second, +15% healing', 'Regenerate 4.5 health per second, +30% healing'],
    apply: (s, l) => { s.regen += [0.8, 1.5, 2.2, 3, 4.5][l - 1]; s.healing *= 1 + [0, 0, 0.1, 0.15, 0.3][l - 1]; },
  },
  {
    id: 'hungry_maw', name: 'Bottomless Maw', category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_maw', part: 'maw', flavor: 'It is always hungry. It will always be hungry.',
    levels: ['+12% experience, +25% food magnet', '+12% experience', '+14% experience, +25% food magnet', '+14% experience', '+20% experience, +40% food magnet'],
    apply: (s, l) => { s.xpGain *= 1 + [0.12, 0.24, 0.38, 0.52, 0.72][l - 1]; s.pickupRadius *= 1 + [0.25, 0.25, 0.5, 0.5, 0.9][l - 1]; },
  },
  {
    id: 'keen_eyes', name: 'Many Eyes', category: 'passive', affinity: 'heaven', rarity: 'rare', maxLevel: 5,
    icon: 'ic_eye', part: 'eyes', flavor: 'Each new eye sees a different weakness.',
    levels: ['+6% critical chance', '+6% critical chance', '+7% critical chance', '+7% critical chance', '+10% critical chance, +30% critical damage'],
    apply: (s, l) => { s.critChance += [0.06, 0.12, 0.19, 0.26, 0.36][l - 1]; s.critMult += [0, 0, 0, 0, 0.3][l - 1]; },
  },
  {
    id: 'frenzy', name: 'Blood Frenzy', category: 'passive', affinity: 'hell', rarity: 'rare', maxLevel: 5,
    icon: 'ic_frenzy', part: 'markings', flavor: 'Crimson veins pulse with a second heartbeat.',
    levels: ['+12% attack speed', '+12% attack speed', '+12% attack speed, heal 2% of damage dealt', '+14% attack speed', '+16% attack speed, heal 5% of damage dealt'],
    apply: (s, l) => { s.attackSpeed *= 1 + [0.12, 0.24, 0.36, 0.5, 0.66][l - 1]; s.lifesteal += [0, 0, 0.02, 0.02, 0.05][l - 1]; },
  },
  {
    id: 'iron_shell', name: 'Iron Carapace', category: 'passive', affinity: 'neutral', rarity: 'rare', maxLevel: 4,
    icon: 'ic_shell', part: 'shell', flavor: 'Heavy. Slow. Very, very difficult to chew.', excludes: ['swift_legs'],
    levels: ['+10% armour, -5% speed', '+8% armour, +20 max health', '+8% armour, knockback from hits halved', '+10% armour, +40 max health'],
    apply: (s, l) => { s.armor += [0.1, 0.18, 0.26, 0.36][l - 1]; s.moveSpeed *= 0.95; s.maxHp += [0, 20, 20, 60][l - 1]; s.size += 0.04 * l; },
  },
  {
    id: 'gluttons_gut', name: "Glutton's Gut", category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 4,
    icon: 'ic_gut', part: 'belly', flavor: 'A second stomach. Then a third.',
    levels: ['Every bite of food heals 1 health', 'Food heals 2, +8% experience', 'Food heals 3, rare food heals double', 'Food heals 4, +15% experience'],
    apply: (s, l) => { s.xpGain *= 1 + [0, 0.08, 0.08, 0.23][l - 1]; s.size += 0.05 * l; },
    hooks: { onEat: (sc, l, f) => { sc.player.heal(l * (l >= 3 && f.rarity !== 'common' ? 2 : 1)); } },
  },
  {
    id: 'sanctified_blood', name: 'Sanctified Blood', category: 'passive', affinity: 'heaven', rarity: 'rare', maxLevel: 4,
    icon: 'ic_sanct', part: 'gold_veins', flavor: 'It bleeds light. Wounds close almost out of embarrassment.',
    levels: ['+20% healing received', '+20% healing, +0.5 regeneration', 'Healing beyond full health grants a holy shield', '+30% healing, +1 regeneration'],
    apply: (s, l) => { s.healing *= 1 + [0.2, 0.4, 0.4, 0.7][l - 1]; s.regen += [0, 0.5, 0.5, 1.5][l - 1]; },
    hooks: {
      onHeal: (sc, l, amt) => {
        if (l < 3 || sc.player.hp < sc.player.stats.maxHp - 0.5) return;
        const st = state(sc); st.overheal = (st.overheal || 0) + amt;
        if (st.overheal > 40 && sc.player.shield < Math.max(1, sc.player.stats.shieldCharges)) { st.overheal = 0; sc.player.shield++; sc.fx.ring(sc.player.x, sc.player.y, 6, 30, 0xfff0a0, 0.3); }
      },
    },
  },
  {
    id: 'thorned_skin', name: 'Thorned Skin', category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 4,
    icon: 'ic_thorn', part: 'thorns', flavor: 'Touching it is a decision you only make once.',
    levels: ['When hurt, thorns deal 15 damage around you', 'Thorns deal 25 damage', 'Thorns also make attackers bleed', 'Thorns deal 45 damage in a wider area'],
    hooks: {
      onHurt: (sc, l) => {
        const r = l >= 4 ? 70 : 50;
        sc.fx.ring(sc.player.x, sc.player.y, 8, r, 0xc8323c, 0.25);
        for (const e of near(sc, r)) sc.combat.damageEnemy(e, [15, 25, 25, 45][l - 1], { ...push(sc, e, 200), bleed: l >= 3 ? 8 : 0, source: 'hook' });
      },
    },
  },
  {
    id: 'second_heart', name: 'Second Heart', category: 'passive', affinity: 'neutral', rarity: 'epic', maxLevel: 2,
    icon: 'ic_heart', part: 'heart', flavor: 'When the first one stops, the second one is furious about it.',
    levels: ['Once per run, survive a killing blow with 40% health', 'A third heart: survive one more killing blow'],
    hooks: {
      onLethal: (sc, l) => {
        const st = state(sc); const used = st.heartsUsed || 0;
        if (used >= l) return false;
        st.heartsUsed = used + 1;
        const p = sc.player;
        p.hp = p.stats.maxHp * 0.4; p.invuln = 2.2;
        sc.fx.ring(p.x, p.y, 10, 160, 0xff4a6a, 0.6); sc.fx.burst(p.x, p.y, 0xff4a6a, 40, true); sc.fx.shake(300, 0.012);
        for (const e of near(sc, 160)) { e.kx += push(sc, e, 1).kx * 500; e.ky += push(sc, e, 1).ky * 500; }
        sc.hud?.toast('YOUR SECOND HEART BEATS', '#ff8aa0');
        return true;
      },
    },
  },
  {
    id: 'predator_sense', name: "Predator's Sense", category: 'passive', affinity: 'hell', rarity: 'rare', maxLevel: 4,
    icon: 'ic_predator', part: 'hunter_eyes', flavor: 'It can smell fear. Weakness smells even better.',
    levels: ['+20% damage to enemies below half health', '+35% damage to wounded enemies', 'Instantly kill normal enemies below 10% health', '+55% damage to wounded enemies, execute below 15%'],
    hooks: {
      modifyDamage: (sc, l, e, dmg) => {
        if (e.hp > e.maxHp * 0.5) return dmg;
        if (l >= 3 && e.def.behaviour !== 'boss' && e.hp - dmg < e.maxHp * (l >= 4 ? 0.15 : 0.1)) return Math.max(dmg, e.hp + 1);
        return dmg * (1 + [0.2, 0.35, 0.35, 0.55][l - 1]);
      },
    },
  },
  {
    id: 'aura_of_dread', name: 'Aura of Dread', category: 'passive', affinity: 'hell', rarity: 'rare', maxLevel: 4,
    icon: 'ic_dread', part: 'dread', flavor: 'Lesser things slow down near it, the way you would near a cliff.',
    levels: ['Nearby enemies are slowed', 'Larger aura', 'The aura also wears enemies down (damage over time)', 'Huge aura; weak enemies flee in terror'],
    hooks: {
      tick: (sc, l, dt) => {
        const st = state(sc); st.dread = (st.dread || 0) - dt;
        if (st.dread > 0) return;
        st.dread = 0.5;
        const r = [65, 85, 95, 120][l - 1] * sc.player.stats.range;
        for (const e of near(sc, r)) {
          e.slow = Math.max(e.slow, 0.6);
          if (l >= 3) sc.combat.damageEnemy(e, 4, { crit: false, source: 'hook', color: 0xa070c0 });
          if (l >= 4 && e.active && e.maxHp < 60 && e.def.behaviour !== 'boss') e.fear = Math.max(e.fear, 0.6);
        }
      },
    },
  },
  {
    id: 'mutagenic_blood', name: 'Mutagenic Blood', category: 'passive', affinity: 'neutral', rarity: 'rare', maxLevel: 3,
    icon: 'ic_mutagen', part: 'mutagen', flavor: 'Its blood refuses to settle on a shape.',
    levels: ['+2 evolution rerolls, +5% experience', '+2 rerolls, rarer cards appear more often', '+3 rerolls, +10% experience'],
    apply: (s, l) => { s.xpGain *= 1 + [0.05, 0.05, 0.15][l - 1]; },
    hooks: { onChoose: (sc, l) => { sc.run.rerolls += [2, 2, 3][l - 1]; } },
  },
  {
    id: 'gilded_scales', name: 'Gilded Scales', category: 'passive', affinity: 'heaven', rarity: 'rare', maxLevel: 4,
    icon: 'ic_scales', part: 'scales', flavor: 'Every scale is a tiny shield, and every shield is a tiny prayer.',
    levels: ['A holy shield blocks one hit, recharging every 12s', 'Shield recharges every 9s', 'Hold 2 shields at once', 'Shield recharges every 6s; breaking it blinds nearby enemies'],
    apply: (s, l) => { s.shieldCharges += l >= 3 ? 2 : 1; s.shieldCooldown = [12, 9, 9, 6][l - 1]; },
  },
  {
    id: 'ravenous', name: 'Ravenous', category: 'passive', affinity: 'hell', rarity: 'common', maxLevel: 4,
    icon: 'ic_ravenous', part: 'drool', flavor: 'Killing is just eating with extra steps.',
    levels: ['Each kill heals 0.5 health', 'Kills heal 1 health', 'Below half health: +25% attack speed', 'Kills heal 2 health, below half health: +40% attack speed'],
    hooks: {
      onKill: (sc, l) => { sc.player.heal([0.5, 1, 1, 2][l - 1]); },
      tick: (sc, l) => {
        const p = sc.player; const low = l >= 3 && p.hp < p.stats.maxHp * 0.5;
        const st = state(sc); const want = low ? (l >= 4 ? 1.4 : 1.25) : 1;
        if (st.ravenous !== want) { st.ravenous = want; sc.refreshStats(); }
      },
    },
    apply: () => { /* low-health attack speed applied by GameScene via hookState.ravenous */ },
  },
  {
    id: 'colossus', name: 'Colossal Growth', category: 'passive', affinity: 'neutral', rarity: 'rare', maxLevel: 4,
    icon: 'ic_colossus', part: 'brow', flavor: 'It stops fitting through doors. Then it stops needing doors.',
    levels: ['Grow larger: +30 max health, +10% damage, -4% speed', '+30 max health, +10% damage', '+40 max health, +12% damage, longer reach', '+50 max health, +15% damage, -4% speed'],
    apply: (s, l) => {
      s.size += 0.12 * l; s.maxHp += [30, 60, 100, 150][l - 1]; s.damage *= 1 + [0.1, 0.2, 0.32, 0.47][l - 1];
      s.moveSpeed *= l >= 4 ? 0.92 : 0.96; if (l >= 3) s.range *= 1.1;
    },
  },

  // ═════════════════════════ ATTACK ═════════════════════════
  {
    id: 'rending_claws', name: 'Rending Claws', category: 'attack', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_claw', part: 'claws', flavor: 'The soft nub sharpens into something that wants to tear.',
    levels: ['Your bite becomes a claw swipe: +6 damage, wider arc', '+6 damage, swipes 10% faster'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Reaper Scythes', tint: 0x9a0a1a, levels: ['Claws become scythes: huge reach and arc, +16 damage, slower', 'Scythe swipes cause heavy bleeding', 'A second scythe swipe follows every attack'] },
        { key: 'b', name: 'Flurry Talons', tint: 0xf0f0ff, levels: ['Lightning-fast talons: swipe 40% faster and cause bleeding', 'Every 4th swipe is a guaranteed critical hit', 'Each attack is a triple flurry of swipes'] },
      ],
    },
  },
  {
    id: 'halo_orbs', name: 'Seraph Orbs', category: 'attack', affinity: 'heaven', rarity: 'common', maxLevel: 5, weapon: 'orbs',
    icon: 'ic_orbs', flavor: 'Little suns that orbit their master and burn the unworthy.',
    levels: ['1 holy orb circles you', '2 orbs, +20% damage'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Sun Choir', levels: ['4 orbs in a wider orbit', '6 orbs, +25% damage', '8 orbs that blind (slow) what they touch'] },
        { key: 'b', name: 'Watcher Eyes', levels: ['3 orbs that each fire holy bolts at enemies', 'Bolts pierce through enemies', 'Orbs fire twice as often'] },
      ],
    },
  },
  {
    id: 'fire_spit', name: 'Hellfire Spit', category: 'attack', affinity: 'hell', rarity: 'common', maxLevel: 5, weapon: 'firespit',
    icon: 'ic_spit', part: 'ember_mouth', flavor: 'A gland in the throat learns to make fire.',
    levels: ['Spit a fireball at the nearest enemy, setting it alight', 'Fireballs fire 20% faster'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Napalm Gland', levels: ['Fireballs explode and leave burning pools', 'Bigger explosions and pools', 'Spit 3 fireballs in a spread'] },
        { key: 'b', name: 'Hellbolt', levels: ['Fast piercing bolts: pass through 3 enemies, +50% damage', 'Bolts pierce 6 enemies and fly faster', 'Fire two bolts per attack'] },
      ],
    },
  },
  {
    id: 'spine_burst', name: 'Spine Burst', category: 'attack', affinity: 'neutral', rarity: 'common', maxLevel: 5, weapon: 'spines',
    icon: 'ic_spines', part: 'spines', flavor: 'Quills grow, harden, and leave. Then they grow again.',
    levels: ['Periodically fire 6 spines in every direction', '8 spines, +20% damage'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Porcupine', levels: ['12 spines; getting hurt also fires a volley', '16 spines that pierce an enemy', '22 spines, volleys 30% more often'] },
        { key: 'b', name: 'Harpoons', levels: ['Fire 3 huge harpoons at enemies: heavy damage, pierce everything', '5 harpoons that drag enemies back toward you', '7 harpoons, +40% damage'] },
      ],
    },
  },
  {
    id: 'smite', name: 'Smite', category: 'attack', affinity: 'heaven', rarity: 'rare', maxLevel: 5, weapon: 'smite',
    icon: 'ic_smite', part: 'crown', flavor: 'Heaven occasionally takes your side. Violently.',
    levels: ['Lightning strikes a nearby enemy every few seconds', 'Lightning chains to 2 more enemies'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Tempest', levels: ['Chains to 4 enemies and strikes more often', 'Chains to 6 enemies', 'Strikes twice per cast and stuns'] },
        { key: 'b', name: 'Wrath', levels: ['One colossal bolt: 2.5× damage and an explosion', 'Bigger explosion that stuns', 'The bolt leaves holy fire behind'] },
      ],
    },
  },
  {
    id: 'venom_glands', name: 'Venom Glands', category: 'attack', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_venom', part: 'venom', flavor: 'Green, glistening, and very patient.',
    levels: ['All your attacks poison (stacks up)', 'Stronger poison', 'Poison stacks higher', 'Poisoned enemies take 15% more damage', 'Poisoned enemies burst into poison clouds when they die'],
    hooks: {
      onHit: (sc, l, e, _d, _c, src) => { if (src === 'poison' || src === 'burn' || src === 'bleed') return; e.poison = Math.min(e.poison + [2, 3, 3, 4, 5][l - 1], [8, 12, 20, 24, 30][l - 1]); e.poisonT = 4; },
      modifyDamage: (_sc, l, e, dmg) => (l >= 4 && e.poisonT > 0 ? dmg * 1.15 : dmg),
      onKill: (sc, l, e) => { if (l >= 5 && e.poisonT > 0) sc.projectiles.hazard('poison', e.x, e.y, 30, 14, 2.5); },
    },
  },
  {
    id: 'writhing_tentacles', name: 'Writhing Tentacles', category: 'attack', affinity: 'neutral', rarity: 'rare', maxLevel: 5, weapon: 'tentacles',
    icon: 'ic_tentacle', part: 'tentacles', flavor: 'They have opinions about what to grab.',
    levels: ['A tentacle lashes the nearest enemy', '2 tentacles', '3 tentacles, longer reach', 'Tentacles drag enemies toward you', '4 tentacles that each strike twice'],
  },
  {
    id: 'holy_lance', name: 'Holy Lance', category: 'attack', affinity: 'heaven', rarity: 'rare', maxLevel: 5, weapon: 'lance',
    icon: 'ic_lance', part: 'lance', flavor: 'A spear of light, thrown by something you cannot see.',
    levels: ['Periodically fire a piercing beam of light', '+30% beam damage', 'Fire beams forwards and backwards', 'Wider beams, fired more often', 'Three beams in a fan'],
  },
  {
    id: 'blood_nova', name: 'Blood Nova', category: 'attack', affinity: 'hell', rarity: 'rare', maxLevel: 5, weapon: 'bloodnova',
    icon: 'ic_nova', part: 'blood_heart', flavor: 'It pays in blood. Everything nearby pays more.',
    levels: ['Spend 3% health to release a blood ring that heals you per enemy hit', '+30% damage', 'Larger ring', 'Heals twice as much per enemy hit', 'Two rings in quick succession'],
  },
  {
    id: 'spectral_blades', name: 'Spectral Blades', category: 'attack', affinity: 'neutral', rarity: 'rare', maxLevel: 5, weapon: 'blades',
    icon: 'ic_blades', flavor: 'Swords of no one, sworn to it.',
    levels: ['A summoned blade orbits you and darts at enemies', '2 blades', '3 blades, +25% damage', '4 blades that pierce', '6 blades'],
  },
  {
    id: 'cherub_familiar', name: 'Cherub Familiar', category: 'attack', affinity: 'heaven', rarity: 'rare', maxLevel: 5, weapon: 'cherubs',
    icon: 'ic_cherub', flavor: 'A small, chubby, extremely judgemental angel.',
    levels: ['Summon a cherub that shoots holy bolts', '+35% cherub damage', 'A second cherub', 'Cherubs fire faster', 'A third cherub; bolts pierce'],
  },
  {
    id: 'imp_familiar', name: 'Imp Familiar', category: 'attack', affinity: 'hell', rarity: 'rare', maxLevel: 5, weapon: 'imps',
    icon: 'ic_imp', flavor: 'It works for you. It would like that noted.',
    levels: ['Summon an imp that bites and burns enemies', 'A second imp', '+40% imp damage', 'A third imp', 'Four imps that explode in flame when they hit'],
  },
  {
    id: 'tail_whip', name: 'Barbed Tail', category: 'attack', affinity: 'neutral', rarity: 'common', maxLevel: 5, weapon: 'tail',
    icon: 'ic_tail', part: 'tail', flavor: 'The back end has finally joined the fight.',
    levels: ['A sweeping tail strike hits everything around you', '+30% damage, more knockback', 'Tail strikes stun', 'Longer tail, sweeps more often', 'Sweep twice in a row'],
  },
  {
    id: 'brimstone_mines', name: 'Brimstone Eggs', category: 'attack', affinity: 'hell', rarity: 'common', maxLevel: 5, weapon: 'mines',
    icon: 'ic_mine', part: 'egg_sacs', flavor: 'It lays them without thinking. They hatch into explosions.',
    levels: ['Lay explosive eggs behind you', 'Lay eggs faster', 'Bigger explosions that burn', 'Up to 12 eggs at once', 'Each egg bursts into 3 smaller blasts'],
  },
  {
    id: 'radiant_pulse', name: 'Radiant Pulse', category: 'attack', affinity: 'heaven', rarity: 'common', maxLevel: 5, weapon: 'pulse',
    icon: 'ic_pulse', part: 'sun_disc', flavor: 'It glows. Rhythmically. Painfully.',
    levels: ['Pulse holy light around you, damaging nearby enemies', '+30% damage', 'Larger pulse that slows', 'Pulses more often', 'Pulses also knock enemies back'],
  },

  // ═════════════════════════ MOVEMENT ═════════════════════════
  {
    id: 'feather_wings', name: 'Feathered Wings', category: 'movement', affinity: 'heaven', rarity: 'common', maxLevel: 5,
    icon: 'ic_wing', part: 'wings', flavor: 'Too small to fly. For now.',
    levels: ['+8% speed, dash recharges 15% faster', '+8% speed, dash travels 15% further'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Seraph Flight', levels: ['Dashes make you invulnerable for longer', '+1 dash charge', 'Dashing releases a burst of holy feathers'] },
        { key: 'b', name: 'Gale Wings', tint: 0xbfe8ff, levels: ['Dashing creates a gust that hurls enemies aside', '+12% speed, stronger gusts', 'Gusts deal heavy damage and slow'] },
      ],
    },
    apply: (s, l, b) => {
      s.moveSpeed *= 1 + [0.08, 0.16, 0.16, 0.16, 0.16][l - 1] + (b === 'b' && l >= 4 ? 0.12 : 0);
      s.dashCooldown *= 1 - [0.15, 0.15, 0.25, 0.25, 0.3][l - 1];
      s.dashPower *= 1 + [0, 0.15, 0.15, 0.2, 0.25][l - 1];
      if (b === 'a' && l >= 4) s.dashCharges += 1;
    },
  },
  {
    id: 'ram_horns', name: 'Ram Horns', category: 'movement', affinity: 'hell', rarity: 'common', maxLevel: 5,
    icon: 'ic_horns', part: 'horns', flavor: 'Why go around when you can go through?',
    levels: ['Dashing into enemies damages and knocks them back', '+60% ram damage'],
    branch: {
      at: 3, options: [
        { key: 'a', name: 'Juggernaut', levels: ['Double ram damage; rams stun', 'Dash travels 20% further', 'Each ram releases a shockwave'] },
        { key: 'b', name: 'Impaler', tint: 0xe8e0d0, levels: ['Rams cause heavy bleeding', 'Dash recharges 25% faster', 'Enemies killed by rams burst in blood, damaging others'] },
      ],
    },
    apply: (s, l, b) => { if (b === 'a' && l >= 4) s.dashPower *= 1.2; if (b === 'b' && l >= 4) s.dashCooldown *= 0.75; },
  },
  {
    id: 'ember_trail', name: 'Ember Trail', category: 'movement', affinity: 'hell', rarity: 'rare', maxLevel: 4,
    icon: 'ic_ember', part: 'flame_tail', flavor: 'Wherever it goes, the ground remembers burning.',
    levels: ['Dashing leaves a trail of fire', 'Fire lasts longer and burns hotter', 'While moving, you constantly drip small embers', 'Fire trail is twice as wide'],
  },
  {
    id: 'blink', name: 'Blink', category: 'movement', affinity: 'heaven', rarity: 'rare', maxLevel: 4,
    icon: 'ic_blink', part: 'sigil', flavor: 'It was there. Now it is here. Ask it how and it blinks.', excludes: ['burrow_dash'],
    levels: ['Your dash becomes an instant teleport', 'Leave a holy afterimage that explodes', 'Dash recharges 20% faster', 'Afterimage explosions are much larger'],
    apply: (s, l) => { if (l >= 3) s.dashCooldown *= 0.8; },
    hooks: {
      onDashStart: (sc, l) => {
        const p = sc.player;
        sc.fx.glow(p.dashStartX, p.dashStartY, 24, 0xfff0a0, 0.3); sc.fx.glow(p.x, p.y, 24, 0xfff0a0, 0.3);
        if (l < 2) return;
        const r = l >= 4 ? 75 : 45;
        sc.fx.ring(p.dashStartX, p.dashStartY, 6, r, 0xfff0a0, 0.3);
        for (const e of sc.enemies.inRadius(p.dashStartX, p.dashStartY, r, buf).slice()) sc.combat.damageEnemy(e, l >= 4 ? 40 : 25, { source: 'hook', color: 0xfff0a0 });
      },
    },
  },
  {
    id: 'shadow_step', name: 'Shadow Step', category: 'movement', affinity: 'hell', rarity: 'rare', maxLevel: 4,
    icon: 'ic_shadow', part: 'shadow', flavor: 'For a moment after it moves, it is simply not there.',
    levels: ['After dashing, vanish briefly: enemies lose track of you', 'Your first hit from the shadows is a critical', 'Vanish for longer; first 3 hits are critical', '+1 dash charge'],
    apply: (s, l) => { if (l >= 4) s.dashCharges += 1; },
    hooks: { onDashEnd: (sc, l) => { sc.player.hidden = [0.8, 1, 1.4, 1.6][l - 1]; sc.player.guaranteedCrits = [0, 1, 3, 3][l - 1]; sc.fx.burst(sc.player.x, sc.player.y, 0x3a1a4a, 14); } },
  },
  {
    id: 'burrow_dash', name: 'Burrower', category: 'movement', affinity: 'neutral', rarity: 'rare', maxLevel: 4,
    icon: 'ic_burrow', part: 'diggers', flavor: 'Down is just another direction.', excludes: ['blink'],
    levels: ['Dash underground: longer invulnerability, erupt with a damaging burst', 'Stronger eruption that stuns', '+20% dash distance', 'Eruptions are huge'],
    apply: (s, l) => { if (l >= 3) s.dashPower *= 1.2; },
    hooks: {
      onDashEnd: (sc, l) => {
        const p = sc.player; const r = l >= 4 ? 80 : 50;
        sc.fx.ring(p.x, p.y, 6, r, 0xb08a5a, 0.35); sc.fx.burst(p.x, p.y, 0x8a6a4a, 18); sc.fx.shake(90, 0.005);
        for (const e of near(sc, r)) sc.combat.damageEnemy(e, [25, 35, 35, 55][l - 1], { ...push(sc, e, 300), stun: l >= 2 ? 0.8 : 0, source: 'hook' });
      },
    },
  },
  {
    id: 'fleet_hooves', name: 'Fleet Hooves', category: 'movement', affinity: 'hell', rarity: 'common', maxLevel: 4,
    icon: 'ic_hoof', part: 'hooves', flavor: 'The more it kills, the faster it runs. The faster it runs, the more it kills.',
    levels: ['Each kill briefly grants +3% speed (stacks 5×)', 'Stacks up to 8×', 'Stacks also grant attack speed', 'Stacks up to 12×'],
    hooks: {
      onKill: (sc, l) => { const st = state(sc); st.hooves = Math.min((st.hooves || 0) + 1, [5, 8, 8, 12][l - 1]); st.hoovesT = 3; sc.refreshStats(); },
      tick: (sc, _l, dt) => { const st = state(sc); if (st.hoovesT > 0) { st.hoovesT -= dt; if (st.hoovesT <= 0) { st.hooves = 0; sc.refreshStats(); } } },
    },
  },
  {
    id: 'zephyr', name: 'Zephyr Feet', category: 'movement', affinity: 'heaven', rarity: 'common', maxLevel: 3,
    icon: 'ic_zephyr', part: 'foot_wings', flavor: 'Little wings on little feet, doing their very best.',
    levels: ['+1 dash charge', 'Dashes recharge 12% faster', '+1 dash charge'],
    apply: (s, l) => { s.dashCharges += l >= 3 ? 2 : 1; if (l >= 2) s.dashCooldown *= 0.88; },
  },

  // ═════════════════════════ ULTIMATE ═════════════════════════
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
  {
    id: 'legion', name: 'Legion of Light', category: 'ultimate', affinity: 'heaven', rarity: 'epic', maxLevel: 3, ultimate: 'legion',
    icon: 'ic_legion', part: 'choir_mark', minPlayerLevel: 4, flavor: 'It calls. Something winged and armed answers.',
    levels: ['ULTIMATE: Summon 3 angels that fight for you for 12s', '5 angels', 'Angels heal you when they strike'],
  },
  {
    id: 'horde_call', name: 'Horde Call', category: 'ultimate', affinity: 'hell', rarity: 'epic', maxLevel: 3, ultimate: 'horde',
    icon: 'ic_horde', part: 'pentacle', minPlayerLevel: 4, flavor: 'It whistles through its teeth. The ground answers with claws.',
    levels: ['ULTIMATE: Summon 6 imps for 10s', '9 imps that burn what they bite', 'Imps explode in hellfire when they expire'],
  },
  {
    id: 'inferno_form', name: 'Inferno Form', category: 'ultimate', affinity: 'hell', rarity: 'legendary', maxLevel: 3, ultimate: 'inferno',
    icon: 'ic_inferno', part: 'flame_crown', minPlayerLevel: 6, flavor: 'It becomes the bonfire it always wanted to be.',
    levels: ['ULTIMATE: Become a giant of flame for 8s: +50% damage and a burning aura', 'Lasts 10s, aura is wider', 'You also become immune to damage while transformed'],
  },
  {
    id: 'ascension', name: 'Ascension', category: 'ultimate', affinity: 'heaven', rarity: 'legendary', maxLevel: 3, ultimate: 'ascension',
    icon: 'ic_ascend', part: 'grand_halo', minPlayerLevel: 6, flavor: 'Briefly, it is lifted. Everything below is punished.',
    levels: ['ULTIMATE: Rise for 6s: invulnerable, faster, raining holy light on enemies', 'Lasts 8s, light falls faster', 'Heal 30% of your health when you land'],
  },

  // ═════════════════════════ ABYSS (hybrid builds) ═════════════════════════
  {
    id: 'void_eye', name: 'Void Eye', category: 'attack', affinity: 'abyss', rarity: 'epic', maxLevel: 4, weapon: 'voideye', abyss: true,
    icon: 'ic_void', part: 'void_eye', flavor: 'It opened a third eye. Behind it was nothing, staring back.',
    levels: ['A black orb orbits you, dragging enemies in and crushing them', 'Stronger pull and damage', 'A second void orb', 'Orbs collapse every few seconds in a violent burst'],
  },
  {
    id: 'starspawn', name: 'Starspawn', category: 'attack', affinity: 'abyss', rarity: 'legendary', maxLevel: 4, weapon: 'starspawn', abyss: true,
    icon: 'ic_star', part: 'star_motes', flavor: 'Things from between the stars reach up through the ground on its behalf.',
    levels: ['Cosmic tendrils erupt beneath 3 enemies, rooting them', '5 tendrils', '+50% damage', '8 tendrils, erupting more often'],
  },
  {
    id: 'paradox_heart', name: 'Paradox Heart', category: 'passive', affinity: 'abyss', rarity: 'epic', maxLevel: 3, abyss: true,
    icon: 'ic_paradox', part: 'paradox', flavor: 'Half of it beats in Heaven. The other half refuses.',
    levels: ['Healing also harms the nearest enemy; taking damage grants experience', 'Twice as strong', 'Healing harms every enemy nearby'],
    hooks: {
      onHeal: (sc, l, amt) => {
        const st = state(sc); st.paradox = (st.paradox || 0) + amt * 3 * l;
        if (st.paradox < 12) return;
        const dmg = st.paradox; st.paradox = 0;
        const targets = l >= 3 ? near(sc, 120) : [sc.enemies.nearest(sc.player.x, sc.player.y, 150)].filter(Boolean) as Enemy[];
        for (const e of targets) { sc.fx.lightning(sc.player.x, sc.player.y, e.x, e.y, 0x9a7cff, 2); sc.combat.damageEnemy(e, dmg, { crit: false, source: 'hook', color: 0xc9a2ff }); }
      },
      onHurt: (sc, l, dmg) => { sc.gainXp(dmg * 0.35 * l); },
    },
  },
  {
    id: 'abyssal_hunger', name: 'Abyssal Hunger', category: 'passive', affinity: 'abyss', rarity: 'epic', maxLevel: 3, abyss: true,
    icon: 'ic_hunger', part: 'void_maw', flavor: 'Whatever it eats, it keeps. Forever.',
    levels: ['Every 15 kills: permanently +1% damage and +2 max health this run', 'Every 10 kills', 'Every 6 kills'],
    hooks: {
      onKill: (sc, l) => {
        const st = state(sc); st.hungerKills = (st.hungerKills || 0) + 1;
        if (st.hungerKills >= [15, 10, 6][l - 1]) { st.hungerKills = 0; sc.evo.growth++; sc.refreshStats(); sc.fx.burst(sc.player.x, sc.player.y, 0x8a5cff, 8); }
      },
    },
  },
  {
    id: 'eclipse_wings', name: 'Eclipse Wings', category: 'movement', affinity: 'abyss', rarity: 'epic', maxLevel: 3, abyss: true,
    icon: 'ic_eclipse', part: 'eclipse_wings', flavor: 'One wing of dawn, one of midnight. Where it passes, it is both.',
    levels: ['Dashing scorches and chills everything in your path', '+1 dash charge, stronger eclipse', 'Your path stays as a burning rift for 3s'],
    apply: (s, l) => { if (l >= 2) s.dashCharges += 1; },
    hooks: {
      onDashEnd: (sc, l) => {
        const p = sc.player;
        const steps = 6;
        for (let i = 0; i <= steps; i++) {
          const x = p.dashStartX + (p.x - p.dashStartX) * (i / steps), y = p.dashStartY + (p.y - p.dashStartY) * (i / steps);
          sc.fx.glow(x, y, 18, i % 2 ? 0xffe9a0 : 0x8a5cff, 0.4);
          for (const e of sc.enemies.inRadius(x, y, 26, buf).slice()) if ((e.hitCd.eclipse || 0) <= 0) { e.hitCd.eclipse = 0.3; sc.combat.damageEnemy(e, [30, 45, 45][l - 1], { burn: 8, slow: 1.5, source: 'hook', color: 0xc9a2ff }); }
          if (l >= 3 && i % 2 === 0) sc.projectiles.hazard('fire', x, y, 18, 16, 3);
        }
      },
    },
  },
  {
    id: 'black_sun', name: 'Black Sun', category: 'ultimate', affinity: 'abyss', rarity: 'legendary', maxLevel: 3, ultimate: 'blacksun', abyss: true,
    icon: 'ic_blacksun', part: 'black_sun', flavor: 'It reaches into the sky and pulls down the dark.',
    levels: ['ULTIMATE: Summon a black sun that drags enemies in, then detonates', 'Stronger pull and a bigger detonation', 'Two black suns'],
  },

  // ═════════════════════════ SYNERGIES (hidden combinations) ═════════════════════════
  {
    id: 'celestial_wings', name: 'Celestial Wings', category: 'movement', affinity: 'heaven', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['feather_wings', 'halo_orbs'], icon: 'ic_celestial', part: 'celestial_wings', flavor: 'The orbs taught the feathers how to burn.',
    levels: ['Dashing leaves a path of holy light that damages enemies and heals you', 'Wider, longer-lasting light', 'Dashes also fire a holy orb at every enemy nearby'],
    hooks: {
      onDashEnd: (sc, l) => {
        const p = sc.player; const steps = 5;
        for (let i = 0; i <= steps; i++) sc.projectiles.hazard('sacred', p.dashStartX + (p.x - p.dashStartX) * (i / steps), p.dashStartY + (p.y - p.dashStartY) * (i / steps), l >= 2 ? 26 : 18, 18, l >= 2 ? 4 : 2.5);
        if (l >= 3) for (const e of near(sc, 160).slice(0, 8)) sc.projectiles.playerShot('holy', p.x, p.y, Math.atan2(e.y - p.y, e.x - p.x), 360, 18, { texture: 'pj_holy', r: 6, life: 0.7 });
      },
    },
  },
  {
    id: 'infernal_dragon', name: 'Infernal Dragon', category: 'attack', affinity: 'hell', rarity: 'legendary', maxLevel: 3, synergy: true, weapon: 'dragon',
    requires: ['ram_horns', 'fire_spit'], icon: 'ic_dragon', part: 'dragon', flavor: 'Horns, fire, and an ego to match. It has become a dragon.',
    levels: ['Breathe a continuous cone of hellfire at enemies', 'Longer, wider flames', 'Dragonfire melts armour: burning enemies take 25% more damage'],
    hooks: { modifyDamage: (_sc, l, e, dmg) => (l >= 3 && e.burnT > 0 ? dmg * 1.25 : dmg) },
  },
  {
    id: 'vampiric_claws', name: 'Vampiric Claws', category: 'attack', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['rending_claws', 'frenzy'], icon: 'ic_vamp', part: 'vampire', flavor: 'The claws drink now. They are never quite full.',
    levels: ['Claw hits heal 6% of their damage', 'Claws heal 10%; bleeding enemies heal you as they bleed', 'Critical claw hits heal 25%'],
    hooks: {
      onHit: (sc, l, _e, dmg, crit, src) => {
        if (src === 'bite') sc.player.heal(dmg * (crit && l >= 3 ? 0.25 : l >= 2 ? 0.1 : 0.06));
        else if (src === 'bleed' && l >= 2) sc.player.heal(dmg * 0.15);
      },
    },
  },
  {
    id: 'divine_healing', name: 'Divine Healing', category: 'passive', affinity: 'heaven', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['mending_glow', 'radiant_pulse'], icon: 'ic_divine', part: 'double_halo', flavor: 'The halo learned to sing. The song closes wounds.',
    levels: ['Radiant pulses heal you; +50% regeneration', 'Pulses heal more; +20% healing', 'Regeneration doubled while below half health'],
    apply: (s, l) => { s.regen *= 1.5; if (l >= 2) s.healing *= 1.2; },
    hooks: { tick: (sc, l) => { if (l >= 3 && sc.player.hp < sc.player.stats.maxHp * 0.5) sc.player.heal(sc.player.stats.regen / 60); } },
  },
  {
    id: 'toxic_tendrils', name: 'Toxic Tendrils', category: 'attack', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['venom_glands', 'writhing_tentacles'], icon: 'ic_toxic', part: 'toxic', flavor: 'The tentacles found the venom. The venom found the tentacles.',
    levels: ['Tentacles inject heavy poison and gain +1 tentacle', 'Lashes leave lingering poison clouds', 'Poison you apply ticks twice as fast'],
  },
  {
    id: 'hellfire_dive', name: 'Hellfire Dive', category: 'movement', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['feather_wings', 'ember_trail'], icon: 'ic_dive', part: 'flame_wings', flavor: 'It learned to fall on things. On purpose. While on fire.',
    levels: ['Every dash ends in a fiery explosion', 'Bigger explosions', 'Explosions leave a ring of fire'],
    hooks: {
      onDashEnd: (sc, l) => {
        const p = sc.player; const r = [55, 80, 80][l - 1];
        sc.fx.glow(p.x, p.y, r, 0xff5a1a, 0.4); sc.fx.ring(p.x, p.y, 8, r, 0xff8a3a, 0.35); sc.fx.shake(80, 0.005);
        for (const e of near(sc, r)) sc.combat.damageEnemy(e, [35, 50, 50][l - 1], { ...push(sc, e, 260), burn: 10, source: 'hook', color: 0xffa060 });
        if (l >= 3) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; sc.projectiles.hazard('fire', p.x + Math.cos(a) * r * 0.7, p.y + Math.sin(a) * r * 0.7, 18, 18, 3); }
      },
    },
  },
  {
    id: 'bone_fortress', name: 'Bone Fortress', category: 'passive', affinity: 'neutral', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['thick_hide', 'spine_burst'], icon: 'ic_fortress', part: 'bone_spikes', flavor: 'The plates grew spines. The spines grew plates.',
    levels: ['+10% armour; getting hurt fires 10 spines', '+10% armour, 16 spines', 'Spines pierce everything'],
    apply: (s, l) => { s.armor += l >= 2 ? 0.2 : 0.1; },
    hooks: {
      onHurt: (sc, l) => {
        const p = sc.player; const n = l >= 2 ? 16 : 10;
        for (let i = 0; i < n; i++) sc.projectiles.playerShot('spine', p.x, p.y, (i / n) * Math.PI * 2, 280, 14, { pierce: l >= 3 ? 99 : 1, texture: 'pj_spine', r: 4, life: 0.6 });
      },
    },
  },
  {
    id: 'storm_herald', name: 'Storm Herald', category: 'attack', affinity: 'heaven', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['smite', 'keen_eyes'], icon: 'ic_storm', part: 'storm', flavor: 'Every eye is a lightning rod. It sees; Heaven strikes.',
    levels: ['Critical hits call down lightning on the target', '+5% critical chance, lightning chains once', 'Lightning from crits stuns'],
    apply: (s, l) => { if (l >= 2) s.critChance += 0.05; },
    hooks: {
      onHit: (sc, l, e, _d, crit, src) => {
        if (!crit || src === 'hook' || src === 'burn' || src === 'bleed' || src === 'poison') return;
        const st = state(sc); if ((st.stormT || 0) > sc.run.time) return; st.stormT = sc.run.time + 0.25;
        sc.fx.lightning(e.x, e.y - 200, e.x, e.y, 0xe6f6ff, 3); Sfx.zap();
        sc.combat.damageEnemy(e, 30, { stun: l >= 3 ? 0.6 : 0, source: 'hook', color: 0xcdeeff });
        if (l >= 2) { const n = sc.enemies.nearest(e.x, e.y, 110, (o) => o !== e); if (n) { sc.fx.lightning(e.x, e.y, n.x, n.y, 0xbfe8ff, 2); sc.combat.damageEnemy(n, 22, { source: 'hook', color: 0xcdeeff }); } }
      },
    },
  },
  {
    id: 'crimson_choir', name: 'Crimson Choir', category: 'attack', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['halo_orbs', 'blood_nova'], icon: 'ic_choir', flavor: 'The holy orbs drank blood once. Now they sing for it.',
    levels: ['Orbs turn crimson: +30% orb damage, each orb hit heals 1', '+1 orb', 'Orb kills release a small blood nova'],
  },
  {
    id: 'event_horizon', name: 'Event Horizon', category: 'attack', affinity: 'abyss', rarity: 'legendary', maxLevel: 3, synergy: true,
    requires: ['void_eye', 'hungry_maw'], icon: 'ic_horizon', part: 'horizon', flavor: 'Nothing escapes its appetite. Not even light. Especially not snacks.',
    levels: ['Void orbs grow and devour food for you; huge food magnet', 'Enemies crushed by the void drop extra food', 'Void orbs double in size'],
    apply: (s) => { s.pickupRadius *= 1.8; },
  },

  // ═════════════════════════ PHASE 4 SYNERGIES ═════════════════════════
  {
    id: 'thunder_hooves', name: 'Thunder Hooves', category: 'movement', affinity: 'heaven', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['fleet_hooves', 'smite'], icon: 'ic_thunderhoof', part: 'thunder_hooves', flavor: 'Every step is a small storm. Every kill, a larger one.',
    levels: ['Kills have a 25% chance to call lightning on a nearby enemy; dashes land with a thunderclap', '40% chance on kill', 'Thunderclaps chain to 3 enemies'],
    hooks: {
      onKill: (sc, l, e) => {
        if (Math.random() > (l >= 2 ? 0.4 : 0.25)) return;
        const t = sc.enemies.nearest(e.x, e.y, 160, (o) => o !== e);
        if (t) { sc.fx.lightning(t.x, t.y - 220, t.x, t.y, 0xe6f6ff, 3); sc.combat.damageEnemy(t, 28, { stun: 0.4, source: 'hook', color: 0xcdeeff }); }
      },
      onDashEnd: (sc, l) => {
        const p = sc.player; let prev = { x: p.x, y: p.y };
        const hit = new Set<number>();
        for (let i = 0; i < (l >= 3 ? 3 : 1); i++) {
          const t = sc.enemies.nearest(prev.x, prev.y, 140, (o) => !hit.has(o.id));
          if (!t) break;
          hit.add(t.id); sc.fx.lightning(prev.x, prev.y - (i ? 0 : 200), t.x, t.y, 0xe6f6ff, 3);
          sc.combat.damageEnemy(t, 32, { stun: 0.5, source: 'hook', color: 0xcdeeff }); prev = t;
        }
        Sfx.zap();
      },
    },
  },
  {
    id: 'plague_choir', name: 'Plague Choir', category: 'attack', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['venom_glands', 'cherub_familiar'], icon: 'ic_plague', part: 'plague', flavor: 'The cherubs sing a new hymn. It makes things rot.',
    levels: ['Your summoned allies poison what they hit', 'A cherub joins the choir', 'Enemies killed by allies burst into poison clouds'],
    hooks: {
      onHit: (_sc, l, e, _d, _c, src) => { if (src === 'ally' || src === 'holy') { e.poison = Math.min(e.poison + 3 + l, 30); e.poisonT = 4; } },
      onKill: (sc, l, e) => { if (l >= 3 && e.poisonT > 0 && Math.random() < 0.5) sc.projectiles.hazard('poison', e.x, e.y, 26, 12, 2.5); },
    },
  },
  {
    id: 'imp_artillery', name: 'Imp Artillery', category: 'attack', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['imp_familiar', 'fire_spit'], icon: 'ic_artillery', part: 'imp_banner', flavor: 'You taught the imps to spit. You regret nothing.',
    levels: ['Your imps also spit fireballs from range', 'Imp fireballs explode', 'Another imp joins the battery'],
  },
  {
    id: 'shadow_fangs', name: 'Shadow Fangs', category: 'passive', affinity: 'hell', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['shadow_step', 'sharp_instinct'], icon: 'ic_shadowfang', part: 'shadow_fangs', flavor: 'It bites from somewhere you were sure was empty.',
    levels: ['Hits while vanished deal triple damage and cause bleeding', 'Kills while vanished extend the vanish', 'Every dash grants 5 guaranteed critical hits'],
    hooks: {
      modifyDamage: (sc, _l, _e, dmg) => (sc.player.hidden > 0 ? dmg * 3 : dmg),
      onHit: (sc, _l, e, _d, _c, src) => { if (sc.player.hidden > 0 && src !== 'bleed') { e.bleed = Math.max(e.bleed, 10); e.bleedT = 4; } },
      onKill: (sc, l) => { if (l >= 2 && sc.player.hidden > 0) sc.player.hidden += 0.5; },
      onDashEnd: (sc, l) => { if (l >= 3) sc.player.guaranteedCrits = Math.max(sc.player.guaranteedCrits, 5); },
    },
  },
  {
    id: 'sanctified_bastion', name: 'Sanctified Bastion', category: 'passive', affinity: 'heaven', rarity: 'epic', maxLevel: 3, synergy: true,
    requires: ['gilded_scales', 'thick_hide'], icon: 'ic_bastion', part: 'bastion', flavor: 'Plate and prayer, welded together.',
    levels: ['Shields recharge 30% faster; a breaking shield heals 8% and blasts nearby enemies', '+1 shield', '+10% armour'],
    apply: (s, l) => { s.shieldCooldown *= 0.7; if (l >= 2) s.shieldCharges += 1; if (l >= 3) s.armor += 0.1; },
  },
  {
    id: 'abyssal_reach', name: 'Abyssal Reach', category: 'attack', affinity: 'abyss', rarity: 'legendary', maxLevel: 3, synergy: true,
    requires: ['writhing_tentacles', 'void_eye'], icon: 'ic_reach_void', part: 'void_tendrils', flavor: 'Tentacles that come out of nowhere. Specifically, out of the void orbs.',
    levels: ['Void orbs lash tentacles at enemies and drag them in', 'Two lashes per orb', '+50% lash damage'],
  },

  // ═════════════════════════ BOSS RELICS (only from bosses) ═════════════════════════
  {
    id: 'seraph_wings', name: "Seraphim's Six Wings", category: 'movement', affinity: 'heaven', rarity: 'legendary', maxLevel: 1, relic: true,
    icon: 'ic_sixwings', part: 'six_wings', flavor: 'Torn from a guardian of the highest choir. They still remember how to fly.',
    levels: ['RELIC: +2 dash charges, longer dash invulnerability, and every dash fires holy lances in four directions'],
    apply: (s) => { s.dashCharges += 2; s.dashCooldown *= 0.85; },
    hooks: {
      onDashStart: (sc) => {
        const p = sc.player; p.invuln = Math.max(p.invuln, 0.6);
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.atan2(p.dashDY, p.dashDX);
          sc.fx.beam(p.x, p.y, a, 200, 12, 0xfff0b0);
          for (const e of sc.enemies.inRadius(p.x + Math.cos(a) * 100, p.y + Math.sin(a) * 100, 100, buf).slice()) {
            const rx = e.x - p.x, ry = e.y - p.y, t = rx * Math.cos(a) + ry * Math.sin(a);
            if (t > 0 && t < 200 && Math.abs(rx * Math.sin(a) - ry * Math.cos(a)) < 8 + e.r) sc.combat.damageEnemy(e, 40, { source: 'hook', color: 0xfff0b0 });
          }
        }
      },
    },
  },
  {
    id: 'devourer_gullet', name: "Devourer's Gullet", category: 'passive', affinity: 'hell', rarity: 'legendary', maxLevel: 1, relic: true,
    icon: 'ic_gullet', part: 'gullet', flavor: 'It was the stomach of something that ate a biome. Now it is yours.',
    levels: ['RELIC: +40% experience from food, food heals 3, and enemies that die next to you are devoured (heal 1% each)'],
    hooks: {
      onEat: (sc) => { sc.player.heal(3); },
      onKill: (sc, _l, e) => { if (Math.hypot(e.x - sc.player.x, e.y - sc.player.y) < 70) { sc.player.heal(sc.player.stats.maxHp * 0.01); sc.fx.burst(e.x, e.y, 0xff3a4a, 4); } },
    },
  },
  {
    id: 'kings_crown', name: 'Crown of Two Thrones', category: 'passive', affinity: 'abyss', rarity: 'legendary', maxLevel: 1, relic: true,
    icon: 'ic_twocrown', part: 'two_crown', flavor: 'Half gold, half brimstone. Whoever wears it rules both realms, and neither.',
    levels: ['RELIC: counts as +2 Heaven and +2 Hell affinity; the Abyss wakes at level 4 attacks instead of 5; +15% damage, +15% max health'],
    apply: (s) => { s.damage *= 1.15; s.maxHp *= 1.15; },
    hooks: { onChoose: (sc) => { sc.evo.heaven += 2; sc.evo.hell += 2; sc.evo.abyssNeed = Math.min(sc.evo.abyssNeed, 4); } },
  },
];

export const EVOLUTION_MAP: Record<string, EvolutionDef> = Object.fromEntries(EVOLUTIONS.map((e) => [e.id, e]));

/** Synergies that list `id` as a parent. */
export const SYNERGIES_OF: Record<string, EvolutionDef[]> = {};
for (const e of EVOLUTIONS) for (const r of e.requires ?? []) (SYNERGIES_OF[r] ||= []).push(e);
