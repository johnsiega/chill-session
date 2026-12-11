import { describe, it, expect } from 'vitest';
import snapshot from '../../src/demo/snapshot.json';
import type { RoomModel } from '../../src/data/types';

const room = snapshot as unknown as RoomModel;
const COVER = /^https:\/\/i\.scdn\.co\/image\/[0-9a-f]{40}$/;
const OPEN = (kind: string) => new RegExp(`^https://open\\.spotify\\.com/${kind}/[A-Za-z0-9]{22}$`);

describe('demo snapshot', () => {
  it('is a demo room for John on the Rowdy kit', () => {
    expect(room.owner).toEqual({ displayName: expect.stringMatching(/\S/), isDemo: true });
    expect(room.kit).toBe('rowdy');
  });
  it('has 5 albums with unique ids, ranked by track count then best rank', () => {
    expect(room.albums).toHaveLength(5);
    expect(new Set(room.albums.map((a) => a.id)).size).toBe(5);
    for (let i = 1; i < room.albums.length; i++) {
      const [a, b] = [room.albums[i - 1], room.albums[i]];
      expect(a.trackCount > b.trackCount || (a.trackCount === b.trackCount && a.bestRank < b.bestRank)).toBe(true);
    }
  });
  it('uses Spotify image CDN and open.spotify.com URLs for every album', () => {
    expect(room.albums).toHaveLength(5);
    for (const a of room.albums) {
      expect(a.imageUrl).toMatch(COVER);
      expect(a.spotifyUrl).toMatch(OPEN('album'));
      expect(a.spotifyUrl.endsWith(a.id)).toBe(true);
      expect(a.name.trim()).not.toBe('');
      expect(a.artistNames.length).toBeGreaterThan(0);
    }
  });
  it('has 5 artists in rank order 1..5, each with a link and at least one top track', () => {
    expect(room.artists).toHaveLength(5);
    expect(room.artists.map((a) => a.rank)).toEqual([1, 2, 3, 4, 5]);
    for (const a of room.artists) {
      expect(a.spotifyUrl).toMatch(OPEN('artist'));
      expect(a.spotifyUrl.endsWith(a.id)).toBe(true);
      expect(Array.isArray(a.genres)).toBe(true);
      expect(a.topTrackNames.length).toBeGreaterThan(0);
      if (a.imageUrl) expect(a.imageUrl).toMatch(COVER);
    }
  });
  it('has a now-playing entry that is null or uses the same URL rules', () => {
    expect(room).toHaveProperty('nowPlaying'); // present: null is allowed, missing is not
    if (room.nowPlaying) {
      expect(room.nowPlaying.trackName.trim()).not.toBe('');
      expect(room.nowPlaying.artistNames.length).toBeGreaterThan(0);
      expect(room.nowPlaying.album.imageUrl).toMatch(COVER);
      expect(room.nowPlaying.album.spotifyUrl).toMatch(OPEN('album'));
    }
  });
});
