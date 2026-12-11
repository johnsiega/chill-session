import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const manifest = JSON.parse(readFileSync('art/manifest.json', 'utf8'));
const SLOTTED = ['npc-1', 'npc-2', 'npc-3', 'npc-4', 'npc-5', 'album-easel', 'turntable'];

describe('slots', () => {
  it.each(SLOTTED)('%s has a slot inside its PNG', (id) => {
    const file = `art/kits/rowdy/${id}.png`;
    const { slot } = manifest.find((r: { file: string }) => r.file === file);
    expect(slot).toBeDefined();
    const png = readFileSync(file); // PNG header: width at byte 16, height at 20
    expect(slot.x).toBeGreaterThanOrEqual(0);
    expect(slot.y).toBeGreaterThanOrEqual(0);
    expect(slot.w).toBeGreaterThan(0);
    expect(slot.h).toBeGreaterThan(0);
    expect(slot.x + slot.w).toBeLessThanOrEqual(png.readUInt32BE(16));
    expect(slot.y + slot.h).toBeLessThanOrEqual(png.readUInt32BE(20));
    expect(Math.abs(slot.angle)).toBeLessThan(45); // degrees clockwise about the rect's centre
  });
});
