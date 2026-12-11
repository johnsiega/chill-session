import { describe, it, expect } from 'vitest';
import { vinylPixels, VINYL } from '../../src/ui/vinyl';

describe('vinylPixels', () => {
  const at = (px: (string | null)[], x: number, y: number) => px[y * VINYL + x];
  it('is a round record: white spindle, red label, dark grooves, clear corners', () => {
    const px = vinylPixels(VINYL, 0);
    expect(px).toHaveLength(VINYL * VINYL);
    expect(at(px, 11, 11)).toBe('#ffffff');
    expect(at(px, 11, 14)).toBe('#ff3b30');
    expect(['#1a1a1a', '#3a3a3a']).toContain(at(px, 11, 20));
    expect(at(px, 0, 0)).toBeNull();
  });
  it('has a light sheen that moves with the angle, so it can turn', () => {
    expect(at(vinylPixels(VINYL, 0), 21, 11)).toBe('#5a5a5a');
    expect(at(vinylPixels(VINYL, Math.PI), 21, 11)).not.toBe('#5a5a5a');
  });
});
