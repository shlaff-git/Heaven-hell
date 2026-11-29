// Descent test: seals hold, lairs wake guardians, guardians fight with their patterns, kills open seals,
// realm bosses open the Rift lair, the Fallen King brings the Archfiend.
// Usage: node scripts/descent-test.mjs [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output/descent';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto((process.env.URL || 'http://localhost:4173/') + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.progress, null, { timeout: 20000 });
const sleep = (ms) => page.waitForTimeout(ms);
await page.evaluate(() => {
  const g = window.__HH_GAME;
  window.__offers = [];
  g.debugAutoPick = (o) => { window.__offers.push(o.map((x) => x.rarity)); return o[0]; };
  for (const id of ['halo_orbs', 'fire_spit', 'smite']) for (let i = 0; i < 3; i++) g.applyChoice({ id, nextLevel: i + 1, rarity: 'common' }, 'a');
  g.run.mods.maxHp = 400; g.refreshStats(); g.player.hp = g.player.stats.maxHp;
});

// 1. initial state
const init = await page.evaluate(() => { const g = window.__HH_GAME, B = window.__HH_BOUNDS; return { top: B.top, bottom: B.bottom, lairs: g.progress.lairs.length, obj: g.progress.objective()?.boss }; });
check('only the shallow bands are open', init.top > 1700 && init.top < 1850 && init.bottom > 2950 && init.bottom < 3100, JSON.stringify(init));
check('8 lairs; the objective is a shallow guardian', init.lairs === 8 && ['g_bloom', 'g_ash'].includes(init.obj), init.obj);

// 2. a seal holds
const held = await page.evaluate(async () => {
  const g = window.__HH_GAME;
  g.player.invuln = 1e9;
  g.player.x = 1600; g.player.y = window.__HH_BOUNDS.top + 40;
  for (let i = 0; i < 40; i++) { g.inputState.moveX = 0; g.inputState.moveY = -1; await new Promise((r) => setTimeout(r, 25)); }
  g.inputState.moveY = 0;
  return { y: g.player.y, top: window.__HH_BOUNDS.top };
});
check('the seal blocks the way up', held.y >= held.top - 0.5, JSON.stringify(held));
await page.screenshot({ path: `${OUT}/seal.png` });

// 2b. a lair sleeps until enough creatures of its biome have fallen
const sleeping = await page.evaluate(async () => {
  const g = window.__HH_GAME; const l = g.progress.lairs.find((x) => x.boss === 'g_bloom');
  g.player.x = l.x; g.player.y = l.y;
  await new Promise((r) => setTimeout(r, 1500));
  const r = { boss: g.enemies.boss?.def.id ?? null, need: g.progress.need(l), label: l.label.text };
  g.player.y = l.y + 300;
  return r;
});
check('a lair sleeps until enough of its biome has been slain', sleeping.boss === null && sleeping.need > 0 && sleeping.label.includes('slain'), JSON.stringify(sleeping));

// 3. each guardian: wake it in its lair, see its pattern, kill it, its seal breaks
const order = ['g_bloom', 'g_gilded', 'g_storm', 'g_ash', 'g_thorn', 'g_bog'];
for (const id of order) {
  const before = await page.evaluate((id) => {
    const g = window.__HH_GAME; const l = g.progress.lairs.find((x) => x.boss === id);
    if (l.biome) g.progress.souls[l.biome.id] = 999;
    g.player.x = l.x; g.player.y = l.y; g.player.hp = g.player.stats.maxHp;
    window.__states = new Set();
    return { reachable: g.progress.reachable(l), top: window.__HH_BOUNDS.top, bottom: window.__HH_BOUNDS.bottom };
  }, id);
  await page.waitForFunction((id) => window.__HH_GAME.enemies.boss?.def.id === id, id, { timeout: 4000 }).catch(() => {});
  const woke = await page.evaluate((id) => window.__HH_GAME.enemies.boss?.def.id === id, id);
  check(`${id}: waking its lair summons it`, before.reachable && woke);
  if (!woke) continue;
  await page.evaluate(() => { window.__HH_GAME.player.invuln = 0; });
  for (let i = 0; i < 22; i++) {
    await sleep(500);
    await page.evaluate(() => { const g = window.__HH_GAME, b = g.enemies.boss; if (b) { window.__states.add(b.state); if (b.state === 'stalk') b.timer = Math.min(b.timer, 0.05); b.hp = Math.max(b.hp, b.maxHp * (window.__late ? 0.3 : 0.7)); } g.player.hp = g.player.stats.maxHp; });
    if (i === 10) await page.evaluate(() => { window.__late = true; const b = window.__HH_GAME.enemies.boss; if (b) b.hp = b.maxHp * 0.4; });
    if (i === 6 && id === 'g_bloom') await page.screenshot({ path: `${OUT}/guardian.png` });
  }
  const fight = await page.evaluate(() => { const g = window.__HH_GAME, b = g.enemies.boss; window.__late = false; return { states: [...window.__states].sort(), phase: b?.phase, hurt: g.run.damageTaken > 0 }; });
  check(`${id}: fights with its pattern and enrages`, fight.states.length >= 3 && fight.phase === 1, fight.states.join(','));
  await page.evaluate(() => { const g = window.__HH_GAME, b = g.enemies.boss; g.player.invuln = 1e9; b.state = 'stalk'; g.combat.damageEnemy(b, 1e9, { raw: true }); });
  await sleep(1500);
  const after = await page.evaluate(() => ({ top: window.__HH_BOUNDS.top, bottom: window.__HH_BOUNDS.bottom, offers: window.__offers.length }));
  const opened = id.startsWith('g_') && (after.top < before.top - 500 || after.bottom > before.bottom + 500);
  check(`${id}: its seal breaks and spoils are offered`, opened && after.offers >= 1, JSON.stringify({ before, after }));
  await page.evaluate(() => { window.__offers = []; });
}
await page.screenshot({ path: `${OUT}/opened.png` });

// 4. realm bosses → Rift lair → Fallen King → Archfiend
for (const id of ['seraphim', 'devourer']) {
  await page.evaluate((id) => { const g = window.__HH_GAME; const l = g.progress.lairs.find((x) => x.boss === id); g.progress.souls[l.biome.id] = 999; g.player.x = l.x; g.player.y = l.y; }, id);
  await page.waitForFunction((id) => window.__HH_GAME.enemies.boss?.def.id === id, id, { timeout: 4000 }).catch(() => {});
  const ok = await page.evaluate((id) => { const g = window.__HH_GAME, b = g.enemies.boss; if (b?.def.id !== id) return false; b.state = 'stalk'; g.combat.damageEnemy(b, 1e9, { raw: true }); return true; }, id);
  check(`${id}: waits in its lair at the bottom of its realm`, ok);
  await sleep(1800);
}
const rift = await page.evaluate(() => { const g = window.__HH_GAME; const l = g.progress.lairs.find((x) => x.boss === 'fallen_king'); return l ? { x: l.x, y: l.y, obj: g.progress.objective()?.boss } : null; });
check('both realm bosses down: the Fallen King\'s lair opens in the Rift', !!rift && rift.obj === 'fallen_king', JSON.stringify(rift));
if (rift) {
  await page.evaluate((r) => { const g = window.__HH_GAME; g.player.x = r.x; g.player.y = r.y; }, rift);
  await page.waitForFunction(() => window.__HH_GAME.enemies.boss?.def.id === 'fallen_king', null, { timeout: 4000 }).catch(() => {});
  await page.evaluate(() => { const g = window.__HH_GAME, b = g.enemies.boss; if (b) { b.state = 'stalk'; g.combat.damageEnemy(b, 1e9, { raw: true }); } });
  await page.waitForFunction(() => window.__HH_GAME.enemies.boss?.def.id === 'archfiend', null, { timeout: 8000 }).catch(() => {});
  const arch = await page.evaluate(() => window.__HH_GAME.enemies.boss?.def.id === 'archfiend' && window.__HH_GAME.run.bossSpawned);
  check('the Fallen King\'s fall brings the Archfiend (final)', arch);
}
check('no runtime errors', errors.length === 0, errors.slice(0, 5).join('\n'));
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} descent checks passed`);
process.exit(passed === results.length ? 0 : 1);
