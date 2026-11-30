// Biome features + realm attunement: each signature feature does what it says.
// Usage: node scripts/biome-test.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const results = [];
const check = (name, ok, info = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${info}`); };
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e)));
await page.goto((process.env.URL || 'http://localhost:4173/') + '?scene=game');
await page.waitForFunction(() => window.__HH_GAME?.features, null, { timeout: 20000 });
// drive the game by hand: deterministic steps
await page.evaluate(() => {
  const g = window.__HH_GAME;
  window.__HH.loop.sleep();
  g.progress.debugOpenAll();
  g.debugAutoPick = (o) => o[0];
  window.__run = (sec) => { for (let i = 0; i < sec * 20; i++) g.step(0, 50); };
  window.__clear = () => { for (const e of g.enemies.active.slice()) g.enemies.despawn(e); };
  window.__at = (kind) => g.features.list.find((f) => f.kind === kind);
});
const r = await page.evaluate(() => {
  const g = window.__HH_GAME, p = g.player, out = {};
  const near = (f, dx = 0, dy = 0) => { p.x = f.x + dx; p.y = f.y + dy; p.vx = p.vy = 0; g.inputState.moveX = 0; g.inputState.moveY = 0; window.__clear(); window.__run(0.6); };
  // blossom
  let f = window.__at('blossom'); near(f, 0, 200); p.hp = p.stats.maxHp * 0.5; const hp0 = p.hp; p.x = f.x; p.y = f.y; window.__run(0.2);
  out.blossom = { healed: p.hp > hp0 + 1, swift: p.swiftT > 0, spent: f.t > 0 };
  // consecrated circle
  f = window.__at('circle'); near(f); out.circle = { consecrated: p.consecrated > 0 };
  const e1 = g.enemies.spawn(window.__HH_ENEMY('imp'), p.x + 30, p.y, 100, 1, false, {}); const h1 = e1.hp; g.combat.damageEnemy(e1, 10, { crit: false }); const inDmg = h1 - e1.hp;
  p.x = f.x + 400; window.__run(0.3);
  const e2 = g.enemies.spawn(window.__HH_ENEMY('imp'), p.x + 30, p.y, 100, 1, false, {}); const h2 = e2.hp; g.combat.damageEnemy(e2, 10, { crit: false }); const outDmg = h2 - e2.hp;
  out.circle.ratio = +(inDmg / outDmg).toFixed(2);
  // updraft
  f = window.__at('updraft'); near(f, 0, 300); p.x = f.x - Math.cos(f.a) * 120; p.y = f.y - Math.sin(f.a) * 120; p.vx = p.vy = 0; const sx = p.x, sy = p.y; window.__run(0.5);
  out.updraft = { carried: +(((p.x - sx) * Math.cos(f.a) + (p.y - sy) * Math.sin(f.a))).toFixed(0) };
  // resonant crystal: dash into it
  f = window.__at('resonant'); near(f, -90, 0);
  const victim = g.enemies.spawn(window.__HH_ENEMY('mite'), f.x + 60, f.y, 100, 1, false, {}); const vh = victim.hp;
  g.inputState.moveX = 1; g.inputState.moveY = 0; p.charges = Math.max(1, p.charges); g.inputState.dashQueued = true; window.__run(0.5); g.inputState.moveX = 0;
  out.resonant = { shattered: f.t > 0, hurt: !victim.active || victim.hp < vh };
  // ember vent: erupts and burns creatures on it
  f = window.__at('vent'); near(f, 0, 250); f.t = 0.3;
  const burnt = g.enemies.spawn(window.__HH_ENEMY('imp'), f.x, f.y, 100, 1, false, {}); burnt.speed = 0; const bh = burnt.hp; window.__run(0.6);
  out.vent = { erupted: f.t > 3, hurt: !burnt.active || burnt.hp < bh };
  // thicket conceals
  f = window.__at('thicket'); near(f); out.thicket = { concealed: p.concealed > 0, slowed: p.envSlow < 1 };
  // attunement
  for (let i = 0; i < 3; i++) g.evo.heaven++;
  p.x = 1600; p.y = 2000; window.__run(0.3); out.home = { att: g.env.attunement, dmg: p.realmDmg, speed: p.realmSpeed };
  p.y = 2900; window.__run(0.3); out.foreign = { att: g.env.attunement, taken: p.realmTaken };
  // marsh blood: drains the holy, heals the infernal
  const pool = g.world.pools.find((q) => q.kind === 'blood');
  p.x = pool.x; p.y = pool.y; p.hp = p.stats.maxHp * 0.5; let h = p.hp; window.__run(1); out.bloodHoly = +(p.hp - h).toFixed(1);
  g.evo.heaven -= 3; g.evo.hell += 4; p.hp = p.stats.maxHp * 0.5; h = p.hp; window.__run(1); out.bloodInfernal = +(p.hp - h).toFixed(1);
  // drifting lava
  const lava = g.world.pools.find((q) => q.kind === 'lava' && q.x0 !== undefined);
  p.x = lava.x0; p.y = lava.y - 300; const lx = lava.x, lr = lava.r; window.__run(4); out.lava = { moved: Math.abs(lava.x - lx) > 1 || Math.abs(lava.r - lr) > 1 };
  return out;
});
check('Blessed Blossom heals, quickens and regrows later', r.blossom.healed && r.blossom.swift && r.blossom.spent, JSON.stringify(r.blossom));
check('Consecrated Circle: +30% damage inside', r.circle.consecrated && r.circle.ratio > 1.25 && r.circle.ratio < 1.35, JSON.stringify(r.circle));
check('Updraft carries you along it', r.updraft.carried > 60, JSON.stringify(r.updraft));
check('Resonant Crystal shatters on a dash and hurts nearby creatures', r.resonant.shattered && r.resonant.hurt, JSON.stringify(r.resonant));
check('Ember Vent erupts and burns creatures on it', r.vent.erupted && r.vent.hurt, JSON.stringify(r.vent));
check('Thorn Thicket hides and slows you', r.thicket.concealed && r.thicket.slowed, JSON.stringify(r.thicket));
check('Attuned in your own realm: +12% damage, +8% speed', r.home.att === 'home' && r.home.dmg === 1.12 && r.home.speed === 1.08, JSON.stringify(r.home));
check('Foreign realm: +15% damage taken', r.foreign.att === 'foreign' && r.foreign.taken === 1.15, JSON.stringify(r.foreign));
check('Blood pools drain the holy and heal the infernal', r.bloodHoly < 0 && r.bloodInfernal > 0, JSON.stringify({ holy: r.bloodHoly, infernal: r.bloodInfernal }));
check('Volcanic lava drifts and swells', r.lava.moved);
const res = await page.evaluate(() => {
  const g = window.__HH_GAME, ev = g.evo, out = {};
  const hell = ev.hell, heaven = ev.heaven;
  for (const n of [0, 3, 6, 10, 20, 40]) { ev.hell = n; out[n] = Math.round(g.env.heatResist() * 100); }
  ev.hell = hell; ev.heaven = heaven;
  return out;
});
check('affinity resistance has diminishing returns (no 90% from a few picks)', res[0] === 0 && res[3] >= 12 && res[3] <= 20 && res[6] <= 30 && res[10] === 35 && res[40] < 60, JSON.stringify(res));
const bal = await page.evaluate(() => {
  const g = window.__HH_GAME, p = g.player, out = {};
  window.__HH.loop.sleep();
  // healing: bonuses soften, regeneration tops out at 3% of max health per second, streams of heals taper
  for (const id of ['mending_glow', 'sanctified_blood']) for (let i = 0; i < 5; i++) g.applyChoice({ id, nextLevel: g.evo.level(id) + 1, rarity: 'common' });
  out.healing = +p.stats.healing.toFixed(2);
  const envUp = g.env.update; g.env.update = () => {}; p.invuln = 99;
  p.hp = 1; p.recentHeal = 0;
  const hp0 = p.hp; for (let i = 0; i < 20; i++) g.step(0, 50);
  g.env.update = envUp; p.invuln = 0;
  out.regenPerSec = +((p.hp - hp0) / p.stats.maxHp).toFixed(3);
  p.hp = 1; p.recentHeal = 0;
  let got = 0; for (let i = 0; i < 40; i++) got += p.heal(5);
  out.burst = +(got / p.stats.maxHp).toFixed(2);
  // bosses keep pace with run time
  const t = g.run.time; g.run.time = 578;
  g.director.spawnBoss('seraphim', false);
  const b = g.enemies.boss; out.bossMult = +(b.maxHp / b.def.hp).toFixed(2); out.mobMult = +g.director.hpMult.toFixed(2);
  g.director.update(0); out.mobMult = +g.director.hpMult.toFixed(2);
  b.hp = 0; g.run.time = t;
  return out;
});
check('healing bonuses soften (never above double)', bal.healing > 1 && bal.healing < 2, bal.healing);
check('regeneration capped near 3% of max health per second', bal.regenPerSec > 0.01 && bal.regenPerSec <= 0.035, bal.regenPerSec);
check('a stream of heals tapers (40 × 5 does not heal 200)', bal.burst < 1, bal.burst);
check('a late boss scales with run time like the creatures around it', bal.bossMult > 5 && Math.abs(bal.bossMult - bal.mobMult) < 0.6, JSON.stringify(bal));
check('no runtime errors', errors.length === 0, errors.slice(0, 5).join('\n'));
await browser.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} biome checks passed`);
process.exit(passed === results.length ? 0 : 1);
