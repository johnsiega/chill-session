import type { Release, Track } from '../data/types';
import type { Playback, PlayState } from './source';
import { spriteOf, type CreatureId } from '../room/creatures';
import { ApiError } from '../spotify/api';
import { messageFor, type Problem } from './messages';
import { attachFrame, bar, clock } from './typed';
import { drawHolder } from './vinyl';
import logoUrl from '../assets/spotify/logo-white.svg';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountPlayer(host: HTMLElement, playback: Playback | null, sheets: Map<string, HTMLImageElement>) {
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
  let creature: CreatureId = 'ghost';
  let view: 'list' | 'now' = 'list';
  let lastUri = '';
  let angle = 0;
  let ticks = 0;
  const locked = () => problem === 'premium' || problem === 'unsupported' || problem === 'demo';
  let toggle: HTMLButtonElement | null = null, progress: HTMLElement | null = null, note: HTMLElement | null = null, holder: HTMLCanvasElement | null = null;
  const buttons = new Map<string, HTMLButtonElement>();

  const mine = () => (state && tracks.some((t) => t.uri === state!.trackUri) ? state : null);
  const position = (s: PlayState) => (s.paused ? s.position : Math.min(s.duration, s.position + Date.now() - stateAt));
  const drawFigure = () => { if (holder) drawHolder(holder, sheets.get(spriteOf(creature))!, angle); };
  const figure = () => {
    holder = make('canvas', { className: 'holder', width: 160, height: 120 });
    holder.setAttribute('aria-hidden', 'true');
    drawFigure();
    return holder;
  };
  const controls = () => {
    toggle = make('button', { type: 'button', className: 'toggle' });
    toggle.addEventListener('click', () => { void playback?.toggle(); });
    progress = make('span', { className: 'progress' });
    progress.setAttribute('aria-hidden', 'true'); // a moving bar is noise to a screen reader; the song title says what plays
    const row = make('div', { className: 'controls' });
    row.append(toggle, progress);
    note = make('p', { className: 'note' });
    note.setAttribute('role', 'status');
    return [row, note] as const;
  };
  const brand = () => make('img', { src: logoUrl, alt: 'Spotify', width: 70, className: 'brand' });
  const artistLinks = (r: Release, p: HTMLElement) => {
    r.artists.forEach((a, i) => { if (i) p.append(', '); p.append(make('a', { href: a.spotifyUrl, textContent: a.name })); });
    return p;
  };
  const coverLink = (r: Release) => {
    const a = make('a', { href: r.spotifyUrl, className: 'cover-link' });
    a.append(make('img', { src: r.imageUrl, alt: `${r.name}, open in Spotify` }));
    return a;
  };

  /** Updates in place, so focus stays where it is. */
  function paint() {
    host.classList.toggle('playing', !!mine());
    if (!toggle) return;
    const s = mine();
    const on = !!s && !s.paused;
    toggle.textContent = on ? '[||]' : '[>]';
    toggle.setAttribute('aria-label', on ? 'Pause' : 'Play');
    toggle.disabled = !s || locked();
    progress!.textContent = s ? `${bar(position(s), s.duration)} ${clock(position(s))} / ${clock(s.duration)}` : '';
    for (const [uri, b] of buttons) { b.disabled = locked(); if (s?.trackUri === uri) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
    note!.textContent = problem ? messageFor(problem) : '';
  }

  function render() {
    buttons.clear();
    toggle = progress = note = holder = null;
    if (!release) {
      body.replaceChildren(figure(), make('p', { className: 'hint', textContent: 'Pick an album from the crate' }));
      paint();
      return;
    }
    const r = release, s = mine();
    if (view === 'now' && s) {
      const [row, n] = controls();
      const songs = make('button', { type: 'button', className: 'songs', textContent: 'Songs' });
      songs.addEventListener('click', () => { view = 'list'; render(); body.querySelector<HTMLElement>('[aria-current="true"]')?.focus(); });
      row.append(songs, brand());
      const title = tracks.find((t) => t.uri === s.trackUri)?.name ?? s.trackName;
      const now = make('div', { className: 'now' });
      now.append(figure(), coverLink(r), make('h3', { className: 'now-title', textContent: title }), artistLinks(r, make('p', { className: 'names' })), row, n);
      body.replaceChildren(now);
    } else {
      const names = make('p', { className: 'names' });
      names.append(make('a', { href: r.spotifyUrl, textContent: r.name }), make('br'));
      const head = make('div', { className: 'head' });
      head.append(coverLink(r), artistLinks(r, names), brand());
      const [row, n] = controls();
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
      body.replaceChildren(head, row, n, list);
    }
    paint();
  }

  playback?.onState((s) => {
    state = s;
    stateAt = Date.now();
    const m = mine();
    if (m && m.trackUri !== lastUri) {
      lastUri = m.trackUri;
      view = 'now';
      const focused = box.contains(document.activeElement);
      render();
      if (focused) toggle?.focus();
    } else if (!m && view === 'now') { view = 'list'; render(); }
    else paint();
  });
  playback?.onProblem((p) => { if (p !== 'signed-out') { problem = p; paint(); } });
  // One steady speed, never the song's beat (Spotify's rule against syncing visuals to recordings).
  window.setInterval(() => {
    const s = mine();
    if (!s || s.paused) return;
    angle += 0.15;
    drawFigure();
    if (++ticks % 10 === 0) paint();
  }, 100);
  render();

  return {
    show(r: Release, ts: Track[]) { release = r; tracks = ts; view = 'list'; render(); },
    fail(p: Problem) { release = null; tracks = []; toggle = holder = null; host.classList.remove('playing'); body.replaceChildren(Object.assign(make('p', { textContent: messageFor(p) }), { role: 'alert' })); },
    setCreature(c: CreatureId) { creature = c; drawFigure(); },
  };
}
