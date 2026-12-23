import { L } from '../core/i18n';
import Phaser from 'phaser';
import { SaveManager, type QualitySetting } from '../core/SaveManager';
import { Quality } from '../core/Quality';
import { Music } from '../core/Music';
import { button } from './UI';

type BoolKey = 'autoAttack' | 'sound' | 'music' | 'shake' | 'vibration' | 'numbers';
const LABELS: Record<BoolKey, string> = {
  autoAttack: 'Auto-attack', sound: 'Sound', music: 'Music', shake: 'Shake', vibration: 'Vibration', numbers: 'Damage nos.',
};
const QUALITY_NEXT: Record<QualitySetting, QualitySetting> = { auto: 'high', high: 'low', low: 'auto' };

export const SETTINGS_ROWS = 4;

/** Two-column grid of setting toggles bound to persistent settings. Returns the height used. */
export function settingsToggles(scene: Phaser.Scene, x: number, y: number, w: number, h: number, gap: number): number {
  const keys = Object.keys(LABELS) as BoolKey[];
  const cw = (w - gap) / 2;
  const cell = (i: number) => ({ cx: x - w / 2 + cw / 2 + (i % 2) * (cw + gap), cy: y + Math.floor(i / 2) * (h + gap) + h / 2 });
  keys.forEach((key, i) => {
    const label = () => L`${LABELS[key]}: ${SaveManager.settings[key] ? 'ON' : 'OFF'}`;
    const { cx, cy } = cell(i);
    const b = button(scene, cx, cy, cw, h, label(), () => {
      SaveManager.settings[key] = !SaveManager.settings[key];
      SaveManager.save();
      if (key === 'music') Music.refresh();
      b.setLabel(label());
    }, { style: 'secondary', size: h * 0.3 });
  });
  const qLabel = () => L`Graphics: ${SaveManager.settings.quality.toUpperCase()}${SaveManager.settings.quality === 'auto' ? (Quality.low ? ' (low)' : ' (high)') : ''}`;
  const { cy } = cell(keys.length);
  const qb = button(scene, x, cy, w, h, qLabel(), () => {
    SaveManager.settings.quality = QUALITY_NEXT[SaveManager.settings.quality];
    SaveManager.save();
    Quality.changed();
    qb.setLabel(qLabel());
  }, { style: 'secondary', size: h * 0.3 });
  return SETTINGS_ROWS * h + (SETTINGS_ROWS - 1) * gap;
}
