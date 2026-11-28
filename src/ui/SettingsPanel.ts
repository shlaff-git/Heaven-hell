import Phaser from 'phaser';
import { SaveManager, type Settings } from '../core/SaveManager';
import { button } from './UI';

const LABELS: Record<keyof Settings, string> = { autoAttack: 'Auto-attack', sound: 'Sound', shake: 'Screen shake' };

/** Vertical list of toggle buttons bound to persistent settings. Returns the height used. */
export function settingsToggles(scene: Phaser.Scene, x: number, y: number, w: number, h: number, gap: number): number {
  (Object.keys(LABELS) as (keyof Settings)[]).forEach((key, i) => {
    const label = () => `${LABELS[key]}: ${SaveManager.settings[key] ? 'ON' : 'OFF'}`;
    const b = button(scene, x, y + i * (h + gap) + h / 2, w, h, label(), () => {
      SaveManager.settings[key] = !SaveManager.settings[key];
      SaveManager.save();
      b.setLabel(label());
    }, { style: 'secondary', size: h * 0.32 });
  });
  return 3 * h + 2 * gap;
}
