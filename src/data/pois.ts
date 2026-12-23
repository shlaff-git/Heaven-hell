import { L } from '../core/i18n';
import type { Realm } from '../core/types';
import type { GameScene } from '../scenes/GameScene';
import { FOOD_MAP } from './foods';
import { EVOLUTION_MAP } from './evolutions';

/**
 * POINTS OF INTEREST
 * Walk onto one and hold still for a moment to interact. Each offers meaningful choices; most are one-use.
 * `apply` returns a short result line shown as a toast.
 */
export type Tone = 'good' | 'risky' | 'dark';

export interface PoiChoice {
  label: string;
  desc: string;
  tone: Tone;
  /** return a reason string to disable the choice */
  blocked?: (sc: GameScene) => string | null;
  apply: (sc: GameScene, x: number, y: number) => string;
}

export interface PoiDef {
  id: string;
  name: string;
  flavor: string;
  texture: string;
  realm: Realm;
  glow: number;
  choices: PoiChoice[];
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
const ownedUpgradable = (sc: GameScene) => sc.evo.order.filter((id) => sc.evo.level(id) < EVOLUTION_MAP[id].maxLevel);

export const POIS: PoiDef[] = [
  {
    id: 'angel_shrine', name: 'Ancient Angel Shrine', realm: 'heaven', texture: 'poi_shrine', glow: 0xfff0a0,
    flavor: 'A stone angel kneels here, wings worn smooth by prayers.',
    choices: [
      { label: 'Pray', desc: 'Restore all of your health.', tone: 'good', apply: (sc) => { sc.player.heal(9999); return 'You are made whole.'; } },
      { label: 'Seek a vision', desc: 'Choose one of three Heaven evolutions (rare or better).', tone: 'good',
        apply: (sc) => { sc.openSpecialOffer('A HOLY VISION', (d) => d.affinity === 'heaven', 'rare'); return 'The angel shows you a path.'; } },
      { label: 'Offer your blood', desc: 'Lose 20% max health for the rest of the run. Gain 2 rerolls and a permanent holy shield.', tone: 'risky',
        apply: (sc) => { sc.run.mods.maxHp *= 0.8; sc.run.mods.shieldCharges += 1; sc.run.rerolls += 2; sc.refreshStats(); return 'The shrine drinks. Light settles on your skin.'; } },
    ],
  },
  {
    id: 'demon_altar', name: 'Demon Altar', realm: 'hell', texture: 'poi_altar', glow: 0xff3a2a,
    flavor: 'Fresh blood glistens on a stone that has never once been clean.',
    choices: [
      { label: 'Blood sacrifice', desc: 'Lose 25% max health for the rest of the run. Gain +25% damage for the rest of the run.', tone: 'dark',
        apply: (sc) => { sc.run.mods.maxHp *= 0.75; sc.run.mods.damage *= 1.25; sc.refreshStats(); return 'Weaker flesh. Crueller teeth.'; } },
      { label: 'Trade a mutation', desc: 'Lose one level of a random evolution, then choose from three Epic-or-better evolutions.', tone: 'dark',
        blocked: (sc) => (sc.evo.order.length ? null : 'You have nothing to trade'),
        apply: (sc) => {
          const id = sc.evo.order[(Math.random() * sc.evo.order.length) | 0];
          sc.loseEvolutionLevel(id);
          sc.openSpecialOffer('THE ALTAR PAYS', () => true, 'epic');
          return L`${EVOLUTION_MAP[id].name} withers.`;
        } },
      { label: 'Pact of fury', desc: '+60% attack speed for 45s. Afterwards, -25% movement speed for 30s.', tone: 'risky',
        apply: (sc) => { sc.addTimedMod('Pact of fury', { attackSpeed: 1.6 }, 45, { label: 'Pact debt', mods: { moveSpeed: 0.75 }, t: 30 }); return 'Your heart hammers.'; } },
    ],
  },
  {
    id: 'forgotten_temple', name: 'Forgotten Temple', realm: 'heaven', texture: 'poi_temple', glow: 0xffd86a,
    flavor: 'Murals of creatures that became gods. Some of them look a little like you.',
    choices: [
      { label: 'Study the murals', desc: 'Gain a reroll and a burst of experience.', tone: 'good',
        apply: (sc) => { sc.run.rerolls += 1; sc.gainXp(sc.run.xpNext * 0.5); return 'You understand a little more of what you could become.'; } },
      { label: 'Face the ancient trial', desc: 'Three elite guardians awaken. Defeat them all to choose a Legendary evolution.', tone: 'risky',
        apply: (sc, x, y) => { sc.startTrial(x, y, ['cherub_guard', 'sentinel', 'storm_seraph']); return 'The temple doors grind shut behind you.'; } },
    ],
  },
  {
    id: 'cursed_tree', name: 'Cursed Tree', realm: 'hell', texture: 'poi_tree', glow: 0xa04aff,
    flavor: 'Its fruit is black and warm, and it is beating.',
    choices: [
      { label: 'Eat the black fruit', desc: '65%: one of your evolutions gains a level. 35%: you are badly poisoned.', tone: 'risky',
        apply: (sc) => {
          const up = ownedUpgradable(sc);
          if (up.length && Math.random() < 0.65) { const id = up[(Math.random() * up.length) | 0]; sc.applyChoice({ id, nextLevel: sc.evo.level(id) + 1, rarity: 'rare' }); return L`${EVOLUTION_MAP[id].name} surges!`; }
          sc.player.hp = Math.max(1, sc.player.hp * 0.65); sc.player.slowT = 4; return 'Poison! Your limbs go numb.';
        } },
      { label: 'Take its curse', desc: '+35% experience for the rest of the run, but -15% max health.', tone: 'dark',
        apply: (sc) => { sc.run.mods.xpGain *= 1.35; sc.run.mods.maxHp *= 0.85; sc.refreshStats(); return 'The curse settles into your bones. You feel hungrier.'; } },
    ],
  },
  {
    id: 'sacred_pool', name: 'Sacred Pool', realm: 'heaven', texture: 'poi_pool', glow: 0x9fe0ff,
    flavor: 'The water is perfectly still, and perfectly cold, and remembers your face.',
    choices: [
      { label: 'Bathe', desc: 'Restore all health and holy shields, and wash away curses on your speed.', tone: 'good',
        apply: (sc) => { sc.player.heal(9999); sc.player.shield = sc.player.stats.shieldCharges; sc.player.slowT = 0; sc.clearTimedDebuffs(); return 'Clean. Whole. Calm.'; } },
      { label: 'Drink deep', desc: '+1 dash charge for the rest of the run, but two Storm Seraphs rise to punish you.', tone: 'risky',
        apply: (sc, x, y) => { sc.run.mods.dashCharges += 1; sc.refreshStats(); sc.spawnGuardians(x, y, ['storm_seraph', 'storm_seraph'], true); return 'Heaven noticed that.'; } },
      { label: 'Gaze into the water', desc: 'Gain 2 rerolls.', tone: 'good', apply: (sc) => { sc.run.rerolls += 2; return 'You see other versions of yourself.'; } },
    ],
  },
  {
    id: 'ancient_egg_heaven', name: 'Ancient Egg', realm: 'heaven', texture: 'poi_egg', glow: 0xfff0d0,
    flavor: 'Warm, golden, and humming a hymn from inside.',
    choices: [
      { label: 'Nurture it', desc: 'It hatches into a permanent cherub companion.', tone: 'good',
        apply: (sc) => { sc.allies.summon('cherub', 'egg', { damage: 14, cooldown: 0.8, pierce: 1 }); return 'A cherub blinks at you and decides you are its parent.'; } },
      { label: 'Devour it', desc: 'Gain a full level of experience.', tone: 'dark', apply: (sc) => { sc.gainXp(sc.run.xpNext); return 'Delicious. Slightly guilty.'; } },
    ],
  },
  {
    id: 'ancient_egg_hell', name: 'Ancient Egg', realm: 'hell', texture: 'poi_egg_hell', glow: 0xff6a3a,
    flavor: 'Leathery, hot to the touch, and growling.',
    choices: [
      { label: 'Nurture it', desc: 'It hatches into a permanent hellpup companion.', tone: 'good',
        apply: (sc) => { sc.allies.summon('pup', 'egg', { damage: 16, cooldown: 0.5, burn: 8 }); return 'A hellpup chews your foot affectionately.'; } },
      { label: 'Devour it', desc: 'Gain a full level of experience.', tone: 'dark', apply: (sc) => { sc.gainXp(sc.run.xpNext); return 'Crunchy.'; } },
    ],
  },
  {
    id: 'fallen_statue', name: 'Fallen Celestial Statue', realm: 'heaven', texture: 'poi_statue', glow: 0xe8e0c8,
    flavor: 'A guardian who fell from the clouds and never got back up.',
    choices: [
      { label: 'Restore it', desc: 'Spend 30% of your current health to gain a permanent holy shield.', tone: 'good',
        apply: (sc) => { sc.player.hp = Math.max(1, sc.player.hp * 0.7); sc.run.mods.shieldCharges += 1; sc.refreshStats(); return 'The statue raises its shield over you.'; } },
      { label: 'Shatter it', desc: 'Five Soul Crystals spill out, but its two elite guardians awaken.', tone: 'risky',
        apply: (sc, x, y) => {
          for (let i = 0; i < 5; i++) sc.food.spawn(FOOD_MAP.crystal, x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, true);
          sc.spawnGuardians(x, y, ['sentinel', 'sentinel'], true);
          return 'Something in the clouds is angry.';
        } },
    ],
  },
  {
    id: 'treasure_chest', name: 'Infernal Treasure Chest', realm: 'hell', texture: 'poi_chest', glow: 0xffb030,
    flavor: 'Bound in iron and bone. It might be breathing.',
    choices: [
      { label: 'Throw it open', desc: '70%: a hoard of Soul Crystals and Essence. 30%: it is a Mimic.', tone: 'risky',
        apply: (sc, x, y) => {
          if (Math.random() < 0.7) { for (let i = 0; i < 4; i++) sc.food.spawn(FOOD_MAP.crystal, x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, true); sc.run.essence += 8; return 'Treasure! +8 Essence.'; }
          sc.spawnGuardians(x, y, ['mimic'], false); return 'IT BITES!';
        } },
      { label: 'Pry it open carefully', desc: 'A small, safe reward: one Soul Crystal and 3 Essence.', tone: 'good',
        apply: (sc, x, y) => { sc.food.spawn(FOOD_MAP.crystal, x, y + 20, true); sc.run.essence += 3; return '+3 Essence.'; } },
    ],
  },
];

export const POI_MAP: Record<string, PoiDef> = Object.fromEntries(POIS.map((p) => [p.id, p]));
export { pct };
