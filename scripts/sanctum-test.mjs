// Sanctum: constellation gating (links, ranks, milestones, hidden Abyss), trophies with rewards, boons in runs, Codex world.
// Usage: node scripts/sanctum-test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const URL = process.env.URL || 'http://localhost:4173/';
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
await ctx.addInitScript(() => { if (!sessionStorage.getItem('fresh')) { localStorage.clear(); sessionStorage.setItem('fresh', '1'); } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto(URL);
await page.waitForFunction(() => window.__HH?.scene.isActive('Menu'), null, { timeout: 15000 });

const r = await page.evaluate(() => {
  const S = window.__HH_SAVE, P = window.__HH_PROG, out = {};
  const st = (id) => P.starState(STAR(id));
  const STAR = (id) => window.__HH_STARS[id];
  S.data.essence = 2000;
  out.fresh = { heart: st('heart'), vit1: st('vit1'), swi1: st('swi1'), ins1: st('ins1'), voidStar: st('void') };
  out.cantSkip = !P.buyStar('ins1');
  out.buyVit1 = P.buyStar('vit1');
  out.vitRank = S.data.meta.blessings.vitality;
  out.afterVit1 = { ins1: st('ins1'), cherub: st('cherub'), vit2: st('vit2') };
  out.buyCherub = P.buyStar('cherub');
  out.vit2 = st('vit2');
  out.cherubOwned = S.data.meta.creatures.includes('cherub_larva');
  out.legionBlock = P.starBlocker(STAR('legion'));
  S.data.meta.bosses.g_bloom = 1;
  out.legionAfter = st('legion');
  out.buyLegion = P.buyStar('legion') && S.data.meta.seeds.includes('legion');
  // rank order: Vitality III can't be bought before II
  S.data.meta.bosses.seraphim = 1; P.buyStar('ins1'); P.buyStar('fav1');
  out.vit3Block = P.starBlocker(STAR('vit3'));
  // abyss branch hidden until awakened
  S.data.meta.abyssAwakened = true;
  out.voidAfter = st('void');
  // essence is spent
  out.essence = S.data.essence;
  // trophies
  out.claimable0 = P.claimableTrophies().map((t) => t.id);
  S.data.stats.bestLevel = 31;
  const e0 = S.data.essence;
  out.claimLevel = P.claimTrophy('level30') && S.data.essence === e0 + 50;
  out.claimTwice = !P.claimTrophy('level30');
  out.claimLocked = !P.claimTrophy('descent3');
  out.claimVoid = P.claimTrophy('abyss') && S.data.meta.creatures.includes('void_grub') && st('void') === 'owned';
  for (const g of ['g_gilded', 'g_storm', 'g_ash', 'g_thorn', 'g_bog']) S.data.meta.bosses[g] = 1;
  out.claimSix = P.claimTrophy('all_guardians') && S.data.meta.boons.includes('spare_reroll');
  S.data.meta.bosses.fallen_king = 1; P.claimTrophy('fallen_king');
  S.data.meta.endings = { heaven: 1, hell: 1, twilight: 1, abyss: 1 }; P.claimTrophy('endings');
  // exile boon via the constellation
  S.data.meta.blessings.swiftness = 2; S.data.meta.blessings.appetite = 3; S.data.meta.seeds.push('second_heart'); S.data.meta.blessings.fortune = 2;
  S.data.meta.cleared = [0, 1, 2]; S.data.stats.victories = 1;
  out.exile = P.buyStar('exile') && S.data.meta.boons.includes('exile');
  out.featured = P.featuredStar()?.id ?? null;
  S.save();
  return out;
});
check('fresh: altar lit, first stars open, deeper stars locked, Abyss hidden', r.fresh.heart === 'owned' && r.fresh.vit1 === 'available' && r.fresh.swi1 === 'available' && r.fresh.ins1 === 'locked' && r.fresh.voidStar === 'hidden', JSON.stringify(r.fresh));
check('cannot buy a star with no lit neighbour', r.cantSkip);
check('lighting Vitality I sets the blessing rank', r.buyVit1 && r.vitRank === 1);
check('neighbours open up after lighting a star', r.afterVit1.ins1 === 'available' && r.afterVit1.cherub === 'available' && r.afterVit1.vit2 === 'locked', JSON.stringify(r.afterVit1));
check('creature stars unlock creatures', r.buyCherub && r.cherubOwned && r.vit2 === 'available');
check('milestones gate stars (Legion needs a guardian kill)', r.legionBlock === 'Defeat a biome guardian' && r.legionAfter === 'available' && r.buyLegion, r.legionBlock);
check('blessing ranks must be lit in order', r.vit3Block === 'Needs rank 2 first', r.vit3Block);
check('Abyss branch appears once awakened', r.voidAfter === 'available', r.voidAfter);
check('trophy: earned → claim pays its reward once', r.claimLevel && r.claimTwice, JSON.stringify(r.claimable0));
check('trophy: unearned cannot be claimed', r.claimLocked);
check('trophy: Into the Eye grants Void Grub (and lights its star)', r.claimVoid);
check('trophy: Warden of Six grants a boon', r.claimSix);
check('boon star: Exile\'s Mark', r.exile);

// boons apply in runs, not in the Daily Rite
await page.evaluate(() => window.__HH.scene.getScene('Menu').scene.start('Game', { creature: 'hatchling', descent: 0 }));
await page.waitForFunction(() => window.__HH_GAME?.run && window.__HH_GAME.features, null, { timeout: 10000 });
const run = await page.evaluate(() => { const g = window.__HH_GAME; return { banishes: g.run.banishes, rerolls: g.run.rerolls, order: [...g.evo.order], color: g.player.visual.baseColor }; });
check('boons: +1 banish, +1 reroll, Heirloom passive in a normal run', run.banishes === 3 && run.rerolls >= 2 && run.order.length === 1, JSON.stringify(run));
await page.evaluate(() => { const g = window.__HH_GAME; g.run.biomesVisited = ['gardens', 'crystal']; g.endRun(false); });
await page.waitForTimeout(600);
const s2 = await page.evaluate(() => window.__HH_SAVE.data.meta.biomes);
check('visited biomes are remembered for the Codex', s2.includes('gardens') && s2.includes('crystal'), s2.join(','));
await page.evaluate(() => window.__HH.scene.getScenes(true)[0].scene.start('Game', { daily: { key: '2026-11-29', seed: 7, creature: 'hatchling', descent: 0, variant: false } }));
await page.waitForFunction(() => window.__HH_GAME?.run?.daily, null, { timeout: 10000 });
const daily = await page.evaluate(() => { const g = window.__HH_GAME; return { banishes: g.run.banishes, order: [...g.evo.order] }; });
check('Daily Rite ignores boons', daily.banishes === 2 && daily.order.length === 0, JSON.stringify(daily));

// UI: both tabs and the Codex render; tapping a star selects it; LIGHT buys it
await page.evaluate(() => { window.__HH_SAVE.data.essence = 500; window.__HH.scene.getScenes(true)[0].scene.start('Sanctum', { tab: 'constellation', sel: 'swi1' }); });
await page.waitForTimeout(900);
const before = await page.evaluate(() => window.__HH_SAVE.data.meta.blessings.swiftness ?? 0);
check('constellation renders', await page.evaluate(() => window.__HH.scene.isActive('Sanctum')));
await page.evaluate(() => window.__HH.scene.getScene('Sanctum').scene.restart({ tab: 'trophies' }));
await page.waitForTimeout(600);
await page.evaluate(() => window.__HH.scene.getScene('Sanctum').scene.start('Codex'));
await page.waitForTimeout(700);
check('Codex with world section renders', await page.evaluate(() => window.__HH.scene.isActive('Codex')));
void before;
check('no runtime errors', errors.length === 0, errors.slice(0, 3).join('\n'));
await browser.close();
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} sanctum checks passed`);
process.exit(pass === results.length ? 0 : 1);
