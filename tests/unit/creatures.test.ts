import { describe, it, expect } from 'vitest';
import { CREATURES, spriteOf, titleOf, isCreature } from '../../src/room/creatures';
import { FAN_SPOTS } from '../../src/room/scene';

describe('creatures', () => {
  it('lists the 13 characters of the pack, with sam once', () => {
    expect(CREATURES).toHaveLength(13);
    expect(CREATURES.slice(0, 5)).toEqual(['ghost', 'cat', 'frog', 'raptor', 'gelatine']);
    expect(spriteOf('sam')).toBe('samnormal');
    expect(spriteOf('frog')).toBe('frog');
    expect(titleOf('stareyes')).toBe('Stareyes');
    expect([isCreature('frog'), isCreature('samangy'), isCreature(3)]).toEqual([true, false, false]);
  });
  it('gives the room five fan spots', () => {
    expect(FAN_SPOTS).toHaveLength(5);
  });
});
