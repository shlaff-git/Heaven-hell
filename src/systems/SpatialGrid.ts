/** Uniform grid for fast neighbour queries. Rebuilt every frame; zero allocations after warm-up. */
export interface Positioned { x: number; y: number; }

export class SpatialGrid<T extends Positioned> {
  private cells: T[][];
  private used: number[] = [];
  readonly cols: number;
  readonly rows: number;

  constructor(private width: number, private height: number, private cell = 80) {
    this.cols = Math.ceil(width / cell) + 1;
    this.rows = Math.ceil(height / cell) + 1;
    this.cells = Array.from({ length: this.cols * this.rows }, () => []);
  }

  clear() {
    for (const i of this.used) this.cells[i].length = 0;
    this.used.length = 0;
  }

  insert(o: T) {
    const cx = Math.max(0, Math.min(this.cols - 1, (o.x / this.cell) | 0));
    const cy = Math.max(0, Math.min(this.rows - 1, (o.y / this.cell) | 0));
    const i = cy * this.cols + cx;
    if (this.cells[i].length === 0) this.used.push(i);
    this.cells[i].push(o);
  }

  /** Pushes candidates whose cell intersects the circle; caller does precise checks. */
  query(x: number, y: number, r: number, out: T[]): T[] {
    out.length = 0;
    const x0 = Math.max(0, ((x - r) / this.cell) | 0), x1 = Math.min(this.cols - 1, ((x + r) / this.cell) | 0);
    const y0 = Math.max(0, ((y - r) / this.cell) | 0), y1 = Math.min(this.rows - 1, ((y + r) / this.cell) | 0);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = this.cells[cy * this.cols + cx];
        for (let k = 0; k < c.length; k++) out.push(c[k]);
      }
    }
    return out;
  }
}
