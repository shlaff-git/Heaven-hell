// Progression gating: a fresh save starts with a small pool, rarities and modes are unsealed by deeds.
// Usage: node scripts/progression-test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { localStorage.clear(); sessionStorage.setItem('seeded', '1'); } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
const URL = process.env.URL || 'http://localhost:4173/';

// ── menu on a fresh save ──
await page.goto(URL);
await page.waitForFunction(() => window.__HH?.scene.isActive('Menu'), null, { timeout: 20000 });
const menu = await page.evaluate(() => {
  const m = window.__HH.scene.getScene('Menu');
  const texts = [];
  const walk = (o) => { if (o.text !== undefined) texts.push(o.text); (o.list ?? []).forEach(walk); };
  m.children.list.forEach(walk);
  return texts;
});
check('fresh save: Sanctum locked until a run is finished', menu.includes('finish a run to open'), '');
check('fresh save: Daily Rite locked until a win', menu.includes('win a run to open'), '');

await page.goto(URL + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('heavenhell_save_v1')));

const start = (cfg) => page.evaluate(async (cfg) => {
  const H = window.__HH;
  H.loop.wake();
  for (const k of ['GameOver', 'LevelUp', 'HUD']) if (H.scene.isActive(k)) H.scene.stop(k);
  const old = H.scene.getScene('Game').run;
  H.scene.start('Game', cfg);
  await new Promise((r) => { const t = setInterval(() => { const g = H.scene.getScene('Game'); if (g.sys.isActive() && g.features && g.run && g.run !== old) { clearInterval(t); r(); } }, 30); });
  window.__HH.loop.sleep();
}, cfg);

const fresh = await page.evaluate(() => {
  window.__HH.loop.sleep();
  const g = window.__HH_GAME, ES = window.__HH_EVOSYS, ev = g.evo, out = {};
  const D = window.__HH_DATA.EVOLUTIONS;
  out.cap = ES.cap();
  out.pool = D.filter((d) => !d.synergy && !d.abyss && !d.relic && ES.unlocked(d.id)).length;
  out.smite = ES.unlocked('smite');
  out.claws = ES.unlocked('rending_claws');
  out.perk = ES.perkOf(D.find((d) => d.id === 'judgement'), 'epic');
  const RO = ['common', 'rare', 'epic', 'legendary'];
  let sealed = 0, tooRare = 0;
  for (let i = 0; i < 400; i++) {
    for (const o of ev.rollOffers(10, 3)) {
      if (!o.def) continue;
      if (!ES.unlocked(o.id)) sealed++;
      if (RO.indexOf(o.rarity) > Math.max(1, RO.indexOf(o.def.rarity))) tooRare++;
    }
  }
  out.sealed = sealed; out.tooRare = tooRare;
  // boss spoils floor (legendary) is clamped to the unsealed cap
  out.spoils = ev.rollOffers(10, 3, Math.random, { minRarity: 'legendary' }).filter((o) => o.def && o.def.rarity === 'common').map((o) => o.rarity);
  // owning a sealed evolution (variant start) still lets it level up
  ev.choose('blink');
  out.blinkUp = ev.canOffer(D.find((d) => d.id === 'blink'), 10);
  return out;
});
check('fresh save: rarity rolls capped at rare', fresh.cap === 'rare' && fresh.tooRare === 0, `${fresh.cap} / ${fresh.tooRare}`);
check('fresh save: small starting pool', fresh.pool >= 20 && fresh.pool <= 26, fresh.pool);
check('fresh save: Smite sealed, Rending Claws open', !fresh.smite && fresh.claws);
check('fresh save: no sealed evolution is ever offered', fresh.sealed === 0, fresh.sealed);
check('fresh save: epic perks not yet granted', fresh.perk === null);
check('special floors respect the cap', fresh.spoils.every((r) => r === 'rare'), fresh.spoils.join(','));
check('an owned sealed evolution can still level up', fresh.blinkUp);

// a run that beats the Bloom Warden: unseals epic + Smite for the next run
await start({ creature: 'hatchling', descent: 0 });
const sum = await page.evaluate(() => {
  const g = window.__HH.scene.getScene('Game');
  const m = window.__HH_SAVE.data.meta;
  m.bosses.g_bloom = 1;
  const mid = window.__HH_EVOSYS.unlocked('smite');
  let d = null;
  const orig = g.scene.start.bind(g.scene);
  g.scene.start = (k, data) => { if (k === 'GameOver') d = data; return orig(k, data); };
  g.run.time = 300;
  g.endRun(false);
  return { mid, unsealed: d.unsealed.map((x) => x.id), after: window.__HH_EVOSYS.unlocked('smite') };
});
check('unlocks wait for the next run', sum.mid === false, '');
check('results list the deeds this run completed', ['guardian', 'g_bloom'].every((x) => sum.unsealed.includes(x)), sum.unsealed.join(','));
check('after the run: Smite unsealed', sum.after);
await start({ creature: 'hatchling', descent: 0 });
const next = await page.evaluate(() => {
  const ES = window.__HH_EVOSYS, D = window.__HH_DATA.EVOLUTIONS;
  return { cap: ES.cap(), perk: !!ES.perkOf(D.find((d) => d.id === 'judgement'), 'epic'), leg: ES.perkOf(D.find((d) => d.id === 'judgement'), 'legendary') };
});
check('next run: epic cards and perks open, legendary still sealed', next.cap === 'epic' && next.perk && next.leg === null, JSON.stringify(next));

// older saves keep what they earned (deeds derive from the save)
const old = await page.evaluate(() => {
  const d = window.__HH_SAVE.data;
  d.stats.victories = 1; d.meta.bosses.devourer = 1; d.stats.bestLevel = 20; d.stats.totalKills = 600;
  for (const k of ['g_ash', 'g_gilded', 'g_thorn', 'g_storm', 'g_bog']) d.meta.bosses[k] = 1;
  window.__HH_EVOSYS.deeds = null;
  const ES = window.__HH_EVOSYS, D = window.__HH_DATA.EVOLUTIONS;
  return { cap: ES.cap(), sealed: D.filter((x) => !x.synergy && !x.abyss && !x.relic && !ES.unlocked(x.id)).map((x) => x.id) };
});
check('a veteran save has everything but Sanctum seeds open', old.cap === 'legendary' && old.sealed.every((id) => ['mutagenic_blood', 'spectral_blades', 'legion', 'horde_call', 'second_heart', 'inferno_form', 'ascension'].includes(id)), JSON.stringify(old));

const s = await save();
check('save untouched by gating (no new fields needed)', !!s.meta && Array.isArray(s.discovered));
check('no runtime errors', errors.length === 0, errors.slice(0, 3).join('\n'));
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} progression checks passed`);
process.exit(passed === results.length ? 0 : 1);
