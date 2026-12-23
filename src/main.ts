import { installTextPatch } from './core/i18n';
import { EvolutionSystem } from './systems/EvolutionSystem';
import { DEEDS } from './data/unlocks';
import { BOUNDS } from './world/Bounds';
import Phaser from 'phaser';
import { Layout } from './core/Layout';
import { Quality } from './core/Quality';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { HUDScene } from './scenes/HUDScene';
import { LevelUpScene } from './scenes/LevelUpScene';
import { PauseScene } from './scenes/PauseScene';
import { GameOverScene } from './scenes/GameOverScene';
import { CodexScene } from './scenes/CodexScene';
import { SettingsScene } from './scenes/SettingsScene';
import { PoiScene } from './scenes/PoiScene';
import { NewRunScene } from './scenes/NewRunScene';
import { SanctumScene } from './scenes/SanctumScene';
import { EVOLUTIONS } from './data/evolutions';
import { POIS } from './data/pois';
import { biomeAt } from './data/biomes';
import { ENEMY_MAP } from './data/enemies';
import { FOOD_MAP } from './data/foods';
import { SaveManager } from './core/SaveManager';
import { Progression } from './meta/Progression';
import { STAR_MAP } from './data/constellation';

/**
 * Sizing: the canvas is rendered at device-pixel resolution (capped for performance) and displayed at
 * CSS size via Phaser's zoom. On wide screens (desktop) the game becomes a centred portrait column.
 */
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

function measure() {
  // measure the body, so hosts that pad the root for system bars are respected
  const vw = document.body.clientWidth || window.innerWidth, vh = document.body.clientHeight || window.innerHeight;
  let w = vw, h = vh;
  if (!isTouch || vw > vh) w = Math.min(vw, Math.round(vh * 0.5625));
  if (isTouch && vw > vh) { w = vw; h = vh; }
  const dpr = Math.min(window.devicePixelRatio || 1, Quality.dprCap);
  return { w, h, dpr };
}

installTextPatch();

const container = document.getElementById('game')!;
let { w, h, dpr } = measure();
container.style.width = w + 'px';
container.style.height = h + 'px';
Layout.update(dpr);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: container,
  width: Math.round(w * dpr),
  height: Math.round(h * dpr),
  backgroundColor: '#07050c',
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr },
  render: { antialias: true, pixelArt: false, powerPreference: 'high-performance' },
  input: { activePointers: 4 },
  fps: { target: 60, smoothStep: true },
  scene: [BootScene, MenuScene, GameScene, HUDScene, LevelUpScene, PoiScene, PauseScene, GameOverScene, CodexScene, SettingsScene, NewRunScene, SanctumScene],
});

function resize() {
  ({ w, h, dpr } = measure());
  const landscapeTouch = isTouch && window.innerWidth > window.innerHeight;
  document.body.classList.toggle('landscape-touch', landscapeTouch);
  if (landscapeTouch) {
    const g = game.scene.getScene('Game') as GameScene | null;
    if (g && game.scene.isActive('Game')) g.openPause();
    return; // keep the portrait layout; the rotate overlay covers the screen
  }
  container.style.width = w + 'px';
  container.style.height = h + 'px';
  Layout.update(dpr);
  game.scale.resize(Math.round(w * dpr), Math.round(h * dpr));
  game.scale.setZoom(1 / dpr);
}

Quality.onChange(() => resize());

let rt = 0;
window.addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(resize, 120); });
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
document.body.classList.toggle('landscape-touch', isTouch && window.innerWidth > window.innerHeight);

// prevent iOS double-tap zoom / long-press menus inside the game
document.addEventListener('gesturestart', (e) => e.preventDefault());
container.addEventListener('contextmenu', (e) => e.preventDefault());

if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') {
  if (!import.meta.env.DEV && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}

(window as any).__HH = game;
(window as any).__HH_DATA = { EVOLUTIONS, POIS };
(window as any).__HH_BIOME = biomeAt;
(window as any).__HH_BOUNDS = BOUNDS;
(window as any).__HH_ENEMY = (id: string) => ENEMY_MAP[id];
(window as any).__HH_FOOD = (id: string) => FOOD_MAP[id];
(window as any).__HH_SAVE = SaveManager;
(window as any).__HH_PROG = Progression;
(window as any).__HH_STARS = STAR_MAP;
(window as any).__HH_EVOSYS = EvolutionSystem;
(window as any).__HH_DEEDS = DEEDS;
