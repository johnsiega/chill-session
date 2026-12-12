import { describe, it, expect } from 'vitest';
import { toArtistRefs, toAlbumRefs, toArtists, rankAlbums, toNowPlaying, toReleases, toTracks, type SAlbum, type STrack, type SArtist } from '../../src/data/live';

const ref = (id: string, name = id) => ({ id, name, external_urls: { spotify: `https://open.spotify.com/artist/${id}` } });
const album = (id: string, over: Partial<SAlbum> = {}): SAlbum => ({ id, name: `Album ${id}`, album_type: 'album', release_date: '2020-01-01', images: [{ url: `https://i.scdn.co/image/${id}` }], external_urls: { spotify: `https://open.spotify.com/album/${id}` }, uri: `spotify:album:${id}`, artists: [ref('a1', 'One')], ...over });
const track = (id: string, al?: SAlbum, artistIds = ['a1']): STrack => ({ id, name: `Track ${id}`, track_number: 1, duration_ms: 1000, uri: `spotify:track:${id}`, external_urls: { spotify: `https://open.spotify.com/track/${id}` }, artists: artistIds.map((a) => ref(a)), ...(al ? { album: al } : {}) });
const artist = (id: string): SArtist => ({ ...ref(id, `Artist ${id}`), genres: ['g'], images: [{ url: `https://i.scdn.co/image/${id}` }] });

describe('toArtists', () => {
  it('keeps every artist in rank order, with each artist’s names from the top tracks', () => {
    const al = album('X');
    const out = toArtists(['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map(artist), [track('1', al, ['a2']), track('2', al, ['a1', 'a2'])]);
    expect(out.map((a) => [a.id, a.rank])).toEqual([['a1', 1], ['a2', 2], ['a3', 3], ['a4', 4], ['a5', 5], ['a6', 6]]);
    expect(out[1].topTrackNames).toEqual(['Track 1', 'Track 2']);
    expect(out[0]).toMatchObject({ name: 'Artist a1', genres: ['g'], imageUrl: 'https://i.scdn.co/image/a1', spotifyUrl: 'https://open.spotify.com/artist/a1' });
  });
});

describe('search results', () => {
  it('keep only what the showcase stores, and skip albums without a cover', () => {
    expect(toArtistRefs([artist('z1')])).toEqual([{ id: 'z1', name: 'Artist z1', spotifyUrl: 'https://open.spotify.com/artist/z1' }]);
    expect(toAlbumRefs([album('y1'), album('y2', { images: [] })])).toEqual([{ id: 'y1', name: 'Album y1', imageUrl: 'https://i.scdn.co/image/y1', spotifyUrl: 'https://open.spotify.com/album/y1', artistNames: ['One'], artists: [{ id: 'a1', name: 'One', spotifyUrl: 'https://open.spotify.com/artist/a1' }] }]);
  });
});

describe('rankAlbums', () => {
  it('ranks albums by how many top tracks they hold, then by best track rank, and keeps 3', () => {
    const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((x) => album(x));
    const top = [track('1', b), track('2', a), track('3', a), track('4', c), track('5', b), track('6', d)];
    expect(rankAlbums(top).map((x) => [x.id, x.trackCount, x.bestRank])).toEqual([['B', 2, 1], ['A', 2, 2], ['C', 1, 4]]);
    expect(rankAlbums(top)[0]).toEqual({ id: 'B', name: 'Album B', artistNames: ['One'], artists: [{ id: 'a1', name: 'One', spotifyUrl: 'https://open.spotify.com/artist/a1' }], imageUrl: 'https://i.scdn.co/image/B', spotifyUrl: 'https://open.spotify.com/album/B', trackCount: 2, bestRank: 1 });
  });
  it('skips albums without a cover', () => {
    expect(rankAlbums([track('1', album('A', { images: [] }))])).toEqual([]);
  });
});

describe('toNowPlaying', () => {
  it('is null when nothing plays or the item is not a track', () => {
    expect(toNowPlaying(null)).toBeNull();
    expect(toNowPlaying({ is_playing: false, item: null })).toBeNull();
    expect(toNowPlaying({ is_playing: true, item: track('ep') })).toBeNull();
  });
  it('maps the song, its artists and its album', () => {
    expect(toNowPlaying({ is_playing: true, item: track('1', album('A')) })).toEqual({
      trackName: 'Track 1', artistNames: ['a1'], isPlaying: true,
      album: { name: 'Album A', imageUrl: 'https://i.scdn.co/image/A', spotifyUrl: 'https://open.spotify.com/album/A' },
    });
  });
});

describe('toReleases', () => {
  it('lists albums then singles, each newest first, without other types, duplicates or coverless releases', () => {
    const items = [album('s1', { album_type: 'single', release_date: '2019' }), album('a1', { release_date: '2012-10-22' }), album('c1', { album_type: 'compilation' }),
      album('a2', { release_date: '2017-04-14' }), album('s2', { album_type: 'single', release_date: '2024-05-01' }), album('a2', { release_date: '2017-04-14' }), album('n1', { images: [] })];
    expect(toReleases(items).map((r) => [r.id, r.kind])).toEqual([['a2', 'album'], ['a1', 'album'], ['s2', 'single'], ['s1', 'single']]);
  });
  it('keeps what the player and the links need', () => {
    expect(toReleases([album('a1')])[0]).toEqual({ id: 'a1', name: 'Album a1', kind: 'album', releaseDate: '2020-01-01', imageUrl: 'https://i.scdn.co/image/a1', spotifyUrl: 'https://open.spotify.com/album/a1', uri: 'spotify:album:a1', artists: [{ name: 'One', spotifyUrl: 'https://open.spotify.com/artist/a1' }] });
  });
});

describe('toTracks', () => {
  it('maps songs in order', () => {
    expect(toTracks([track('t1')])).toEqual([{ id: 't1', name: 'Track t1', number: 1, durationMs: 1000, uri: 'spotify:track:t1', spotifyUrl: 'https://open.spotify.com/track/t1' }]);
  });
});
