// Builds a hostable single-page version (claude.ai artifact): artifact/index.html + artifact/game.js.
// Phaser is loaded from jsDelivr as a global; the game is bundled as one IIFE script.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: true,
  outfile: 'artifact/game.js',
  alias: { phaser: path.resolve('scripts/phaser-global.ts') },
  define: { 'import.meta.env.DEV': 'true' }, // "dev" here just skips service-worker registration
});

const html = `<title>Heaven // Hell</title>
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="theme-color" content="#0b0812">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;800&family=Nunito:wght@600;800&display=swap">
<style>
  /* Single dark look by design: the game paints its own world. */
  :root { --bg: #07050c; --gold: #e8c66a; --ink: #f3e6c4; color-scheme: dark; box-sizing: border-box; height: 100%; }
  html, body { overflow: hidden; touch-action: none; -webkit-user-select: none; user-select: none;
    -webkit-touch-callout: none; overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
  body { height: 100%; margin: 0; display: flex; align-items: center; justify-content: center;
    background: radial-gradient(ellipse at 50% 0%, #2a2216 0%, var(--bg) 55%), var(--bg); color: var(--ink); }
  #game { position: relative; overflow: hidden; background: #0b0812; }
  #game canvas { display: block; touch-action: none; }
  /* the host already pads top/bottom for system bars; only the sides need insets here */
  #safe-probe { position: fixed; inset: 0; pointer-events: none; visibility: hidden;
    padding: 0 env(safe-area-inset-right, 0px) 0 env(safe-area-inset-left, 0px); }
  #rotate { position: fixed; inset: 0; z-index: 10; display: none; align-items: center; justify-content: center;
    flex-direction: column; gap: 16px; background: var(--bg); color: var(--ink); font: 700 18px Nunito, system-ui, sans-serif; text-align: center; }
  #rotate .phone { width: 46px; height: 80px; border: 3px solid var(--gold); border-radius: 10px; animation: rot 1.8s ease-in-out infinite; }
  @keyframes rot { 0%, 30% { transform: rotate(90deg); } 60%, 100% { transform: rotate(0deg); } }
  @media (prefers-reduced-motion: reduce) { #rotate .phone { animation: none; } }
  body.landscape-touch #rotate { display: flex; }
  #loading { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; color: var(--gold);
    font: 700 16px Cinzel, Georgia, serif; letter-spacing: 4px; pointer-events: none; }
</style>
<div id="loading">HEAVEN // HELL</div>
<div id="game"></div>
<div id="safe-probe"></div>
<div id="rotate"><div class="phone"></div><div>Turn your phone upright<br>to continue evolving</div></div>
<script src="https://cdn.jsdelivr.net/npm/phaser@3.90.0/dist/phaser.min.js"></script>
<script src="game.js"></script>
`;
fs.writeFileSync('artifact/index.html', html);
console.log('artifact built:', (fs.statSync('artifact/game.js').size / 1024).toFixed(0) + 'KB');
