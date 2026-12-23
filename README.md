# HEAVEN // HELL

A mobile-first (portrait) evolution roguelike. You start as a tiny, soft creature on the rift between Heaven and Hell.
You eat to grow, choose one of three random mutations on each level-up, and watch your creature physically transform.
Each realm is four biomes deep, and only the shallowest band of each is open at first. Every band has a guardian's lair at its deep edge: slay enough of that biome's creatures to wake it, defeat the guardian, and the seal to the next band breaks. The Seraphim waits at the top of Heaven and the Devourer at the bottom of Hell; when both have fallen the Fallen King waits in the Rift, and the Archfiend follows. Slay the Archfiend to ascend.
Between runs, spend Essence in the Sanctum on new starting creatures, blessings and sealed evolutions, and descend to harder tiers.

**Play it:** https://shlaff-git.github.io/Heaven-hell/ (rebuilt automatically on every push to `main`)

## Run it

```bash
npm install
npm run dev          # http://localhost:5173 (use your phone on the same network: --host is on)
npm run build        # typecheck + production build to dist/
npm run preview      # serve dist/ on :4173 (service worker + PWA install work from a production build)
```

### Tests

```bash
npm run build && npx vite preview --port 4173 &
node scripts/smoke-test.mjs           # 18 end-to-end checks on an emulated iPhone with real multi-touch
node scripts/balance-bot.mjs 3 0.7    # bot plays full runs (skill 0..1) and prints a pacing log
node scripts/screens.mjs              # layout screenshots across 4 phone sizes + desktop
node scripts/evo-test.mjs             # every evolution & path changes gameplay + visuals; max-build chaos run
node scripts/world-test.mjs           # biomes, hazards, day/night, points of interest, charming, ecosystem
node scripts/boss-test.mjs            # all four bosses, phases, relics, victory; Sanctum purchases, creatures, Descent
node scripts/descent-test.mjs         # seals, lairs, the six guardians, seal breaking, Rift lair, Archfiend
node scripts/biome-test.mjs           # each biome's signature feature, realm attunement, blood pools, drifting lava
node scripts/rarity-test.mjs          # rarity potency, card previews, epic/legendary perks, hook scaling
node scripts/sanctum-test.mjs         # constellation gating, trophies + rewards, boons in runs, Codex world
node scripts/replay-test.mjs          # endings, Descent ladder first clears, creature mastery, Daily Rite seeding
node scripts/progression-test.mjs     # fresh-save gating: starting pool, rarity cap, deeds that unseal evolutions / modes
node scripts/ui-test.mjs              # run log, cause of death, results timeline scrubbing, hatchery egg picking
node scripts/i18n-test.mjs            # every screen in French: no English left over, no text off screen
node scripts/fuzz.mjs 20 [url] [fr]   # soak test: randomized full runs, reports the first exception (use the dev server URL for readable stacks; fr also reports untranslated text)
node scripts/perf.mjs                 # heavy late-game scene: fps, update/render ms, object counts (env: DPR, QUALITY)
```

## Controls

| Touch | Keyboard |
|---|---|
| Left thumb anywhere on the left side: floating joystick | WASD / arrows |
| Right thumb drag: aim manually (overrides auto-aim) | — |
| Dash button (bottom right) | Space / Shift |
| Ultimate button (appears once you evolve an ultimate) | E / Q |
| Pause (top right) | Esc / P |

Auto-attack is on by default (Settings → Auto-attack). With it off, directional attacks only fire while you aim.

## Architecture

```
src/
  main.ts                 Phaser config, device-pixel sizing, rotate overlay, service worker
  config.ts               world/engine constants, palette
  core/                   Stats, SaveManager, procedural Audio (sfx) and Music (adaptive tracks), Haptics, Quality, Layout
  data/                   PURE DATA: evolutions.ts, enemies.ts, foods.ts, biomes.ts, pois.ts, meta.ts, perks.ts, replay.ts, constellation.ts  ← add content here
  meta/Progression.ts     Sanctum purchases and achievement unlocks
  core/i18n.ts + i18n/    French: English text is the key (i18n/fr-*.ts). Plain literals are translated as Phaser Text is set;
                          write composed text as L`Slain by ${name}` (key "Slain by {0}"); wrap text measured before display in t()
  entities/               Player, Enemy, Food, Projectile/Hazard (plain pooled objects + sprites)
  systems/
    EvolutionSystem.ts    offers (rarity + build-weighted), prerequisites/exclusions, stats recompute
    WeaponSystem.ts       weapon registry, auto/manual aim, dash rams, ultimate trigger
    EnemyManager.ts       pooling, AI behaviours (grazer/chaser/swarm/ranged/charger), separation
    BossAI.ts             The Gatekeeper's two-phase pattern
    Director.ts           spawn pacing, difficulty scaling, swarm waves, elites, boss spawning
    Progress.ts           the descent: seals between bands, guardian lairs, souls, boss order
    BiomeFeatures.ts      one signature interactive feature per biome
    Combat.ts             single damage pipeline (crits, knockback, burn/bleed/slow/stun, lifesteal, drops)
    FoodManager.ts        realm-aware food clusters, magnet, eating
    ProjectileManager.ts  player/enemy projectiles, explosions, ground hazards
    SpatialGrid.ts        uniform grid for neighbour queries
    FX.ts                 particles, slashes, rings, lightning, damage numbers, shake (all pooled)
    Environment.ts        day/night cycle, ambient heat/radiance, pools, telegraphed hazards
    PoiSystem.ts          points of interest: hold to interact, resolve choices
    AllyManager.ts        summons, familiars, befriended creatures
  weapons/                one file per weapon + Ultimates.ts
  gfx/Textures.ts         procedural placeholder art (swap any key for real art in BootScene)
  gfx/PlayerVisual.ts     MODULAR CREATURE RIG: each evolution adds animated body parts
  world/WorldBuilder.ts   Heaven/Hell ground, rift, props, realm lookup
  scenes/                 Boot, Menu, Game, HUD, LevelUp, Pause, GameOver, Codex, Settings
  ui/                     buttons/panels, touch Controls, settings toggles
```

### Evolution features
- **Rarity rolls**: each card rolls common/rare/epic/legendary (never below the evolution's base rarity). Rarer picks add *potency* (+12/+25/+45%) that scales everything that evolution does, including its hooks; epic and legendary picks also grant a perk (`data/perks.ts`). Cards show the real before/after numbers.
- **Specialisations**: `branch: { at, options }` — at that level the player picks one of two permanent paths.
- **Synergies**: `synergy: true` + `requires: [a, b]` — hidden until both parents are owned, then guaranteed a card.
- **Abyss**: `abyss: true` — offered once the creature has a Heaven attack and a Hell attack both at level 5 (`ABYSS_ATTACK_LEVEL`; 4 for the Void Grub or with the Crown of Two Thrones).
- **Hooks**: `hooks: { onKill, onHit, onHurt, onHeal, onEat, onDashStart, onDashEnd, onLethal, modifyDamage, tick, onChoose }`.

### Adding an evolution
1. Append an object to `EVOLUTIONS` in `src/data/evolutions.ts` (id, category, affinity, rarity, maxLevel, per-level text).
2. Stat effects: `apply(stats, level)`. New attack: `weapon: 'id'` + a class in `src/weapons/` registered in `WeaponSystem`.
   New ultimate: `ultimate: 'id'` + a class in `weapons/Ultimates.ts`.
3. Visual mutation: add a builder for the evolution id to `PART_BUILDERS` in `src/gfx/PlayerVisual.ts`.
4. `requires`, `excludes`, `hidden`, `minPlayerLevel`, `weight` control offering. The Codex picks it up automatically.
