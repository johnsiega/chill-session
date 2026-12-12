// The guided tour after "Walk in": creature, record, songs, wall. Its own chunk, loaded only when it runs.
import { driver, type Driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { Ripple } from 'mouse-animations';
import './tour.css';

const STOP = Symbol('stop');
const ARROW = '<path fill="#fff" stroke="#000" stroke-width="0.6" d="M1 1h1v1h1v1h1v1h1v1h1v1h1v1h1v1h1v1H6v1h1v2H5v-1H4V9H3v1H1z"/>';

/** Every frame is empty while it runs, and any real click outside its card ends it. It never starts a song. */
export async function startTour(closePanel: () => void) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let auto = !still, over = false;
  let spot: Driver | null = null;
  let advance = () => {};
  const ripple = new Ripple({ color: '#ffd25a', duration: 500, maxSize: 90 });
  ripple.disable(); // it switches itself on when made, and a click on a cover must not draw over it
  const cursor = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  cursor.setAttribute('viewBox', '0 0 10 12');
  cursor.setAttribute('aria-hidden', 'true');
  cursor.setAttribute('shape-rendering', 'crispEdges');
  cursor.classList.add('tour-cursor');
  cursor.innerHTML = ARROW;
  cursor.style.display = 'none';
  const card = Object.assign(document.createElement('div'), { className: 'tour-caption', hidden: true });
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Tour');
  let where: [number, number] = [innerWidth / 2, innerHeight * 0.7];

  const end = () => {
    if (over) return;
    over = true;
    advance(); // lets a waiting step finish and stop
    spot?.destroy();
    ripple.destroy();
    cursor.remove();
    card.remove();
    document.body.classList.remove('touring');
    removeEventListener('keydown', onKey, true);
    removeEventListener('pointerdown', takeOver, true);
    removeEventListener('click', takeOver, true);
    // the card had focus: hand it to the panel or the room, not the top of the page
    const q = (s: string) => document.querySelector<HTMLElement>(s);
    // focus was on the card or wherever the guide left it: the open panel first, else the room
    (q('.side:not([hidden]) h2') ?? q('.fan'))?.focus({ preventScroll: true });
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); end(); } }; // the panel stays open
  const takeOver = (e: Event) => { if (e.isTrusted && !(e.target as Element).closest('.driver-popover, .tour-caption')) end(); };

  const check = () => { if (over) throw STOP; };
  const wait = async (ms: number) => { await new Promise((ok) => setTimeout(ok, ms)); check(); };
  /** Waits for Next, or for the time to pass while the guide is driving. */
  const pause = async (ms: number) => {
    await new Promise<void>((ok) => {
      const timer = auto ? setTimeout(() => advance(), ms) : 0;
      advance = () => { clearTimeout(timer); advance = () => {}; ok(); };
    });
    check();
  };
  const next = () => { auto = false; advance(); };
  const find = async (selector: string) => {
    for (let i = 0; i < 60; i++) {
      check();
      const found = [...document.querySelectorAll<HTMLElement>(selector)].find((n) => n.offsetParent);
      if (found) return found;
      await wait(100);
    }
    end(); // nothing to show (an empty room, no records, a failed load): the tour just stops
    throw STOP;
  };
  const highlight = (element: Element, description: string) => {
    spot = driver({ popoverClass: 'typed', allowClose: false, overlayOpacity: 0.75, stagePadding: 8, stageRadius: 0, animate: !still });
    spot.highlight({
      element,
      popover: {
        description, showButtons: ['next', 'close'], nextBtnText: 'Next', onNextClick: next, onCloseClick: end, ...(innerWidth < 1000 && { side: 'top' as const }),
        onPopoverRender: (p) => { p.closeButton.textContent = 'Skip'; p.closeButton.setAttribute('aria-label', 'Skip'); p.footerButtons.prepend(p.closeButton); },
      },
    });
  };
  const unspot = () => { spot?.destroy(); spot = null; };
  const say = (text: string, buttons: [string, () => void][]) => {
    const words = Object.assign(document.createElement('p'), { textContent: text });
    const row = Object.assign(document.createElement('div'), { className: 'row' });
    row.append(...buttons.map(([label, run]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
      b.addEventListener('click', run);
      return b;
    }));
    card.replaceChildren(words, row);
    card.hidden = false;
    row.querySelector<HTMLElement>('button:last-child')?.focus({ preventScroll: true });
  };
  /** Moves the pointer there. On a cover it stops just below the corner, so it is never on the art. */
  const point = async (node: HTMLElement) => {
    node.scrollIntoView({ block: 'nearest' });
    if (still) return;
    const r = node.getBoundingClientRect(), onCover = node.classList.contains('cover');
    const to: [number, number] = onCover ? [r.right - 12, r.bottom + 3] : [r.left + Math.min(r.width / 2, 220), r.top + r.height * 0.6];
    if (cursor.style.display === 'none' && onCover) where = [to[0], to[1] + 120]; // come up from below, not across the wall
    cursor.style.display = '';
    const at = (p: [number, number]) => ({ transform: `translate(${p[0]}px, ${p[1]}px)` });
    await cursor.animate([at(where), at(to)], { duration: 800, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' }).finished;
    cursor.style.transform = at(to).transform;
    where = to;
    await wait(120);
  };
  const tap = async (node: HTMLElement, rippled = true) => {
    await point(node);
    check();
    if (!still) await cursor.animate([{ scale: 1 }, { scale: 0.85 }, { scale: 1 }], { duration: 160 }).finished;
    check();
    unspot();
    if (rippled && !still) ripple.enable();
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: where[0], clientY: where[1] }));
    ripple.disable();
    await wait(500);
  };

  document.body.classList.add('touring');
  document.body.append(cursor, card);
  addEventListener('keydown', onKey, true);
  addEventListener('pointerdown', takeOver, true);
  addEventListener('click', takeOver, true);

  try {
    await wait(400);
    const fan = await find('.fan');
    highlight(fan, 'These are your artists. Click one to dig through their records.');
    await pause(2200);
    await tap(fan);

    await find('.spine');
    highlight(await find('.crate'), matchMedia('(hover: hover)').matches ? 'Hover a record to see it. Click it to open its songs.' : 'Tap a record to open its songs.');
    await pause(1500);
    const spines = document.querySelectorAll<HTMLElement>('.spine'), record = spines[1] ?? spines[0];
    if (!still) { await point(record); record.dispatchEvent(new MouseEvent('mouseenter')); await wait(1200); }
    await tap(record);

    await find('.tracks button');
    highlight(await find('.songs'), 'Now pick a song. That click is yours: it moves your Spotify playback here.');
    const songs = document.querySelectorAll<HTMLElement>('.tracks button');
    await point(songs[2] ?? songs[0]);
    await pause(3500);
    unspot();
    cursor.style.display = 'none';

    closePanel();
    document.body.classList.remove('touring'); // nothing is dimmed now, so the covers can hang
    say('Your wall. Click a cover to go straight to its songs.', [['Skip', end], ['Next', next]]);
    const cover = await find('.cover');
    cover.scrollIntoView({ block: 'nearest' });
    await pause(2200);
    card.hidden = true;
    await tap(cover, false);
    cursor.style.display = 'none';
    say('The cover took you to its songs. That is the whole tour.', [['Done', end]]);
  } catch (e) {
    if (e !== STOP) { end(); throw e; }
  }
}
