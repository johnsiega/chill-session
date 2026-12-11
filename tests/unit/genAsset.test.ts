import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODELS, modelFor, buildPrompt, estimate, addRecord, approve } from '../../scripts/lib/assets.mjs';

const p = JSON.parse(readFileSync('bakeoff/prompts.json', 'utf8'));
const rowdy = JSON.parse(readFileSync('art/kits/rowdy/assets.json', 'utf8'));
const ref = (id: string) => p.tests.find((t: { id: string }) => t.id === id).reference;
const asset = (kind: string) => ({ id: 'x', kind, subject: 'SUBJECT: test subject.' });

describe('modelFor', () => {
  it('uses FLUX for characters and Seedream for props', () => {
    expect(modelFor('mascot')).toBe(MODELS.character);
    expect(modelFor('npc')).toBe(MODELS.character);
    expect(modelFor('prop')).toBe(MODELS.prop);
    expect(MODELS.character.id).toBe('black-forest-labs/flux-3-1-image');
    expect(MODELS.prop.id).toBe('bytedance-seed/seedream-5-5');
  });
  it('rejects an unknown kind', () => {
    expect(() => modelFor('boss')).toThrow(/kind/);
  });
});

describe('buildPrompt', () => {
  it('mascot: style, character lock, mascot reference use, anatomy, subject, kit, view, background, avoid, in that order', () => {
    const s = buildPrompt(p, asset('mascot'), 'rowdy');
    const order = [p.style, p.characterLock, ref('mascot'), p.anatomy, 'SUBJECT: test subject.', p.kits.rowdy, p.view, p.background, p.avoid].map((b) => s.indexOf(b));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('npc: no character lock, npc reference use, anatomy', () => {
    const s = buildPrompt(p, asset('npc'), 'rowdy');
    expect(s).not.toContain(p.characterLock);
    expect(s).toContain(ref('npc'));
    expect(s).toContain(p.anatomy);
  });
  it('prop: no character lock, no reference use, no anatomy', () => {
    const s = buildPrompt(p, asset('prop'), 'rowdy');
    expect(s).not.toContain(p.characterLock);
    expect(s).not.toContain('REFERENCE USE');
    expect(s).not.toContain(p.anatomy);
    expect(s).toContain(p.kits.rowdy);
  });
  it('uses an asset\'s own view in place of the shared VIEW block, in the same position', () => {
    const view = 'VIEW: straight-on front view.';
    const s = buildPrompt(p, { ...asset('prop'), view }, 'rowdy');
    expect(s).toContain(view);
    expect(s).not.toContain(p.view);
    expect(s.indexOf(view)).toBeGreaterThan(s.indexOf(p.kits.rowdy));
    expect(s.indexOf(view)).toBeLessThan(s.indexOf(p.background));
  });
  it('keeps the shared VIEW block when the asset has no view of its own', () => {
    expect(buildPrompt(p, asset('prop'), 'rowdy')).toContain(p.view);
  });
  it('rejects an unknown kit', () => {
    expect(() => buildPrompt(p, asset('prop'), 'disco')).toThrow(/kit/);
  });
});

describe('estimate', () => {
  it('prices the Rowdy kit at 3 tries: 9 characters x $0.015 + 12 props x $0.02, x 3', () => {
    expect(estimate(rowdy, 3)).toBeCloseTo(1.125, 6);
  });
});

describe('manifest records', () => {
  const rec = { file: 'art/out/rowdy/npc-1-1.png', kit: 'rowdy', kind: 'npc', promptVersion: 'v4', model: MODELS.character.id, cost: 0.015, approved: false };
  it('appends without mutating the input', () => {
    const m: unknown[] = [];
    expect(addRecord(m, rec)).toEqual([rec]);
    expect(m).toEqual([]);
  });
  it('rejects a record without promptVersion or with a non-number cost', () => {
    expect(() => addRecord([], { ...rec, promptVersion: '' })).toThrow(/promptVersion/);
    expect(() => addRecord([], { ...rec, cost: undefined })).toThrow(/cost/);
  });
  it('approve marks only the named try and points it at the shipped file', () => {
    const other = { ...rec, file: 'art/out/rowdy/npc-1-2.png' };
    const out = approve([rec, other], rec.file, 'art/kits/rowdy/npc-1.png');
    expect(out[0]).toMatchObject({ file: 'art/kits/rowdy/npc-1.png', approved: true });
    expect(out[1]).toEqual(other);
  });
  it('approve throws for a file that is not in the manifest', () => {
    expect(() => approve([rec], 'art/out/rowdy/nope.png', 'x.png')).toThrow(/not in manifest/);
  });
});

describe('rowdy asset list', () => {
  it('gives a straight-on front view only to the cover holders (easel and turntable)', () => {
    const withView = rowdy.filter((a: { view?: string }) => a.view).map((a: { id: string }) => a.id);
    expect(withView.sort()).toEqual(['album-easel', 'turntable']);
    for (const a of rowdy.filter((a: { view?: string }) => a.view)) expect(a.view).toMatch(/^VIEW: straight-on front view/);
  });
  it('has 4 mascot poses, 5 NPCs and 12 props with unique ids', () => {
    const count = (k: string) => rowdy.filter((a: { kind: string }) => a.kind === k).length;
    expect([count('mascot'), count('npc'), count('prop')]).toEqual([4, 5, 12]);
    expect(new Set(rowdy.map((a: { id: string }) => a.id)).size).toBe(rowdy.length);
    for (const a of rowdy) expect(a.subject).toMatch(/^SUBJECT: /);
  });
});
