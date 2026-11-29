// Balance bot: plays full runs at accelerated speed using the real game systems.
// Usage: node scripts/balance-bot.mjs [runs] [skill 0..1]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const URL = process.env.URL || 'http://localhost:4173/?scene=game';
const RUNS = Number(process.argv[2] || 3);
const SKILL = Number(process.argv[3] || 0.7);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

for (let run = 0; run < RUNS; run++) {
  await page.goto(URL);
  await page.waitForFunction(() => window.__HH_GAME && window.__HH.scene.isActive('Game'), null, { timeout: 15000 });
  const res = await page.evaluate(async (SKILL) => {
    const game = window.__HH;
    game.loop.sleep();
    const g = window.__HH_GAME;
    g.debugAutoPick = (offers) => {
      // a "reasonable" player: favours new attacks early, then upgrades what it owns
      const score = (o) => (o.def ? (o.def.category === 'attack' ? 3 : o.def.category === 'ultimate' ? 2.5 : 1) * (o.nextLevel > 1 ? 1.4 : 1) : 0) + Math.random() * 1.5;
      return offers.slice().sort((a, b) => score(b) - score(a))[0];
    };
    const log = [];
    let nextLog = 60;
    let steps = 0;
    const t0 = performance.now();
    let wander = Math.random() * 6.28;
    const depthTime = {};
    while (g.player.alive && !g.run.bossDefeated && g.run.time < 1800 && steps < 40000) {
      const p = g.player;
      let mx = 0, my = 0;
      for (const e of g.enemies.active) {
        const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
        const danger = e.def.behaviour === 'grazer' ? 0 : e.def.behaviour === 'boss' ? 130 : 110;
        if (d < danger && d > 0) { const w = (danger - d) / danger; mx += (dx / d) * w * 3 * SKILL; my += (dy / d) * w * 3 * SKILL; }
      }
      for (const pr of g.projectiles.active) {
        if (pr.kind !== 'enemy') continue;
        const dx = p.x - pr.x, dy = p.y - pr.y, d = Math.hypot(dx, dy);
        if (d < 70) { mx += (dx / d) * 2 * SKILL; my += (dy / d) * 2 * SKILL; }
      }
      let best = null, bd = 450;
      for (const f of g.food.active) { const d = Math.hypot(f.x - p.x, f.y - p.y); if (d < bd) { bd = d; best = f; } }
      if (best) { mx += (best.x - p.x) / bd; my += (best.y - p.y) / bd; }
      else { wander += 0.02; mx += Math.cos(wander); my += Math.sin(wander); }
      // follow the descent: go to the next lair once a little levelled for it (bosses are then kited by the danger term)
      const obj = g.progress.objective();
      const ready = obj && g.progress.ready(obj) && g.run.level >= [6, 14, 21, 28, 30][obj.biome ? obj.biome.depth : 4];
      // not ready yet: hunt in the lair's biome (stay in its band) to gather souls
      if (obj && !g.progress.ready(obj)) { const dy = obj.y - p.y; if (Math.abs(dy) > 150) my += Math.sign(dy) * 1.2; }
      if (ready) { const d = Math.hypot(obj.x - p.x, obj.y - p.y) || 1; const k = d < 400 ? 4 : 1.4; mx += ((obj.x - p.x) / d) * k; my += ((obj.y - p.y) / d) * k; }
      if (g.enemies.boss) { const b = g.enemies.boss; const d = Math.hypot(b.x - p.x, b.y - p.y) || 1; const w = d > 200 ? 1 : d < 120 ? -1 : 0; mx += ((b.x - p.x) / d) * w; my += ((b.y - p.y) / d) * w; }
      // stay away from world edges
      mx += (1600 - p.x) / 3000;
      const m = Math.hypot(mx, my) || 1;
      g.inputState.moveX = mx / m; g.inputState.moveY = my / m;
      const close = g.enemies.nearest(p.x, p.y, 34, (e) => e.def.behaviour !== 'grazer');
      if (close && Math.random() < SKILL) g.inputState.dashQueued = true;
      if (g.weapons.ult && g.weapons.ult.ready && g.enemies.count > 25) g.inputState.ultQueued = true;
      g.step(0, 50);
      steps++;
      const bid = window.__HH_BIOME(g.player.x, g.player.y).id; depthTime[bid] = (depthTime[bid] || 0) + 0.05;
      if (window.__HH.scene.isActive('Poi')) { window.__HH.scene.stop('Poi'); window.__HH.scene.resume('Game'); g.poi.resolve(g.world.pois.findIndex((q) => Math.hypot(q.x - g.player.x, q.y - g.player.y) < 50 && !q.used), 0); }
      if (g.run.time >= nextLog) {
        nextLog += 60;
        const ob = g.progress.objective(); log.push(`obj=${ob ? ob.boss + "@" + Math.round(Math.hypot(ob.x - p.x, ob.y - p.y)) : "-"} boss=${g.enemies.boss ? g.enemies.boss.def.id + ":" + Math.round(g.enemies.boss.hp) : "-"} y=${Math.round(p.y)} t=${Math.round(g.run.time)} biome=${window.__HH_BIOME(p.x, p.y).id} lv=${g.run.level} hp=${Math.round(p.hp)}/${Math.round(p.stats.maxHp)} kills=${g.run.kills} enemies=${g.enemies.count} evos=${g.evo.order.length} dmg=${Math.round(g.run.damageDealt)}`);
      }
    }
    const ms = (performance.now() - t0) / steps;
    return {
      lairs: g.run.bossesDefeated.join(','),
      log, ms, time: g.run.time, level: g.run.level, kills: g.run.kills, victory: g.run.bossDefeated, alive: g.player.alive,
      bossHp: g.enemies.boss ? Math.round(g.enemies.boss.hp / g.enemies.boss.maxHp * 100) : null,
      depth: Object.entries(depthTime).map(([k, v]) => `${k}:${Math.round(v)}s`).join(' '),
      build: Object.entries(g.evo.levels).map(([k, v]) => `${k}:${v}`).join(' '),
    };
  }, SKILL);
  console.log(`\n=== RUN ${run + 1} (skill ${SKILL}) ===`);
  res.log.forEach((l) => console.log('  ' + l));
  console.log(`  END: ${res.victory ? 'VICTORY' : res.alive ? 'TIMEOUT' : 'DIED'} at ${Math.round(res.time)}s lv=${res.level} kills=${res.kills} bossHp=${res.bossHp}%  avgStep=${res.ms.toFixed(2)}ms`);
  console.log(`  build: ${res.build}`);
  console.log(`  defeated: ${res.lairs}`);
  console.log(`  time per biome: ${res.depth}`);
}
if (errors.length) console.log('ERRORS:', errors.slice(0, 5));
await browser.close();
