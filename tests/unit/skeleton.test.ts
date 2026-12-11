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
