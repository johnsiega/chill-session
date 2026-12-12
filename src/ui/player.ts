import type { ArtistRef, Release, Track } from '../data/types';
import type { Playback, PlayState } from './source';
import { ApiError } from '../spotify/api';
import { messageFor, type Problem } from './messages';
import { bar, clock } from './typed';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

/** An album on screen; tracks is null while its songs load. artist is null when a wall album's artist is unknown. */
export type Shown = { artist: ArtistRef | null; release: Release; tracks: Track[] | null };

/** The album view (cover, title, controls, songs), and a strip for the song that plays while you look elsewhere. */
export function mountPlayer(playback: Playback | null, reopen: (s: Shown) => void) {
  const view = make('section', { className: 'player', hidden: true });
  view.setAttribute('aria-label', 'Player');
  const strip = make('div', { className: 'strip', hidden: true });

  let shown: Shown | null = null;
  let playing: Shown | null = null; // the album the current song was picked from
  let state: PlayState | null = null;
  let stateAt = 0;
  let problem: Problem | null = playback ? null : 'demo';
  const locked = () => problem === 'premium' || problem === 'unsupported' || problem === 'demo';
  const rows = new Map<string, HTMLButtonElement>();

  const position = (s: PlayState) => (s.paused ? s.position : Math.min(s.duration, s.position + Date.now() - stateAt));
  const has = (a: Shown | null) => !!state && !!a?.tracks?.some((t) => t.uri === state!.trackUri);
  /** The playing song, when it belongs to the album on screen. */
  const current = () => (has(shown) && shown!.release.id === (playing ?? shown)!.release.id ? state : null);

  const toggleButton = () => {
    const b = make('button', { type: 'button', className: 'toggle' });
    b.addEventListener('click', () => { void playback?.toggle(); });
    return b;
  };
  const toggles = [toggleButton(), toggleButton()];
  const title = make('h3', { className: 'now-title', tabIndex: -1 }), titleLink = make('a');
  title.append(titleLink);
  const names = make('p', { className: 'names' });
  const hint = make('p', { className: 'hint', textContent: 'Pick a song.' });
  const progress = make('span', { className: 'progress' });
  progress.setAttribute('aria-hidden', 'true'); // a moving bar is noise to a screen reader; the song title says what plays
  const controls = make('div', { className: 'controls' });
  controls.append(toggles[0], progress);
  const note = make('p', { className: 'note' });
  note.setAttribute('role', 'status');
  const cover = make('img');
  const words = make('div', { className: 'words' });
  words.append(title, names, hint, controls, note);
  const now = make('div', { className: 'now' });
  now.append(cover, words);
  const songs = make('div', { className: 'songs' });
  view.append(now, songs);

  const stripName = make('button', { type: 'button', className: 'strip-name' });
  stripName.addEventListener('click', () => { if (playing) reopen(playing); });
  strip.append(toggles[1], stripName);

  /** Updates in place, so focus stays where it is. */
  function paint() {
    const s = current(), on = !!state && !state.paused;
    for (const b of toggles) {
      b.textContent = on ? '[||]' : '[>]';
      b.setAttribute('aria-label', on ? 'Pause' : 'Play');
      b.disabled = locked();
    }
    strip.hidden = !state || (!view.hidden && !!s);
    stripName.textContent = state?.trackName ?? '';
    stripName.disabled = !has(playing);
    if (!shown) return;
    const { release: r, tracks } = shown, track = s && tracks!.find((t) => t.uri === s.trackUri);
    titleLink.textContent = track ? track.name : r.name;
    titleLink.href = track ? track.spotifyUrl : r.spotifyUrl;
    hint.hidden = !!s || !tracks?.length || locked();
    controls.hidden = !s;
    progress.textContent = s ? `${bar(position(s), s.duration)} ${clock(position(s))} / ${clock(s.duration)}` : '';
    note.textContent = problem ? messageFor(problem) : '';
    const links = [...(track ? [r] : []), ...r.artists]; // under a song title, the album comes first
    if (names.childElementCount !== links.length || names.firstElementChild?.textContent !== links[0]?.name) {
      names.replaceChildren(...links.flatMap((x, i) => [...(i ? [', '] : []), make('a', { href: x.spotifyUrl, textContent: x.name })]));
    }
    for (const [uri, b] of rows) {
      b.disabled = locked();
      if (s?.trackUri === uri) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    }
  }

  function list(album: Shown) {
    rows.clear();
    if (!album.tracks?.length) return make('p', { textContent: album.tracks ? 'No songs to show.' : 'Loading…' });
    const ol = make('ol', { className: 'tracks' });
    for (const t of album.tracks) {
      const b = make('button', { type: 'button' });
      b.append(make('span', { textContent: `${String(t.number).padStart(2, '0')} ${t.name}` }), make('span', { className: 'len', textContent: clock(t.durationMs) }));
      b.addEventListener('click', () => {
        if (!locked()) problem = null;
        playing = album;
        paint();
        playback?.play(album.release, t).catch((e) => { if (e instanceof ApiError && e.kind !== 'signed-out' && e.kind !== 'invite-only') { problem = e.kind; paint(); } });
      });
      rows.set(t.uri, b);
      const li = make('li');
      li.append(b);
      ol.append(li);
    }
    return ol;
  }

  playback?.onState((s) => { state = s; stateAt = Date.now(); paint(); });
  playback?.onProblem((p) => { if (p !== 'signed-out') { problem = p; paint(); } });
  window.setInterval(() => { if (state && !state.paused) paint(); }, 1000);

  return {
    view, strip, paint,
    show(album: Shown) {
      shown = album;
      cover.src = album.release.imageUrl;
      cover.alt = `Cover of ${album.release.name}`;
      names.replaceChildren();
      songs.replaceChildren(list(album));
      songs.scrollTop = 0;
      paint();
    },
    fail(p: Problem) { songs.replaceChildren(Object.assign(make('p', { textContent: messageFor(p) }), { role: 'alert' })); },
    focus() { title.focus({ preventScroll: true }); },
  };
}
