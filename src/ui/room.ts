// src/ui/room.ts
import type { Artist, RoomModel } from '../data/types';
import type { Source } from './source';
import { mountInventory } from './inventory';
import { mountPanel } from './panel';
import logoUrl from '../assets/spotify/logo-white.svg';
import { CELL } from '../room/grid';
import { buildScene, coverAt, wallpaperRow } from '../room/scene';
import { loadSheets } from '../room/skeleton';
import { CREATURES, type CreatureId } from '../room/creatures';
import { bpmFor, stepMs } from '../room/tempo';
import { paint, type Pointer } from '../room/render';

export type Rug = { trackName: string; isPlaying: boolean } | null;
export type Member = { artist: Artist; creature: CreatureId };
const FONT = 'bold 14px Consolas, "Cascadia Mono", monospace';

export async function mountRoom(el: HTMLElement, model: RoomModel, source: Source) {
  const crew: Member[] = model.artists.slice(0, 5).map((artist, i) => ({ artist, creature: CREATURES[i] }));
  const fans = crew.map((m) => m.artist.name);
  const albums = model.albums.slice(0, 3);
  el.innerHTML = `<h1 class="sr-only">${model.owner.isDemo ? "John's room" : 'Your room'}</h1>
    <div class="layout"><div class="room-col">
    <div class="bar"></div>
    <div class="scene"><div class="fit"><div class="stage"><canvas class="room" width="1120" height="980" role="img"></canvas></div></div></div>
    <p class="sr-only" id="now" aria-live="polite"></p>
    <p class="logo"><img src="${logoUrl}" alt="Spotify" width="100"></p>
    <p class="credit">Skeleton and clothing sprites from the Liberated Pixel Cup by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured. Creatures: little weirdos by pebonius, CC0.</p>
    </div></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const layout = $('.layout'), col = $('.room-col'), bar = $('.bar'), scene = $('.scene'), fit = $('.fit'), stage = $('.stage'), now = $('#now');
  const canvas = $<HTMLCanvasElement>('canvas.room');

  let wallTimer = 0;
  /** The name wallpaper, continued past the room's edges so the column has no black bars. */
  const wallpaper = (s: number) => {
    if (!fans.length) { scene.style.backgroundImage = 'none'; return; }
    const w = Math.ceil(col.clientWidth / s), left = (col.clientWidth / s - 1120) / 2, k = Math.ceil(left / CELL.w);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: 980 });
    const g = c.getContext('2d')!;
    g.font = FONT; g.textBaseline = 'top'; g.fillStyle = '#3a3a3a';
    for (let r = 11; r < 70; r += 3) [...wallpaperRow(fans, r, -k, Math.ceil(w / CELL.w) + 2)].forEach((ch, j) => g.fillText(ch, left + (j - k) * CELL.w, r * CELL.h));
    Object.assign(scene.style, { backgroundImage: `url(${c.toDataURL()})`, backgroundSize: `${w * s}px ${980 * s}px` });
  };
  const refit = () => {
    const s = Math.min(1, col.clientWidth / 1120);
    stage.style.transform = `scale(${s})`;
    stage.style.setProperty('--s', String(s)); // lets the cover corners stay 4/8 px on screen
    Object.assign(fit.style, { width: `${1120 * s}px`, height: `${980 * s}px`, overflow: 'hidden' });
    scene.style.height = `${980 * s}px`;
    clearTimeout(wallTimer);
    wallTimer = window.setTimeout(() => wallpaper(s), 100); // not every frame of the slide
  };
  new ResizeObserver(refit).observe(col);
  layout.addEventListener('transitionend', refit); // the observer can miss the last step of the slide
  canvas.setAttribute('aria-label', `A room drawn in text. You are a dancing skeleton, joined by ${crew.map((m) => `a ${m.creature} (${m.artist.name} fan)`).join(', ')}.`);

  albums.forEach((album, i) => {
    const [c, r] = coverAt(i as 0 | 1 | 2);
    const link = Object.assign(document.createElement('a'), { className: 'cover', href: album.spotifyUrl });
    link.style.left = `${c * CELL.w}px`;
    link.style.top = `${r * CELL.h}px`;
    link.append(Object.assign(document.createElement('img'), { src: album.imageUrl, alt: `${album.name}, open in Spotify` }));
    stage.append(link);
  });

  const sheets = await loadSheets();
  const panel = mountPanel(layout, source, sheets);
  mountInventory(col, stage, crew, model.albums, (m) => void panel.open(m.artist, m.creature));

  const ctx = canvas.getContext('2d')!;
  let rug: Rug = model.nowPlaying;
  let step = 0;
  let pointer: Pointer = null;
  let userPaused = false; // starts moving even with reduced motion set (John's call); the button stops it
  let timer = 0;
  const moving = () => bpmFor(rug) > 0 && !userPaused;
  const draw = () => paint(ctx, buildScene({ names: fans, fans, track: rug?.trackName ?? null, covers: albums.length, step }), sheets, crew.map((m) => m.creature), moving() ? step : null, pointer);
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
  say();
  run();
  const handle = {
    setNowPlaying(next: Rug) {
      if (next?.trackName === rug?.trackName && next?.isPlaying === rug?.isPlaying) return;
      rug = next; say(); run();
    },
  };
  // A null state means playback left this browser; the 15 s check says what plays elsewhere.
  source.playback?.onState((s) => { if (s) handle.setNowPlaying({ trackName: s.trackName, isPlaying: !s.paused }); });
  return handle;
}
