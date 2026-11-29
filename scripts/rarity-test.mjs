// Rarity: bigger potency, true numbers on cards, epic/legendary perks, hook effects scaled by rarity.
// Usage: node scripts/rarity-test.mjs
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
const r = await page.evaluate(() => {
  const g = window.__HH_GAME, p = g.player, ev = g.evo, out = {};
  window.__HH_EVOSYS.deeds = new Set(['guardian', 'realm_boss']); // as if epic + legendary were unsealed
  window.__HH.loop.sleep();
  g.debugAutoPick = (o) => o[0];
  const pick = (id, rarity) => g.applyChoice({ id, nextLevel: ev.level(id) + 1, rarity });
  // potency
  pick('sharp_instinct', 'common');
  const prev = ev.previewPick('sharp_instinct', 'epic');
  out.preview = prev;
  const d0 = p.stats.damage;
  pick('sharp_instinct', 'epic');
  out.potency = ev.potency('sharp_instinct');
  out.dmgGain = p.stats.damage / d0;
  out.perks = ev.perks.map((x) => x.perk.id);
  // weapon legendary: haste
  pick('halo_orbs', 'legendary');
  out.haste = ev.haste('halo_orbs');
  out.wHaste = g.weapons.weapons.get('orbs')?.haste;
  out.wPower = g.weapons.weapons.get('orbs')?.power;
  out.crit = p.stats.critChance;
  out.wPreview = ev.previewPick('halo_orbs', 'rare');
  // heaven legendary passive → +1 shield
  pick('mending_glow', 'legendary');
  out.shield = p.stats.shieldCharges;
  // hook potency: Glutton's Gut heal on eat, common vs legendary
  pick('gluttons_gut', 'legendary');
  p.hp = 10; ev.each('onEat', (h, l) => h(g, l, { rarity: 'common' }));
  out.gutHeal = +(p.hp - 10).toFixed(3); out.healing = p.stats.healing;
  // removing an evolution removes its perks
  g.loseEvolutionLevel('gluttons_gut');
  out.perksAfter = ev.perks.map((x) => x.perk.id);
  // rarity rolls: deeper = rarer
  const roll = (depthLuck) => { ev.depthLuck = depthLuck; let n = 0; let s = 1; const rng = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 4000; i++) if (ev.rollRarity({ rarity: 'common' }, rng) !== 'common') n++; return n / 4000; };
  out.rollShallow = roll(0); out.rollDeep = roll(1.05);
  return out;
});
check('potency: epic adds +25%', Math.abs(r.potency - 1.25) < 1e-6, r.potency);
check('preview shows boosted damage above common', r.preview.length > 0 && r.preview[0].label === 'Damage' && parseInt(r.preview[0].boosted) > parseInt(r.preview[0].base), JSON.stringify(r.preview));
check('epic Hell passive grants Savage perk', r.perks.includes('savage'), r.perks.join(','));
check('epic roll + perk raise damage beyond a common level', r.dmgGain > 1.2, r.dmgGain.toFixed(3));
check('legendary attack: Exalted haste on the weapon', Math.abs(r.haste - 1.25) < 1e-6 && Math.abs(r.wHaste - 1.25) < 1e-6, `${r.haste} ${r.wHaste}`);
check('legendary attack: power 1.45', Math.abs(r.wPower - 1.45) < 1e-6, r.wPower);
check('legendary attack: +5% crit', r.crit > 0.099, r.crit);
check('weapon preview shows damage 145% → 157%', r.wPreview[0].base === '145%' && r.wPreview[0].boosted === '157%', JSON.stringify(r.wPreview[0]));
check('legendary Heaven passive: holy shield', r.shield >= 1, r.shield);
check('hook effects scale with rarity (Glutton heal ×1.45)', Math.abs(r.gutHeal - 1.45 * r.healing) < 0.01, `${r.gutHeal} vs ${1.45 * r.healing}`);
check('losing an evolution drops its perk', !r.perksAfter.includes('bloodthirst') && r.perksAfter.includes('savage'), r.perksAfter.join(','));
check('deeper biomes roll rarer cards', r.rollDeep > r.rollShallow * 1.7, `${r.rollShallow} → ${r.rollDeep}`);
check('no runtime errors', errors.length === 0, errors.slice(0, 3).join('\n'));
await browser.close();
const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} rarity checks passed`);
process.exit(pass === results.length ? 0 : 1);
