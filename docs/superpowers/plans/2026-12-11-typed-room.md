# Typed Room (demo) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to run this plan inline, one task at a time. Steps use checkbox (`- [ ]`) syntax. John approves every red test before it's implemented, and every gate. Don't use subagent-driven mode: the per-test approval loop is John's.

**Goal:** "Peek at John's room" shows the approved typed room, built from the demo snapshot, with working covers, artist cards, inventory and a pause button.

**Architecture:** pure modules build a character grid (`grid` → `scene`), pick poses (`tempo`) and tint sprite pixels (`skeleton`). One renderer paints them on a 2D canvas. Covers, the Spotify logo, buttons and cards are DOM over the canvas.

**Tech Stack:** Vite, TypeScript, Vitest, Playwright, axe. Plain Canvas 2D. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-11-typed-room-design.md`. **Look reference:** `docs/mockups/2026-12-11-typed-room-creatures.html`.

**Not in this plan:** Spotify sign-in, live data, album ranking, ReccoBeats. They get their own plan. Until then "Connect Spotify" is disabled with "Coming soon".

## Global Constraints

- Covers: unaltered, square, 4 px corners (8 px at `min-width: 1024px`), nothing drawn over them, each inside a link to `https://open.spotify.com/`, with the Spotify logo shown.
- Names come from Spotify exactly as returned. Only the record label may truncate, with `…`.
- Motion follows tempo only (default 100 BPM). Never align it to beats or playback position.
- `prefers-reduced-motion` starts the room still and turns off the mouse push. A visible pause button.
- Sprites: CC BY-SA 3.0 / GPL 3 with visible credit.
- Colours: black, white and greys, except your skeleton, the creatures and the covers.
- No new runtime dependency. Never read or commit `.env`. No OpenRouter spend.
- Tests never call Spotify or ReccoBeats.

## File map

| File | Does |
|---|---|
| `src/room/grid.ts` | Character grid, lattice projection, lines, faces, boxes, ellipses |
| `src/room/title.ts` | The block-letter title as static text |
| `src/room/scene.ts` | Draws the room onto a grid |
| `src/room/tempo.ts` | BPM and animation poses |
| `src/room/skeleton.ts` | Layer compositing, tinting, sticker drawing for you and the creatures |
| `src/room/render.ts` | Paints grid and skeletons on the canvas |
| `src/ui/landing.ts` | The two doors |
| `src/ui/demo.ts` | Mounts the room: canvas, covers, buttons, loop |
| `src/ui/room.css` | Page, overlay, inventory and card styles |
| `src/assets/lpc/` | 3 sprite sheets and `CREDITS.md` |
| `src/assets/weirdos/` | Creature sprites (already added) |

---

### Task 1: The grid

**Files:** Create `src/room/grid.ts`, `tests/unit/grid.test.ts`

**Produces:**

```ts
export const CELL: { w: 8; h: 14 };
export type Cell = { ch: string; color: string };
export type Grid = { w: number; h: number; cells: Cell[] };
export type Pt = [number, number, number?];
export type FaceStyle = { tex?: string; ink?: string; gap?: [number, number]; edge?: string | null };
export function createGrid(w?: number, h?: number): Grid;                    // 140 × 70
export function project(x: number, y: number, z?: number): [number, number]; // [column, row]
export function put(g: Grid, col: number, row: number, ch: string, color: string): void;
export function text(g: Grid, col: number, row: number, str: string, color?: string, solid?: boolean): void;
export function line(g: Grid, a: [number, number], b: [number, number], color: string): void;
export function face(g: Grid, pts: Pt[], style?: FaceStyle): void;
export function box(g: Grid, x: number, y: number, z: number, dx: number, dy: number, dz: number, tex?: { top?: string; left?: string }): void;
export function ellipse(g: Grid, cx: number, cy: number, r: number, color: string): void;
export function rowText(g: Grid, row: number): string;
```

- [ ] **Step 1: Stubs.** Export every name above with an empty body (except `createGrid`, which returns blank cells so tests fail on assertions).
- [ ] **Step 2: Failing tests** `tests/unit/grid.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { createGrid, project, put, text, line, face, rowText } from '../../src/room/grid';

const ch = (g: ReturnType<typeof createGrid>, c: number, r: number) => g.cells[r * g.w + c].ch;

describe('project', () => {
  it('puts the back corner at column 70, row 28, and steps 3 columns per row', () => {
    expect(project(0, 0)).toEqual([70, 28]);
    expect(project(2, 0)).toEqual([76, 30]);
    expect(project(0, 2)).toEqual([64, 30]);
    expect(project(0, 0, 5)).toEqual([70, 23]);
  });
});

describe('put and text', () => {
  it('ignores cells off the grid instead of wrapping them', () => {
    const g = createGrid();
    put(g, 0, 0, 'Y', '#fff');
    put(g, -1, 1, 'X', '#fff');
    put(g, g.w, 0, 'X', '#fff');
    expect(ch(g, 0, 0)).toBe('Y');
    expect(g.cells.some((c) => c.ch === 'X')).toBe(false);
  });
  it('lets what is underneath show through spaces unless solid', () => {
    const g = createGrid();
    text(g, 0, 0, 'abc');
    text(g, 0, 0, 'z z');
    expect(rowText(g, 0).slice(0, 3)).toBe('zbz');
    text(g, 0, 0, '   ', '#fff', true);
    expect(rowText(g, 0).slice(0, 3)).toBe('   ');
  });
});

describe('line', () => {
  it('repeats ‾-_ going down to the right', () => {
    const g = createGrid();
    line(g, project(0, 0), project(2, 0), '#fff');
    expect([ch(g, 70, 28), ch(g, 71, 28), ch(g, 72, 28), ch(g, 73, 29)]).toEqual(['‾', '-', '_', '‾']);
  });
  it('repeats _-‾ going up to the right', () => {
    const g = createGrid();
    line(g, project(0, 0), project(0, 2), '#fff');
    expect([ch(g, 64, 29), ch(g, 65, 29), ch(g, 66, 29), ch(g, 67, 28)]).toEqual(['_', '-', '‾', '_']);
  });
  it('uses | for verticals', () => {
    const g = createGrid();
    line(g, project(0, 0, 2), project(0, 0), '#fff');
    expect([ch(g, 70, 26), ch(g, 70, 27)]).toEqual(['|', '|']);
  });
});

describe('face', () => {
  it('hides what is behind it', () => {
    const g = createGrid();
    put(g, 70, 32, 'X', '#fff');
    expect(ch(g, 70, 32)).toBe('X');
    face(g, [[0, 0], [4, 0], [4, 4], [0, 4]], { edge: null });
    expect(ch(g, 70, 32)).toBe(' ');
  });
});
```

- [ ] **Step 3: Run** `npx vitest run tests/unit/grid.test.ts`. Expected: FAIL. **Stop for John's OK.**
- [ ] **Step 4: Implement** `src/room/grid.ts`

```ts
export const CELL = { w: 8, h: 14 } as const;
export type Cell = { ch: string; color: string };
export type Grid = { w: number; h: number; cells: Cell[] };
export type Pt = [number, number, number?];
export type FaceStyle = { tex?: string; ink?: string; gap?: [number, number]; edge?: string | null };

export const createGrid = (w = 140, h = 70): Grid => ({ w, h, cells: Array.from({ length: w * h }, () => ({ ch: ' ', color: '#fff' })) });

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

export const rowText = (g: Grid, row: number) => g.cells.slice(row * g.w, (row + 1) * g.w).map((c) => c.ch).join('');
```

- [ ] **Step 5: Run green**, then `git add src/room/grid.ts tests/unit/grid.test.ts && git commit -m "feat: character grid for the typed room"`.

### Task 2: The scene

**Files:** Create `src/room/title.ts`, `src/room/scene.ts`, `tests/unit/scene.test.ts`

**Consumes:** everything from `grid.ts`.

**Produces:**

```ts
export type SceneInput = { names: string[]; fans: string[]; track: string | null; covers: number; step: number };
export const FAN_SPOTS: [number, number][];            // lattice x, y
export function coverAt(i: 0 | 1 | 2): [number, number]; // top-left cell of a 13 × 7 cover
export function buildScene(input: SceneInput): Grid;
```

- [ ] **Step 1: Title.** Generate `src/room/title.ts` once:

```powershell
python -c "import pyfiglet,json; open('src/room/title.ts','w',encoding='utf-8').write('// pyfiglet ansi_shadow, generated once\nexport const TITLE = '+json.dumps(pyfiglet.figlet_format('CHILL SESSION',font='ansi_shadow',width=200).rstrip().split('\n'),ensure_ascii=False,indent=2)+';\n')"
```

- [ ] **Step 2: Stubs** in `scene.ts`: `FAN_SPOTS = []`, `coverAt` returns `[0, 0]`, `buildScene` returns `createGrid()`.
- [ ] **Step 3: Failing tests** `tests/unit/scene.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { buildScene, coverAt } from '../../src/room/scene';
import { rowText } from '../../src/room/grid';

const base = { names: ['Kendrick Lamar', 'Frank Ocean'], fans: ['Kendrick Lamar', 'Frank Ocean'], track: 'Nights', covers: 3, step: 0 };
const all = (g: ReturnType<typeof buildScene>) => Array.from({ length: g.h }, (_, r) => rowText(g, r)).join('\n');

describe('buildScene', () => {
  it('writes each fan name tag exactly as given', () => {
    const g = buildScene({ ...base, fans: ['$uicideboy$', 'beabadoobee'] });
    expect(all(g)).toContain('│ $uicideboy$ │');
    expect(all(g)).toContain('│ beabadoobee │');
  });
  it('draws one tag for one artist and none for zero', () => {
    expect(all(buildScene({ ...base, fans: ['Solo'] })).match(/┌/g)).toHaveLength(1);
    expect(all(buildScene({ ...base, fans: [] }))).not.toContain('┌');
  });
  it('has room for four fan tags without any overwriting another', () => {
    const fans = ['Kendrick Lamar', 'Frank Ocean', 'Hev Abi', 'Shanti Dope'];
    const g = all(buildScene({ ...base, fans }));
    for (const name of fans) expect(g).toContain(`│ ${name} │`);
  });
  it('frames only the covers that exist', () => {
    expect(all(buildScene(base)).match(/╔═{13}╗/g)).toHaveLength(3);
    expect(all(buildScene({ ...base, covers: 0 }))).not.toMatch(/╔═{13}╗/);
  });
  it('hangs the three covers at their spots on the right wall', () => {
    const spots = ([0, 1, 2] as const).map(coverAt);
    expect(spots).toEqual([[73, 15], [90, 21], [106, 26]]);
  });
  it('labels the record with the track, truncated with an ellipsis', () => {
    expect(all(buildScene(base))).toContain('Nights');
    expect(all(buildScene({ ...base, track: "Sing About Me, I'm Dying Of Thirst" }))).toContain("Sing About Me, I'm Dy…");
    expect(all(buildScene({ ...base, track: null }))).toContain('nothing playing');
  });
  it('is identical for the same step and different on the next', () => {
    expect(all(buildScene(base))).toBe(all(buildScene(base)));
    expect(all(buildScene({ ...base, step: 4 }))).not.toBe(all(buildScene(base)));
  });
});
```

- [ ] **Step 4: Run red. Stop for John's OK.**
- [ ] **Step 5: Implement** `src/room/scene.ts`

```ts
import { createGrid, project, put, text, line, face, box, ellipse, type Grid } from './grid';
import { TITLE } from './title';

export type SceneInput = { names: string[]; fans: string[]; track: string | null; covers: number; step: number };
export const FAN_SPOTS: [number, number][] = [[10, 19], [16, 19], [20, 14], [20, 8]];
const COVER_X = [3, 8.5, 14];

export function coverAt(i: 0 | 1 | 2): [number, number] {
  const [c, r] = project(COVER_X[i], 0, 13);
  return [Math.round(c) - 6, Math.round(r) - 3];
}

export function buildScene({ names, fans, track, covers, step }: SceneInput): Grid {
  const g = createGrid();
  const beat = step >> 2;

  if (names.length) {
    const row = (names.join('  ♪  ') + '  ♫  ').repeat(20);
    for (let r = 11; r < g.h; r += 3) text(g, 0, r, row.slice((r * 7) % 30, ((r * 7) % 30) + g.w), '#3a3a3a');
  }
  TITLE.forEach((t, i) => text(g, (g.w - t.length) >> 1, i + 1, t));

  // walls and floor
  face(g, [[0, 0], [0, 20], [0, 20, 18], [0, 0, 18]], { tex: '.', gap: [6, 2], ink: '#555', edge: '#5a5a5a' });
  face(g, [[0, 0], [20, 0], [20, 0, 18], [0, 0, 18]], { tex: '.', gap: [6, 2], ink: '#666', edge: '#5a5a5a' });
  face(g, [[0, 0], [20, 0], [20, 20], [0, 20]], { edge: '#5a5a5a' });
  for (let y = 2; y < 20; y += 2) line(g, project(0, y), project(20, y), '#3d3d3d');

  // window with a moon
  face(g, [[0, 4, 5], [0, 13, 5], [0, 13, 14], [0, 4, 14]], { tex: '   .      *     +  ', ink: '#bbb' });
  line(g, project(0, 8, 5), project(0, 8, 14), '#fff');
  line(g, project(0, 4, 10), project(0, 13, 10), '#fff');
  const [mc, mr] = project(0, 6, 12);
  ['.-.', '(   )', "'-'"].forEach((t, i) => text(g, mc - (t.length >> 1), mr + i - 1, t, '#fff', true));

  // fairy lights
  for (const side of [0, 1]) for (let i = 1; i < 20; i++) {
    const [c, r] = side ? project(i, 0, 17) : project(0, i, 17);
    const on = (i + beat) % 2 === 1;
    put(g, c, r, on ? 'O' : '·', on ? '#fff' : '#888');
  }

  // television on its cabinet
  box(g, 11, 0, 0, 8, 3, 3);
  for (const x of [12, 15]) { const [c, r] = project(x, 3, 2); text(g, c, r, '[__o__]'); }
  box(g, 12, 0, 3, 6, 2, 6);
  face(g, [[13, 2, 4], [16, 2, 4], [16, 2, 8], [13, 2, 8]], { tex: step % 2 ? '~≈ -' : '≈ ~- ', ink: '#fff' });
  const [kc, kr] = project(17, 2, 7);
  text(g, kc, kr, '(o)'); text(g, kc, kr + 2, '(o)');
  const [ac, ar] = project(14, 1, 9);
  ['\\   /', ' \\ / '].forEach((t, i) => text(g, ac - 2, ar + i - 2, t));

  // couch: base, back, far arm, two cushions, near arm
  box(g, 0, 3, 0, 4, 14, 2);
  box(g, 0, 3, 2, 1, 14, 4);
  box(g, 1, 3, 2, 3, 1, 2);
  box(g, 1, 4, 2, 3, 6, 1, { top: '~' });
  box(g, 1, 10, 2, 3, 6, 1, { top: '~' });
  box(g, 1, 16, 2, 3, 1, 2);

  // the now playing record is the rug
  [6.2, 5.5, 4.6, 3.7].forEach((r, i) => ellipse(g, 12, 10, r, i ? '#777' : '#fff'));
  for (const offset of [0, Math.PI]) {
    const a = (step * Math.PI) / 8 + offset;
    for (let r = 2.9; r < 6; r += 0.5) { const [c, row] = project(12 + Math.cos(a) * r, 10 + Math.sin(a) * r); put(g, c, row, '#', '#aaa'); }
  }
  ellipse(g, 12, 10, 2.6, '#fff');
  const [lc, lr] = project(12, 10);
  const label = track === null ? 'nothing playing' : track.length > 22 ? track.slice(0, 21) + '…' : track;
  for (let j = -2; j < 2; j++) text(g, lc - 11, lr + j, ' '.repeat(22), '#000', true);
  text(g, lc - 7, lr - 1, '♪ now playing');
  text(g, lc - (label.length >> 1), lr + 1, label);

  // boombox
  box(g, 2, 18, 0, 5, 2, 3, { left: ' ' });
  const [bc, br] = project(2, 20, 2);
  const thump = step % 4 < 2;
  text(g, bc + 1, br, '((@))', thump ? '#fff' : '#999', true);
  text(g, bc + 9, br + 2, '((@))', thump ? '#999' : '#fff', true);
  text(g, bc + 6, br + 1, '[oo]', '#fff', true);

  // typed cover frames; the covers themselves are real images on top
  for (let i = 0; i < Math.min(covers, 3); i++) {
    const [c, r] = coverAt(i as 0 | 1 | 2);
    text(g, c - 1, r - 1, '╔' + '═'.repeat(13) + '╗', '#fff', true);
    for (let j = 0; j < 7; j++) { text(g, c - 1, r + j, '║' + ' '.repeat(13) + '║', '#fff', true); put(g, c + 14, r + j, '▓', '#666'); }
    text(g, c - 1, r + 7, '╚' + '═'.repeat(13) + '╝', '#fff', true);
    text(g, c, r + 8, '▓'.repeat(15), '#666');
  }

  // name tags last, so nothing covers them
  fans.slice(0, FAN_SPOTS.length).forEach((name, n) => {
    const [c, r] = project(...FAN_SPOTS[n]);
    const w = [...name].length + 4, left = c - (w >> 1);
    text(g, left, r + 1, '┌' + '─'.repeat(w - 2) + '┐', '#fff', true);
    text(g, left, r + 2, '│ ' + name + ' │', '#fff', true);
    text(g, left, r + 3, '└' + '─'.repeat(w - 2) + '┘', '#fff', true);
  });
  return g;
}
```

- [ ] **Step 6: Run green**, then commit `feat: typed room scene`.

### Task 3: Tempo and poses

**Files:** Create `src/room/tempo.ts`, `tests/unit/tempo.test.ts`

**Produces:**

```ts
export function bpmFor(np: NowPlaying | null): number;      // 0 means rest
export function stepMs(bpm: number): number;                // 4 steps per beat
export function pose(step: number | null, actor: number): { frame: number; hop: boolean }; // 0 is you, 1-4 the fans
```

- [ ] **Step 1: Stubs** returning `0`, `0`, `{ frame: -1, hop: false }`.
- [ ] **Step 2: Failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { bpmFor, stepMs, pose } from '../../src/room/tempo';
import type { NowPlaying } from '../../src/data/types';

const np = (over: Partial<NowPlaying> = {}): NowPlaying => ({ trackName: 'T', artistNames: ['A'], album: { name: 'B', imageUrl: 'i', spotifyUrl: 's' }, isPlaying: true, ...over });

describe('bpmFor', () => {
  it('rests when paused or nothing is playing', () => {
    expect(bpmFor(null)).toBe(0);
    expect(bpmFor(np({ isPlaying: false, tempo: 140 }))).toBe(0);
  });
  it('uses the tempo, or 100 when it is missing or not a positive number', () => {
    expect(bpmFor(np({ tempo: 140 }))).toBe(140);
    expect(bpmFor(np())).toBe(100);
    expect(bpmFor(np({ tempo: 0 }))).toBe(100);
    expect(bpmFor(np({ tempo: NaN }))).toBe(100);
  });
});

describe('stepMs', () => {
  it('gives 4 steps per beat', () => {
    expect(stepMs(100)).toBe(150);
    expect(stepMs(60)).toBe(250);
  });
});

describe('pose', () => {
  it('stands still when resting', () => {
    for (const actor of [0, 1, 2, 3, 4]) expect(pose(null, actor)).toEqual({ frame: 0, hop: false });
  });
  it('dances your skeleton through the 7 frames while creatures keep their one', () => {
    for (let s = 0; s < 32; s++) {
      expect(pose(s, 0).frame).toBeGreaterThanOrEqual(0);
      expect(pose(s, 0).frame).toBeLessThan(7);
      for (const a of [1, 2, 3, 4]) expect(pose(s, a).frame).toBe(0);
    }
    expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((s) => pose(s, 0).frame)).size).toBe(7);
  });
  it('hops you on every beat and the fans in alternating pairs', () => {
    const hops = (a: number) => [0, 4, 8].map((s) => pose(s, a).hop);
    expect(hops(0)).toEqual([true, true, true]);
    for (const a of [1, 3]) expect(hops(a)).toEqual([true, false, true]);
    for (const a of [2, 4]) expect(hops(a)).toEqual([false, true, false]);
    expect(pose(1, 0).hop).toBe(false);
  });
});
```

- [ ] **Step 3: Run red. Stop for John's OK.**
- [ ] **Step 4: Implement**

```ts
import type { NowPlaying } from '../data/types';

const FRAMES = [0, 1, 2, 3, 4, 5, 6, 5];

export const bpmFor = (np: NowPlaying | null) => (!np?.isPlaying ? 0 : np.tempo && np.tempo > 0 ? np.tempo : 100);
export const stepMs = (bpm: number) => 60000 / bpm / 4;

export function pose(step: number | null, actor: number) {
  if (step === null) return { frame: 0, hop: false };
  return { frame: actor === 0 ? FRAMES[step % 8] : 0, hop: step % 4 === 0 && (actor === 0 || (step >> 2) % 2 === (actor - 1) % 2) };
}
```

- [ ] **Step 5: Run green**, commit `feat: tempo and poses`.

### Task 4: Your skeleton and the creatures

**Files:** Create `src/assets/lpc/` (3 PNGs, `CREDITS.md`), `src/room/skeleton.ts`, `tests/unit/skeleton.test.ts`

**Produces:**

```ts
export type RGB = [number, number, number];
export type Look = { tint: RGB; layers: string[] };
export const YOU: Look;
export const CREATURES: readonly ['ghost', 'cat', 'frog', 'raptor'];
export function composite(layers: ArrayLike<number>[], tint: RGB): Map<number, RGB>; // key = pixel index
export function loadSheets(): Promise<Map<string, HTMLImageElement>>; // your layers and the creatures, by file name
export function drawSkeleton(ctx: CanvasRenderingContext2D, sheets: Map<string, HTMLImageElement>, look: Look, frame: number, x: number, y: number): void; // x,y = feet
export function drawCreature(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number): void; // x,y = feet
```

- [x] **Step 1: Licence.** Done December 11: the page lists CC BY-SA 3.0, GPL 3.0 and OGA-BY 3.0.
- [ ] **Step 2: Copy the sheets** from `C:\Users\johns\Downloads\lpc_entry.zip` (`lpc_entry/png/spellcast/`) into `src/assets/lpc/`: `BODY_skeleton`, `HEAD_plate_armor_helmet`, `TORSO_plate_armor_arms_shoulders`. Add `CREDITS.md`:

```md
Sprites from the Liberated Pixel Cup, by Johannes Sjölund (wulax) and contributors.
Licence: CC BY-SA 3.0 / GPL 3. The game recolours the skeleton; recoloured sprites are shared under the same licence.
Source: https://opengameart.org/node/11165
```

- [ ] **Step 3: Stubs**, then **failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { composite } from '../../src/room/skeleton';

const px = (...p: [number, number, number, number][]) => p.flat();

describe('composite', () => {
  it('tints the body only, by its own brightness', () => {
    const out = composite([px([255, 255, 255, 255]), px([0, 0, 0, 0])], [100, 200, 50]);
    expect(out.get(0)).toEqual([120, 240, 60]);
  });
  it('lets clothing replace the body in its own colours', () => {
    expect(composite([px([255, 255, 255, 255]), px([10, 90, 200, 255])], [100, 200, 50]).get(0)).toEqual([10, 90, 200]);
  });
  it('keeps dark pixels as an outline colour', () => {
    expect(composite([px([0, 0, 0, 255])], [100, 200, 50]).get(0)).toEqual([18, 0, 26]);
  });
  it('skips transparent pixels', () => {
    expect(composite([px([255, 255, 255, 0], [255, 255, 255, 110])], [1, 2, 3]).size).toBe(0);
  });
});
```

- [ ] **Step 4: Run red. Stop for John's OK.**
- [ ] **Step 5: Implement** `src/room/skeleton.ts`

```ts
export type RGB = [number, number, number];
export type Look = { tint: RGB; layers: string[] };

// Layer order is body, torso, head.
export const YOU: Look = { tint: [190, 90, 255], layers: ['BODY_skeleton', 'TORSO_plate_armor_arms_shoulders', 'HEAD_plate_armor_helmet'] };
export const CREATURES = ['ghost', 'cat', 'frog', 'raptor'] as const;

export function composite(layers: ArrayLike<number>[], tint: RGB): Map<number, RGB> {
  const out = new Map<number, RGB>();
  layers.forEach((p, layer) => {
    for (let k = 0; k * 4 < p.length; k++) {
      if (p[k * 4 + 3] <= 110) continue;
      const l = (p[k * 4] * 0.3 + p[k * 4 + 1] * 0.59 + p[k * 4 + 2] * 0.11) / 255;
      const colour: RGB = layer ? [p[k * 4], p[k * 4 + 1], p[k * 4 + 2]] : (tint.map((v) => Math.round(Math.min(255, v * (0.35 + l * 0.85)))) as RGB);
      out.set(k, l < 0.2 ? [18, 0, 26] : colour);
    }
  });
  return out;
}

const urls = import.meta.glob(['../assets/lpc/*.png', '../assets/weirdos/{ghost,cat,frog,raptor}.png'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export async function loadSheets() {
  const sheets = new Map<string, HTMLImageElement>();
  await Promise.all(Object.entries(urls).map(async ([path, url]) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    sheets.set(path.split('/').pop()!.replace('.png', ''), img);
  }));
  return sheets;
}

const cache = new Map<string, Map<number, RGB>>();
const scratch = () => Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d', { willReadFrequently: true })!;

function pixels(sheets: Map<string, HTMLImageElement>, look: Look, frame: number) {
  const key = `${look.tint}|${look.layers}|${frame}`;
  let found = cache.get(key);
  if (!found) {
    const t = scratch();
    found = composite(look.layers.map((n) => {
      t.clearRect(0, 0, 64, 64);
      t.drawImage(sheets.get(n)!, frame * 64, 128, 64, 64, 0, 0, 64, 64); // row 2 faces the viewer
      return t.getImageData(0, 0, 64, 64).data;
    }), look.tint);
    cache.set(key, found);
  }
  return found;
}

// Thick white-then-black border, so the sprites stand out from the typed room.
function sticker(ctx: CanvasRenderingContext2D, px: Map<number, RGB>, width: number, S: number, x0: number, y0: number) {
  const at = (k: number) => [x0 + (k % width) * S, y0 + Math.floor(k / width) * S];
  for (const [r, border] of [[2, '#000'], [1, '#fff']] as const) {
    ctx.fillStyle = border;
    for (const k of px.keys()) { const [a, b] = at(k); ctx.fillRect(a - r * S, b - r * S, S * (2 * r + 1), S * (2 * r + 1)); }
  }
  for (const [k, colour] of px) { const [a, b] = at(k); ctx.fillStyle = `rgb(${colour})`; ctx.fillRect(a, b, S, S); }
}

export function drawSkeleton(ctx: CanvasRenderingContext2D, sheets: Map<string, HTMLImageElement>, look: Look, frame: number, x: number, y: number) {
  const S = 3, px = pixels(sheets, look, frame);
  const x0 = Math.round(x - 32 * S), y0 = Math.round(y - 62 * S);
  sticker(ctx, px, 64, S, x0, y0);
  ctx.font = 'bold 5px Consolas, "Cascadia Mono", monospace';
  for (const [k, colour] of px) { // texture glyphs on the skeleton only
    const l = (colour[0] * 0.3 + colour[1] * 0.59 + colour[2] * 0.11) / 255;
    if (l > 0.15) { ctx.fillStyle = l > 0.6 ? '#0006' : '#fff6'; ctx.fillText(l > 0.75 ? '@' : l > 0.45 ? '#' : '%', x0 + (k % 64) * S, y0 + (k >> 6) * S); }
  }
}

export function drawCreature(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number) {
  const t = scratch();
  t.drawImage(img, 0, 0);
  const data = t.getImageData(0, 0, 32, 32).data, px = new Map<number, RGB>();
  let low = 0;
  for (let k = 0; k < 1024; k++) {
    if (data[k * 4 + 3] <= 110) continue;
    px.set(k, [data[k * 4], data[k * 4 + 1], data[k * 4 + 2]]);
    low = Math.max(low, (k >> 5) + 1);
  }
  sticker(ctx, px, 32, 3, Math.round(x - 48), Math.round(y - low * 3));
}
```

- [ ] **Step 6: Run green**, commit `feat: your skeleton and the creatures`.

### Task 5: Landing, renderer and the demo room

**Files:** Create `src/room/render.ts`, `src/ui/landing.ts`, `src/ui/demo.ts`, `src/ui/room.css`, `tests/e2e/helpers.ts`, `tests/e2e/demo.spec.ts`. Modify `src/main.ts`.

**Consumes:** `buildScene`, `coverAt`, `FAN_SPOTS`, `project`, `CELL`, `pose`, `bpmFor`, `stepMs`, `YOU`, `CREATURES`, `loadSheets`, `drawSkeleton`, `drawCreature`.

**Produces:**

```ts
// render.ts
export type Pointer = { x: number; y: number } | null;
export function paint(ctx: CanvasRenderingContext2D, grid: Grid, sheets: Map<string, HTMLImageElement>, fans: number, step: number | null, pointer: Pointer): void;
// demo.ts
export function mountDemo(el: HTMLElement, model: RoomModel): Promise<void>;
```

- [ ] **Step 1: Helper and failing test**

```ts
// tests/e2e/helpers.ts
import type { Page } from '@playwright/test';
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Covers come from a fixture and every Spotify or ReccoBeats call is aborted. */
export async function stubNetwork(page: Page) {
  await page.route('https://i.scdn.co/**', (r) => r.fulfill({ body: PNG_1PX, contentType: 'image/png' }));
  for (const host of ['api.spotify.com', 'accounts.spotify.com', 'api.reccobeats.com']) await page.route(`https://${host}/**`, (r) => r.abort());
}
```

```ts
// tests/e2e/demo.spec.ts
import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };
import { stubNetwork } from './helpers';

test('the demo room opens from the landing page with 3 linked covers and no Spotify API calls', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', (r) => { if (/api\.spotify\.com|accounts\.spotify\.com/.test(r.url())) apiCalls.push(r.url()); });
  await stubNetwork(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Connect Spotify/ })).toBeDisabled();
  await page.getByRole('link', { name: "Peek at John's room" }).click();
  await expect(page).toHaveURL(/\?room=demo$/);
  await expect(page.locator('canvas')).toBeVisible();
  const links = page.locator('a.cover');
  await expect(links).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(links.nth(i)).toHaveAttribute('href', snapshot.albums[i].spotifyUrl);
  await expect(page.getByText(/Liberated Pixel Cup/)).toBeVisible();
  expect(apiCalls).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx playwright test tests/e2e/demo.spec.ts`. Expected: FAIL (no landing). **Stop for John's OK.**
- [ ] **Step 3: Implement**

```ts
// src/room/render.ts
import { CELL, project, type Grid } from './grid';
import { FAN_SPOTS } from './scene';
import { pose } from './tempo';
import { YOU, CREATURES, drawSkeleton, drawCreature } from './skeleton';

export type Pointer = { x: number; y: number } | null;
const SOFA: [number, number, number] = [3, 9, 3];

export function paint(ctx: CanvasRenderingContext2D, grid: Grid, sheets: Map<string, HTMLImageElement>, fans: number, step: number | null, pointer: Pointer) {
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.font = 'bold 14px Consolas, "Cascadia Mono", monospace';
  grid.cells.forEach(({ ch, color }, n) => {
    if (ch === ' ') return;
    let x = (n % grid.w) * CELL.w, y = Math.floor(n / grid.w) * CELL.h;
    if (pointer) {
      const dx = x - pointer.x, dy = y - pointer.y, d = Math.hypot(dx, dy);
      if (d && d < 60) { x += (dx / d) * ((60 - d) / 4); y += (dy / d) * ((60 - d) / 4); }
    }
    ctx.fillStyle = color;
    ctx.fillText(ch, x, y);
    if (color === '#fff') ctx.fillText(ch, x + 0.8, y);
  });
  const at = (x: number, y: number, z = 0) => { const [c, r] = project(x, y, z); return [c * CELL.w, r * CELL.h + 8] as const; };
  const you = pose(step, 0), [x, y] = at(...SOFA);
  drawSkeleton(ctx, sheets, YOU, you.frame, x, y - (you.hop ? 6 : 0));
  FAN_SPOTS.slice(0, fans).forEach((spot, n) => {
    const [fx, fy] = at(...spot);
    drawCreature(ctx, sheets.get(CREATURES[n])!, fx, fy - (pose(step, n + 1).hop ? 12 : 0));
  });
}
```

```ts
// src/ui/landing.ts
export function mountLanding(el: HTMLElement) {
  el.innerHTML = `<div class="landing"><h1>Chill Session</h1>
    <a href="?room=demo">Peek at John's room</a>
    <button type="button" disabled>Connect Spotify (coming soon)</button></div>`;
}
```

```ts
// src/ui/demo.ts
import type { RoomModel } from '../data/types';
import { CELL } from '../room/grid';
import { buildScene, coverAt } from '../room/scene';
import { loadSheets, CREATURES } from '../room/skeleton';
import { bpmFor, stepMs } from '../room/tempo';
import { paint } from '../room/render';

export async function mountDemo(el: HTMLElement, model: RoomModel) {
  const fans = model.artists.slice(0, 4).map((a) => a.name);
  const albums = model.albums.slice(0, 3);
  el.innerHTML = `<h1 class="sr-only">${model.owner.isDemo ? "John's room" : 'Your room'}</h1>
    <div class="fit"><div class="stage"><canvas width="1120" height="980" role="img"></canvas></div></div>
    <p class="credit">Skeleton and clothing sprites from the Liberated Pixel Cup by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured. Creatures: little weirdos by pebonius, CC0.</p>`;
  const canvas = el.querySelector('canvas')!;
  const stage = el.querySelector<HTMLElement>('.stage')!;
  canvas.setAttribute('aria-label', `A room drawn in text. You are a dancing skeleton, joined by ${fans.map((f, i) => `a ${CREATURES[i]} (${f} fan)`).join(', ')}.`);

  albums.forEach((album, i) => {
    const [c, r] = coverAt(i as 0 | 1 | 2);
    const link = Object.assign(document.createElement('a'), { className: 'cover', href: album.spotifyUrl });
    link.style.left = `${c * CELL.w}px`;
    link.style.top = `${r * CELL.h}px`;
    link.append(Object.assign(document.createElement('img'), { src: album.imageUrl, alt: `${album.name}, open in Spotify` }));
    stage.append(link);
  });

  const sheets = await loadSheets();
  const ctx = canvas.getContext('2d')!;
  const bpm = bpmFor(model.nowPlaying);
  let step = 0;
  const draw = () => paint(ctx, buildScene({ names: model.artists.map((a) => a.name), fans, track: model.nowPlaying?.trackName ?? null, covers: albums.length, step }), sheets, fans.length, bpm ? step : null, null);
  draw();
  if (bpm) setInterval(() => { step++; draw(); }, stepMs(bpm));
}
```

```css
/* src/ui/room.css */
body { margin: 0; background: #000; color: #fff; font: 15px/1.5 Consolas, "Cascadia Mono", monospace; }
.landing, .fit, .credit, .logo { margin: 0 auto; text-align: center; }
.landing { padding: 4rem 1rem; display: grid; gap: 1rem; justify-items: center; }
.landing a, button { font: inherit; padding: 0.5rem 1rem; color: #fff; background: #000; border: 2px solid #fff; cursor: pointer; text-decoration: none; }
button:disabled { color: #aaa; border-color: #666; cursor: default; }
:focus-visible { outline: 3px dashed #fff; outline-offset: 3px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.stage { position: relative; width: 1120px; height: 980px; transform-origin: top left; }
.cover { position: absolute; width: 104px; height: 98px; display: grid; place-items: center; }
.cover img { width: 98px; height: 98px; border-radius: 4px; }
@media (min-width: 1024px) { .cover img { border-radius: 8px; } }
.credit { max-width: 70ch; padding: 1rem; color: #999; }
```

```ts
// src/main.ts
import './ui/room.css';
import snapshot from './demo/snapshot.json';
import type { RoomModel } from './data/types';
import { mountLanding } from './ui/landing';
import { mountDemo } from './ui/demo';

const app = document.querySelector<HTMLElement>('#app')!;

if (import.meta.env.DEV && /\/(checks|callback)$/.test(location.pathname)) {
  import('./dev/checks').then((m) => m.runChecks(app));
} else if (new URLSearchParams(location.search).get('room') === 'demo') {
  mountDemo(app, snapshot as unknown as RoomModel);
} else {
  mountLanding(app);
}
```

- [ ] **Step 4: Run green** (`npm test && npm run e2e`), compare side by side with the mockup in the browser pane, commit `feat: landing and the typed demo room`.

### Task 6: Cover rules and the Spotify logo

**Files:** Create `tests/e2e/covers.spec.ts`, `src/assets/spotify/`. Modify `src/ui/demo.ts`, `src/ui/room.css`.

- [ ] **Step 1: Logo (John).** Download the official white full logo from https://developer.spotify.com/documentation/design (ask John first: file name and size) into `src/assets/spotify/logo-white.svg` (or `.png`, as supplied). Re-read the minimum size on that page; this plan assumes 70 px wide.
- [ ] **Step 2: Failing test**

```ts
import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

for (const [width, radius] of [[1280, '8px'], [800, '4px']] as const) {
  test(`covers are unaltered and attributed at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubNetwork(page);
    await page.goto('/?room=demo');
    const imgs = page.locator('a.cover img');
    await expect(imgs).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const img = imgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      const style = await img.evaluate((e) => {
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: s.borderTopLeftRadius, square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e };
      });
      expect(style).toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
    }
    const logo = page.getByRole('img', { name: 'Spotify', exact: true });
    await expect(logo).toBeVisible();
    expect((await logo.boundingBox())!.width).toBeGreaterThanOrEqual(70);
  });
}
```

- [ ] **Step 3: Run red** (no logo). **Stop for John's OK.**
- [ ] **Step 4: Implement.** In `demo.ts`, `import logoUrl from '../assets/spotify/logo-white.svg';` and add outside `.fit`, so it never shrinks with the room: `<p class="logo"><img src="${logoUrl}" alt="Spotify" width="100"></p>`. In `room.css`: `.logo { padding: 0.5rem 0; }`.
- [ ] **Step 5: Run green**, commit `feat: Spotify attribution for the covers`.

### Task 7: Fit to the screen

**Files:** Modify `src/ui/demo.ts`. Create `tests/e2e/fit.spec.ts`.

- [ ] **Step 1: Failing test**

```ts
import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

test('the room fits a phone screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('a.cover')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const box = (await page.locator('a.cover img').first().boundingBox())!;
  expect(Math.abs(box.width - box.height)).toBeLessThan(0.5);
});
```

- [ ] **Step 2: Run red. Stop for John's OK.**
- [ ] **Step 3: Implement** in `mountDemo`, after `stage` is found:

```ts
const fit = el.querySelector<HTMLElement>('.fit')!;
new ResizeObserver(() => {
  const s = Math.min(1, el.clientWidth / 1120);
  stage.style.transform = `scale(${s})`;
  Object.assign(fit.style, { width: `${1120 * s}px`, height: `${980 * s}px`, overflow: 'hidden' });
}).observe(el);
```

- [ ] **Step 4: Run green**, commit `feat: scale the room to the screen`.

### Task 8: Inventory and artist card

**Files:** Create `src/ui/inventory.ts`, `tests/e2e/inventory.spec.ts`. Modify `src/ui/demo.ts`, `src/ui/room.css`.

**Produces:** `export function mountInventory(el: HTMLElement, stage: HTMLElement, model: RoomModel): void;`

- [ ] **Step 1: Failing test**

```ts
import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };
import { stubNetwork } from './helpers';

test('the inventory lists all artists and albums, and a card opens and closes by keyboard', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  const list = page.getByRole('list', { name: 'Room inventory' });
  await expect(list.getByRole('button')).toHaveText(snapshot.artists.map((a) => a.name));
  await expect(list.getByRole('link')).toHaveText(snapshot.albums.map((a) => a.name));
  const first = list.getByRole('button').first();
  await first.focus();
  await page.keyboard.press('Enter');
  const card = page.getByRole('dialog');
  await expect(card.getByRole('heading')).toHaveText(snapshot.artists[0].name);
  await expect(card.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute('href', snapshot.artists[0].spotifyUrl);
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(first).toBeFocused();
});

test('clicking a fan in the room opens that artist', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await page.locator('.fan').nth(1).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText(snapshot.artists[1].name);
});
```

- [ ] **Step 2: Run red. Stop for John's OK.**
- [ ] **Step 3: Implement**

```ts
// src/ui/inventory.ts
import type { Artist, RoomModel } from '../data/types';
import { CELL, project } from '../room/grid';
import { FAN_SPOTS } from '../room/scene';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountInventory(el: HTMLElement, stage: HTMLElement, model: RoomModel) {
  const card = make('dialog', { className: 'card' });
  const open = (a: Artist) => {
    const form = make('form', { method: 'dialog' });
    form.append(make('button', { textContent: 'Close' }));
    const tracks = make('ul');
    tracks.append(...a.topTrackNames.map((t) => make('li', { textContent: t })));
    card.replaceChildren(make('h2', { textContent: a.name }), tracks, make('a', { href: a.spotifyUrl, textContent: 'Open in Spotify' }), form);
    card.showModal();
  };

  const list = make('ul', { className: 'inventory' });
  list.setAttribute('aria-label', 'Room inventory');
  for (const a of model.artists) {
    const button = make('button', { type: 'button', textContent: a.name });
    button.addEventListener('click', () => open(a));
    const li = make('li'); li.append(button); list.append(li);
  }
  for (const album of model.albums) {
    const li = make('li'); li.append(make('a', { href: album.spotifyUrl, textContent: album.name })); list.append(li);
  }

  // Mouse targets over the fans; keyboard and screen readers use the inventory.
  model.artists.slice(0, FAN_SPOTS.length).forEach((a, n) => {
    const [c, r] = project(...FAN_SPOTS[n]);
    const hit = make('button', { type: 'button', className: 'fan', tabIndex: -1 });
    hit.setAttribute('aria-hidden', 'true');
    hit.style.left = `${c * CELL.w - 50}px`;
    hit.style.top = `${r * CELL.h - 100}px`;
    hit.addEventListener('click', () => open(a));
    stage.append(hit);
  });

  el.append(list, card);
}
```

In `demo.ts`, call `mountInventory(el, stage, model)` after the covers. In `room.css`:

```css
.fan { position: absolute; width: 100px; height: 110px; padding: 0; background: transparent; border: 0; }
.inventory { max-width: 60ch; margin: 0 auto; padding: 1rem; list-style: none; display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; justify-content: center; }
.inventory a, .card a { color: #fff; }
.card { max-width: min(40ch, 90vw); color: #fff; background: #000; border: 2px solid #fff; }
```

- [ ] **Step 4: Run green**, commit `feat: room inventory and artist card`.

### Task 9: Pause, reduced motion and mouse push

**Files:** Create `tests/e2e/motion.spec.ts`. Modify `src/ui/demo.ts`.

- [ ] **Step 1: Failing test**

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubNetwork } from './helpers';

const frame = (page: Page) => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
const changes = async (page: Page) => { const a = await frame(page); await page.waitForTimeout(500); return a !== (await frame(page)); };

test('the room moves, and the button pauses it', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect.poll(() => changes(page)).toBe(true);
  await page.getByRole('button', { name: 'Pause motion' }).click();
  expect(await changes(page)).toBe(false);
  await page.getByRole('button', { name: 'Play motion' }).click();
  expect(await changes(page)).toBe(true);
});

test('reduced motion starts still, with no mouse push', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.getByRole('button', { name: 'Play motion' })).toBeVisible();
  expect(await changes(page)).toBe(false);
  const before = await frame(page);
  await page.locator('canvas').hover({ position: { x: 560, y: 60 } });
  expect(await frame(page)).toBe(before);
});
```

- [ ] **Step 2: Run red. Stop for John's OK.**
- [ ] **Step 3: Implement.** In `demo.ts`, replace the lines from `let step = 0;` to the end of `mountDemo`:

```ts
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let step = 0;
let playing = bpm > 0 && !reduced;
let pointer: Pointer = null;
let timer = 0;
const draw = () => paint(ctx, buildScene({ names: model.artists.map((a) => a.name), fans, track: model.nowPlaying?.trackName ?? null, covers: albums.length, step }), sheets, fans.length, playing ? step : null, pointer);
const button = Object.assign(document.createElement('button'), { type: 'button', className: 'motion' });
const run = () => {
  clearInterval(timer);
  if (playing) timer = window.setInterval(() => { step++; draw(); }, stepMs(bpm));
  button.textContent = playing ? 'Pause motion' : 'Play motion';
  draw();
};
button.addEventListener('click', () => { playing = !playing; run(); });
if (bpm) el.prepend(button);
if (!reduced) {
  canvas.addEventListener('mousemove', (e) => { pointer = { x: e.offsetX, y: e.offsetY }; draw(); });
  canvas.addEventListener('mouseleave', () => { pointer = null; draw(); });
}
run();
```

Add `type Pointer` to the `render` import, and `.motion { display: block; margin: 0.5rem auto; }` to `room.css`.

- [ ] **Step 4: Run green**, commit `feat: pause, reduced motion and mouse push`.

### Task 10: Accessibility, console and hosts

**Files:** Create `tests/e2e/a11y.spec.ts`, `tests/e2e/hosts.spec.ts`. Modify `tests/e2e/console.spec.ts`.

- [ ] **Step 1: Tests**

```ts
// tests/e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { stubNetwork } from './helpers';

const serious = async (page: import('@playwright/test').Page) => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);

for (const [name, url] of [['landing page', '/'], ['demo room', '/?room=demo']] as const) {
  test(`${name} has no serious or critical axe violations`, async ({ page }) => {
    await stubNetwork(page); await page.goto(url); await page.waitForLoadState('networkidle');
    expect(await serious(page)).toEqual([]);
  });
}

test('the open artist card has no serious or critical axe violations', async ({ page }) => {
  await stubNetwork(page); await page.goto('/?room=demo');
  await page.getByRole('list', { name: 'Room inventory' }).getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await serious(page)).toEqual([]);
});
```

```ts
// tests/e2e/hosts.spec.ts
import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

const ALLOWED = new Set(['127.0.0.1:4173', 'i.scdn.co']);

test('the landing page and demo room only contact allow-listed hosts', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) hosts.add(u.host); });
  await stubNetwork(page);
  await page.goto('/'); await page.waitForLoadState('networkidle');
  await page.goto('/?room=demo'); await page.waitForLoadState('networkidle');
  expect([...hosts].filter((h) => !ALLOWED.has(h))).toEqual([]);
});
```

Add to `console.spec.ts`:

```ts
import { stubNetwork } from './helpers';

test('the demo room logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('a.cover')).toHaveCount(3);
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});
```

- [ ] **Step 2: Show John the tests**, then run them. They check finished work, so they may pass at once; whatever fails is a real defect: fix the cause, not the test.
- [ ] **Step 3:** `npm test && npm run e2e && npm run check:repo && npm run build` all green. Commit `test: accessibility, console and hosts`.

### GATE: John approves the demo room

Show the built room beside the mockup, at desktop and phone width, and the full test output. Ask about the known weakness (couch, TV and boombox readability). Also check the phone width: the whole room scales, so covers get very small and their rounded corners shrink with them.
