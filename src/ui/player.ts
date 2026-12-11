import type { Release, Track } from '../data/types';
import type { Playback, PlayState } from './source';
import { ApiError } from '../spotify/api';
import { messageFor, type Problem } from './messages';
import { attachFrame, bar, clock } from './typed';
import logoUrl from '../assets/spotify/logo-white.svg';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountPlayer(host: HTMLElement, playback: Playback | null, _sheets: Map<string, HTMLImageElement>) {
  const box = make('section', { className: 'player framed' });
  box.setAttribute('aria-label', 'Player');
  const body = make('div', { className: 'scroll' });
  box.append(body);
  attachFrame(box, '-', '|');
  host.append(box);

  let release: Release | null = null;
  let tracks: Track[] = [];
  let state: PlayState | null = null;
  let stateAt = 0;
  let problem: Problem | null = playback ? null : 'demo';
  const locked = () => problem === 'premium' || problem === 'unsupported' || problem === 'demo';
  let toggle: HTMLButtonElement | null = null, progress: HTMLElement | null = null, note: HTMLElement | null = null;
  const buttons = new Map<string, HTMLButtonElement>();

  const mine = () => (state && tracks.some((t) => t.uri === state!.trackUri) ? state : null);
  const position = (s: PlayState) => (s.paused ? s.position : Math.min(s.duration, s.position + Date.now() - stateAt));

  /** Updates in place, so focus stays on the song you clicked. */
  function paint() {
    if (!release) return;
    const s = mine();
    const on = !!s && !s.paused;
    toggle!.textContent = on ? '[||]' : '[>]';
    toggle!.setAttribute('aria-label', on ? 'Pause' : 'Play');
    toggle!.disabled = !s || locked();
    progress!.textContent = s ? `${bar(position(s), s.duration)} ${clock(position(s))} / ${clock(s.duration)}` : '';
    for (const [uri, b] of buttons) { b.disabled = locked(); if (s?.trackUri === uri) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    note!.textContent = problem ? messageFor(problem) : '';
  }

  function render() {
    buttons.clear();
    if (!release) { body.replaceChildren(make('p', { textContent: 'Pick an album' })); return; }
    const r = release;
    const cover = make('a', { href: r.spotifyUrl, className: 'cover-link' });
    cover.append(make('img', { src: r.imageUrl, alt: `${r.name}, open in Spotify` }));
    const names = make('p', { className: 'names' });
    names.append(make('a', { href: r.spotifyUrl, textContent: r.name }), make('br'));
    r.artists.forEach((a, i) => { if (i) names.append(', '); names.append(make('a', { href: a.spotifyUrl, textContent: a.name })); });
    const head = make('div', { className: 'head' });
    head.append(cover, names, make('img', { src: logoUrl, alt: 'Spotify', width: 70, className: 'brand' }));
    toggle = make('button', { type: 'button', className: 'toggle' });
    toggle.addEventListener('click', () => { void playback?.toggle(); });
    progress = make('span', { className: 'progress' });
    progress.setAttribute('aria-hidden', 'true'); // a moving bar is noise to a screen reader; the song list says what plays
    const controls = make('div', { className: 'controls' });
    controls.append(toggle, progress);
    note = make('p', { className: 'note' });
    note.setAttribute('role', 'status');
    const list = make('ol', { className: 'tracks' });
    for (const t of tracks) {
      const b = make('button', { type: 'button' });
      b.append(make('span', { textContent: `${String(t.number).padStart(2, '0')} ${t.name}` }), make('span', { className: 'len', textContent: clock(t.durationMs) }));
      b.addEventListener('click', () => {
        if (!locked()) { problem = null; paint(); }
        playback?.play(r, t).catch((e) => { if (e instanceof ApiError && e.kind !== 'signed-out' && e.kind !== 'invite-only') { problem = e.kind; paint(); } });
      });
      buttons.set(t.uri, b);
      const li = make('li');
      li.append(b);
      list.append(li);
    }
    body.replaceChildren(head, controls, note, list);
    paint();
  }

  playback?.onState((s) => { state = s; stateAt = Date.now(); paint(); });
  playback?.onProblem((p) => { if (p !== 'signed-out') { problem = p; paint(); } });
  window.setInterval(() => { if (mine() && !state!.paused) paint(); }, 1000);
  render();

  return {
    setCreature(_c: string) {},
    show(r: Release, ts: Track[]) { release = r; tracks = ts; render(); },
    fail(p: Problem) { release = null; tracks = []; body.replaceChildren(Object.assign(make('p', { textContent: messageFor(p) }), { role: 'alert' })); },
  };
}
