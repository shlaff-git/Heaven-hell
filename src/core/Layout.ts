/**
 * Screen layout helpers. The canvas is rendered at device-pixel resolution, so all UI positions are in
 * device pixels. `u` is a resolution-independent unit (~1 CSS px on a 390pt-wide phone).
 */
export interface Insets { top: number; right: number; bottom: number; left: number; }

let insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
let dpr = 1;

export const Layout = {
  get dpr() { return dpr; },
  get insets() { return insets; },
  update(newDpr: number) {
    dpr = newDpr;
    const probe = document.getElementById('safe-probe');
    if (probe) {
      const cs = getComputedStyle(probe);
      insets = {
        top: (parseFloat(cs.paddingTop) || 0) * dpr,
        right: (parseFloat(cs.paddingRight) || 0) * dpr,
        bottom: (parseFloat(cs.paddingBottom) || 0) * dpr,
        left: (parseFloat(cs.paddingLeft) || 0) * dpr,
      };
    }
  },
  /** UI unit for a screen of width w (device px). */
  unit(w: number, h: number) {
    return Math.min(w / 390, h / 720);
  },
};
