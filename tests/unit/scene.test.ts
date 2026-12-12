import { describe, it, expect } from 'vitest';
import { buildScene, coverAt, wallpaperRow } from '../../src/room/scene';
import { rowText } from '../../src/room/grid';

const base = { fans: ['Kendrick Lamar', 'Frank Ocean'], track: 'Nights', covers: 3, step: 0 };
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
  it('leaves the cells outside the room empty, so the page behind shows through', () => {
    const g = buildScene(base);
    expect(g.cells[40 * g.w].ch).toBe('');
    expect(g.cells[40 * g.w + 70].ch).not.toBe('');
  });
  it('is identical for the same step and different on the next', () => {
    expect(all(buildScene(base))).toBe(all(buildScene(base)));
    expect(all(buildScene({ ...base, step: 4 }))).not.toBe(all(buildScene(base)));
  });
});

describe('wallpaperRow', () => {
  const names = ['Kendrick Lamar', 'Hev Abi'];
  it('repeats the names, shifted on each row', () => {
    const old = (names.join('  ♪  ') + '  ♫  ').repeat(20);
    expect(wallpaperRow(names, 14, 0, 140)).toBe(old.slice((14 * 7) % 30, ((14 * 7) % 30) + 140));
  });
  it('continues to the left of the room without a seam', () => {
    expect(wallpaperRow(names, 11, -5, 5) + wallpaperRow(names, 11, 0, 9)).toBe(wallpaperRow(names, 11, -5, 14));
  });
});
