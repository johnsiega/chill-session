export const CELL = { w: 8, h: 14 } as const;
/** '' is see-through, ' ' is solid black. */
export type Cell = { ch: string; color: string };
export type Grid = { w: number; h: number; cells: Cell[] };
export type Pt = [number, number, number?];
export type FaceStyle = { tex?: string; ink?: string; gap?: [number, number]; edge?: string | null };

export const createGrid = (w = 140, h = 70): Grid => ({ w, h, cells: Array.from({ length: w * h }, () => ({ ch: '', color: '#fff' })) });

// One lattice step is 3 columns across per 1 row down, so every edge repeats cleanly.
export const project = (x: number, y: number, z = 0): [number, number] => [70 + 3 * (x - y), 28 + x + y - z];

export function put(g: Grid, col: number, row: number, ch: string, color: string) {
  const c = Math.floor(col), r = Math.floor(row);
  if (c < 0 || r < 0 || c >= g.w || r >= g.h) return;
  g.cells[r * g.w + c] = { ch, color };
}

export function text(g: Grid, col: number, row: number, str: string, color = '#fff', solid = false) {
  [...str].forEach((ch, i) => { if (ch !== ' ' || solid) put(g, col + i, row, ch, color); });
}

export function line(g: Grid, a: [number, number], b: [number, number], color: string) {
  let [ac, ar] = a, [bc, br] = b;
  if (ac === bc) { for (let r = Math.min(ar, br); r < Math.max(ar, br); r++) put(g, ac, r, '|', color); return; }
  if (ac > bc) [ac, ar, bc, br] = [bc, br, ac, ar];
  const n = Math.round(bc - ac), m = (br - ar) / n;
  for (let i = 0; i < n; i++) {
    const y = ar + m * (i + 0.5), f = y - Math.floor(y);
    put(g, ac + i, y, Math.abs(m) > 0.6 ? (m > 0 ? '\\' : '/') : f < 0.34 ? '‾' : f < 0.67 ? '-' : '_', color);
  }
}

export function face(g: Grid, pts: Pt[], { tex = ' ', ink = '#555', gap = [1, 1], edge = '#fff' }: FaceStyle = {}) {
  const p = pts.map((q) => project(...q));
  const ys = p.map((q) => q[1]);
  for (let r = Math.floor(Math.min(...ys)); r < Math.max(...ys); r++) {
    for (let c = 0; c < g.w; c++) {
      const x = c + 0.5, y = r + 0.5;
      let inside = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [xi, yi] = p[i], [xj, yj] = p[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) put(g, c, r, c % gap[0] === 0 && r % gap[1] === 0 ? tex[(c + r * 3) % tex.length] : ' ', ink);
    }
  }
  if (edge) p.forEach((a, i) => line(g, a, p[(i + 1) % p.length], edge));
}

export function box(g: Grid, x: number, y: number, z: number, dx: number, dy: number, dz: number, { top = ' ', left = '#' } = {}) {
  const X = x + dx, Y = y + dy, Z = z + dz;
  face(g, [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], { tex: left, ink: '#c8c8c8' });
  face(g, [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], { tex: ':', ink: '#808080' });
  face(g, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], { tex: top, ink: '#999', gap: [4, 2] });
}

export function ellipse(g: Grid, cx: number, cy: number, r: number, color: string) {
  const done = new Set<string>();
  for (let i = 0; i < 240; i++) {
    const a = (i / 240) * Math.PI * 2;
    const [c, row] = project(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    const key = `${Math.floor(c)},${Math.floor(row)}`;
    if (done.has(key)) continue;
    done.add(key);
    const dc = 3 * (-Math.sin(a) - Math.cos(a)) * CELL.w, dr = (-Math.sin(a) + Math.cos(a)) * CELL.h;
    const t = (((Math.atan2(dr, dc) * 180) / Math.PI) % 180 + 180) % 180;
    put(g, c, row, t < 18 || t > 162 ? (Math.sin(a) + Math.cos(a) > 0 ? '_' : '‾') : t < 68 ? '\\' : t < 112 ? '|' : '/', color);
  }
}

export const rowText = (g: Grid, row: number) => g.cells.slice(row * g.w, (row + 1) * g.w).map((c) => c.ch || ' ').join('');
