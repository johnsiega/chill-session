import type { ArtistRef, Release } from '../data/types';
import type { Source } from './source';
import type { CreatureId } from '../room/creatures';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { attachFrame } from './typed';
import { mountPlayer } from './player';
import { drawVinyl, VINYL } from './vinyl';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);
const GROUPS = [['album', 'Albums'], ['single', 'Singles and EPs']] as const;

export function mountPanel(layout: HTMLElement, source: Source, sheets: Map<string, HTMLImageElement>) {
  const side = make('aside', { className: 'side', hidden: true });
  side.setAttribute('aria-label', 'Artist');
  const close = make('button', { type: 'button', className: 'close', textContent: '[x] Close' });
  const box = make('section', { className: 'albums framed' });
  box.setAttribute('aria-label', 'Albums and singles');
  const heading = make('h2', { tabIndex: -1 });
  const tabs = make('div', { className: 'tabs' });
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Jump to');
  const crate = make('div', { className: 'crate' });
  box.append(heading, tabs, crate);
  attachFrame(box, '=#', '#');
  side.append(close, box);
  const player = mountPlayer(side, source.playback, sheets);
  layout.append(side);

  let picked = 0; // a slow answer for an earlier record must not replace a newer one
  const pick = (r: Release) => {
    const mine = ++picked;
    source.tracks(r).then((ts) => { if (mine === picked) player.show(r, ts); }, (e) => { if (mine === picked) player.fail(e instanceof ApiError ? e.kind : 'failed'); });
  };

  let current: ArtistRef | null = null;
  let ticket = 0; // a slow answer for an earlier artist must not overwrite a newer one
  let records: Release[] = [];
  let front = 0;
  let lastWheel = 0;

  const peek = make('canvas', { className: 'peek', width: VINYL * 3, height: (VINYL / 2) * 3, hidden: true });
  peek.setAttribute('aria-hidden', 'true');
  drawVinyl(peek.getContext('2d')!, 0, 0, 3, -Math.PI / 2, VINYL / 2);
  const lift = (b: HTMLElement, on: boolean) => {
    b.classList.toggle('lifted', on);
    peek.hidden = !on;
    if (on) Object.assign(peek.style, { top: `${b.offsetTop - peek.height - 5}px`, left: `${b.offsetLeft + 32}px` });
  };
  const bringToFront = (i: number) => {
    front = Math.max(0, Math.min(records.length - 1, i));
    showCrate();
    crate.querySelector<HTMLElement>('.load')?.focus();
  };

  function showCrate() {
    peek.hidden = true;
    if (!records.length) { tabs.replaceChildren(); crate.replaceChildren(make('p', { textContent: 'No albums or singles to show.' })); return; }
    const r = records[front];
    tabs.replaceChildren(...GROUPS.filter(([k]) => records.some((x) => x.kind === k)).map(([k, label]) => {
      const t = make('button', { type: 'button', textContent: label });
      t.setAttribute('aria-pressed', String(r.kind === k));
      t.addEventListener('click', () => bringToFront(records.findIndex((x) => x.kind === k)));
      return t;
    }));
    const list = make('ol', { className: 'spine-list' });
    records.forEach((x, i) => {
      if (i === front) return;
      const b = make('button', { type: 'button', className: 'spine' });
      b.setAttribute('aria-label', `Bring ${x.name} to the front`);
      b.append(make('span', { textContent: '|__ ' }), make('span', { className: 'n', textContent: x.name }), make('span', { className: 'fill', textContent: ' ' + '_'.repeat(200) }), make('span', { textContent: '|' }));
      for (const [ev, on] of [['mouseenter', true], ['focus', true], ['mouseleave', false], ['blur', false]] as const) b.addEventListener(ev, () => lift(b, on));
      b.addEventListener('click', () => bringToFront(i));
      const li = make('li');
      li.append(b);
      list.append(li);
    });
    const shelf = make('div', { className: 'spines' });
    shelf.append(list, peek);
    const cover = make('a', { href: r.spotifyUrl, className: 'front-cover' });
    cover.append(make('img', { src: r.imageUrl, alt: `${r.name}, open in Spotify` }));
    const load = make('button', { type: 'button', className: 'load', textContent: 'Load into player' });
    load.setAttribute('aria-label', `Load into player: ${r.name}`); // starts with the visible words (WCAG 2.5.3)
    load.addEventListener('click', () => pick(r));
    const info = make('div', { className: 'front-info' });
    info.append(make('a', { href: r.spotifyUrl, className: 'name', textContent: r.name }), make('span', { className: 'year', textContent: r.releaseDate.slice(0, 4) }), load);
    const frontEl = make('div', { className: 'front' });
    frontEl.append(cover, info);
    frontEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (Date.now() - lastWheel < 200) return;
      lastWheel = Date.now();
      front = Math.max(0, Math.min(records.length - 1, front + Math.sign(e.deltaY)));
      showCrate();
    }, { passive: false });
    crate.replaceChildren(shelf, frontEl);
  }

  crate.addEventListener('keydown', (e) => {
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || !records.length) return;
    e.preventDefault();
    bringToFront(front + (e.key === 'ArrowDown' ? 1 : -1));
  });

  async function open(a: ArtistRef, creature: CreatureId) {
    current = a;
    const mine = ++ticket;
    layout.classList.add('open');
    side.hidden = false;
    player.setCreature(creature);
    heading.replaceChildren(make('a', { href: a.spotifyUrl, textContent: a.name }));
    tabs.replaceChildren();
    crate.replaceChildren(make('p', { textContent: 'Loading…' }));
    heading.focus();
    try {
      const rs = await source.releases(a);
      if (mine !== ticket) return;
      records = rs;
      front = 0;
      showCrate();
    } catch (e) {
      if (mine !== ticket) return;
      records = [];
      tabs.replaceChildren();
      const p = make('p', { textContent: messageFor(e instanceof ApiError ? e.kind : 'failed') });
      p.setAttribute('role', 'alert');
      crate.replaceChildren(p);
    }
  }

  function hide() {
    if (side.hidden) return;
    layout.classList.remove('open');
    side.hidden = true;
    document.querySelector<HTMLElement>(`[data-artist="${current?.id}"]`)?.focus();
  }
  close.addEventListener('click', hide);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) hide(); // a card's Escape closes only the card
  });
  return { open, side };
}
