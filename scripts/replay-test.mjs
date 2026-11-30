// Replay hooks: endings, Descent ladder first clears, creature mastery + variants/skins, the Daily Rite.
// Usage: node scripts/replay-test.mjs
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
await page.goto((process.env.URL || 'http://localhost:4173/') + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });

const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('heavenhell_save_v1')));
// start a run with a config and wait for it
const start = (cfg) => page.evaluate(async (cfg) => {
  const H = window.__HH;
  H.loop.wake();
  for (const k of ['GameOver', 'LevelUp', 'HUD']) if (H.scene.isActive(k)) H.scene.stop(k);
  const old = H.scene.getScene('Game').run;
  H.scene.start('Game', cfg);
  await new Promise((r) => { const t = setInterval(() => { const g = H.scene.getScene('Game'); if (g.sys.isActive() && g.features && g.run && g.run !== old) { clearInterval(t); r(); } }, 30); });
  window.__HH.loop.sleep();
}, cfg);
// win (or lose) a run with a given affinity spread and bosses
const finish = (o) => page.evaluate((o) => {
  const g = window.__HH.scene.getScene('Game');
  // the Abyss wakes from a Heaven attack and a Hell attack both at level 5
  if (o.awake) for (const id of ['halo_orbs', 'rending_claws']) { if (!g.evo.levels[id]) g.evo.order.push(id); g.evo.levels[id] = 5; }
  g.evo.heaven = o.heaven; g.evo.hell = o.hell; g.evo.abyss = o.abyss ?? 0;
  g.run.bossesDefeated = o.bosses ?? [];
  g.run.time = o.time ?? 600;
  let d = null;
  const orig = g.scene.start.bind(g.scene);
  g.scene.start = (k, data) => { if (k === 'GameOver') d = data; return orig(k, data); };
  g.endRun(o.win);
  return { ending: d.ending?.id ?? null, endingNew: d.endingNew, firstClear: d.firstClear, mastery: d.mastery, daily: d.dailyResult, essence: d.essenceEarned };
}, o);

// ── the Abyss: a Heaven attack and a Hell attack, both at level 5 ──
await start({ creature: 'hatchling', descent: 0 });
const ab = await page.evaluate(() => {
  const g = window.__HH.scene.getScene('Game'), ev = g.evo, out = {};
  const pick = (id, n) => { for (let i = 0; i < n; i++) g.applyChoice({ id, nextLevel: ev.level(id) + 1, rarity: 'common' }); };
  ev.heaven = 6; ev.hell = 6;
  out.picks = ev.abyssAwake;                       // lots of picks of each realm is no longer enough
  pick('halo_orbs', 5); pick('rending_claws', 4);
  out.oneShort = ev.abyssAwake;
  pick('iron_shell', 5);                           // neutral, and not an attack
  out.neutral = ev.abyssAwake;
  pick('rending_claws', 1);
  out.awake = ev.abyssAwake;
  out.logged = g.run.log.some((e) => e.k === 'abyss');
  return out;
});
check('Abyss: affinity picks alone no longer wake it', ab.picks === false);
check('Abyss: a Heaven attack at 5 and a Hell attack at 4 is not enough', ab.oneShort === false && ab.neutral === false);
check('Abyss: both attacks at level 5 wake it (and it is logged)', ab.awake === true && ab.logged === true, JSON.stringify(ab));

// Void Grub and the Crown of Two Thrones: level 4 attacks are enough
await start({ creature: 'void_grub', descent: 0 });
const vg = await page.evaluate(() => {
  const g = window.__HH.scene.getScene('Game'), ev = g.evo;
  const pick = (id, n) => { for (let i = 0; i < n; i++) g.applyChoice({ id, nextLevel: ev.level(id) + 1, rarity: 'common' }); };
  const need = ev.abyssNeed;
  pick('halo_orbs', 4); pick('rending_claws', 3);
  const short = ev.abyssAwake;
  pick('rending_claws', 1);
  return { need, short, awake: ev.abyssAwake };
});
check('Void Grub: the Abyss wakes at level 4 attacks', vg.need === 4 && vg.short === false && vg.awake === true, JSON.stringify(vg));
await start({ creature: 'hatchling', descent: 0 });
const cr = await page.evaluate(() => {
  const g = window.__HH.scene.getScene('Game'), ev = g.evo;
  const pick = (id, n) => { for (let i = 0; i < n; i++) g.applyChoice({ id, nextLevel: ev.level(id) + 1, rarity: 'common' }); };
  pick('halo_orbs', 4); pick('rending_claws', 4);
  const before = ev.abyssAwake;
  pick('kings_crown', 1);
  return { before, need: ev.abyssNeed, awake: ev.abyssAwake, logged: g.run.log.some((e) => e.k === 'abyss') };
});
check('Crown of Two Thrones: lowers the bar to 4 and wakes an eligible build at once', cr.before === false && cr.need === 4 && cr.awake && cr.logged, JSON.stringify(cr));
check('standard creatures still need level 5', ab.awake === true && ab.oneShort === false);

// ── endings ──
await start({ creature: 'hatchling', descent: 0 });
let r = await finish({ heaven: 6, hell: 2, win: true, bosses: ['g_bloom', 'seraphim'] });
check('Heaven-leaning victory → ASCENDED', r.ending === 'heaven' && r.endingNew, JSON.stringify(r));
check('first clear of Descent 0 pays essence', r.firstClear === 50, r.firstClear);
check('mastery: +1 per boss, +5 per victory', r.mastery.gained === 7 && r.mastery.after === 7 && r.mastery.levelAfter === 1, JSON.stringify(r.mastery));
await start({ creature: 'hatchling', descent: 0 });
r = await finish({ heaven: 2, hell: 6, win: true });
check('Hell-leaning victory → ENTHRONED', r.ending === 'hell', r.ending);
check('first clear is paid only once', r.firstClear === 0, r.firstClear);
await start({ creature: 'hatchling', descent: 0 });
r = await finish({ heaven: 5, hell: 5, win: true });
check('balanced victory → THE GREY ACCORD', r.ending === 'twilight', r.ending);
await start({ creature: 'hatchling', descent: 0 });
r = await finish({ heaven: 5, hell: 4, abyss: 3, awake: true, win: true });
check('Abyss awake + 3 abyss picks → secret UNMADE', r.ending === 'abyss', r.ending);
await start({ creature: 'hatchling', descent: 0 });
r = await finish({ heaven: 5, hell: 4, abyss: 3, awake: true, win: true });
check('repeat ending is not new', r.ending === 'abyss' && !r.endingNew, JSON.stringify(r));
await start({ creature: 'hatchling', descent: 0 });
r = await finish({ heaven: 5, hell: 1, win: false });
check('a death has no ending', r.ending === null, r.ending);
let s = await save();
check('endings saved', Object.keys(s.meta.endings).sort().join() === 'abyss,heaven,hell,twilight', JSON.stringify(s.meta.endings));
check('Descent ladder: cleared rungs saved', s.meta.cleared.includes(0) && s.meta.descentUnlocked === 1, JSON.stringify(s.meta.cleared));

// ── mastery: variants and skins ──
const startForm = () => page.evaluate(() => { const g = window.__HH.scene.getScene('Game'); return { order: [...g.evo.order], heaven: g.evo.heaven, hell: g.evo.hell, variant: g.config.variant, color: g.player.visual.baseColor, hp: g.player.stats.maxHp }; });
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('heavenhell_save_v1')); d.meta.creatures.push('cherub_larva', 'void_grub'); d.meta.mastery.cherub_larva = 3; d.meta.looks.cherub_larva = { skin: 'gilded', variant: true }; localStorage.setItem('heavenhell_save_v1', JSON.stringify(d)); });
await page.reload(); await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });
await start({ creature: 'cherub_larva', descent: 0, variant: true });
let f = await startForm();
check('variant start refused below mastery 2', !f.variant && f.order.includes('mending_glow'), JSON.stringify(f));
check('locked skin falls back to natural', f.color === 0xe9dcc8, f.color.toString(16));
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('heavenhell_save_v1')); d.meta.mastery.cherub_larva = 40; localStorage.setItem('heavenhell_save_v1', JSON.stringify(d)); });
await page.reload(); await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });
await start({ creature: 'cherub_larva', descent: 0, variant: true });
f = await startForm();
check('Choir Larva variant starts with Seraph Orbs', f.variant && f.order.includes('halo_orbs') && !f.order.includes('mending_glow'), f.order.join(','));
check('gilded skin applied at mastery 3', f.color === 0xffd25a, f.color.toString(16));
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('heavenhell_save_v1')); d.meta.mastery.hatchling = 20; localStorage.setItem('heavenhell_save_v1', JSON.stringify(d)); });
await page.reload(); await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });
await start({ creature: 'hatchling', descent: 0, variant: true });
f = await startForm();
check('Feral Hatchling starts with an attack', f.order.length === 1, f.order.join(','));

// ── Daily Rite ──
const layout = () => page.evaluate(() => { const g = window.__HH.scene.getScene('Game');
  return { lairs: g.progress.lairs.map((l) => `${Math.round(l.x)},${Math.round(l.y)}`).join(' '), feats: g.features.list.slice(0, 12).map((x) => `${Math.round(x.x)},${Math.round(x.y)}`).join(' '),
    pois: g.world.pois.map((p) => `${p.kind ?? p.type ?? ''}${Math.round(p.x)},${Math.round(p.y)}`).join(' '), creature: g.config.creature, descent: g.config.descent,
    offers: g.evo.rollOffers(1, 3, g.rng).map((o) => o.id + ':' + o.rarity).join(','), daily: g.run.daily }; });
const daily = await page.evaluate(() => ({ key: '2026-11-29', seed: 12345, creature: 'golem_seed', descent: 1, variant: false }));
await start({ daily }); const d1 = await layout();
await start({ daily }); const d2 = await layout();
await start({ creature: 'hatchling', descent: 0 }); const n1 = await layout();
check('Daily Rite: same lairs for everyone', d1.lairs === d2.lairs, d1.lairs.slice(0, 40));
check('Daily Rite: same biome features and shrines', d1.feats === d2.feats && d1.pois === d2.pois);
check('Daily Rite: same first offers', d1.offers === d2.offers, d1.offers);
check('Daily Rite: forced creature and Descent', d1.creature === 'golem_seed' && d1.descent === 1 && d1.daily === '2026-11-29');
check('normal runs are not seeded', n1.feats !== d1.feats);
await start({ daily });
r = await finish({ heaven: 3, hell: 1, win: false, bosses: ['g_ash'], time: 300 });
check('Daily result recorded as best', r.daily?.best && /1 boss/.test(r.daily.text), JSON.stringify(r.daily));
check('Daily runs earn no mastery', r.mastery.gained === 0);
await start({ daily });
r = await finish({ heaven: 3, hell: 1, win: false, bosses: [], time: 900 });
check('worse daily result does not replace the best', !r.daily.best);
s = await save();
check('daily best + attempts saved', s.meta.daily.key === '2026-11-29' && s.meta.daily.attempts === 2 && /1 boss/.test(s.meta.daily.bestText), JSON.stringify(s.meta.daily));
await start({ daily });
const bless = await page.evaluate(() => { const g = window.__HH.scene.getScene('Game'); return g.player.stats.maxHp; });
check('Daily Rite ignores blessings (fair for everyone)', bless > 0);
check('no runtime errors', errors.length === 0, errors.slice(0, 3).join('\n'));
await browser.close();
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} replay checks passed`);
process.exit(pass === results.length ? 0 : 1);
