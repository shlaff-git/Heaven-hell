// Performance probe: heavy late-game scene, measures JS time per frame (update) and render time, plus object counts.
// Usage: node scripts/perf.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: Number(process.env.DPR || 2) });
const page = await ctx.newPage();
if (process.env.QUALITY) await page.addInitScript((q) => { localStorage.setItem('heavenhell_save_v1', JSON.stringify({ settings: { quality: q } })); }, process.env.QUALITY);
await page.goto((process.env.URL || 'http://localhost:4173/') + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.world, null, { timeout: 20000 });
await page.evaluate(() => window.__HH_GAME.progress.debugOpenAll());
await page.evaluate((e) => { window.__EXP = e; }, process.env.EXP || '');
const r = await page.evaluate(async () => {
  const g = window.__HH_GAME, game = window.__HH;
  g.debugAutoPick = (o) => o[0];
  g.player.invuln = 1e9;
  for (const id of ['halo_orbs', 'fire_spit', 'spine_burst', 'smite', 'rending_claws', 'cherub_familiar', 'imp_familiar', 'radiant_pulse', 'brimstone_mines', 'venom_glands'])
    for (let i = 0; i < 4; i++) g.applyChoice({ id, nextLevel: i + 1, rarity: 'rare' }, 'a');
  g.run.time = 300; g.player.y = 2600;
  // measure update vs render
  const sceneUpdate = g.step.bind(g);
  let upd = 0, frames = 0;
  g.step = (t, d) => { const t0 = performance.now(); sceneUpdate(t, d); upd += performance.now() - t0; frames++; };
  const renderer = game.renderer;
  const origRender = renderer.render.bind(renderer);
  let rend = 0;
  renderer.render = (...a) => { const t0 = performance.now(); origRender(...a); rend += performance.now() - t0; };
  await new Promise((res) => setTimeout(res, 3000)); // warm up / population grows
  if (window.__EXP === 'nooverlay') { const h = game.scene.getScene('HUD'); h.vignette.setVisible(false); h.night.setVisible(false); h.hurt.setVisible(false); }
  upd = 0; rend = 0; frames = 0;
  const t0 = performance.now();
  await new Promise((res) => setTimeout(res, 6000));
  const wall = performance.now() - t0;
  const count = (s) => s.children.list.length;
  return {
    fps: (frames / wall * 1000).toFixed(1), updateMs: (upd / frames).toFixed(2), renderMs: (rend / frames).toFixed(2),
    enemies: g.enemies.count, projectiles: g.projectiles.active.length, food: g.food.active.length,
    gameObjects: count(g), hudObjects: count(game.scene.getScene('HUD')),
    textObjects: g.children.list.filter((o) => o.type === 'Text').length,
  };
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
