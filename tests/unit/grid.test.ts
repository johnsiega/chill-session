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
