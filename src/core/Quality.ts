import { SaveManager } from './SaveManager';

/**
 * Graphics quality. The game is fill-rate bound on phones (pixels × overlapping layers), so the levers are
 * render resolution and the number of large translucent effects.
 *   high: up to 2× device pixels, every effect
 *   low:  1.5× device pixels, half the particles, no vignette or ambient prop glows
 * "auto" starts high and drops to low if the frame rate stays below target.
 */
type Listener = () => void;

class QualityImpl {
  private autoLow = false;
  private listeners: Listener[] = [];
  private slowTime = 0;

  get low() {
    const q = SaveManager.settings.quality;
    return q === 'low' || (q === 'auto' && this.autoLow);
  }
  get dprCap() { return this.low ? 1.5 : 2; }
  /** multiplier for particle counts */
  get particles() { return this.low ? 0.5 : 1; }

  onChange(fn: Listener) { this.listeners.push(fn); }
  changed() { for (const fn of this.listeners) fn(); }

  /** Feed the measured fps every frame during gameplay; returns true when auto just dropped to low. */
  sample(fps: number, dt: number): boolean {
    if (SaveManager.settings.quality !== 'auto' || this.autoLow) return false;
    this.slowTime = fps < 40 ? this.slowTime + dt : Math.max(0, this.slowTime - dt * 2);
    if (this.slowTime > 5) { this.autoLow = true; this.changed(); return true; }
    return false;
  }
}

export const Quality = new QualityImpl();
