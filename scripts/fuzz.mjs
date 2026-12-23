// Fuzz/soak test: plays many randomized runs at high speed and reports the first exception with a stack trace.
// Usage: node scripts/fuzz.mjs [runs] [url] [lang]   (use the dev server URL for readable stacks;
// with lang=fr, text the French dictionary missed is reported too)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const RUNS = Number(process.argv[2] || 10);
const URL = process.argv[3] || 'http://localhost:4173/';
const LANGP = process.argv[4] || '';
const missed = new Set();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
let failures = 0;
for (let run = 0; run < RUNS; run++) {
  await page.goto(URL + '?scene=game' + (LANGP ? `&lang=${LANGP}` : ''));
  await page.waitForFunction(() => window.__HH_GAME?.world, null, { timeout: 30000 });
  const res = await page.evaluate(async (seed) => {
    const game = window.__HH;
    game.loop.sleep();
    const g = window.__HH_GAME;
    g.debugAutoPick = (offers) => { const o = offers[(Math.random() * offers.length) | 0]; return { ...o, branch: Math.random() < 0.5 ? 'a' : 'b' }; };
    let steps = 0;
    const targetY = seed % 2 ? 900 : 3900; // alternate deep heaven / deep hell
    try {
      while (g.player.alive && !g.run.bossDefeated && g.run.time < 1500 && steps < 32000) {
        const p = g.player;
        // wander toward a deep biome, then roam
        // follow the descent: lair after lair (with some roaming), otherwise wander toward a deep biome
        const obj = g.progress.objective();
        const boss = g.enemies.boss;
        let tx = 1600 + Math.sin(g.run.time / 9) * 900, ty = g.run.time < 120 ? 2400 : targetY + Math.cos(g.run.time / 7) * 300;
        if (boss) { tx = boss.x + Math.cos(g.run.time) * 140; ty = boss.y + Math.sin(g.run.time) * 140; }
        else if (obj && g.run.time % 60 > 15) { tx = obj.x; ty = obj.y; }
        // hit bosses hard so a soak run sees the whole descent
        if (boss && steps % 20 === 0) g.combat.damageEnemy(boss, boss.maxHp * 0.03, { raw: true });
        const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
        g.inputState.moveX = dx / d; g.inputState.moveY = dy / d;
        g.inputState.aiming = Math.random() < 0.3; g.inputState.aimX = Math.cos(steps); g.inputState.aimY = Math.sin(steps);
        if (Math.random() < 0.04) g.inputState.dashQueued = true;
        if (Math.random() < 0.02) g.inputState.ultQueued = true;
        // keep the run alive long enough to see everything
        if (p.hp < p.stats.maxHp * 0.3) p.hp = p.stats.maxHp;
        if (steps % 400 === 0) g.gainXp(g.run.xpNext * 2);
        // resolve any modal the game opened
        for (const k of ['Poi', 'LevelUp']) {
          if (game.scene.isActive(k)) {
            const s = game.scene.getScene(k);
            if (k === 'Poi') { const idx = g.world.pois.findIndex((q) => !q.used && Math.hypot(q.x - p.x, q.y - p.y) < 60); game.scene.stop('Poi'); game.scene.resume('Game'); g.poi.resolve(idx, Math.floor(Math.random() * 3) - (Math.random() < 0.2 ? 1 : 0)); }
            else { const o = s.data2.offers[0]; game.scene.stop('LevelUp'); game.scene.resume('Game'); g.applyChoice(o, 'a', s.data2.special); }
          }
        }
        g.step(0, 50);
        steps++;
      }
    } catch (e) {
      return { error: String(e.stack || e), time: g.run.time, boss: g.enemies.boss?.def.id, state: g.enemies.boss?.state, evos: Object.keys(g.evo.levels).join(',') };
    }
    return { ok: true, time: Math.round(g.run.time), level: g.run.level, bosses: g.run.bossesDefeated.join(','), evos: g.evo.order.length, victory: g.run.bossDefeated };
  }, run);
  if (LANGP) for (const m of await page.evaluate(() => [...(window.__HH_I18N_MISSES ?? [])])) missed.add(m);
  if (res.error || errors.length) { failures++; console.log(`RUN ${run + 1} FAILED`, JSON.stringify(res, null, 1), errors.slice(0, 3).join('\n')); errors.length = 0; }
  else console.log(`run ${run + 1}: ok t=${res.time}s lv=${res.level} bosses=[${res.bosses}] evos=${res.evos}${res.victory ? ' VICTORY' : ''}`);
}
if (LANGP) { console.log(`untranslated (${missed.size}):`); for (const m of missed) console.log('  ', JSON.stringify(m)); if (missed.size) failures++; }
await browser.close();
console.log(failures ? `${failures} failing run(s)` : 'all runs clean');
process.exit(failures ? 1 : 0);
