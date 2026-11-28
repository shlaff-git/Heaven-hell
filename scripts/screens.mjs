// Screenshot sweep across phone sizes (and desktop) for layout checks.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output/screens';
require('node:fs').mkdirSync(OUT, { recursive: true });
const targets = [
  ['iphone-se', { ...devices['iPhone SE'], deviceScaleFactor: 1 }],
  ['galaxy-s8', { ...devices['Galaxy S8'], deviceScaleFactor: 1 }],
  ['pixel-7', { ...devices['Pixel 7'], deviceScaleFactor: 1 }],
  ['iphone-15-pro-max', { ...devices['iPhone 15 Pro Max'], deviceScaleFactor: 1 }],
  ['desktop', { viewport: { width: 1280, height: 800 } }],
];
const browser = await chromium.launch();
for (const [name, opts] of targets) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto('http://localhost:4173/');
  await page.waitForFunction(() => window.__HH?.scene.isActive('Menu'), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/${name}-menu.png` });
  await page.evaluate(() => window.__HH.scene.getScene('Menu').scene.start('Game'));
  await page.waitForFunction(() => window.__HH_GAME?.run, null, { timeout: 5000 });
  await page.evaluate(() => { const g = window.__HH_GAME; for (const id of ['halo_orbs', 'feather_wings', 'ram_horns', 'keen_eyes', 'judgement']) g.applyChoice({ id, nextLevel: 1 }); g.gainXp(g.run.xpNext + 1); });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/${name}-levelup.png` });
  await page.evaluate(() => { const g = window.__HH_GAME; window.__HH.scene.stop('LevelUp'); window.__HH.scene.resume('Game'); g.endRun(false); });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/${name}-gameover.png` });
  console.log(name, errs.length ? errs : 'ok');
  await ctx.close();
}
await browser.close();
