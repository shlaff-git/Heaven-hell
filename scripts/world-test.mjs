// World test: biomes, hazards, day/night, POIs (walk-in + every choice), charming, ecosystem behaviours.
// Usage: node scripts/world-test.mjs [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output/world';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto((process.env.URL || 'http://localhost:4173/') + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.run && window.__HH_GAME.world, null, { timeout: 15000 });
await page.evaluate(() => { const g = window.__HH_GAME; g.progress.debugOpenAll(); g.debugAutoPick = (o) => o[0]; });
await page.evaluate(() => { const g = window.__HH_GAME; g.debugAutoPick = (o) => o[0]; g.player.invuln = 1e9; });
const sleep = (ms) => page.waitForTimeout(ms);

// ── biomes ──
const biomes = await page.evaluate(() => {
  const ids = ['crystal', 'clouds', 'sanctuaries', 'gardens', 'ashen', 'forest', 'marsh', 'volcanic'];
  return ids;
});
for (const id of biomes) {
  await page.evaluate((id) => {
    const g = window.__HH_GAME;
    const H = window.__HH.scene.getScene('HUD');
    // find band centre by scanning
    for (let y = 50; y < 4800; y += 50) { if (g.env && g.world) { /* noop */ } }
    const W = 3200;
    let target = null;
    for (let y = 60; y < 4740 && !target; y += 30) { const b = window.__HH_BIOME(1600, y); if (b.id === id) target = y + 250; }
    g.player.x = 1600; g.player.y = target; g.player.invuln = 1e9;
    g.run.time = 200;
  }, id);
  await sleep(2200);
  const info = await page.evaluate(() => {
    const g = window.__HH_GAME;
    const b = window.__HH_BIOME(g.player.x, g.player.y);
    const ids = [...new Set(g.enemies.active.map((e) => e.def.id))];
    const allowed = Object.keys(b.enemies).concat(['gatekeeper', 'wisp', 'grub', 'mite', 'imp', 'lost_cherub', 'hellpup', 'sentinel', 'hound', 'storm_seraph', 'cherub_guard', 'leech', 'bone_crow', 'thorn_stalker', 'flame_wyrm', 'magma_brute', 'crystal_golem', 'prism_wisp', 'bog_horror', 'mimic']);
    return { biome: b.id, hud: window.__HH.scene.getScene('HUD').biomeText.text, enemyIds: ids, warning: g.env.warning?.label ?? '' };
  });
  check(`biome ${id}`, info.biome === id, `biome="${info.biome}" creatures=${info.enemyIds.join(',')} ${info.warning ? 'ambient="' + info.warning + '"' : ''}`);
  await page.screenshot({ path: `${OUT}/biome-${id}.png` });
}

// ── hazards ──
const hz = await page.evaluate(async () => {
  const g = window.__HH_GAME;
  const kinds = ['pollen', 'sigil', 'lightning', 'spike', 'geyser', 'ember', 'meteor', 'gust'];
  for (const k of kinds) g.env.spawnHazard(k);
  const n0 = g.env.hazards.length;
  const t0 = g.run.time;
  for (let k = 0; k < 200 && g.run.time - t0 < 2.5; k++) await new Promise((r) => setTimeout(r, 50));
  return { spawned: n0, pools: g.world.pools.filter((p) => p.life !== Infinity).length };
});
check('all 8 hazard types trigger', hz.spawned >= 8, JSON.stringify(hz));
check('meteor reshapes ground (temporary lava pool)', hz.pools >= 1);

// ── day / night ──
await page.evaluate(async () => { const g = window.__HH_GAME; g.env.time = 70; const t0 = g.run.time; for (let k = 0; k < 200 && g.run.time - t0 < 0.8; k++) await new Promise((r) => setTimeout(r, 50)); });
const night = await page.evaluate(() => ({ phase: window.__HH_GAME.env.phase, n: window.__HH_GAME.env.night }));
check('night falls', night.phase === 'night' && night.n > 0.9, JSON.stringify(night));
await page.screenshot({ path: `${OUT}/night.png` });
await page.evaluate(() => { window.__HH_GAME.env.time = 0; });

// ── charm ──
const charm = await page.evaluate(async () => {
  const g = window.__HH_GAME;
  g.player.x = 1600; g.player.y = 2300; g.player.vx = 0; g.player.vy = 0;
  for (const a of g.allies.list) if (a.owner === 'charmed') a.active = false;
  const e = g.enemies.spawn(window.__HH_ENEMY('lost_cherub'), g.player.x + 10, g.player.y, 1, 1, false, {});
  const t0 = g.run.time;
  for (let i = 0; i < 400 && e.active && g.run.time - t0 < 4; i++) { e.x = g.player.x + 10; e.y = g.player.y; await new Promise((r) => setTimeout(r, 50)); }
  return { charmed: g.allies.count('charmed'), active: e.active };
});
check('befriending a Lost Cherub', charm.charmed === 1 && !charm.active, JSON.stringify(charm));

// ── ecosystem ──
const eco = await page.evaluate(async () => {
  const g = window.__HH_GAME;
  const px = g.player.x, py = g.player.y;
  // predator vs prey, far from the player
  const grub = g.enemies.spawn(window.__HH_ENEMY('grub'), px + 600, py + 300, 1, 1, false, {});
  const hound = g.enemies.spawn(window.__HH_ENEMY('hound'), px + 640, py + 300, 1, 1, false, {});
  // grazer + food
  const wisp = g.enemies.spawn(window.__HH_ENEMY('wisp'), px - 500, py - 300, 1, 1, false, {});
  const wisp2 = g.enemies.spawn(window.__HH_ENEMY('wisp'), px - 470, py - 280, 1, 1, false, {});
  let ate = 0;
  for (let i = 0; i < 6; i++) g.food.spawn(window.__HH_FOOD('berry'), px - 500 + i * 8, py - 290, false);
  // scavenger + dropped food
  const crow = g.enemies.spawn(window.__HH_ENEMY('bone_crow'), px + 500, py - 400, 1, 1, false, {});
  const crow2 = g.enemies.spawn(window.__HH_ENEMY('bone_crow'), px + 520, py - 380, 1, 1, false, {});
  let stole = 0;
  for (let i = 0; i < 3; i++) g.food.spawn(window.__HH_FOOD('flesh'), px + 540 + i * 10, py - 400, true);
  const t0 = g.run.time;
  for (let t = 0; t < 600 && g.run.time - t0 < 6; t++) { g.player.x = px; g.player.y = py; stole = Math.max(stole, crow.def.id === 'bone_crow' ? crow.eaten : 0, crow2.def.id === 'bone_crow' ? crow2.eaten : 0); ate = Math.max(ate, wisp.def.id === 'wisp' ? wisp.eaten : 0, wisp2.def.id === 'wisp' ? wisp2.eaten : 0); await new Promise((r) => setTimeout(r, 50)); }
  return { preyKilled: !grub.active || g.run.natureKills > 0, natureKills: g.run.natureKills, hunterAlive: hound.active, grazerAte: ate, crowStole: stole };
});
check('predators hunt prey', eco.preyKilled, JSON.stringify(eco));
check('grazers eat food', eco.grazerAte > 0);
check('scavengers steal dropped food', eco.crowStole > 0);

// ── POI: walk in, choose ──
const poiOpen = await page.evaluate(async () => {
  const g = window.__HH_GAME;
  const poi = g.world.pois.find((p) => !p.used);
  g.player.x = poi.x; g.player.y = poi.y; g.player.vx = 0; g.player.vy = 0;
  for (let i = 0; i < 30 && !window.__HH.scene.isActive('Poi'); i++) await new Promise((r) => setTimeout(r, 100));
  return { open: window.__HH.scene.isActive('Poi'), name: poi.def.name, n: g.world.pois.length, kinds: [...new Set(g.world.pois.map((p) => p.def.id))].length };
});
check('standing on a point of interest opens it', poiOpen.open, JSON.stringify(poiOpen));
await sleep(700);
await page.screenshot({ path: `${OUT}/poi.png` });
await page.evaluate(() => { const s = window.__HH.scene.getScene('Poi'); s.finish(window.__HH_GAME, window.__HH_GAME.world.pois.findIndex((p) => !p.used), 0); });
await sleep(800);
// ── every POI choice ──
const allChoices = await page.evaluate(async () => {
  const g = window.__HH_GAME;
  for (const id of ['rending_claws', 'halo_orbs', 'thick_hide']) g.applyChoice({ id, nextLevel: 1, rarity: 'common' });
  const { POIS } = window.__HH_DATA;
  const done = [];
  for (const def of POIS) {
    for (let c = 0; c < def.choices.length; c++) {
      if (window.__HH.scene.isActive('LevelUp')) { window.__HH.scene.stop('LevelUp'); window.__HH.scene.resume('Game'); }
      g.player.hp = g.player.stats.maxHp * 0.5; g.player.shield = 0;
      const before = JSON.stringify(g.evo.levels) + JSON.stringify(g.player.stats) + g.run.rerolls + g.run.essence + g.allies.list.length + g.enemies.count + g.food.active.length + g.player.hp.toFixed(1) + g.run.timed.length + g.run.xp.toFixed(2);
      const msg = def.choices[c].apply(g, g.player.x + 100, g.player.y);
      await new Promise((r) => setTimeout(r, 60));
      const after = JSON.stringify(g.evo.levels) + JSON.stringify(g.player.stats) + g.run.rerolls + g.run.essence + g.allies.list.length + g.enemies.count + g.food.active.length + g.player.hp.toFixed(1) + g.run.timed.length + g.run.xp.toFixed(2);
      const opened = window.__HH.scene.isActive('LevelUp') || window.__HH.scene.isPaused('Game');
      done.push({ id: def.id + ':' + c, msg, changed: before !== after || opened });
      g.player.hp = g.player.stats.maxHp;
    }
  }
  return done;
});
const unchanged = allChoices.filter((c) => !c.changed);
check(`all ${allChoices.length} POI choices have an effect`, unchanged.length === 0, unchanged.map((c) => c.id).join(','));

check('no runtime errors', errors.length === 0, errors.slice(0, 5).join('\n'));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} world checks passed`);
process.exit(failed ? 1 : 0);
