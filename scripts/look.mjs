// Visual review captures: early game, a busy Heaven boss fight, a Hell fight. Usage: node scripts/look.mjs outDir
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output/look';
fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto((process.env.URL || 'http://localhost:4173/') + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.world, null, { timeout: 20000 });
await page.evaluate(() => window.__HH_GAME.progress.debugOpenAll());
await page.evaluate(() => { const g = window.__HH_GAME; g.debugAutoPick = (o) => o[0]; g.player.invuln = 1e9; });
await page.waitForTimeout(4000);
await page.screenshot({ path: `${OUT}/early.png` });
await page.evaluate(() => {
  const g = window.__HH_GAME;
  for (const id of ['long_reach', 'spine_burst', 'thick_hide', 'cherub_familiar', 'gilded_scales', 'ram_horns', 'holy_lance', 'mutagenic_blood', 'sanctified_bastion', 'halo_orbs', 'smite'])
    for (let i = 0; i < 2; i++) g.applyChoice({ id, nextLevel: i + 1, rarity: 'common' }, 'a');
  g.player.y = 2000; g.run.time = 140; g.hud.toast('Something vast approaches...', '#c9a2ff');
  for (const q of g.world.pois) q.used = true; // keep shrines from opening during captures
});
await page.waitForTimeout(1500);
await page.evaluate(() => { const g = window.__HH_GAME; g.director.spawnBoss('seraphim', false); const b = g.enemies.boss; b.x = g.player.x - 150; b.y = g.player.y - 60; b.hp = b.maxHp * 0.45; });
await page.waitForTimeout(7000);
await page.screenshot({ path: `${OUT}/heaven-fight.png` });
await page.evaluate(() => { const g = window.__HH_GAME; const b = g.enemies.boss; if (b) g.enemies.despawn(b); g.player.y = 3300; g.player.x = 1500; g.run.time = 260; });
await page.waitForTimeout(6000);
await page.screenshot({ path: `${OUT}/hell-fight.png` });
console.log(errs.length ? errs : 'ok');
await b.close();
