// French localisation sweep: visits every screen in French, reports English text the dictionary missed,
// and text that spills off the screen. Screenshots go to test-output/fr (or argv[2]).
// Needs `npm run build && npx vite preview --port 4173` running.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output/fr';
require('node:fs').mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone SE'], deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
let fails = 0;
const check = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };

await page.goto('http://localhost:4173/?lang=fr');
await page.waitForFunction(() => window.__HH?.scene.isActive('Menu'), null, { timeout: 15000 });
// a well-travelled save so every screen has content
await page.evaluate(() => {
  const S = window.__HH_SAVE, d = S.data, m = d.meta;
  d.stats.runs = 12; d.stats.victories = 2; d.stats.bestTime = 900; d.stats.bestLevel = 31; d.essence = 340;
  d.discovered = window.__HH_DATA.EVOLUTIONS.slice(0, 60).map((e) => e.id);
  m.creatures = ['hatchling', 'cherub_larva', 'imp_spawn', 'void_grub']; m.descentUnlocked = 3; m.cleared = [0, 1];
  m.bosses = { seraphim: 1, bloom_warden: 2 }; m.endings = { ascended: 1 }; m.biomes = ['gardens', 'ashen', 'sanctuaries'];
  m.mastery = { hatchling: 4 }; m.bestDescentWon = 1;
  S.save();
});

const offscreen = () => page.evaluate(() => {
  const W = window.__HH.scale.width, out = [];
  for (const sc of window.__HH.scene.getScenes(true)) {
    if (sc.scene.key === 'Game') continue; // world-space labels live off screen
    sc.children.list.forEach(function walk(o) {
      if (o.list) return o.list.forEach(walk);
      if (o.type !== 'Text' || !o.visible || !o.text || o.alpha === 0) return;
      const b = o.getBounds();
      if (b.width > 4 && (b.left < -2 || b.right > W + 2)) out.push(`${sc.scene.key}: "${o.text.replace(/\n/g, ' / ').slice(0, 60)}" (${Math.round(b.left)}..${Math.round(b.right)} of ${W})`);
    });
  }
  return out;
});
const spills = new Set();
const shot = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  for (const s of await offscreen()) spills.add(`${name}  ${s}`);
};
const start = (key, data) => page.evaluate(([k, d]) => { const g = window.__HH; for (const s of g.scene.getScenes(true)) if (s.scene.key !== k) g.scene.stop(s.scene.key); g.scene.start(k, d); }, [key, data]);

await start('Menu'); await shot('menu');
await start('Settings'); await shot('settings');
await start('NewRun'); await shot('newrun');
for (const tab of ['evolutions', 'combos', 'world', 'endings']) { await page.evaluate((tb) => { window.__HH.scene.getScene('Codex').constructor.tab = tb; }, tab).catch(() => {}); await start('Codex'); await page.evaluate((tb) => { window.__HH.scene.getScene('Codex').constructor.tab = tb; window.__HH.scene.getScene('Codex').scene.restart(); }, tab); await shot(`codex-${tab}`); }
await start('Codex', { tab: 'evolutions' });
await page.waitForTimeout(400);
await page.evaluate(() => { const c = window.__HH.scene.getScene('Codex'); const d = window.__HH_DATA.EVOLUTIONS.find((e) => e.branch); window.__HH_SAVE.data.discovered.push(d.id); c.evoSheet(d, new Set(window.__HH_SAVE.data.discovered)); });
await shot('codex-detail');
await start('Sanctum'); await shot('sanctum');
await start('Sanctum', { tab: 'trophies' }); await shot('sanctum-trophies');

await start('Game');
await page.waitForFunction(() => window.__HH_GAME?.run, null, { timeout: 8000 });
await page.waitForTimeout(1500);
await shot('game');
await page.evaluate(() => { const g = window.__HH_GAME; for (const id of ['halo_orbs', 'rending_claws', 'feather_wings', 'keen_eyes']) g.applyChoice({ id, nextLevel: 1 }); g.applyChoice({ id: 'rending_claws', nextLevel: 2 }); g.gainXp(g.run.xpNext + 1); });
await page.waitForTimeout(800);
await shot('levelup');
await page.evaluate(() => { window.__HH.scene.stop('LevelUp'); window.__HH.scene.resume('Game'); window.__HH_GAME.openPause(); });
await shot('pause');
await page.evaluate(() => { window.__HH.scene.stop('Pause'); window.__HH.scene.resume('Game'); });
// a shrine
await page.evaluate(() => {
  const g = window.__HH_GAME;
  if (g.world.pois.length) { g.scene.pause(); g.scene.launch('Poi', { index: 0 }); }
});
await shot('shrine');
await page.evaluate(() => { window.__HH.scene.stop('Poi'); window.__HH.scene.resume('Game'); });
// let the world run so toasts, hazards and enemies appear
for (let i = 0; i < 40; i++) { await page.evaluate(() => { const g = window.__HH_GAME; g.player.hp = g.player.stats.maxHp; for (let k = 0; k < 10; k++) g.step(0, 50); }); }
await page.evaluate(() => window.__HH_GAME.endRun(false));
await shot('gameover');

const misses = await page.evaluate(() => [...(window.__HH_I18N_MISSES ?? [])]);
const real = misses.filter((s) => !/^[\d\s.,:+×x%/·→-]+$/.test(s));
check(real.length === 0, `no untranslated text (${real.length})`);
for (const s of real) console.log('   missing:', JSON.stringify(s));
check(spills.size === 0, `no text off screen (${spills.size})`);
for (const s of spills) console.log('   spill:', s);
check(errs.length === 0, `no page errors ${errs.join(' | ')}`);
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
