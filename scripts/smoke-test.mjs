// End-to-end smoke test: emulated phone, real touch input via CDP, every scene exercised.
// Usage: npm run build && npx vite preview --port 4173 & node scripts/smoke-test.mjs [outDir]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
import fs from 'node:fs';

const URL = process.env.URL || 'http://localhost:4173/';
const OUT = process.argv[2] || 'test-output';
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const cdp = await ctx.newCDPSession(page);
const touch = async (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i })) });
const tap = async (x, y) => { await touch('touchStart', [{ x, y }]); await sleep(60); await touch('touchEnd', []); await sleep(80); };

await page.goto(URL);
await page.waitForFunction(() => window.__HH && window.__HH.scene.isActive('Menu'), null, { timeout: 15000 });
await sleep(800);
await page.screenshot({ path: `${OUT}/01-menu.png` });
check('menu loads', true);

const vp = page.viewportSize();
// "BEGIN RUN" button: find its screen position from the scene graph
const begin = await page.evaluate(() => {
  const s = window.__HH.scene.getScene('Menu');
  const dpr = window.__HH.scale.zoom;
  const c = s.children.list.find((o) => o.type === 'Container' && o.list.some((t) => t.text === 'BEGIN RUN'));
  return { x: c.x * dpr, y: c.y * dpr };
});
await tap(begin.x, begin.y);
await page.waitForFunction(() => window.__HH.scene.isActive('NewRun'), null, { timeout: 5000 });
await sleep(400);
await page.screenshot({ path: `${OUT}/01b-newrun.png` });
const descend = await page.evaluate(() => {
  const s = window.__HH.scene.getScene('NewRun'); const z = window.__HH.scale.zoom;
  const c = s.children.list.find((o) => o.type === 'Container' && o.list.some((t) => t.text === 'DESCEND'));
  return { x: c.x * z, y: c.y * z };
});
await tap(descend.x, descend.y);
await page.waitForFunction(() => window.__HH.scene.isActive('Game') && window.__HH.scene.isActive('HUD'), null, { timeout: 5000 });
check('BEGIN RUN → New Run → DESCEND starts game', true);
await sleep(500);

const state = () => page.evaluate(() => {
  const g = window.__HH_GAME;
  return { x: g.player.x, y: g.player.y, hp: g.player.hp, level: g.run.level, enemies: g.enemies.count, food: g.food.active.length, time: g.run.time, kills: g.run.kills, eaten: g.run.eaten, xp: g.run.xp, fps: window.__HH.loop.actualFps, evo: { ...g.evo.levels } };
});

// joystick: drag on left half, upward, hold
const s0 = await state();
const jx = vp.width * 0.25, jy = vp.height * 0.75;
await touch('touchStart', [{ x: jx, y: jy, id: 1 }]);
for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: jx + i * 2, y: jy - i * 5, id: 1 }]); await sleep(16); }
await sleep(1200);
// second finger: dash button while still steering (multi-touch)
const dashPos = await page.evaluate(() => { const h = window.__HH.scene.getScene('HUD'); const z = window.__HH.scale.zoom; return { x: h.L.dash.x * z, y: h.L.dash.y * z }; });
await touch('touchStart', [{ x: jx + 20, y: jy - 50, id: 1 }, { x: dashPos.x, y: dashPos.y, id: 2 }]);
await sleep(50);
const dashing = await page.evaluate(() => window.__HH_GAME.player.dashCd > 0);
await touch('touchEnd', [{ x: jx + 20, y: jy - 50, id: 1 }]);
await sleep(100);
await touch('touchEnd', []);
const s1 = await state();
check('joystick moves player', Math.hypot(s1.x - s0.x, s1.y - s0.y) > 100, `moved ${Math.round(Math.hypot(s1.x - s0.x, s1.y - s0.y))}`);
check('dash button works with 2nd finger', dashing);
console.log('  fps(headless)=', Math.round(s1.fps));
check('world populated', s1.enemies > 3 && s1.food > 20, `enemies=${s1.enemies} food=${s1.food}`);
await page.screenshot({ path: `${OUT}/02-gameplay.png` });

// force a level up and pick a card by tapping
await page.evaluate(() => { if (window.__HH.scene.isActive('Poi')) { window.__HH.scene.getScene('Poi').finish(window.__HH_GAME, 0, -1); } });
await sleep(200);
await page.evaluate(() => window.__HH_GAME.gainXp(window.__HH_GAME.run.xpNext + 1));
await page.waitForFunction(() => window.__HH.scene.isActive('LevelUp'), null, { timeout: 3000 });
await sleep(900);
await page.screenshot({ path: `${OUT}/03-levelup.png` });
check('level-up screen opens', true);
const card = await page.evaluate(() => {
  const s = window.__HH.scene.getScene('LevelUp'); const z = window.__HH.scale.zoom;
  const cards = s.children.list.filter((o) => o.type === 'Container' && o.arm);
  return { x: cards[0].x * z, y: cards[0].y * z, n: cards.length };
});
check('three evolution cards', card.n === 3, `cards=${card.n}`);
await tap(card.x, card.y);
await page.waitForFunction(() => !window.__HH.scene.isActive('LevelUp') && window.__HH.scene.isActive('Game'), null, { timeout: 3000 });
const s2 = await state();
check('choosing a card applies an evolution', Object.keys(s2.evo).length === 1, JSON.stringify(s2.evo));

// grant a large hybrid build to test weapons/visuals together
await page.evaluate(() => {
  const g = window.__HH_GAME;
  const ids = ['rending_claws', 'halo_orbs', 'fire_spit', 'spine_burst', 'smite', 'feather_wings', 'ram_horns', 'ember_trail', 'mending_glow', 'keen_eyes', 'thick_hide', 'judgement'];
  for (const id of ids) for (let i = 0; i < 3; i++) g.applyChoice({ id, nextLevel: 1 });
});
await sleep(2500);
await page.evaluate(() => { window.__HH_GAME.inputState.ultQueued = true; window.__HH_GAME.weapons.ult.timer = 0; window.__HH_GAME.inputState.ultQueued = true; });
await sleep(250);
await page.screenshot({ path: `${OUT}/04-evolved.png` });
const ultUsed = await page.evaluate(() => window.__HH_GAME.run.ultsCast);
check('ultimate casts', ultUsed >= 1, `casts=${ultUsed}`);
const s3 = await state();
check('weapons deal damage', s3.kills > s2.kills || (await page.evaluate(() => window.__HH_GAME.run.damageDealt)) > 0, `kills=${s3.kills}`);

// pause menu via pause button
const pausePos = await page.evaluate(() => { const h = window.__HH.scene.getScene('HUD'); const z = window.__HH.scale.zoom; return { x: h.L.pause.x * z, y: h.L.pause.y * z }; });
await tap(pausePos.x, pausePos.y);
await page.waitForFunction(() => window.__HH.scene.isActive('Pause'), null, { timeout: 3000 });
await sleep(300);
await page.screenshot({ path: `${OUT}/05-pause.png` });
check('pause opens', true);
const resume = await page.evaluate(() => {
  const s = window.__HH.scene.getScene('Pause'); const z = window.__HH.scale.zoom;
  const c = s.children.list.find((o) => o.type === 'Container' && o.list.some((t) => t.text === 'RESUME'));
  return { x: c.x * z, y: c.y * z };
});
await tap(resume.x, resume.y);
await sleep(300);
check('resume works', await page.evaluate(() => !window.__HH.scene.isActive('Pause') && !window.__HH.scene.isPaused('Game')));

// spawn the boss and check it behaves
await page.evaluate(() => { const g = window.__HH_GAME; g.run.time = 480; g.director.spawnBoss('archfiend', true); });
await sleep(2500);
await page.screenshot({ path: `${OUT}/06-boss.png` });
check('final boss (Archfiend) spawns', await page.evaluate(() => !!window.__HH_GAME.enemies.boss));
await page.evaluate(() => { const g = window.__HH_GAME; const b = g.enemies.boss; g.combat.damageEnemy(b, 1e9, { raw: true }); });
await page.waitForFunction(() => window.__HH.scene.isActive('GameOver'), null, { timeout: 6000 });
await sleep(700);
await page.screenshot({ path: `${OUT}/07-victory.png` });
check('killing boss = victory screen', await page.evaluate(() => window.__HH.scene.getScene('GameOver').scene.settings.data.victory === true));

// restart then die
const again = await page.evaluate(() => {
  const s = window.__HH.scene.getScene('GameOver'); const z = window.__HH.scale.zoom;
  const c = s.children.list.find((o) => o.type === 'Container' && o.list.some((t) => t.text === 'EVOLVE AGAIN'));
  return { x: c.x * z, y: c.y * z };
});
await tap(again.x, again.y);
await page.waitForFunction(() => window.__HH.scene.isActive('Game') && window.__HH_GAME.run.time < 2, null, { timeout: 4000 });
check('EVOLVE AGAIN restarts fresh run', await page.evaluate(() => Object.keys(window.__HH_GAME.evo.levels).length === 0));
await sleep(600);
await page.evaluate(() => { const g = window.__HH_GAME; g.player.hp = 1; g.player.invuln = 0; g.player.hurtCooldown = 0; g.combat.hurtPlayer(50, g.player.x + 5, g.player.y); });
await page.waitForFunction(() => window.__HH.scene.isActive('GameOver'), null, { timeout: 5000 });
await sleep(700);
await page.screenshot({ path: `${OUT}/08-death.png` });
check('death screen', await page.evaluate(() => window.__HH.scene.getScene('GameOver').scene.settings.data.victory === false));

// codex & save persistence
const save = await page.evaluate(() => JSON.parse(localStorage.getItem('heavenhell_save_v1')));
check('save data persisted', save && save.stats.runs >= 2 && save.discovered.length >= 10, `runs=${save?.stats.runs} discovered=${save?.discovered.length}`);
await page.evaluate(() => window.__HH.scene.getScene('GameOver').scene.start('Codex'));
await sleep(600);
await page.screenshot({ path: `${OUT}/09-codex.png` });

check('no runtime errors', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
