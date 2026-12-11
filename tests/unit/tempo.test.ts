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
