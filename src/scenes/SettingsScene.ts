import Phaser from 'phaser';
import { Layout } from '../core/Layout';
import { SaveManager } from '../core/SaveManager';
import { button, dim, realmBackdrop, text } from '../ui/UI';
import { settingsToggles } from '../ui/SettingsPanel';
import { L, LANG, LANG_NAMES, setLang } from '../core/i18n';

export class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }

  create() {
    const W = this.scale.width, H = this.scale.height;
    const u = Layout.unit(W, H);
    const ins = Layout.insets;
    realmBackdrop(this, W, H);
    dim(this, 0.6);
    let y = ins.top + 60 * u;
    text(this, W / 2, y, 'SETTINGS', 32 * u, '#ffe9a0', { title: true, stroke: true });
    y += 60 * u;
    const bw = Math.min(W - 60 * u, 320 * u);
    y += settingsToggles(this, W / 2, y, bw, 48 * u, 10 * u) + 16 * u;
    text(this, W / 2, y, 'Auto-attack: your creature attacks the nearest enemy.\nTurn it off to aim by dragging on the right side of the screen.\n(Dragging right always overrides auto-aim.)', 12 * u, '#9a8fa8', { wrap: W - 50 * u, origin: [0.5, 0] });
    y += 80 * u;
    // language: switching reloads the game so every screen is rebuilt in the new language
    button(this, W / 2, y, bw, 46 * u, L`Language / Langue: ${LANG_NAMES[LANG]}`, () => setLang(LANG === 'en' ? 'fr' : 'en'), { style: 'secondary', size: 15 * u });
    y += 60 * u;
    let confirm = false;
    const reset = button(this, W / 2, y, bw, 46 * u, 'Erase all progress', () => {
      if (!confirm) { confirm = true; reset.setLabel('Tap again to confirm'); return; }
      try { localStorage.removeItem('heavenhell_save_v1'); } catch { /* ignore */ }
      SaveManager.load();
      reset.setLabel('Progress erased');
    }, { style: 'danger', size: 15 * u });
    button(this, W / 2, H - ins.bottom - 50 * u, bw, 54 * u, 'BACK', () => this.scene.start('Menu'), { style: 'primary' });
  }
}
