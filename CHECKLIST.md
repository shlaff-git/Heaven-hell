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
- [x] Abyss: hidden third affinity awakens at 4 Heaven + 4 Hell picks; 5 Abyss evolutions incl. the Black Sun ultimate
- [x] Visible modular mutations (registry of part builders; synergies restyle the parts they combine; body colour follows affinity incl. Abyss violet)
- [x] 7 ultimates with cooldowns: Judgement, Infernal Howl, Legion of Light, Horde Call, Inferno Form (transformation), Ascension, Black Sun
- [x] New systems: summoned allies (cherubs, imps, angels), spectral blades, poison stacks, holy shields, dash charges, stealth, cheat-death, teleport/burrow dashes, enemy pulls, evolution reaction hooks (kill/hit/hurt/heal/eat/dash/lethal)
- [x] Cards show rolled rarity + potency, SYNERGY/ABYSS ribbons, specialisation marker, combo hints (★ = you own the partner), exclusions
- [x] Rerolls (1 per run, more from Mutagenic Blood)
- [x] Codex: Synergy and Abyss sections with recipe hints
- [x] Rebalanced with the bot (strong bot ~50% wins, weak bot 3–6 min)
- [ ] Synergy hint text could name *which* synergy is closest (currently ★ partner marker)

## Phase 3 — World
- [ ] Biomes: Celestial Gardens✓(base), Golden Sanctuaries, Cloud Kingdom, Crystal Paradise, Ashen Wasteland✓(base), Infernal Forest, Blood Marsh, Volcanic Depths
- [ ] Hazards (holy storms, heat, eruptions)
- [ ] Day/night or divine/infernal cycle with gameplay effects
- [ ] Creature-to-creature ecology (predators hunt prey, scavengers steal food, herbivores eat plants, charmable creatures)
- [ ] Points of interest with choices (shrines, altars, eggs, chests…)

## Phase 4 — Content
- [~] Bosses: Gatekeeper done → Seraphim, Devourer, Fallen King, Archfiend
- [ ] Branching evolution rewards from bosses
- [ ] More enemy families, alphas, creature evolution over time
- [~] Meta progression: essence is earned & saved → spend on starting creatures, unlocks, starting bonuses
- [ ] Character selection / new-run screen, difficulty tiers

## Phase 5 — Polish
- [~] SFX (procedural) → music
- [ ] Animation pass, real art pass, haptics
- [~] Balance (bot-driven baseline done)
- [ ] Real-device performance profiling (iOS Safari, mid-range Android)
