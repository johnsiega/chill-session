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
    for (const actor of [0, 1, 2] as const) expect(pose(null, actor)).toEqual({ frame: 0, hop: false });
  });
  it('only uses the 7 sprite frames', () => {
    for (let s = 0; s < 32; s++) for (const a of [0, 1, 2] as const) {
      expect(pose(s, a).frame).toBeGreaterThanOrEqual(0);
      expect(pose(s, a).frame).toBeLessThan(7);
    }
  });
  it('hops you on every beat and the fans on alternate beats', () => {
    expect([0, 4, 8].map((s) => pose(s, 0).hop)).toEqual([true, true, true]);
    expect([0, 4, 8].map((s) => pose(s, 1).hop)).toEqual([true, false, true]);
    expect([0, 4, 8].map((s) => pose(s, 2).hop)).toEqual([false, true, false]);
    expect(pose(1, 0).hop).toBe(false);
  });
});
