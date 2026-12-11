import { createGrid, project, put, text, line, face, box, ellipse, type Grid } from './grid';
import { TITLE } from './title';

export type SceneInput = { names: string[]; fans: string[]; track: string | null; covers: number; step: number };
export const FAN_SPOTS: [number, number][] = [[10, 19], [16, 19], [20, 14], [20, 8], [7, 3]];
const COVER_X = [3, 8.5, 14];

export function coverAt(i: 0 | 1 | 2): [number, number] {
  const [c, r] = project(COVER_X[i], 0, 13);
  return [Math.round(c) - 6, Math.round(r) - 3];
}

/** One row of the name wallpaper, from any column, including negative ones left of the room. */
export function wallpaperRow(names: string[], r: number, from: number, count: number): string {
  const unit = names.join('  ♪  ') + '  ♫  ', L = unit.length, start = ((r * 7) % 30) + from;
  let s = '';
  for (let j = 0; j < count; j++) s += unit[(((start + j) % L) + L) % L];
  return s;
}

export function buildScene({ names, fans, track, covers, step }: SceneInput): Grid {
  const g = createGrid();
  const beat = step >> 2;

  if (names.length) {
    for (let r = 11; r < g.h; r += 3) text(g, 0, r, wallpaperRow(names, r, 0, g.w), '#3a3a3a');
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
