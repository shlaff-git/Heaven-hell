// Boss & progression test. Usage: node scripts/boss-test.mjs [outDir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || 'test-output/boss';
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
const URL = process.env.URL || 'http://localhost:4173/';
await page.goto(URL + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.world, null, { timeout: 15000 });
await page.evaluate(() => window.__HH_GAME.progress.debugOpenAll());
const sleep = (ms) => page.waitForTimeout(ms);

const fresh = () => page.evaluate(async () => {
  const run0 = window.__HH_GAME.run;
  for (const k of ['LevelUp', 'Poi', 'Pause']) if (window.__HH.scene.isActive(k)) window.__HH.scene.stop(k);
  if (window.__HH.scene.isActive('GameOver')) window.__HH.scene.getScene('GameOver').scene.start('Game'); else window.__HH.scene.getScene('Game').scene.restart();
  while (!window.__HH_GAME.run || window.__HH_GAME.run === run0) await new Promise((r) => setTimeout(r, 30));
  const g = window.__HH_GAME;
  window.__offers = [];
  g.debugAutoPick = (o) => { window.__offers.push(o.map((x) => x.id)); return o.find((x) => x.def?.relic) ?? o[0]; };
  for (const id of ['halo_orbs', 'fire_spit', 'smite', 'rending_claws']) for (let i = 0; i < 3; i++) g.applyChoice({ id, nextLevel: i + 1, rarity: 'common' }, 'a');
  g.run.mods.maxHp = 200; g.refreshStats(); g.player.hp = g.player.stats.maxHp;
  g.run.time = 140;
});

for (const id of ['seraphim', 'devourer', 'fallen_king', 'archfiend']) {
  await fresh();
  const final = id === 'archfiend';
  await page.evaluate(([id, final]) => { const g = window.__HH_GAME; g.director.spawnBoss(id, final); window.__states = new Set(); }, [id, final]);
  // let it fight, recording which attack states it uses
  for (let i = 0; i < 24; i++) {
    await sleep(500);
    await page.evaluate(() => { const b = window.__HH_GAME.enemies.boss; if (b) { window.__states.add(b.state); b.hp = Math.max(b.hp, b.maxHp * 0.7); } window.__HH_GAME.player.hp = window.__HH_GAME.player.stats.maxHp; });
    if (i === 8) await page.screenshot({ path: `${OUT}/${id}-1.png` });
  }
  // push into later phases
  const thresholds = final ? [0.6, 0.3] : [0.45];
  for (const th of thresholds) {
    await page.evaluate((th) => { const b = window.__HH_GAME.enemies.boss; if (b) b.hp = b.maxHp * th; }, th);
    for (let i = 0; i < 16; i++) { await sleep(500); await page.evaluate((th) => { const b = window.__HH_GAME.enemies.boss; if (b) { window.__states.add(b.state); b.hp = Math.max(b.hp, b.maxHp * (th - 0.05)); } window.__HH_GAME.player.hp = window.__HH_GAME.player.stats.maxHp; }, th); }
  }
  await page.screenshot({ path: `${OUT}/${id}-2.png` });
  const fight = await page.evaluate(() => { const g = window.__HH_GAME; const b = g.enemies.boss; return { states: [...window.__states].sort(), phase: b?.phase, hurtYou: g.run.damageTaken > 0 }; });
  check(`${id}: uses its attacks`, fight.states.length >= (final ? 6 : 4), fight.states.join(','));
  check(`${id}: reaches later phase(s)`, fight.phase === thresholds.length, `phase=${fight.phase}`);
  check(`${id}: actually threatens you`, fight.hurtYou);
  await page.evaluate(() => { const g = window.__HH_GAME; const b = g.enemies.boss; b.state = 'stalk'; g.combat.damageEnemy(b, 1e9, { raw: true }); });
  if (final) {
    await page.waitForFunction(() => window.__HH.scene.isActive('GameOver'), null, { timeout: 8000 }).catch(() => {});
    const v = await page.evaluate(() => window.__HH.scene.isActive('GameOver') && window.__HH.scene.getScene('GameOver').scene.settings.data.victory);
    check('archfiend: defeating it wins the run', v === true);
    await sleep(600);
    await page.screenshot({ path: `${OUT}/victory.png` });
  } else {
    await sleep(1800);
    const relicId = { seraphim: 'seraph_wings', devourer: 'devourer_gullet', fallen_king: 'kings_crown' }[id];
    const got = await page.evaluate((relicId) => ({ offers: window.__offers.filter((o) => o.includes(relicId)), level: window.__HH_GAME.evo.level(relicId) }), relicId);
    check(`${id}: drops its relic offer (relic + 2 legendaries)`, got.offers.length === 1 && got.offers[0].length === 3, JSON.stringify(got.offers));
    const applied = got.level;
    check(`${id}: relic can be taken`, applied === 1);
  }
}

// ── progression ──
const prog = await page.evaluate(async () => {
  localStorage.clear();
  return true;
});
await page.goto(URL);
await page.waitForFunction(() => window.__HH?.scene.isActive('Menu'), null, { timeout: 15000 });
const meta = await page.evaluate(async () => {
  const S = window.__HH_SAVE, P = window.__HH_PROG;
  S.data.essence = 1000;
  const r = {};
  r.buyCreature = P.buyCreature('imp_spawn');
  r.buyBlessing = P.buyBlessing('vitality') && P.buyBlessing('vitality');
  r.buySeed = P.buySeed('inferno_form');
  r.cantRebuy = !P.buyCreature('imp_spawn');
  r.essenceLeft = S.data.essence;
  S.data.meta.descentUnlocked = 2;
  window.__HH.scene.getScene('Menu').scene.start('Game', { creature: 'imp_spawn', descent: 2 });
  await new Promise((res) => setTimeout(res, 800));
  const g = window.__HH_GAME;
  const E = Object.fromEntries(window.__HH_DATA.EVOLUTIONS.map((e) => [e.id, e]));
  r.startsWithClaws = g.evo.level('rending_claws') === 1;
  r.maxHp = Math.round(g.player.stats.maxHp);
  r.descentHp = g.director.hpMult.toFixed(2);
  r.infernoOfferable = g.evo.canOffer(E.inferno_form, 10);
  r.starspawnSealed = !g.evo.canOffer(E.starspawn, 10);
  r.relicNotInPool = !g.evo.canOffer(E.kings_crown, 10);
  g.endRun(true);
  await new Promise((res) => setTimeout(res, 500));
  r.descentNow = S.data.meta.descentUnlocked;
  return r;
});
check('buy creature / blessing / seed', meta.buyCreature && meta.buyBlessing && meta.buySeed && meta.cantRebuy, JSON.stringify(meta));
check('starting creature applies (Imp Spawn starts with claws)', meta.startsWithClaws);
check('blessings + creature stats apply to max health', meta.maxHp === Math.round((100 - 15) * 1.1), `maxHp=${meta.maxHp}`);
check('Descent 2 scales creatures', Number(meta.descentHp) >= 1.2, `hpMult=${meta.descentHp}`);
check('unsealed evolution can appear; sealed cannot; relics never in normal pool', meta.infernoOfferable && meta.starspawnSealed && meta.relicNotInPool);
check('winning unlocks the next Descent', meta.descentNow === 3, `unlocked=${meta.descentNow}`);
for (const tab of ['creatures', 'blessings', 'seeds', 'trophies']) {
  await page.evaluate((tab) => { const a = window.__HH.scene.getScenes(true)[0]; a.scene.start('Sanctum', { tab }); }, tab);
  await sleep(700);
  await page.screenshot({ path: `${OUT}/sanctum-${tab}.png` });
}
await page.evaluate(() => { window.__HH.scene.getScene('Sanctum').scene.start('NewRun'); });
await sleep(700);
await page.screenshot({ path: `${OUT}/newrun.png` });
check('no runtime errors', errors.length === 0, errors.slice(0, 5).join('\n'));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} boss & progression checks passed`);
process.exit(failed ? 1 : 0);
