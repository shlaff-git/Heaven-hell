// Evolution coverage test:
//  1. every evolution, taken alone on a fresh run, must change gameplay (stats, weapon, ultimate, hook, dash mode)
//     and visibly change the creature (or summon/attach something visible)
//  2. every specialisation path works
//  3. a "max everything" chaos build runs without errors
// Usage: node scripts/evo-test.mjs [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(process.env.URL || 'http://localhost:4173/?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.run, null, { timeout: 15000 });

const result = await page.evaluate(async () => {
  const game = window.__HH;
  const { EVOLUTIONS } = window.__HH_DATA;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fresh = async () => {
    const run0 = window.__HH_GAME.run;
    if (game.scene.isActive('LevelUp')) game.scene.stop('LevelUp');
    game.scene.getScene('Game').scene.restart();
    await sleep(60);
    while (window.__HH_GAME.run === run0) await sleep(30);
    const g = window.__HH_GAME;
    g.debugAutoPick = (o) => o[0];
    return g;
  };
  const snap = (g) => ({
    stats: JSON.stringify(g.player.stats),
    weapons: g.weapons.weapons.size + (g.weapons.ember ? 1 : 0),
    ult: g.weapons.ult?.id ?? '',
    parts: g.player.visual.rig.list.reduce((n, l) => n + l.list.length, 0),
    dash: `${g.player.teleportDash}${g.player.burrowDash}${g.weapons.ramLevel}`,
  });
  const report = [];
  for (const def of EVOLUTIONS) {
    for (const br of def.branch ? ['a', 'b'] : [undefined]) {
      const g = await fresh();
      if (def.abyss) for (const id of ['halo_orbs', 'rending_claws']) for (let i = 1; i <= 5; i++) g.applyChoice({ id, nextLevel: i, rarity: 'common' });
      for (const r of def.requires ?? []) g.applyChoice({ id: r, nextLevel: 1, rarity: 'common' });
      const before = snap(g);
      for (let i = 0; i < def.maxLevel; i++) g.applyChoice({ id: def.id, nextLevel: i + 1, rarity: 'common' }, br);
      const after = snap(g);
      // let it run a moment with enemies around
      await sleep(150);
      const gameplay = before.stats !== after.stats || after.weapons > before.weapons || after.ult !== before.ult || !!def.hooks || before.dash !== after.dash;
      const visible = after.parts !== before.parts || after.weapons > before.weapons || g.allies.list.length > 0 || !!def.ultimate;
      const levelsOk = g.evo.level(def.id) === def.maxLevel && (!br || g.evo.branch(def.id) === br);
      report.push({ id: def.id + (br ? ':' + br : ''), gameplay, visible, levelsOk });
    }
  }
  // chaos: everything at once (respecting exclusions), all max level
  const g = await fresh();
  g.evo.heaven = 4; g.evo.hell = 4;
  const skip = new Set(['swift_legs', 'burrow_dash']);
  let ultTaken = false;
  for (const def of EVOLUTIONS) {
    if (skip.has(def.id)) continue;
    if (def.category === 'ultimate') { if (ultTaken) continue; ultTaken = true; }
    for (let i = 0; i < def.maxLevel; i++) g.applyChoice({ id: def.id, nextLevel: i + 1, rarity: 'legendary' }, i % 2 ? 'b' : 'a');
  }
  g.run.time = 200;
  const t0 = performance.now();
  let frames = 0;
  while (performance.now() - t0 < 6000) { await new Promise((r) => requestAnimationFrame(r)); frames++; if (frames % 60 === 0) { g.inputState.dashQueued = true; g.inputState.ultQueued = true; } }
  return { report, chaos: { evos: g.evo.order.length, fps: frames / 6, kills: g.run.kills, alive: g.player.alive, enemies: g.enemies.count, allies: g.allies.list.length } };
});
await page.screenshot({ path: `${OUT}/chaos.png` });
await page.evaluate(() => { const c = window.__HH_GAME.cameras.main; c.setZoom(c.zoom * 2.2); });
await page.waitForTimeout(400);
await page.screenshot({ path: `${OUT}/chaos-closeup.png` });

let fail = 0;
for (const r of result.report) {
  const ok = r.gameplay && r.visible && r.levelsOk;
  if (!ok) { fail++; console.log('FAIL', r.id, JSON.stringify(r)); }
}
console.log(`${result.report.length - fail}/${result.report.length} evolution checks passed (${new Set(result.report.map((r) => r.id.split(":")[0])).size} evolutions + specialisation paths)`);
console.log('chaos build:', JSON.stringify(result.chaos));
console.log(errors.length ? 'ERRORS:\n' + errors.slice(0, 8).join('\n') : 'no runtime errors');
await browser.close();
process.exit(fail || errors.length ? 1 : 0);
