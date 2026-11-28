import { SaveManager } from './SaveManager';

/** Vibration feedback (Android browsers; iOS Safari ignores it). */
export const Haptics = {
  pulse(pattern: number | number[]) {
    if (!SaveManager.settings.vibration) return;
    try { (navigator as any).vibrate?.(pattern); } catch { /* unsupported */ }
  },
};
