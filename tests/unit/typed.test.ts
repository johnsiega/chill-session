import { describe, it, expect } from 'vitest';
import { bar, clock } from '../../src/ui/typed';

describe('bar', () => {
  it('fills in proportion and stays inside its width', () => {
    expect(bar(60, 120)).toBe('=====-----');
    expect(bar(500, 100)).toBe('==========');
    expect(bar(10, 0)).toBe('----------');
    expect(bar(1, 4, 4)).toBe('=---');
  });
});

describe('clock', () => {
  it('shows minutes and seconds', () => {
    expect([clock(0), clock(61_999), clock(185_000), clock(-5)]).toEqual(['0:00', '1:01', '3:05', '0:00']);
  });
});
