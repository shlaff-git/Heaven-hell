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

## Phase 2 — Evolution (next)
- [~] 18 evolutions implemented (target 60+). Architecture is data-driven and ready.
- [~] Rarity exists per evolution and weights offers → add rarity rolls that scale effect strength
- [x] Multi-level evolutions (3–5 levels, with level 4/5 behaviour changes e.g. bleed, scythes, triple spit)
- [ ] Specialisation choice at a set level (two permanent branches)
- [~] Prerequisites / exclusions / hidden evolutions supported in code → author synergy evolutions using them
- [ ] Synergy evolutions (Celestial Wings, Infernal Dragon, Vampiric Claws, Divine Healing, Toxic Tendrils, Hellfire Dive…)
- [x] Heaven/Hell affinity tracking + build-dependent offer weighting
- [ ] Abyss hidden affinity unlocked by hybrid builds
- [x] Visible modular mutations for every evolution (stacking)
- [x] Ultimate button + cooldowns (Judgement, Infernal Howl); [ ] more ultimates
- [ ] Synergy hints on cards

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
