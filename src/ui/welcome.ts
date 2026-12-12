// Plays once after sign-in: your top artists step out of the light one at a time, then all together.
import { drawCreature } from '../room/skeleton';
import { spriteOf, type CreatureId } from '../room/creatures';
import { topTitle } from '../room/title';
import { paintBurst } from './burst';
import logoUrl from '../assets/spotify/logo-white.svg';

const KEY = 'chill-session.welcomed';
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export const welcomed = (store: Storage = localStorage) => store.getItem(KEY) !== null;

export type Guest = { name: string; creature: CreatureId };

function portrait(sheets: Map<string, HTMLImageElement>, id: CreatureId) {
  const c = make('canvas', { width: 108, height: 108 });
  drawCreature(c.getContext('2d')!, sheets.get(spriteOf(id))!, 54, 102);
  return c;
}
/** The creature's shape in white: what you see in the light before it turns into itself. */
function silhouette(sheets: Map<string, HTMLImageElement>, id: CreatureId) {
  const probe = make('canvas', { width: 32, height: 32 }).getContext('2d', { willReadFrequently: true })!;
  probe.drawImage(sheets.get(spriteOf(id))!, 0, 0);
  const px = probe.getImageData(0, 0, 32, 32).data;
  const rows = [...Array(1024).keys()].filter((k) => px[k * 4 + 3] > 110);
  const low = rows.length ? (rows[rows.length - 1] >> 5) + 1 : 32;
  const c = make('canvas', { width: 108, height: 108, className: 'shadow' });
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  for (const k of rows) ctx.fillRect(6 + (k % 32) * 3, 102 - low * 3 + (k >> 5) * 3, 3, 3); // same spot as drawCreature
  return c;
}

export function playWelcome(app: HTMLElement, guests: Guest[], sheets: Map<string, HTMLImageElement>, done: (walkedIn: boolean) => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = guests.length;
  const root = make('div', { className: 'welcome' });
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', 'Welcome');
  const burst = make('canvas', { className: 'burst' });
  burst.setAttribute('aria-hidden', 'true');
  const title = make('pre', { className: 'title', textContent: topTitle(n) });
  title.setAttribute('aria-hidden', 'true');
  const box = make('div', { className: 'stagebox' });
  box.setAttribute('aria-live', 'polite');
  const line = make('p', { className: 'say', hidden: true, textContent: n === 1 ? 'Your top artist from the last 6 months on Spotify.' : `Your top ${n} artists from the last 6 months on Spotify.` });
  const button = (text: string, run: () => void, className = '') => { const b = make('button', { type: 'button', textContent: text, className }); b.addEventListener('click', run); return b; };
  const next = button('Next', () => show(beat + 1));
  const skip = button('Skip', () => end(false));
  const walk = button('Walk in', () => end(true), 'primary');
  let paused = still;
  const motion = button(paused ? 'Play motion' : 'Pause motion', () => { paused = !paused; motion.textContent = paused ? 'Play motion' : 'Pause motion'; });
  const row = make('div', { className: 'row' });
  row.append(next, skip, walk, motion);
  root.append(burst, make('h1', { className: 'sr-only', textContent: `Top ${n}` }), title, box, line, row, make('img', { className: 'logo', src: logoUrl, alt: 'Spotify', width: 128 }));

  let beat = 0, breath = 0;
  let timers: number[] = [];
  const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
  const paint = () => paintBurst(burst, breath);

  function show(i: number) {
    timers.forEach(clearTimeout);
    timers = [];
    beat = i;
    const solo = i < n;
    box.className = `stagebox ${solo ? 'solo' : 'five'}`;
    box.replaceChildren(...(solo ? [guests[i]] : guests).map((g, k) => {
      const who = make('div', { className: 'who' });
      who.append(portrait(sheets, g.creature), ...(solo ? [silhouette(sheets, g.creature)] : []));
      const fig = make('figure');
      fig.style.setProperty('--d', `${k * 50}ms`);
      fig.append(who, make('figcaption', { textContent: g.name }));
      return fig;
    }));
    next.hidden = skip.hidden = !solo;
    walk.hidden = line.hidden = solo;
    if (!solo) { walk.focus({ preventScroll: true }); return; }
    if (still) { box.classList.add('lit'); return; } // reduced motion: no silhouette, and Next moves on
    later(900, () => box.classList.add('lit'));
    later(2300, () => show(i + 1));
  }
  function end(walkedIn: boolean) {
    timers.forEach(clearTimeout);
    clearInterval(breathing);
    removeEventListener('keydown', onKey, true);
    removeEventListener('resize', paint);
    root.remove();
    app.hidden = false;
    localStorage.setItem(KEY, '1');
    done(walkedIn);
  }
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); end(false); } };

  app.hidden = true;
  document.body.append(root);
  window.scrollTo(0, 0);
  paint();
  const breathing = window.setInterval(() => { if (!paused) { breath += 0.15; paint(); } }, 120);
  addEventListener('keydown', onKey, true);
  addEventListener('resize', paint);
  show(0);
  if (!walk.matches(':focus')) next.focus({ preventScroll: true });
}
