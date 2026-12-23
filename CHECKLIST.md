# HEAVEN // HELL — Development checklist

Legend: [x] done & verified · [~] partial / foundation in place · [ ] not started

## Phase 1 — Playable core ✅
- [x] Portrait mobile layout, device-pixel rendering, safe-area insets, rotate-to-portrait overlay, desktop portrait column
- [x] PWA: manifest, icons (192/512/maskable), service worker
- [x] Floating virtual joystick (left), manual aim drag (right), dash button, pause button, multi-touch
- [x] Keyboard fallback (WASD/arrows, Space, E, Esc)
- [x] Auto-attack with toggle
- [x] Procedural world: Heaven (north) / Hell (south) split by a rift, props, world bounds
- [x] Enemies: Lumen Moth, Gilded Mite, Lantern Sentinel, Ember Grub, Cinder Imp, Ash Hound (5 AI behaviours)
- [x] Food: 5 types with rarity, realm-aware clusters, magnet, feast combo, heals
- [x] XP & levelling with escalating curve and late-run richness scaling
- [x] Three-card evolution selection (anti-mistap delay, cards show rarity/category/affinity/level pips/next level/mutation)
- [x] Combat: central damage pipeline, crits, knockback, burn/bleed/slow/stun/fear, lifesteal
- [x] Health, i-frames, death sequence, death screen
- [x] Complete run: 8-minute survival → The Gatekeeper (2-phase boss) → victory screen
- [x] Director: population curve, swarm waves, elites, scaling
- [x] Pause menu (stats sheet, build, settings, abandon)
- [x] Persistent save: settings, records, essence, discoveries
- [x] Codex (discovered/undiscovered), Settings screen, procedural SFX
- [x] Automated: smoke test (18 checks), balance bot, multi-device screenshot sweep

## Phase 2 — Evolution ✅
- [x] 64 evolutions: 19 passive, 15 attack, 8 movement, 7 ultimate, 5 Abyss, 10 synergies (data-driven, `src/data/evolutions.ts`)
- [x] Every evolution changes gameplay AND visibly mutates the creature (enforced by `scripts/evo-test.mjs`, 71 checks)
- [x] Rarity rolls per card (common → legendary); each pick adds potency (+0/8/16/30%) that scales that evolution's stats and damage
- [x] Multi-level evolutions (2–5 levels) with behaviour changes at higher levels
- [x] Specialisations: 7 evolutions branch at level 3 into two permanent paths (Reaper Scythes / Flurry Talons, Sun Choir / Watcher Eyes, Napalm / Hellbolt, Porcupine / Harpoons, Tempest / Wrath, Seraph Flight / Gale Wings, Juggernaut / Impaler)
- [x] Synergies: 10 hidden combinations unlocked by owning both parents (Celestial Wings, Infernal Dragon, Vampiric Claws, Divine Healing, Toxic Tendrils, Hellfire Dive, Bone Fortress, Storm Herald, Crimson Choir, Event Horizon); guaranteed a card when first unlocked
- [x] Mutually exclusive evolutions (Blink ↔ Burrower, Iron Carapace ↔ Skittering Legs) shown on cards
- [x] Heaven/Hell affinity + build-dependent weighting (owned ×2.3, same affinity favoured, hybrids never blocked)
- [x] Abyss: hidden third affinity awakens once a Heaven attack and a Hell attack both reach level 5 (level 4 for the Void Grub or with the Crown of Two Thrones; was 4 + 4 picks); 5 Abyss evolutions incl. the Black Sun ultimate
- [x] Visible modular mutations (registry of part builders; synergies restyle the parts they combine; body colour follows affinity incl. Abyss violet)
- [x] 7 ultimates with cooldowns: Judgement, Infernal Howl, Legion of Light, Horde Call, Inferno Form (transformation), Ascension, Black Sun
- [x] New systems: summoned allies (cherubs, imps, angels), spectral blades, poison stacks, holy shields, dash charges, stealth, cheat-death, teleport/burrow dashes, enemy pulls, evolution reaction hooks (kill/hit/hurt/heal/eat/dash/lethal)
- [x] Cards show rolled rarity + potency, SYNERGY/ABYSS ribbons, specialisation marker, combo hints (★ = you own the partner), exclusions
- [x] Rerolls (1 per run, more from Mutagenic Blood)
- [x] Codex: Synergy and Abyss sections with recipe hints
- [x] Rebalanced with the bot (strong bot ~50% wins, weak bot 3–6 min)
- [ ] Synergy hint text could name *which* synergy is closest (currently ★ partner marker)

## Phase 3 — World ✅
- [x] 8 biomes stacked by depth from the rift (`src/data/biomes.ts`): Celestial Gardens, Golden Sanctuaries, Cloud Kingdom, Crystal Paradise / Ashen Wasteland, Infernal Forest, Blood Marsh, Volcanic Depths
- [x] Each biome: own ground, props, creature table, food table, hazards, points of interest, HP/damage scaling, XP richness
- [x] World enlarged to 3200×4800; blended seams; off-screen scenery culling for phone performance
- [x] Divine/Infernal cycle (100s): sunlight heals Heaven creatures (and Heaven-aligned you); darkness empowers demons (+speed/+damage); night overlay + HUD sun/moon
- [x] Ambient heat (Blood Marsh, Volcanic Depths) and radiance (Cloud Kingdom, Crystal Paradise) hurt opposite-affinity builds; resistance from matching affinity with diminishing returns (3 ≈ 16%, 10 = 35%, 20 ≈ 47%; Inferno Form / Ascension +50%; cap 90%)
- [x] Pools: blood (slow + drain, heals demons), lava (burns), thin clouds (slow)
- [x] 8 telegraphed hazards: pollen, holy sigils, lightning, crystal spikes, ash geysers, falling embers, meteors (leave lava — the ground changes), gales
- [x] 13 new creatures (Cherubim Warden, Storm Seraph, Crystal Golem, Prism Wisp, Thorn Stalker, Bone Crow, Blood Leech, Bog Horror, Magma Brute, Flame Wyrmling, Lost Cherub, Stray Hellpup, Mimic) with new behaviours: healer, diver, tank (armour, fire trail, shatter), ambush, scavenger, charmable, lifesteal, slowing
- [x] Ecosystem: predators hunt prey; grazers eat food and grow; scavengers steal dropped food (and drop it back); packs; rare alphas with crowns; evolved late-run variants
- [x] Befriend creatures by staying near them (max 3 companions)
- [x] 6 new foods with effects: Golden Apple (fury), Cloud Puff (swift), Prism Fruit, Hellshroom (gamble), Marsh Heart, Molten Core (scalding)
- [x] 9 points of interest with 21 choices (blessings, gambles, dark bargains): shrines, altars, temple trial, cursed tree, sacred pool, eggs (companions), fallen statue, treasure chest (mimic!)
- [x] Run modifiers (permanent and timed with side effects), special evolution offers, evolution trading
- [x] HUD: depth map with biome name and point-of-interest marks, cycle indicator, environment warnings, buff timers, compass to the nearest point of interest
- [x] `scripts/world-test.mjs` (18 checks); rebalanced with the bot
- [ ] Biome-specific bosses (Phase 4)

## Phase 4 — Content ✅
- [x] Four bosses as run milestones (`src/systems/BossAI.ts`):
  - 2:30 **The Seraphim** (if you're in Heaven): holy spirals, telegraphed lance dives, sigil traps; phase 2 sweeping beams; sunlight heals it
  - 2:30 **The Devourer** (if you're in Hell): burrows and erupts under you, inhales you and your food, bile sprays; phase 2 summons
  - 5:00 **The Fallen King**: alternating Heaven/Hell stances (healing vs fire trails), bursts, lunges, summons; phase 2 double bursts
  - 8:00 **The Archfiend** (final, 3 phases + transformations): fire fans & hounds → meteor rain & rings → true form with darkness, rotating beams, spirals and a pull
- [x] Boss intros, HP bar, phase toasts, immunity while burrowed/transforming, no-repeat attack selection, auto-aim focuses bosses
- [x] Boss relics (exclusive legendary evolutions): Seraphim's Six Wings, Devourer's Gullet, Crown of Two Thrones — offered with two legendary-rolled picks
- [x] 6 new synergies: Thunder Hooves, Plague Choir, Imp Artillery, Shadow Fangs, Sanctified Bastion, Abyssal Reach (73 evolutions total)
- [x] Permanent progression — the Sanctum: 6 starting creatures (Essence or achievement), 6 blessings with ranks, 9 sealed evolutions to unseal, trophies
- [x] Descent difficulty tiers 0–6, each adding a challenge; win to unlock the next; higher tiers pay more Essence
- [x] New Run screen (creature + Descent), "Evolve again" keeps your setup, unlock notifications on the results screen
- [x] Codex: Boss Relics section, sealed evolutions marked
- [x] `scripts/boss-test.mjs` (26 checks); rebalanced bosses with the bot
- [ ] More biome-specific mini-bosses (optional future content)

## Phase 5 — Polish ✅
- [x] Adaptive procedural music (`src/core/Music.ts`): menu / Heaven / Hell / boss tracks, crossfades, darker filter at night, ducks when paused
- [x] New sound effects: shrines, befriending, relics, synergy unlocks, Abyss awakening, victory fanfare, low-health heartbeat
- [x] Haptics (Android): hits, level-ups, bosses, death, befriending
- [x] Animation: enemy pop-in, hit squash, death collapse; walking dust; LEVEL UP flourish; evolution slow-mo + camera pulse; boss-death slow-mo + flash
- [x] Performance (measured with `scripts/perf.mjs`): game is fill-rate bound → edge-strip vignette, invisible overlays hidden, High capped at 2× resolution, bitmap-font damage numbers (no per-hit texture uploads); heavy scene +50% fps
- [x] Graphics quality Auto / High / Low (Low: 1.5× resolution, half particles, no ambient glows); Auto drops to Low when fps stays under 40
- [x] Settings: music, vibration, damage numbers, graphics (two-column panel fits small phones)
- [x] First-run hints teaching controls, food, dashing, aiming, shrines, befriending, depth; ultimate hint
- [x] Frame-error safety net (no more freezes) and `scripts/fuzz.mjs` soak test
- [x] Final balance pass (bot: strong ~25% wins, weak 3–6 min); layouts checked at 320px, iPhone SE, Galaxy S8, Pixel 7, iPhone 15 Pro Max, iPad, desktop
- [ ] Real-device profiling on low-end Android (needs a physical device)
- [ ] Hand-made art/music to replace procedural placeholders (architecture supports swapping by texture key)

## Visual & UI review follow-ups
- [x] 1 Readability: closer camera, one hostile colour for all enemy attacks, shadows, calmer grounds, softer glows, merged/capped damage numbers
- [x] 2 HUD declutter: compact top bar, last-3 evolution strip, thin boss band, queued toasts, Cinzel for titles only
- [x] 3 Live creature preview on evolution cards and specialisation paths (new part pulses; weapons shown as stand-ins)
- [x] 4 Bolder mutations: body areas with a dominant feature and limits, four body forms (Hatchling → Juvenile → Beast → Abomination) with a "form grows" moment, affinity rim light / ember cracks / void flecks, branch-specific visuals
- [x] 5 Biome art redraw: stained-glass / marble / cloud / crystal grounds for Heaven, woodcut-over-embers for Hell, star-flecked Abyss rift with void shards; 8 new props with glows; textures crossfade between bands; ambient motes, ash, embers, rift stars and daytime god rays (High quality)
- [ ] 6 Hand-made art and music

## Player review follow-ups
- [x] 3 No attack-less runs: guaranteed attack card while you have none (two from level 4), pity until you own two attacks, adaptive attack weighting, banish (2 per run) alongside rerolls
- [x] 1+2 (A) Gated descent: sealed bands, six biome guardians in lairs (woken by slaying the biome's creatures), realm bosses at the bottom, Rift lair for the Fallen King, Archfiend after; rarer cards deeper; guardian spoils; HUD objective, arrow and depth map; descent-test.mjs
- [x] 1+2 (B) Biome identity: Blessed Blossoms, Consecrated Circles, Updrafts, Resonant Crystals, Ember Vents, Thorn Thickets, blood pools that heal the infernal, drifting lava; realm attunement (+12% damage/+8% speed at home, +15% damage taken abroad) shown in the HUD; biome-test.mjs
- [x] Rarity rework: bigger rarity bonuses (+12/+25/+45%), cards show the real numbers at common vs this roll (including the boost to levels already owned), epic/legendary perks (faster attacks, realm-themed boons) listed on the pause screen, rarity now also scales hook-based effects; rarity-test.mjs
- [x] 1+2 (C) Replay: four endings by affinity (Heaven, Hell, balanced, secret Abyss) with first-time rewards and a Codex section; Descent ladder with named modifiers and first-clear rewards; creature mastery (colour skin, variant start, gilded skin); Daily Rite (seeded world, creature, Descent and offers; no blessings; best result kept); replay-test.mjs
- [x] 4 Sanctum: constellation of 35 stars (Heaven up, Hell down, hidden Abyss row) gated by linked stars, blessing rank order and milestones; featured next star; unlock animation; 15 trophies with visible rewards (essence, boons, a creature, a cosmetic) claimed in the Sanctum; boons apply in runs (not the Daily Rite); Codex world section; sanctum-test.mjs
- [x] Progression pacing: steeper XP curve after level 7 (~level 20 at 5:00 instead of 30+); a fresh save starts with 23 basic evolutions and unseals the rest through deeds (first run, each guardian, level 15, 500 kills); epic cards and perks open after a guardian, legendary after a realm boss; Sanctum opens after the first run, Daily Rite after the first win; results screen lists what was unsealed; Codex shows each seal's deed; derived from the save so older saves keep everything; progression-test.mjs
- [x] Menu layout pass: Codex rebuilt as a tabbed grimoire (Evolutions icon grid per realm with silhouettes and locks, Combinations as recipes, World stacked Heaven/rift/Hell, Endings cards; tap for a detail sheet); Pause rebuilt (realm balance bar, stats, build grid with level badges and tap-for-effect, settings behind a gear, two-tap abandon); main menu "next goal" banner from the nearest deed; shared frame + tabs UI helpers
- [x] Hatchery New Run: a clutch of eggs (one per creature, mastery pips, locks), swipe or tap to choose; an incubator panel with the creature, its starting evolutions as chips and a mastery bar; results screen as a run timeline: biome colours over time, bosses, the Abyss and form changes above, evolution picks below, cause of death, drag to relive each moment (run.log / run.killer); ui-test.mjs
- [x] Balance pass after playtest: creature health grows slower late (1 + t/150 + (t/600)², ~23% less at 9:30); bosses scale with run time like creatures (hp and damage) instead of only player level (~3× tougher late); healing bonuses soften when stacked (+100% → +50%, max +100%), regeneration capped at 3% of max health/s, rapid streams of healing taper after ~6% of max health; checks in biome-test.mjs
- [x] French: language button in Settings (also follows a French browser; ?lang=fr for testing), every screen, card, toast and data text translated (~1,140 strings) with French typography; composed text via L`…` templates, rarity-boosted numbers kept in French cards, long French descriptions shrink to fit; i18n-test.mjs and `fuzz.mjs … fr` report any English left over
