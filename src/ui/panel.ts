import type { Artist, Release } from '../data/types';
import type { Source } from './source';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { attachFrame } from './typed';
import { mountPlayer } from './player';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export function mountPanel(layout: HTMLElement, source: Source) {
  const side = make('aside', { className: 'side', hidden: true });
  side.setAttribute('aria-label', 'Artist');
  const close = make('button', { type: 'button', className: 'close', textContent: '[x] Close' });
  const box = make('section', { className: 'albums framed' });
  box.setAttribute('aria-label', 'Albums and singles');
  const heading = make('h2', { tabIndex: -1 });
  const scroll = make('div', { className: 'scroll' });
  box.append(heading, scroll);
  attachFrame(box, '=#', '#');
  side.append(close, box);
  const player = mountPlayer(side, source.playback);
  let picked = 0; // a slow answer for an earlier cover must not replace a newer one
  const pick = (r: Release) => {
    const mine = ++picked;
    source.tracks(r).then((ts) => { if (mine === picked) player.show(r, ts); }, (e) => { if (mine === picked) player.fail(e instanceof ApiError ? e.kind : 'failed'); });
  };
  layout.append(side);

  let current: Artist | null = null;
  let ticket = 0; // a slow answer for an earlier artist must not overwrite a newer one

  const item = (r: Release) => {
    const cover = make('button', { type: 'button', className: 'release' });
    cover.setAttribute('aria-label', `Load ${r.name} into the player`);
    cover.append(make('img', { src: r.imageUrl, alt: '' }));
    cover.addEventListener('click', () => pick(r));
    const li = make('li');
    li.append(cover, make('a', { href: r.spotifyUrl, textContent: r.name }));
    return li;
  };

  async function open(a: Artist) {
    current = a;
    const mine = ++ticket;
    layout.classList.add('open');
    side.hidden = false;
    heading.replaceChildren(make('a', { href: a.spotifyUrl, textContent: a.name }));
    scroll.replaceChildren(make('p', { textContent: 'Loading…' }));
    heading.focus();
    try {
      const rs = await source.releases(a);
      if (mine !== ticket) return;
      const group = (kind: Release['kind'], title: string) => {
        const list = rs.filter((r) => r.kind === kind);
        if (!list.length) return [];
        const ul = make('ul', { className: 'releases' });
        ul.append(...list.map(item));
        return [make('h3', { textContent: title }), ul];
      };
      const body = [...group('album', 'Albums'), ...group('single', 'Singles and EPs')];
      scroll.replaceChildren(...(body.length ? body : [make('p', { textContent: 'No albums or singles to show.' })]));
    } catch (e) {
      if (mine !== ticket) return;
      const p = make('p', { textContent: messageFor(e instanceof ApiError ? e.kind : 'failed') });
      p.setAttribute('role', 'alert');
      scroll.replaceChildren(p);
    }
  }

  function hide() {
    if (side.hidden) return;
    layout.classList.remove('open');
    side.hidden = true;
    document.querySelector<HTMLElement>(`[data-artist="${current?.id}"]`)?.focus();
  }
  close.addEventListener('click', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  return { open, side };
}
