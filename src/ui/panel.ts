import type { ArtistRef, Release } from '../data/types';
import type { Source } from './source';
import { spriteOf, type CreatureId } from '../room/creatures';
import { drawCreature } from '../room/skeleton';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { mountPlayer, type Shown } from './player';
import { drawVinyl, VINYL } from './vinyl';
import logoUrl from '../assets/spotify/logo-white.svg';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);
const button = (text: string, run: () => void) => { const b = make('button', { type: 'button', textContent: text }); b.addEventListener('click', run); return b; };
const problemOf = (e: unknown) => (e instanceof ApiError ? e.kind : 'failed');
const year = (r: Release) => r.releaseDate.slice(0, 4);
const GROUPS = [['album', 'Albums'], ['single', 'Singles and EPs']] as const;

/** What the panel needs to know about the room. */
export type Hooks = {
  creatureOf(artistId: string): CreatureId | undefined;
  artistOf(c: CreatureId): ArtistRef | undefined;
  rename(c: CreatureId): void;
  leave(c: CreatureId): void;
};

/** Beside the room: an artist's records, or one album's songs. */
export function mountPanel(layout: HTMLElement, source: Source, sheets: Map<string, HTMLImageElement>, room: Hooks) {
  const side = make('aside', { className: 'side', hidden: true });
  side.setAttribute('aria-label', 'Artist');

  let artist: ArtistRef | null = null;
  let creature: CreatureId | undefined;
  let albumId = ''; // the album on screen, to find its record again on the way back
  let returnTo = ''; // selector of what opened the panel
  let ticket = 0; // a slow answer for an earlier click must not replace a newer one
  let records: Release[] = [];
  let recordsOf = '';
  let group: Release['kind'] = 'album';

  const back = button('< Records', () => void openCrate(artist!, returnTo, albumId));
  const mini = make('canvas', { className: 'mini', width: 108, height: 108 });
  mini.setAttribute('aria-hidden', 'true');
  const heading = make('h2', { tabIndex: -1 });
  const rename = button('Rename', () => room.rename(creature!));
  const leave = button('Back to roster', () => {
    const c = creature!;
    hide();
    room.leave(c);
    document.querySelector<HTMLElement>(`[data-creature="${c}"]`)?.focus();
  });
  const head = make('div', { className: 'head' });
  head.append(back, mini, heading, rename, leave, button('[x] Close', () => hide()));

  const albums = make('section', { className: 'albums' });
  albums.setAttribute('aria-label', 'Albums and singles');
  const tabs = make('div', { className: 'tabs' });
  tabs.setAttribute('role', 'group');
  tabs.setAttribute('aria-label', 'Show');
  const crate = make('div', { className: 'crate' });
  albums.append(tabs, crate);

  const player = mountPlayer(source.playback, (s) => openShown(s, returnTo));
  side.append(head, albums, player.view, player.strip, make('img', { className: 'logo', src: logoUrl, alt: 'Spotify', width: 128 }));
  layout.append(side);

  // one big record that pops up beside whichever spine you are on
  const record = make('canvas', { width: VINYL * 12, height: VINYL * 12 });
  drawVinyl(record.getContext('2d')!, 0, 0, 12, 0.6);
  const peekName = make('span');
  const peek = make('div', { className: 'peek' });
  peek.setAttribute('aria-hidden', 'true');
  peek.append(record, peekName);
  const lower = () => peek.classList.remove('on');
  const lift = (spine: HTMLElement, r: Release) => {
    peekName.textContent = `${r.name} (${year(r)})`;
    peek.classList.add('on');
    const box = crate.getBoundingClientRect(), row = spine.getBoundingClientRect();
    peek.style.top = `${Math.max(0, Math.min(row.top - box.top - peek.offsetHeight / 2, box.height - peek.offsetHeight))}px`;
  };

  function showRecords(focusId = '') {
    if (!records.length) { tabs.replaceChildren(); crate.replaceChildren(make('p', { textContent: 'No albums or singles to show.' })); return; }
    const kinds = GROUPS.filter(([k]) => records.some((x) => x.kind === k));
    if (!kinds.some(([k]) => k === group)) group = kinds[0][0];
    tabs.replaceChildren(...kinds.map(([k, label]) => {
      const t = button(label, () => { group = k; showRecords(); tabs.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus(); });
      t.setAttribute('aria-pressed', String(group === k));
      return t;
    }));
    const typed = (text: string, className = '') => { const s = make('span', { textContent: text, className }); s.setAttribute('aria-hidden', 'true'); return s; };
    const list = make('ul', { className: 'spines' });
    for (const r of records.filter((x) => x.kind === group)) {
      const b = make('button', { type: 'button', className: 'spine' });
      b.dataset.record = r.id;
      b.append(typed('|__'), make('span', { className: 'n', textContent: r.name }), ' ', typed('_'.repeat(120), 'fill'), make('span', { className: 'year', textContent: year(r) }), typed('__|', 'year'));
      b.addEventListener('mouseenter', () => lift(b, r));
      b.addEventListener('focus', () => lift(b, r));
      b.addEventListener('blur', lower);
      b.addEventListener('click', () => openAlbum(r, artist, returnTo));
      const li = make('li');
      li.append(b);
      list.append(li);
    }
    list.addEventListener('mouseleave', lower);
    lower();
    crate.replaceChildren(list, peek);
    if (focusId) list.querySelector<HTMLElement>(`[data-record="${focusId}"]`)?.focus();
  }
  crate.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const all = [...crate.querySelectorAll<HTMLElement>('.spine')], i = all.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    all[Math.max(0, Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
  });

  function drawHead() {
    const browsing = !albums.hidden;
    creature = artist ? room.creatureOf(artist.id) : undefined;
    back.hidden = browsing || !artist;
    mini.hidden = rename.hidden = leave.hidden = !browsing || !creature;
    if (!creature) return;
    const ctx = mini.getContext('2d')!;
    ctx.clearRect(0, 0, 108, 108);
    drawCreature(ctx, sheets.get(spriteOf(creature))!, 54, 102);
  }
  function present(view: 'crate' | 'album', from: string) {
    returnTo = from;
    layout.classList.add('open');
    side.hidden = false;
    albums.hidden = view !== 'crate';
    player.view.hidden = view !== 'album';
    drawHead();
    player.paint();
    // on a phone the panel sits under the room, so bring it into view
    if (matchMedia('(max-width: 999px)').matches) side.scrollIntoView();
  }

  async function openCrate(a: ArtistRef, from: string, focusId = '') {
    const mine = ++ticket;
    artist = a;
    heading.replaceChildren(make('a', { href: a.spotifyUrl, textContent: a.name }));
    present('crate', from);
    heading.focus({ preventScroll: true });
    if (recordsOf === a.id) { showRecords(focusId); return; }
    records = [];
    recordsOf = '';
    group = 'album';
    tabs.replaceChildren();
    crate.replaceChildren(make('p', { textContent: 'Loading…' }));
    try {
      const found = await source.releases(a);
      if (mine !== ticket) return;
      records = found;
      recordsOf = a.id;
      showRecords(focusId);
    } catch (e) {
      if (mine === ticket) crate.replaceChildren(Object.assign(make('p', { textContent: messageFor(problemOf(e)) }), { role: 'alert' }));
    }
  }

  function openShown(s: Shown, from: string) {
    ++ticket;
    artist = s.artist;
    albumId = s.release.id;
    heading.replaceChildren(artist ? make('a', { href: artist.spotifyUrl, textContent: artist.name }) : s.release.artists.map((a) => a.name).join(', '));
    present('album', from);
    player.show(s);
    player.focus();
  }
  /** The cover and title show at once; the songs follow as soon as Spotify answers. */
  function openAlbum(release: Release, by: ArtistRef | null, from: string) {
    openShown({ artist: by, release, tracks: null }, from);
    const mine = ticket;
    source.tracks(release).then(
      (tracks) => { if (mine === ticket) player.show({ artist: by, release, tracks }); },
      (e) => { if (mine === ticket) player.fail(problemOf(e)); },
    );
  }

  function hide() {
    if (side.hidden) return;
    ++ticket;
    layout.classList.remove('open');
    side.hidden = true;
    [...document.querySelectorAll<HTMLElement>(returnTo)].find((n) => n.offsetParent)?.focus();
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) hide(); // a card's Escape closes only the card
  });

  return {
    openCrate, openAlbum, hide,
    /** After the room changes: follow a renamed creature to its new artist. */
    sync() {
      if (side.hidden || !artist) return;
      const now = !albums.hidden && creature ? room.artistOf(creature) : undefined;
      if (now && now.id !== artist.id) void openCrate(now, `[data-artist="${now.id}"]`);
      else drawHead();
    },
  };
}
