import { describe, it, expect } from 'vitest';
import { defaults, nameCreature, unname, addToRoom, toRoster, hang, check, toRelease, loadArrangement, saveArrangement, type ArtistRef, type AlbumRef } from '../../src/data/arrangement';

const artist = (id: string): ArtistRef => ({ id, name: `Artist ${id}`, spotifyUrl: `https://open.spotify.com/artist/${id}` });
const album = (id: string): AlbumRef => ({ id, name: `Album ${id}`, imageUrl: `https://i.scdn.co/image/${id}`, spotifyUrl: `https://open.spotify.com/album/${id}`, artistNames: ['X'] });
const top = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map(artist), albums = ['b1', 'b2', 'b3', 'b4'].map(album);
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage; };

describe('defaults', () => {
  it('puts the top 5 in the room as the first five creatures and the top 3 albums on the wall', () => {
    const d = defaults(top, albums);
    expect(d.room).toEqual(['ghost', 'cat', 'frog', 'raptor', 'gelatine']);
    expect(d.names.frog).toEqual(artist('a3'));
    expect(d.names.horseman).toBeUndefined();
    expect(d.wall.map((w) => w.id)).toEqual(['b1', 'b2', 'b3']);
  });
  it('copes with fewer than 5 artists', () => {
    expect(defaults(top.slice(0, 2), albums).room).toEqual(['ghost', 'cat']);
  });
});

describe('naming', () => {
  it('names a creature, and moves the name if another creature had it', () => {
    const a = nameCreature(defaults(top, albums), 'horseman', artist('a3'));
    expect(a.names.horseman).toEqual(artist('a3'));
    expect(a.names.frog).toBeUndefined();
    expect(a.room).toEqual(['ghost', 'cat', 'raptor', 'gelatine']);
  });
  it('removing a name sends the creature to the roster', () => {
    const a = unname(defaults(top, albums), 'cat');
    expect(a.names.cat).toBeUndefined();
    expect(a.room).not.toContain('cat');
  });
});

describe('the room', () => {
  const four = toRoster(defaults(top, albums), 'gelatine');
  it('only takes named creatures, and at most 5', () => {
    expect(addToRoom(four, 'horseman')).toBe('unnamed');
    const named = nameCreature(four, 'horseman', artist('a6'));
    const five = addToRoom(named, 'horseman');
    expect(five).not.toBeTypeOf('string');
    expect((five as typeof four).room).toEqual(['ghost', 'cat', 'frog', 'raptor', 'horseman']);
    expect(addToRoom(nameCreature(five as typeof four, 'spook', artist('a5')), 'spook')).toBe('full');
  });
  it('dropping onto an occupied spot swaps: a roster creature takes it, a room creature trades places', () => {
    const named = nameCreature(defaults(top, albums), 'horseman', artist('a6'));
    expect((addToRoom(named, 'horseman', 1) as typeof named).room).toEqual(['ghost', 'horseman', 'frog', 'raptor', 'gelatine']);
    expect((addToRoom(named, 'gelatine', 0) as typeof named).room).toEqual(['gelatine', 'cat', 'frog', 'raptor', 'ghost']);
  });
  it('a drop past the last creature adds at the end', () => {
    const named = nameCreature(four, 'horseman', artist('a6'));
    expect((addToRoom(named, 'horseman', 4) as typeof named).room.at(-1)).toBe('horseman');
  });
});

describe('the wall', () => {
  it('hangs an album in one frame', () => {
    expect(hang(defaults(top, albums), 1, album('b4')).wall.map((w) => w.id)).toEqual(['b1', 'b4', 'b3']);
  });
});

describe('artists on wall albums', () => {
  const by = [artist('a1')];
  it('keeps them when hung and saved, and drops broken ones without losing the wall', () => {
    const a = hang(defaults(top, albums), 0, { ...album('b4'), artists: by });
    expect(check(JSON.parse(JSON.stringify(a)), a).wall[0].artists).toEqual(by);
    const wall = [{ ...album('b1'), artists: 'nope' }, { ...album('b2'), artists: [{ id: 1 }] }, album('b3')];
    expect(check({ names: {}, room: [], wall }, a).wall).toEqual([album('b1'), album('b2'), album('b3')]);
  });
  it('makes a playable release from a wall album, with or without them', () => {
    expect(toRelease({ ...album('b1'), artists: by })).toMatchObject({ id: 'b1', uri: 'spotify:album:b1', artists: by });
    expect(toRelease(album('b1')).artists).toEqual([{ name: 'X', spotifyUrl: 'https://open.spotify.com/album/b1' }]);
  });
});

describe('check and saving', () => {
  const fallback = defaults(top, albums);
  it('drops unknown creatures and duplicate artists, keeps only named creatures in the room, caps at 5', () => {
    const raw = { names: { ghost: artist('a1'), cat: artist('a1'), dragon: artist('a2'), frog: artist('a3'), spook: artist('a4'), skull: artist('a5'), walter: artist('a6'), sam: { id: 7 } }, room: ['ghost', 'cat', 'dragon', 'frog', 'spook', 'skull', 'walter', 'ghost'], wall: fallback.wall };
    const a = check(raw, fallback);
    expect(Object.keys(a.names).sort()).toEqual(['frog', 'ghost', 'skull', 'spook', 'walter']);
    expect(a.room).toEqual(['ghost', 'frog', 'spook', 'skull', 'walter']);
  });
  it('falls back for a broken wall or unreadable data', () => {
    expect(check({ names: {}, room: [], wall: [album('b1')] }, fallback).wall).toEqual(fallback.wall);
    expect(check('nonsense', fallback)).toBe(fallback);
    const s = memory();
    s.setItem('k', '{not json');
    expect(loadArrangement(s, 'k', fallback)).toBe(fallback);
  });
  it('round-trips through storage, and uses the fallback when nothing is saved', () => {
    const s = memory();
    expect(loadArrangement(s, 'k', fallback)).toBe(fallback);
    const a = nameCreature(fallback, 'walter', artist('a6'));
    saveArrangement(s, 'k', a);
    expect(loadArrangement(s, 'k', fallback)).toEqual(a);
  });
});
