// Menu screens: the run log behind the results timeline, the cause of death, and the hatchery.
// Usage: node scripts/ui-test.mjs  (preview server on :4173)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); sessionStorage.setItem('seeded', '1'); } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
const URL = process.env.URL || 'http://localhost:4173/';
const texts = (key) => page.evaluate((key) => {
  const out = [];
  const walk = (o) => { if (o.text !== undefined) out.push(o.text); (o.list ?? []).forEach(walk); };
  window.__HH.scene.getScene(key).children.list.forEach(walk);
  return out;
}, key);

// ── the run log ──
await page.goto(URL + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });
const log = await page.evaluate(() => {
  const g = window.__HH_GAME;
  window.__HH.loop.sleep();
  const out = {};
  out.firstBiome = g.run.log.find((e) => e.k === 'biome')?.id ?? null;
  g.run.time = 42;
  g.applyChoice({ id: 'rending_claws', rarity: 'common' });
  out.evo = g.run.log.find((e) => e.k === 'evo') ?? null;
  // killed by an enemy: the cause is recorded
  g.player.hp = 1; g.player.invuln = 0; g.player.hurtCooldown = 0; g.player.shield = 0;
  g.combat.hurtPlayer(9999, g.player.x + 10, g.player.y, 'hound');
  out.killer = g.run.killer;
  return out;
});
check('the run log records the starting biome', !!log.firstBiome, log.firstBiome);
check('the run log records an evolution pick with its time and level', log.evo?.id === 'rending_claws' && log.evo.t === 42 && log.evo.lv === 1, JSON.stringify(log.evo));
check('the cause of death is recorded', log.killer === 'hound', log.killer);

// ── results timeline ──
await page.evaluate(() => {
  const g = window.__HH_GAME;
  g.run.log.push({ t: 10, k: 'evo', id: 'rending_claws', lv: 1 }, { t: 30, k: 'boss', id: 'g_bloom' }, { t: 35, k: 'abyss' });
  g.run.time = 60;
  window.__HH.loop.wake();
});
await page.waitForFunction(() => window.__HH.scene.isActive('GameOver'), null, { timeout: 10000 });
await sleep(600);
let t = await texts('GameOver');
check('results: the timeline is shown with the cause of death', t.includes('THE RUN') && t.some((s) => s.startsWith('Slain by Ash Hound')), t.filter((s) => s.startsWith('Slain')).join());
const scrub = await page.evaluate(() => {
  const sc = window.__HH.scene.getScene('GameOver');
  const zone = sc.children.list.find((o) => o.type === 'Zone' && o.input && o.width > o.height * 2.5);
  if (!zone) return null;
  // the boss at t=30 of 60 sits halfway along the axis
  const x = zone.x - 6;
  zone.emit('pointerdown', { x, y: zone.y, wasTouch: true });
  const out = [];
  const walk = (o) => { if (o.text !== undefined) out.push(o.text); };
  sc.children.list.forEach(walk);
  return out.find((s) => /^\d+:\d\d · /.test(s)) ?? '';
});
check('results: dragging along the timeline describes that moment', !!scrub && /falls|Abyss|Evolved|Entered/.test(scrub), scrub);

// ── hatchery ──
await page.evaluate(() => {
  const m = window.__HH_SAVE.data.meta;
  m.creatures = ['hatchling', 'cherub_larva'];
  m.selected = { creature: 'hatchling', descent: 0 };
  window.__HH.scene.getScene('GameOver').scene.start('NewRun');
});
await page.waitForFunction(() => window.__HH.scene.isActive('NewRun'), null, { timeout: 10000 });
await sleep(400);
t = await texts('NewRun');
check('hatchery: opens on the selected creature', t.includes('THE HATCHERY') && t.includes('Hatchling') && t.includes('DESCEND'));
const eggs = await page.evaluate(() => {
  const sc = window.__HH.scene.getScene('NewRun');
  const zones = sc.children.list.filter((o) => o.type === 'Zone' && o.input && o.y < 200 * (sc.scale.height / 844) + 120);
  return zones.length;
});
check('hatchery: one egg per creature', eggs >= 6, eggs);
const pick = async (i) => page.evaluate((i) => {
  const sc = window.__HH.scene.getScene('NewRun');
  const zones = sc.children.list.filter((o) => o.type === 'Zone' && o.input).sort((a, b) => a.y - b.y || a.x - b.x).slice(0, 6).sort((a, b) => a.x - b.x);
  zones[i].emit('pointerup');
}, i);
await pick(1); await sleep(450);
t = await texts('NewRun');
check('hatchery: tapping an egg chooses that creature, with its starting evolution', t.includes('Cherub Larva') && t.includes('Mending Halo') && t.includes('DESCEND'));
await pick(5); await sleep(450);
t = await texts('NewRun');
check('hatchery: a sealed egg leads to the Sanctum', t.includes('TO THE SANCTUM') && t.some((s) => s.startsWith('LOCKED')));

check('no runtime errors', errors.length === 0, errors.slice(0, 3).join('\n'));
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} ui checks passed`);
process.exit(passed === results.length ? 0 : 1);
