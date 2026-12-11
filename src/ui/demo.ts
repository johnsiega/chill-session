// src/ui/demo.ts
import type { RoomModel } from '../data/types';
import { mountInventory } from './inventory';
import logoUrl from '../assets/spotify/logo-white.svg';
import { CELL } from '../room/grid';
import { buildScene, coverAt } from '../room/scene';
import { loadSheets, CREATURES } from '../room/skeleton';
import { bpmFor, stepMs } from '../room/tempo';
import { paint, type Pointer } from '../room/render';

export async function mountDemo(el: HTMLElement, model: RoomModel) {
  const fans = model.artists.slice(0, 4).map((a) => a.name);
  const albums = model.albums.slice(0, 3);
  const top = model.artists[0];
  el.innerHTML = `<h1 class="sr-only">${model.owner.isDemo ? "John's room" : 'Your room'}</h1>
    <div class="fit"><div class="stage"><canvas width="1120" height="980" role="img"></canvas></div></div>
    ${top ? `<iframe class="player" title="Spotify player" src="https://open.spotify.com/embed/artist/${encodeURIComponent(top.id)}" allow="autoplay; encrypted-media; clipboard-write; fullscreen; picture-in-picture"></iframe>` : ''}
    <p class="logo"><img src="${logoUrl}" alt="Spotify" width="100"></p>
    <p class="credit">Skeleton and clothing sprites from the Liberated Pixel Cup by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured. Creatures: little weirdos by pebonius, CC0.</p>`;
  const canvas = el.querySelector('canvas')!;
  const stage = el.querySelector<HTMLElement>('.stage')!;
  const fit = el.querySelector<HTMLElement>('.fit')!;
  new ResizeObserver(() => {
    const s = Math.min(1, el.clientWidth / 1120);
    stage.style.transform = `scale(${s})`;
    stage.style.setProperty('--s', String(s)); // lets the cover corners stay 4/8 px on screen
    Object.assign(fit.style, { width: `${1120 * s}px`, height: `${980 * s}px`, overflow: 'hidden' });
  }).observe(el);
  canvas.setAttribute('aria-label', `A room drawn in text. You are a dancing skeleton, joined by ${fans.map((f, i) => `a ${CREATURES[i]} (${f} fan)`).join(', ')}.`);

  albums.forEach((album, i) => {
    const [c, r] = coverAt(i as 0 | 1 | 2);
    const link = Object.assign(document.createElement('a'), { className: 'cover', href: album.spotifyUrl });
    link.style.left = `${c * CELL.w}px`;
    link.style.top = `${r * CELL.h}px`;
    link.append(Object.assign(document.createElement('img'), { src: album.imageUrl, alt: `${album.name}, open in Spotify` }));
    stage.append(link);
  });

  mountInventory(el, stage, model);

  const sheets = await loadSheets();
  const ctx = canvas.getContext('2d')!;
  const bpm = bpmFor(model.nowPlaying);
  let step = 0;
  let pointer: Pointer = null;
  let playing = bpm > 0; // starts moving even with reduced motion set (John's call); the button stops it
  let timer = 0;
  const draw = () => paint(ctx, buildScene({ names: model.artists.map((a) => a.name), fans, track: model.nowPlaying?.trackName ?? null, covers: albums.length, step }), sheets, fans.length, playing ? step : null, pointer);
  // On the stage, not the canvas, so the covers and creature click areas don't interrupt the scatter.
  stage.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect(), k = canvas.width / r.width;
    pointer = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
    draw();
  });
  stage.addEventListener('mouseleave', () => { pointer = null; draw(); });
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'motion' });
  const run = () => {
    clearInterval(timer);
    if (playing) timer = window.setInterval(() => { step++; draw(); }, stepMs(bpm));
    button.textContent = playing ? 'Pause motion' : 'Play motion';
    draw();
  };
  button.addEventListener('click', () => { playing = !playing; run(); });
  if (bpm) el.prepend(button);
  run();
}
