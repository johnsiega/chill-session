// src/ui/room.ts
import type { RoomModel } from '../data/types';
import type { Source } from './source';
import { mountPanel } from './panel';
import { mountShowcase, REFUSED } from './showcase';
import { draggable, type Drop } from './drag';
import { setWallpaper } from './wallpaper';
import logoUrl from '../assets/spotify/logo-white.svg';
import { CELL, project } from '../room/grid';
import { buildScene, coverAt, FAN_SPOTS } from '../room/scene';
import { loadSheets } from '../room/skeleton';
import type { CreatureId } from '../room/creatures';
import { bpmFor, stepMs } from '../room/tempo';
import { paint, type Pointer } from '../room/render';
import { addToRoom, defaults, loadArrangement, saveArrangement, toRoster, type AlbumRef, type Arrangement, type ArtistRef } from '../data/arrangement';

export type Rug = { trackName: string; isPlaying: boolean } | null;
export type Member = { artist: ArtistRef; creature: CreatureId };
export type RoomOptions = { key: string; topArtists: ArtistRef[]; topAlbums: AlbumRef[] };

export async function mountRoom(el: HTMLElement, model: RoomModel, source: Source, opts: RoomOptions) {
  el.innerHTML = `<h1 class="sr-only">${model.owner.isDemo ? "John's room" : 'Your room'}</h1>
    <div class="layout"><div class="room-col">
    <div class="bar"></div>
    <p class="hint-empty" hidden>Add a creature from the roster to start.</p>
    <div class="scene" data-drop="room"><div class="fit"><div class="stage"><canvas class="room" width="1120" height="980" role="img"></canvas></div></div></div>
    <p class="sr-only" id="now" aria-live="polite"></p>
    <img class="logo" src="${logoUrl}" alt="Spotify" width="128">
    </div></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const layout = $('.layout'), col = $('.room-col'), bar = $('.bar'), hint = $('.hint-empty'), scene = $('.scene'), fit = $('.fit'), stage = $('.stage'), now = $('#now');
  const canvas = $<HTMLCanvasElement>('canvas.room');
  const sheets = await loadSheets();

  let arr: Arrangement = loadArrangement(localStorage, opts.key, defaults(opts.topArtists, opts.topAlbums));
  let crew: Member[] = [];
  let shown: number | null = null; // the welcome reveals the crew one at a time

  const refit = () => {
    const scale = Math.min(1, col.clientWidth / 1120, Math.max(innerHeight, 600) / 1120); // the whole room fits on screen
    stage.style.transform = `scale(${scale})`;
    stage.style.setProperty('--s', String(scale)); // lets the cover corners stay 4/8 px on screen
    Object.assign(fit.style, { width: `${1120 * scale}px`, height: `${980 * scale}px`, overflow: 'hidden' });
  };
  new ResizeObserver(refit).observe(col);
  window.addEventListener('resize', refit);
  layout.addEventListener('transitionend', refit); // the observer can miss the last step of the slide

  const panel = mountPanel(layout, source, sheets);
  const openCrate = (m: Member) => void panel.open(m.artist, m.creature);
  const drop = (c: CreatureId, d: Drop) => {
    const r = d.to === 'roster' ? toRoster(arr, c) : addToRoom(arr, c, d.slot);
    if (typeof r === 'string') showcase.say(REFUSED[r]); else apply(r);
  };
  const showcase = mountShowcase(col, { sheets, source, topArtists: opts.topArtists, topAlbums: opts.topAlbums, get: () => arr, set: (a) => apply(a), openCrate, drop });

  const ctx = canvas.getContext('2d')!;
  let rug: Rug = model.nowPlaying;
  let step = 0;
  let pointer: Pointer = null;
  let userPaused = false; // starts moving even with reduced motion set (John's call); the button stops it
  let timer = 0;
  const moving = () => bpmFor(rug) > 0 && !userPaused;
  const visible = () => (shown === null ? crew : crew.slice(0, shown));
  const draw = () => paint(ctx, buildScene({ fans: visible().map((m) => m.artist.name), track: rug?.trackName ?? null, covers: arr.wall.length, step }), sheets, visible().map((m) => m.creature), moving() ? step : null, pointer);

  function placeWall() {
    stage.querySelectorAll('.cover, .frame-hit').forEach((n) => n.remove());
    arr.wall.forEach((album, i) => {
      const [c, r] = coverAt(i as 0 | 1 | 2);
      // The cover itself stays the Spotify link (it must), so the frame and its tag are what swap it.
      const hit = Object.assign(document.createElement('button'), { type: 'button', className: 'frame-hit' });
      hit.setAttribute('aria-label', `Swap ${album.name} on the wall`);
      hit.append(Object.assign(document.createElement('span'), { textContent: '[swap]' }));
      Object.assign(hit.style, { left: `${(c - 1) * CELL.w}px`, top: `${(r - 1) * CELL.h}px` });
      hit.addEventListener('click', () => showcase.openWall(i));
      const link = Object.assign(document.createElement('a'), { className: 'cover', href: album.spotifyUrl });
      Object.assign(link.style, { left: `${c * CELL.w}px`, top: `${r * CELL.h}px` });
      link.append(Object.assign(document.createElement('img'), { src: album.imageUrl, alt: `${album.name}, open in Spotify` }));
      stage.append(hit, link); // the link sits on top of the button
    });
  }
  function placeFans() {
    stage.querySelectorAll('.fan').forEach((n) => n.remove());
    visible().forEach((m, n) => {
      const [c, r] = project(...FAN_SPOTS[n]);
      const hit = Object.assign(document.createElement('button'), { type: 'button', className: 'fan', tabIndex: -1 });
      hit.setAttribute('aria-hidden', 'true'); // keyboard and screen readers use the showcase
      Object.assign(hit.dataset, { drop: 'room', slot: String(n) });
      Object.assign(hit.style, { left: `${c * CELL.w - 50}px`, top: `${r * CELL.h - 100}px` });
      draggable(hit, () => m.artist.name, (d) => drop(m.creature, d), () => openCrate(m));
      stage.append(hit);
    });
  }
  function refresh() {
    crew = arr.room.map((c) => ({ creature: c, artist: arr.names[c]! }));
    hint.hidden = crew.length > 0;
    canvas.setAttribute('aria-label', crew.length
      ? `A room drawn in text. You are a dancing skeleton, joined by ${crew.map((m) => `a ${m.creature} (${m.artist.name} fan)`).join(', ')}.`
      : 'A room drawn in text. You are a dancing skeleton, alone for now.');
    placeWall();
    placeFans();
    setWallpaper(crew.map((m) => m.artist.name));
    draw();
    showcase.render();
  }
  function apply(next: Arrangement) {
    arr = next;
    saveArrangement(localStorage, opts.key, arr);
    refresh();
  }

  // On the stage, not the canvas, so the covers and creature click areas don't interrupt the scatter.
  stage.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect(), k = canvas.width / r.width;
    pointer = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    draw();
  });
  stage.addEventListener('mouseleave', () => { pointer = null; draw(); });
  const motion = Object.assign(document.createElement('button'), { type: 'button', className: 'motion' });
  const run = () => {
    clearInterval(timer);
    if (moving()) timer = window.setInterval(() => { step++; draw(); }, stepMs(bpmFor(rug)));
    motion.textContent = userPaused ? 'Play motion' : 'Pause motion';
    motion.hidden = bpmFor(rug) === 0;
    draw();
  };
  motion.addEventListener('click', () => { userPaused = !userPaused; run(); });
  bar.append(motion);
  if (source.signOut) {
    const out = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Sign out' });
    out.addEventListener('click', source.signOut);
    bar.append(out);
  }
  const say = () => { now.textContent = rug ? `Now playing: ${rug.trackName}` : 'Nothing playing'; };
  refresh();
  say();
  run();
  const handle = {
    setNowPlaying(next: Rug) {
      if (next?.trackName === rug?.trackName && next?.isPlaying === rug?.isPlaying) return;
      rug = next; say(); run();
    },
    /** For the welcome: draw only the first n of the crew (null = everyone). */
    reveal(n: number | null) { shown = n; placeFans(); draw(); },
    crewCount: () => crew.length,
    /** True while the room still holds your top artists in order. */
    holdsTopArtists: () => crew.length > 0 && crew.every((m, i) => opts.topArtists[i]?.id === m.artist.id),
    scene,
  };
  // A null state means playback left this browser; the 15 s check says what plays elsewhere.
  source.playback?.onState((s) => { if (s) handle.setNowPlaying({ trackName: s.trackName, isPlaying: !s.paused }); });
  return handle;
}
