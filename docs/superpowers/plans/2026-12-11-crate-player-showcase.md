# Crate, Player, Showcase and Welcome: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to run this plan inline, task by task. Steps use checkbox (`- [ ]`) syntax.
> - John said to build straight through and check at the end, so don't stop for approval between tests or tasks. Still work test-first: write the test, run it and see it fail, then implement.
> - Stop only for a real blocker, or for steps that need John himself (signing in to Spotify).
> - Don't use subagent-driven mode.

**Goal:** turn the album box into a record crate, and the player into a creature holding a turning 8-bit record. Add a showcase under the room for naming creatures after artists, moving them in and out, and swapping the wall. Add a one-time sunbeam welcome.

**Architecture:**
- **Pure modules, unit-tested:** creatures, vinyl pixels, the wallpaper row, and the arrangement rules.
- **DOM modules, browser-tested with Spotify stubbed:** panel/crate, player, showcase, drag and welcome.
- **The arrangement** (creature → artist, who's in the room, the wall) is the single source the room draws from, saved in `localStorage`.

**Tech Stack:** Vite, TypeScript, Canvas 2D, Vitest, Playwright, axe. No new npm dependency.

**Spec:** `docs/superpowers/specs/2026-12-11-crate-player-showcase-design.md`. Read it first.

## Global Constraints

- **Covers:**
  - unaltered, whole and square;
  - 4 px corners (8 px from 1024 px wide) as seen on screen;
  - nothing drawn over them;
  - always a link to Spotify, either the cover itself or the name beside it.
- **The vinyl** is our own pixels, never album art, and never drawn over a cover. It turns at one steady speed while playing and stops when paused, never in time with the music.
- **Colours:**
  - black `#000000`, white `#FFFFFF` and dim `#999999` for general use;
  - red `#FF3B30` for the crate frame, headings and the vinyl label;
  - `#191414` for the player ground only;
  - `#FFD25A` for the welcome only.
- **Frames, spines and the sunbeam** are typed characters.
- **Not a game** (Spotify's Developer Policy): no unlocking, collecting, scores or challenges. All 13 creatures are available from the start.
- **Play/pause is the only playback control.**
- **Search runs only on submit**, with at least 2 characters and `limit=10`.
- **Tests never call real Spotify.** Unit tests have no network. Browser tests use `stubSpotify` or `stubNetwork`.
- **Never** read or commit `.env`, and spend no OpenRouter credit.
- **After each task:** run `npx tsc --noEmit -p .`, `npx vitest run` and `npx playwright test`; all must pass. Then commit with the session's `Co-Authored-By` line.
- **Accessible names used by tests:**

  | Name | What it is |
  |---|---|
  | `Pause motion`, `Sign out` | the room's buttons |
  | `Load <name> into the player` | the crate's load button |
  | `Bring <name> to the front` | a crate spine |
  | `Player` | the player region |
  | `Albums and singles` | the crate region |
  | `Your room`, `Roster` | the showcase lists |
  | `Swap <name> on the wall` | a wall frame |
  | `Hang <name>` | an album pick in the wall card |

## File map

| File | Part | Does |
|---|---|---|
| `src/room/creatures.ts` | 1 | The 13 creature ids, sprite file names, display names |
| `src/room/skeleton.ts` | 1 | Loads all creature sprites; `drawCreature` gets a scale |
| `src/room/scene.ts` | 1 | 5th fan spot; `wallpaperRow` (pure) |
| `src/room/render.ts` | 1 | `paint` takes the crew's creature ids |
| `src/ui/vinyl.ts` | 1 | `vinylPixels` (pure), `drawVinyl`, `drawHolder` |
| `src/ui/room.ts` | 1, 2 | Room column, bar, fit after the slide, full-width wallpaper; in Part 2 it draws from the arrangement |
| `src/ui/panel.ts` | 1 | The crate |
| `src/ui/player.ts` | 1 | Holder, song list, now-playing view, grow |
| `src/ui/inventory.ts` | 1 (deleted in 2) | Artist list and fan hit areas |
| `src/data/arrangement.ts` | 2 | The arrangement types, rules, checks, load and save (pure) |
| `src/data/live.ts`, `src/data/load.ts`, `src/data/types.ts` | 2 | Top 20 artists, all ranked albums, search mapping |
| `src/ui/source.ts`, `src/ui/live.ts`, `src/demo/source.ts`, `src/main.ts` | 2, 3 | Search, room options, welcome trigger |
| `src/ui/showcase.ts` | 2 | Your room, roster, wall row, credits, the cards |
| `src/ui/drag.ts` | 2 | Pointer drag with a click fallback |
| `src/ui/welcome.ts` | 3 | The sunbeam, reveal and tour |
| `src/ui/room.css` | all | Styles |
| `tests/e2e/spotify.ts` | all | Stub additions: `load()` helper, a 5th top album, search, the welcome flag |

---

# Part 1: layout fixes, the crate and the player

### Task 1: Five creatures in the room

**Files:**
- Create: `src/room/creatures.ts`, `tests/unit/creatures.test.ts`
- Modify: `src/room/skeleton.ts`, `src/room/render.ts`, `src/room/scene.ts`, `src/ui/room.ts`, `src/ui/inventory.ts`, `tests/e2e/demo.spec.ts`

- [ ] **Step 1: Write the failing tests.** `tests/unit/creatures.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { CREATURES, spriteOf, titleOf, isCreature } from '../../src/room/creatures';
import { FAN_SPOTS } from '../../src/room/scene';

describe('creatures', () => {
  it('lists the 13 characters of the pack, with sam once', () => {
    expect(CREATURES).toHaveLength(13);
    expect(CREATURES.slice(0, 5)).toEqual(['ghost', 'cat', 'frog', 'raptor', 'gelatine']);
    expect(spriteOf('sam')).toBe('samnormal');
    expect(spriteOf('frog')).toBe('frog');
    expect(titleOf('stareyes')).toBe('Stareyes');
    expect([isCreature('frog'), isCreature('samangy'), isCreature(3)]).toEqual([true, false, false]);
  });
  it('gives the room five fan spots', () => {
    expect(FAN_SPOTS).toHaveLength(5);
  });
});
```

Append this to `tests/e2e/demo.spec.ts`:

```ts
test('the demo room has five fans, one per artist', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('.fan')).toHaveCount(5);
});
```

- [ ] **Step 2: Run them and see them fail.** `npx vitest run tests/unit/creatures.test.ts` should fail with module not found, and `npx playwright test demo` should find 4 fans.
- [ ] **Step 3: Implement.** Create `src/room/creatures.ts`:

```ts
// The 13 "little weirdos" by pebonius (CC0). sam has four faces in the pack; we use the plain one.
export const CREATURES = ['ghost', 'cat', 'frog', 'raptor', 'gelatine', 'horseman', 'spook', 'pinkman', 'rockman', 'skull', 'stareyes', 'walter', 'sam'] as const;
export type CreatureId = (typeof CREATURES)[number];
export const spriteOf = (c: CreatureId) => (c === 'sam' ? 'samnormal' : c);
export const titleOf = (c: CreatureId) => c[0].toUpperCase() + c.slice(1);
export const isCreature = (x: unknown): x is CreatureId => (CREATURES as readonly unknown[]).includes(x);
```

In `src/room/skeleton.ts`:
- delete the line `export const CREATURES = ['ghost', 'cat', 'frog', 'raptor'] as const;`;
- change the glob to `import.meta.glob(['../assets/lpc/*.png', '../assets/weirdos/*.png'], …)`;
- give `drawCreature` a scale: change its signature to `drawCreature(ctx, img, x, y, S = 3)` and its last line to `sticker(ctx, px, 32, S, Math.round(x - 16 * S), Math.round(y - low * S));`.

In `src/room/render.ts`:
- import `drawCreature`, `drawSkeleton` and `YOU` from `./skeleton`, and `spriteOf` and `type CreatureId` from `./creatures`;
- change the signature to `paint(ctx, grid, sheets, crew: CreatureId[], step, pointer)`;
- replace the creature loop with:

```ts
  FAN_SPOTS.slice(0, crew.length).forEach((spot, n) => {
    const [fx, fy] = at(...spot);
    drawCreature(ctx, sheets.get(spriteOf(crew[n]))!, fx, fy - (pose(step, n + 1).hop ? 12 : 0));
  });
```

In `src/room/scene.ts`, set `export const FAN_SPOTS: [number, number][] = [[10, 19], [16, 19], [20, 14], [20, 8], [7, 3]];`. The 5th spot stands between the couch and the TV. In Step 5, check its name tag doesn't hide the rug label. If it does, try `[6, 4]`.

In `src/ui/room.ts`:
- import `CREATURES` and `type CreatureId` from `../room/creatures`, and drop `CREATURES` from the skeleton import;
- add `export type Member = { artist: Artist; creature: CreatureId };` (also import `type Artist`);
- replace `const fans = model.artists.slice(0, 4).map((a) => a.name);` with:

```ts
  const crew: Member[] = model.artists.slice(0, 5).map((artist, i) => ({ artist, creature: CREATURES[i] }));
  const fans = crew.map((m) => m.artist.name);
```
- in the canvas label, use `crew.map((m) => `a ${m.creature} (${m.artist.name} fan)`)`;
- call `mountInventory(col, stage, crew, model.albums, (m) => void panel.open(m.artist));`;
- in `draw`, pass `crew.map((m) => m.creature)` where `fans.length` was.

In `src/ui/inventory.ts`, change the signature to `mountInventory(el: HTMLElement, stage: HTMLElement, crew: Member[], albums: Album[], open: (m: Member) => void)`, importing `type Album` from `../data/types` and `type Member` from `./room`:
- the artist loop goes over `crew`, with button text `m.artist.name`, `dataset.artist = m.artist.id` and `open(m)`;
- the album loop goes over `albums`;
- the fan loop is `crew.slice(0, FAN_SPOTS.length).forEach((m, n) => { … hit.addEventListener('click', () => open(m)); … })`.

- [ ] **Step 4: Run everything.** All should pass.
- [ ] **Step 5: Look.** On the dev server `http://127.0.0.1:5173/?room=demo`, take a screenshot. There should be five creatures, and the fifth tag shouldn't cover the rug text. Then commit: `feat: a fifth fan and the full creature pack`.

### Task 2: Layout fixes: corner buttons, fit after the slide, full-width wallpaper, playing row

**Files:**
- Modify: `src/room/scene.ts`, `src/ui/room.ts` (full replacement below), `src/ui/room.css`, `tests/unit/scene.test.ts`, every e2e spec that uses `locator('canvas')`
- Create: `tests/e2e/layout.spec.ts`

- [ ] **Step 1: Write the failing tests.** Append to `tests/unit/scene.test.ts`:

```ts
import { wallpaperRow } from '../../src/room/scene';

describe('wallpaperRow', () => {
  const names = ['Kendrick Lamar', 'Hev Abi'];
  it('matches the room’s own wallpaper from column 0', () => {
    const unit = names.join('  ♪  ') + '  ♫  ', old = unit.repeat(20);
    expect(wallpaperRow(names, 14, 0, 140)).toBe(old.slice((14 * 7) % 30, (14 * 7) % 30 + 140));
  });
  it('continues to the left of the room without a seam', () => {
    expect(wallpaperRow(names, 11, -5, 5) + wallpaperRow(names, 11, 0, 9)).toBe(wallpaperRow(names, 11, -5, 14));
  });
});
```

Create `tests/e2e/layout.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('Pause motion and Sign out sit in the room’s top-right corner', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  const col = (await page.locator('.room-col').boundingBox())!, room = (await page.locator('canvas.room').boundingBox())!;
  for (const name of ['Pause motion', 'Sign out']) {
    const b = (await page.getByRole('button', { name }).boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(col.x + col.width + 1);
    expect(b.x).toBeGreaterThan(col.x + col.width / 2);
    expect(b.y + b.height).toBeLessThanOrEqual(room.y + 1);
  }
});

test('after the slide the room fits its column, centred in it', async ({ page }) => {
  await page.setViewportSize({ width: 1750, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect.poll(async () => {
    const col = (await page.locator('.room-col').boundingBox())!, room = (await page.locator('canvas.room').boundingBox())!;
    return room.width <= col.width + 1 && Math.abs(room.x - col.x - (col.x + col.width - room.x - room.width)) < 2;
  }).toBe(true);
});

test('the name wallpaper fills the room column beside the room', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect.poll(() => page.locator('.scene').evaluate((e) => getComputedStyle(e).backgroundImage)).toMatch(/^url\("data:image\/png/);
  const scene = (await page.locator('.scene').boundingBox())!, col = (await page.locator('.room-col').boundingBox())!;
  expect(Math.abs(scene.width - col.width)).toBeLessThan(1);
});
```

In every e2e spec, replace `locator('canvas')` with `locator('canvas.room')`. That's demo, fit, motion and panel. Later tasks add more canvases.

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** In `src/room/scene.ts`, add this, and in `buildScene` use `text(g, 0, r, wallpaperRow(names, r, 0, g.w), '#3a3a3a')` in place of the `row.slice(...)` line (delete `row`):

```ts
/** One row of the name wallpaper, from any column, including negative ones left of the room. */
export function wallpaperRow(names: string[], r: number, from: number, count: number): string {
  const unit = names.join('  ♪  ') + '  ♫  ', L = unit.length, start = ((r * 7) % 30) + from;
  let s = '';
  for (let j = 0; j < count; j++) s += unit[(((start + j) % L) + L) % L];
  return s;
}
```

Replace `src/ui/room.ts` with this. It's the same as now, plus the new markup, the fit, the wallpaper and the bar placement:

```ts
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
  const panel = mountPanel(layout, source);
  mountInventory(col, stage, crew, model.albums, (m) => void panel.open(m.artist));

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
```

In `src/ui/room.css`, replace the `.bar` rule and the playing-row rule, and add the scene:

```css
.bar { display: flex; gap: 0.5rem; justify-content: flex-end; padding: 0.5rem 0.75rem; }
.bar button { padding: 0.2rem 0.75ch; font-size: 13px; }
.scene { position: relative; background-repeat: no-repeat; background-position: 0 0; }
.tracks button[aria-current="true"] { font-weight: bold; }
.tracks button[aria-current="true"] span:first-child::before { content: '> '; }
```

The old `.tracks button[aria-current="true"]::before` rule must be deleted: as a flex item it pushed the name to the middle.

- [ ] **Step 4: Run everything.** All should pass.
- [ ] **Step 5: Look and commit.** Screenshot the demo at 1600 px wide, closed and open, and check there are no black bars beside the room. Commit: `fix: room buttons in its corner, fit after the slide, full-width wallpaper`.

### Task 3: The 8-bit vinyl

**Files:**
- Create: `src/ui/vinyl.ts`, `tests/unit/vinyl.test.ts`

- [ ] **Step 1: Write the failing test** `tests/unit/vinyl.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { vinylPixels, VINYL } from '../../src/ui/vinyl';

describe('vinylPixels', () => {
  const at = (px: (string | null)[], x: number, y: number) => px[y * VINYL + x];
  it('is a round record: white spindle, red label, dark grooves, clear corners', () => {
    const px = vinylPixels(VINYL, 0);
    expect(px).toHaveLength(VINYL * VINYL);
    expect(at(px, 11, 11)).toBe('#ffffff');
    expect(at(px, 11, 14)).toBe('#ff3b30');
    expect(['#1a1a1a', '#3a3a3a']).toContain(at(px, 11, 20));
    expect(at(px, 0, 0)).toBeNull();
  });
  it('has a light sheen that moves with the angle, so it can turn', () => {
    expect(at(vinylPixels(VINYL, 0), 21, 11)).toBe('#5a5a5a');
    expect(at(vinylPixels(VINYL, Math.PI), 21, 11)).not.toBe('#5a5a5a');
  });
});
```

- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement** `src/ui/vinyl.ts`:

```ts
// Our own 8-bit record, drawn in code. It is never album art and never goes over a cover.
import { drawCreature } from '../room/skeleton';

export const VINYL = 24;

export function vinylPixels(size: number, angle: number): (string | null)[] {
  const out: (string | null)[] = [], c = (size - 1) / 2, R = size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x - c, dy = y - c, d = Math.hypot(dx, dy);
    if (d > R - 0.5) out.push(null);
    else if (d < 1) out.push('#ffffff');
    else if (d < R * 0.3) out.push('#ff3b30');
    else {
      const off = Math.abs(((((Math.atan2(dy, dx) - angle) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      out.push(off < 0.35 ? '#5a5a5a' : Math.floor(d) % 2 ? '#3a3a3a' : '#1a1a1a');
    }
  }
  return out;
}

/** Draws the record with S-pixel squares; `rows` < VINYL draws only the top part (the crate's peek). */
export function drawVinyl(ctx: CanvasRenderingContext2D, x0: number, y0: number, S: number, angle: number, rows = VINYL) {
  vinylPixels(VINYL, angle).forEach((colour, k) => {
    const y = Math.floor(k / VINYL);
    if (!colour || y >= rows) return;
    ctx.fillStyle = colour;
    ctx.fillRect(x0 + (k % VINYL) * S, y0 + y * S, S, S);
  });
}

/** The artist's creature, holding the record in front of its lower body. */
export function drawHolder(canvas: HTMLCanvasElement, sprite: HTMLImageElement, angle: number) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const feet = canvas.height - 12;
  drawCreature(ctx, sprite, canvas.width / 2, feet);
  drawVinyl(ctx, canvas.width / 2 - (VINYL * 3) / 2, feet - 66, 3, angle);
}
```

- [ ] **Step 4: Run everything.**
- [ ] **Step 5: Commit:** `feat: an 8-bit record drawn in code`.

### Task 4: The crate

**Files:**
- Replace: `src/ui/panel.ts`, `tests/e2e/panel.spec.ts`
- Modify: `src/ui/room.ts` (two lines), `src/ui/player.ts` (temporary signature), `src/ui/room.css`, `tests/e2e/spotify.ts`, `tests/e2e/player.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/console.spec.ts`, `tests/e2e/hosts.spec.ts`

- [ ] **Step 1: Write the failing tests.** Add the `load` helper to `tests/e2e/spotify.ts`:

```ts
/** Brings a release to the crate's front if needed, then loads it into the player. */
export async function load(page: Page, name: string) {
  const spine = page.getByRole('button', { name: `Bring ${name} to the front` });
  if (await spine.count()) await spine.click();
  await page.getByRole('button', { name: `Load ${name} into the player` }).click();
}
```

In `player.spec.ts`, `a11y.spec.ts`, `console.spec.ts` and `hosts.spec.ts`:
- replace every `await page.getByRole('button', { name: 'Load First Light into the player' }).click();` with `await load(page, 'First Light');`;
- import `load` from `./spotify`.

Replace `tests/e2e/panel.spec.ts`:

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';

const roomAndSide = async (page: Page) => ({ room: (await page.locator('canvas.room').boundingBox())!, side: (await page.locator('.side').boundingBox())! });
const crate = (page: Page) => page.getByRole('region', { name: 'Albums and singles' });

test('clicking a fan slides the room left and fills the crate: newest album in front, the rest as spines', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const before = (await page.locator('canvas.room').boundingBox())!;
  await page.locator('.fan').first().click();
  const box = crate(page);
  await expect(box.getByRole('heading', { level: 2 })).toHaveText(ARTISTS[0].name);
  await expect(box.locator('.front .name')).toHaveText('Second Wind');
  await expect(box.locator('.front .year')).toHaveText('2022');
  await expect(box.locator('.spine .n')).toHaveText(['First Light', 'Night Bus']);
  await expect(box.getByRole('group', { name: 'Jump to' }).getByRole('button')).toHaveText(['Albums', 'Singles and EPs']);
  await expect(box.getByRole('button', { name: 'Load Second Wind into the player' })).toBeVisible();
  await expect.poll(async () => { const { room, side } = await roomAndSide(page); return room.x + room.width <= side.x + 1 && room.width < before.width; }).toBe(true);
  await expect(box.locator('.frame.top')).toHaveText(/^\+[=#]+\+$/);
});

test('a spine lifts on hover with the record peeking out, and a click brings it to the front', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  const box = crate(page), spine = box.getByRole('button', { name: 'Bring First Light to the front' });
  await spine.hover();
  await expect(spine).toHaveClass(/lifted/);
  await expect(box.locator('canvas.peek')).toBeVisible();
  await spine.click();
  await expect(box.locator('.front .name')).toHaveText('First Light');
  await expect(box.locator('.spine .n')).toHaveText(['Second Wind', 'Night Bus']);
});

test('arrow keys flip the crate and the tabs jump to a group', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  const box = crate(page), front = box.locator('.front .name');
  await box.locator('.load').focus();
  await page.keyboard.press('ArrowDown');
  await expect(front).toHaveText('First Light');
  await page.keyboard.press('ArrowDown');
  await expect(front).toHaveText('Night Bus');
  await page.keyboard.press('ArrowUp');
  await expect(front).toHaveText('First Light');
  await box.getByRole('button', { name: 'Singles and EPs' }).click();
  await expect(front).toHaveText('Night Bus');
  await expect(box.getByRole('button', { name: 'Singles and EPs' })).toHaveAttribute('aria-pressed', 'true');
  await box.getByRole('button', { name: 'Albums' }).click();
  await expect(front).toHaveText('Second Wind');
});

test('Escape slides the room back, centred, and returns focus to the artist', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const artist = page.locator(`[data-artist="${ARTISTS[1].id}"]`);
  await artist.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.albums h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).toBeHidden();
  await expect(artist).toBeFocused();
  await expect.poll(async () => {
    const room = (await page.locator('canvas.room').boundingBox())!, space = await page.evaluate(() => document.documentElement.clientWidth);
    return Math.abs(room.x - (space - room.x - room.width));
  }).toBeLessThan(1);
});

test('the Close button closes the panel too', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: '[x] Close' }).click();
  await expect(page.locator('.side')).toBeHidden();
});

test('on a phone the crate stacks under the room, and a tap brings a record to the front', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.spine')).toHaveCount(2);
  const { room, side } = await roomAndSide(page);
  expect(side.y).toBeGreaterThanOrEqual(room.y + room.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Bring Night Bus to the front' }).click();
  await expect(page.locator('.front .name')).toHaveText('Night Bus');
});

for (const [width, radius] of [[1280, 8], [390, 4]] as const) {
  test(`the front cover is unaltered with ${radius}px corners at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page);
    await page.goto('/?room=me');
    await page.locator('.fan').first().click();
    const img = page.locator('.front-cover img');
    await img.scrollIntoViewIfNeeded();
    await expect(page.locator('.front-cover')).toHaveAttribute('href', 'https://open.spotify.com/album/al2');
    expect(await img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }; }))
      .toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
  });
}

test('a used-up quota shows its message in the crate, and the room stays', async ({ page }) => {
  await stubSpotify(page, { fail: { '/artists/ar1/albums': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums [role="alert"]')).toHaveText("Spotify's limit for this app is used up. Try again later.");
  await expect(page.locator('a.cover')).toHaveCount(3);
});

test('the demo room opens the crate too (empty until /save-demo fills it)', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums')).toContainText('No albums or singles to show.');
});
```

- [ ] **Step 2: Run them and see them fail.** `npx playwright test panel`.
- [ ] **Step 3: Implement.** Replace `src/ui/panel.ts`:

```ts
import type { Artist, Release } from '../data/types';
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

  let current: Artist | null = null;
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
    if (on) Object.assign(peek.style, { top: `${b.offsetTop - peek.height + 6}px`, left: `${b.offsetLeft + 32}px` });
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
    load.setAttribute('aria-label', `Load ${r.name} into the player`);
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

  async function open(a: Artist, creature: CreatureId) {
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
```

In `src/ui/room.ts`:
- change `mountPanel(layout, source)` to `mountPanel(layout, source, sheets)`;
- change `(m) => void panel.open(m.artist)` to `(m) => void panel.open(m.artist, m.creature)`.

In `src/ui/player.ts` for now:
- change the signature to `mountPlayer(host: HTMLElement, playback: Playback | null, _sheets: Map<string, HTMLImageElement>)`;
- add `setCreature() {}` to the returned object.

Task 5 replaces this file.

In `src/ui/room.css`:
- delete the `.albums .scroll`, `.releases`, `.release` and `.releases a` rules, and both `.release img` rules;
- change `.albums` to `.albums { display: grid; grid-template-rows: auto auto minmax(0, 1fr); background: #000; }`;
- add:

```css
.tabs { display: flex; gap: 1ch; margin-bottom: 0.5rem; }
.tabs button { padding: 0.1rem 0.75ch; border-color: #ff3b30; color: #ff3b30; }
.tabs button[aria-pressed="true"] { background: #ff3b30; color: #000; }
.crate { display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: 0.75rem; min-height: 0; }
.spines { position: relative; overflow-y: auto; padding-top: 2.25rem; min-height: 4.5rem; }
.spine-list { list-style: none; margin: 0; padding: 0; }
.spine { display: flex; width: 100%; padding: 0; border: 0; background: none; white-space: nowrap; overflow: hidden; text-align: left; transition: transform 0.15s; user-select: none; }
.spine .fill { flex: 1; overflow: hidden; color: #999; }
.spine.lifted { transform: translateY(-0.4em); }
.peek { position: absolute; pointer-events: none; image-rendering: pixelated; }
.front { display: grid; grid-template-columns: minmax(96px, 160px) 1fr; gap: 1rem; align-items: end; }
.front-cover img { display: block; width: 100%; aspect-ratio: 1; border-radius: 4px; }
@media (min-width: 1024px) { .front-cover img { border-radius: 8px; } }
.front-info { display: grid; gap: 0.25rem; justify-items: start; }
.front-info .name { color: #fff; font-weight: bold; overflow-wrap: anywhere; }
.front-info .year { color: #999; }
```

- [ ] **Step 4: Run everything.** All should pass. The player specs pass through `load()`.
- [ ] **Step 5: Look and commit.** Screenshot the open crate at 1600 px and 390 px, with a spine hovered. Commit: `feat: the album box becomes a record crate`.

### Task 5: The player: creature holding the record, now-playing view, grow

**Files:**
- Replace: `src/ui/player.ts`, `tests/e2e/player.spec.ts`
- Modify: `src/ui/room.css`

- [ ] **Step 1: Write the failing tests.** Replace `tests/e2e/player.spec.ts`:

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, load } from './spotify';

const sdk = (page: Page) => page.evaluate(() => (window as unknown as { __sdk: { calls: string[] } }).__sdk.calls);
const emit = (page: Page, state: unknown) => page.evaluate((s) => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', s), state);
const halfway = { paused: false, position: 92_500, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } };
const player = (page: Page) => page.getByRole('region', { name: 'Player' });
const holder = (page: Page) => page.locator('.player canvas.holder').evaluate((c: HTMLCanvasElement) => c.toDataURL());
const start = async (page: Page) => {
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await player(page).getByRole('button', { name: /02 Halfway/ }).click();
  await emit(page, halfway);
};

test('before an album the artist’s creature holds a still record over a hint', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(player(page)).toContainText('Pick an album from the crate');
  await expect(player(page).locator('canvas.holder')).toBeVisible();
});

test('loading an album lists its songs, and clicking one plays it in this browser', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  const p = player(page);
  await expect(p.locator('.tracks button')).toHaveText([/^01 Opening\s*3:05$/, /^02 Halfway\s*3:05$/, /^03 Closing\s*3:05$/]);
  await expect(p.getByRole('link', { name: 'First Light', exact: true })).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  await expect(p.getByRole('img', { name: 'Spotify', exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
  await p.getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays).toEqual([{ device: 'dev1', body: { context_uri: 'spotify:album:al1', offset: { uri: 'spotify:track:tr2' } } }]);
  expect(await sdk(page)).toContain('activate');
});

test('a playing song grows the player into the now-playing view, and Songs goes back to the list', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await start(page);
  const p = player(page);
  await expect(p.locator('.now-title')).toHaveText('Halfway');
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await expect(p.locator('.progress')).toHaveText(/^=====-----\s+1:3\d \/ 3:05$/);
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  await expect.poll(async () => (await p.boundingBox())!.height / (await page.locator('.albums').boundingBox())!.height).toBeGreaterThan(1.6);
  await p.getByRole('button', { name: 'Songs' }).click();
  await expect(p.locator('[aria-current="true"]')).toContainText('Halfway');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
});

test('the now-playing cover is whole, linked and has 8px corners at 1280px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await stubSpotify(page);
  await start(page);
  const img = player(page).locator('.now .cover-link img');
  await expect(player(page).locator('.now .cover-link')).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  expect(await img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5 }; }))
    .toEqual({ transform: 'none', filter: 'none', radius: 8, square: true });
});

test('the record turns while playing and stops when paused; Pause sends a toggle', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  const a = await holder(page);
  await expect.poll(() => holder(page)).not.toBe(a);
  await emit(page, { ...halfway, paused: true });
  await page.waitForTimeout(150);
  const b = await holder(page);
  await page.waitForTimeout(400);
  expect(await holder(page)).toBe(b);
  await emit(page, halfway);
  await player(page).getByRole('button', { name: 'Pause', exact: true }).click();
  expect(await sdk(page)).toContain('toggle');
});

test('closing the panel keeps the music going, and reopening shows the same song', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  expect(await sdk(page)).not.toContain('toggle');
  await page.locator('.fan').nth(1).click();
  await expect(player(page).locator('.now-title')).toHaveText('Halfway');
});

test('a free account sees the Premium notice and cannot start songs', async ({ page }) => {
  await stubSpotify(page, { sdk: 'free' });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await expect(player(page)).toContainText('Playing here needs Spotify Premium.');
  await expect(player(page).locator('.tracks button').first()).toBeDisabled();
});

test('a paused song stills the room and a playing one starts it, at the room’s own beat', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await emit(page, { ...halfway, paused: true });
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeHidden();
  await emit(page, halfway);
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
});

test('a song Spotify refuses leaves you signed in and the player usable', async ({ page }) => {
  await stubSpotify(page, { fail: { '/me/player/play': { status: 403, body: { error: { status: 403, reason: 'UNKNOWN' } } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await player(page).getByRole('button', { name: /02 Halfway/ }).click();
  await expect(player(page)).toContainText("Spotify didn't answer. Try again later.");
  await expect(player(page).getByRole('button', { name: /01 Opening/ })).toBeEnabled();
  await expect(page).toHaveURL(/room=me/);
});
```

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.** Replace `src/ui/player.ts`:

```ts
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
    holder = make('canvas', { className: 'holder', width: 160, height: 150 });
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
  const artistLinks = (r: Release) => {
    const p = make('p', { className: 'names' });
    r.artists.forEach((a, i) => { if (i) p.append(', '); p.append(make('a', { href: a.spotifyUrl, textContent: a.name })); });
    return p;
  };
  const coverLink = (r: Release, cls: string) => {
    const a = make('a', { href: r.spotifyUrl, className: cls });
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
      row.append(brand());
      const songs = make('button', { type: 'button', className: 'songs', textContent: 'Songs' });
      songs.addEventListener('click', () => { view = 'list'; render(); body.querySelector<HTMLElement>('[aria-current="true"]')?.focus(); });
      const now = make('div', { className: 'now' });
      now.append(figure(), coverLink(r, 'cover-link'), make('h3', { className: 'now-title', textContent: tracks.find((t) => t.uri === s.trackUri)?.name ?? s.trackName }), artistLinks(r), row, n, songs);
      body.replaceChildren(now);
    } else {
      const names = make('p', { className: 'names' });
      names.append(make('a', { href: r.spotifyUrl, textContent: r.name }), make('br'));
      r.artists.forEach((a, i) => { if (i) names.append(', '); names.append(make('a', { href: a.spotifyUrl, textContent: a.name })); });
      const head = make('div', { className: 'head' });
      head.append(coverLink(r, 'cover-link'), names, brand());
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
    fail(p: Problem) { release = null; tracks = []; toggle = null; host.classList.remove('playing'); body.replaceChildren(Object.assign(make('p', { textContent: messageFor(p) }), { role: 'alert' })); },
    setCreature(c: CreatureId) { creature = c; drawFigure(); },
  };
}
```

Add to `src/ui/room.css`:

```css
.player .hint { text-align: center; color: #999; }
.holder { display: block; margin: 0 auto; image-rendering: pixelated; }
.now { display: grid; justify-items: center; gap: 0.5rem; text-align: center; }
.now .cover-link img { width: min(60vw, 240px); height: auto; aspect-ratio: 1; }
.now-title { margin: 0; font-size: 1.25rem; }
.now .controls { justify-content: center; flex-wrap: wrap; }
@media (min-width: 1000px) { .side.playing { grid-template-rows: auto minmax(0, 1fr) minmax(0, 2fr); } }
```

The existing `.player .cover-link img` rule supplies the 4/8 px corners. `.now .cover-link img` only changes the size.

- [ ] **Step 4: Run everything.** All should pass.
- [ ] **Step 5: Look and commit.** In the browser pane, using the stubbed look (dev server, `?room=demo`, open a fan), screenshot the "Pick an album from the crate" state. Commit: `feat: the creature holds a turning record; the player grows while a song plays`.

### Task 6: Part 1 checks

**Files:**
- Modify: `tests/e2e/a11y.spec.ts`, `tests/e2e/console.spec.ts`

- [ ] **Step 1: Add the tests.**
  - **a11y:** "the crate with a lifted spine has no serious or critical axe violations" (open a fan, hover the first spine, run axe), and "the now-playing view has no serious or critical axe violations" (start a song as in `player.spec`'s `start`, then run axe).
  - **console:** add the same now-playing flow to the live-room console test.
- [ ] **Step 2: Run them.** If they pass on the first run, say so in the report. Fix any violations.
- [ ] **Step 3: Run everything:** `npm test`, `npx playwright test`, `npm run build`, `npm run check:repo`.
- [ ] **Step 4: Screenshots.** Take them at 1600 px and 390 px, for the demo closed, the crate open, and the player's hint state. Keep them for the final report.
- [ ] **Step 5: Commit:** `test: accessibility and console for the crate and player`.

---

# Part 2: the showcase

### Task 7: The arrangement rules (pure)

**Files:**
- Create: `src/data/arrangement.ts`, `tests/unit/arrangement.test.ts`

- [ ] **Step 1: Write the failing test** `tests/unit/arrangement.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { defaults, nameCreature, unname, addToRoom, toRoster, hang, check, loadArrangement, saveArrangement, type ArtistRef, type AlbumRef } from '../../src/data/arrangement';

const artist = (id: string): ArtistRef => ({ id, name: `Artist ${id}`, spotifyUrl: `https://open.spotify.com/artist/${id}` });
const album = (id: string): AlbumRef => ({ id, name: `Album ${id}`, imageUrl: `https://i.scdn.co/image/${id}`, spotifyUrl: `https://open.spotify.com/album/${id}`, artistNames: ['X'] });
const top = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map(artist), albums = ['b1', 'b2', 'b3', 'b4'].map(album);
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage; };

describe('defaults', () => {
  it('puts the top 5 in the room as the first five creatures and the top 3 albums on the wall', () => {
    const d = defaults(top, albums);
    expect(d.room).toEqual(['ghost', 'cat', 'frog', 'raptor', 'gelatine']);
    expect(d.names.frog).toEqual(artist('a3'));
    expect(d.names.horseman).toBeUndefined();
    expect(d.wall.map((w) => w.id)).toEqual(['b1', 'b2', 'b3']);
  });
  it('copes with fewer than 5 artists', () => {
    expect(defaults(top.slice(0, 2), albums).room).toEqual(['ghost', 'cat']);
  });
});

describe('naming', () => {
  it('names a creature, and moves the name if another creature had it', () => {
    const a = nameCreature(defaults(top, albums), 'horseman', artist('a3'));
    expect(a.names.horseman).toEqual(artist('a3'));
    expect(a.names.frog).toBeUndefined();
    expect(a.room).toEqual(['ghost', 'cat', 'raptor', 'gelatine']);
  });
  it('removing a name sends the creature to the roster', () => {
    const a = unname(defaults(top, albums), 'cat');
    expect(a.names.cat).toBeUndefined();
    expect(a.room).not.toContain('cat');
  });
});

describe('the room', () => {
  const four = toRoster(defaults(top, albums), 'gelatine');
  it('only takes named creatures, and at most 5', () => {
    expect(addToRoom(four, 'horseman')).toBe('unnamed');
    const named = nameCreature(four, 'horseman', artist('a6'));
    const five = addToRoom(named, 'horseman');
    expect(five).not.toBeTypeOf('string');
    expect((five as typeof four).room).toEqual(['ghost', 'cat', 'frog', 'raptor', 'horseman']);
    expect(addToRoom(nameCreature(five as typeof four, 'spook', artist('a5')), 'spook')).toBe('full');
  });
  it('dropping onto an occupied spot swaps: a roster creature takes it, a room creature trades places', () => {
    const named = nameCreature(defaults(top, albums), 'horseman', artist('a6'));
    expect((addToRoom(named, 'horseman', 1) as typeof named).room).toEqual(['ghost', 'horseman', 'frog', 'raptor', 'gelatine']);
    expect((addToRoom(named, 'gelatine', 0) as typeof named).room).toEqual(['gelatine', 'cat', 'frog', 'raptor', 'ghost']);
  });
  it('a drop past the last creature adds at the end', () => {
    const named = nameCreature(four, 'horseman', artist('a6'));
    expect((addToRoom(named, 'horseman', 4) as typeof named).room.at(-1)).toBe('horseman');
  });
});

describe('the wall', () => {
  it('hangs an album in one frame', () => {
    expect(hang(defaults(top, albums), 1, album('b4')).wall.map((w) => w.id)).toEqual(['b1', 'b4', 'b3']);
  });
});

describe('check and saving', () => {
  const fallback = defaults(top, albums);
  it('drops unknown creatures and duplicate artists, keeps only named creatures in the room, caps at 5', () => {
    const raw = { names: { ghost: artist('a1'), cat: artist('a1'), dragon: artist('a2'), frog: artist('a3'), spook: artist('a4'), skull: artist('a5'), walter: artist('a6'), sam: { id: 7 } }, room: ['ghost', 'cat', 'dragon', 'frog', 'spook', 'skull', 'walter', 'ghost'], wall: fallback.wall };
    const a = check(raw, fallback);
    expect(Object.keys(a.names).sort()).toEqual(['frog', 'ghost', 'skull', 'spook', 'walter']);
    expect(a.room).toEqual(['ghost', 'frog', 'spook', 'skull', 'walter']);
  });
  it('falls back for a broken wall or unreadable data', () => {
    expect(check({ names: {}, room: [], wall: [album('b1')] }, fallback).wall).toEqual(fallback.wall);
    expect(check('nonsense', fallback)).toBe(fallback);
    const s = memory();
    s.setItem('k', '{not json');
    expect(loadArrangement(s, 'k', fallback)).toBe(fallback);
  });
  it('round-trips through storage, and uses the fallback when nothing is saved', () => {
    const s = memory();
    expect(loadArrangement(s, 'k', fallback)).toBe(fallback);
    const a = nameCreature(fallback, 'walter', artist('a6'));
    saveArrangement(s, 'k', a);
    expect(loadArrangement(s, 'k', fallback)).toEqual(a);
  });
});
```

- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement** `src/data/arrangement.ts`:

```ts
// Who is named after whom, who is in the room, and what hangs on the wall. Pure; storage is passed in.
import { CREATURES, isCreature, type CreatureId } from '../room/creatures';

export type ArtistRef = { id: string; name: string; spotifyUrl: string };
export type AlbumRef = { id: string; name: string; imageUrl: string; spotifyUrl: string; artistNames: string[] };
export type Arrangement = { names: Partial<Record<CreatureId, ArtistRef>>; room: CreatureId[]; wall: AlbumRef[] };
export type Refusal = 'full' | 'unnamed';
export const ROOM_MAX = 5;

// Copies only the fields we keep, so a whole Spotify object never ends up in storage.
const artistRef = (a: ArtistRef): ArtistRef => ({ id: a.id, name: a.name, spotifyUrl: a.spotifyUrl });
const albumRef = (a: AlbumRef): AlbumRef => ({ id: a.id, name: a.name, imageUrl: a.imageUrl, spotifyUrl: a.spotifyUrl, artistNames: [...a.artistNames] });

export function defaults(artists: ArtistRef[], albums: AlbumRef[]): Arrangement {
  const names: Arrangement['names'] = {};
  const room = artists.slice(0, ROOM_MAX).map((a, i) => { names[CREATURES[i]] = artistRef(a); return CREATURES[i]; });
  return { names, room, wall: albums.slice(0, 3).map(albumRef) };
}

export function nameCreature(a: Arrangement, c: CreatureId, artist: ArtistRef): Arrangement {
  const names = { ...a.names };
  let room = a.room;
  for (const k of Object.keys(names) as CreatureId[]) {
    if (k !== c && names[k]!.id === artist.id) { delete names[k]; room = room.filter((x) => x !== k); }
  }
  names[c] = artistRef(artist);
  return { ...a, names, room };
}

export function unname(a: Arrangement, c: CreatureId): Arrangement {
  const names = { ...a.names };
  delete names[c];
  return { ...a, names, room: a.room.filter((x) => x !== c) };
}

/** Adds c to the room. With a slot that holds a creature, the two swap (a roster creature takes the spot). */
export function addToRoom(a: Arrangement, c: CreatureId, slot?: number): Arrangement | Refusal {
  if (!a.names[c]) return 'unnamed';
  const room = [...a.room], from = room.indexOf(c);
  if (slot !== undefined && slot < room.length) {
    if (from === slot) return a;
    if (from >= 0) [room[from], room[slot]] = [room[slot], room[from]];
    else room[slot] = c;
    return { ...a, room };
  }
  if (from >= 0) return a;
  if (room.length >= ROOM_MAX) return 'full';
  return { ...a, room: [...room, c] };
}

export const toRoster = (a: Arrangement, c: CreatureId): Arrangement => ({ ...a, room: a.room.filter((x) => x !== c) });
export const hang = (a: Arrangement, i: number, album: AlbumRef): Arrangement => ({ ...a, wall: a.wall.map((w, j) => (j === i ? albumRef(album) : w)) });

const isArtist = (x: unknown): x is ArtistRef => !!x && typeof (x as ArtistRef).id === 'string' && typeof (x as ArtistRef).name === 'string' && typeof (x as ArtistRef).spotifyUrl === 'string';
const isAlbum = (x: unknown): x is AlbumRef => !!x && ['id', 'name', 'imageUrl', 'spotifyUrl'].every((k) => typeof (x as Record<string, unknown>)[k] === 'string') && Array.isArray((x as AlbumRef).artistNames);

/** Saved data is untrusted: keep what is valid, fall back for the rest. */
export function check(raw: unknown, fallback: Arrangement): Arrangement {
  if (!raw || typeof raw !== 'object') return fallback;
  const r = raw as { names?: unknown; room?: unknown; wall?: unknown };
  const names: Arrangement['names'] = {}, seen = new Set<string>();
  if (r.names && typeof r.names === 'object') {
    for (const [k, v] of Object.entries(r.names)) {
      if (!isCreature(k) || !isArtist(v) || seen.has(v.id)) continue;
      seen.add(v.id);
      names[k] = artistRef(v);
    }
  }
  const room = (Array.isArray(r.room) ? r.room : []).filter((c, i, all): c is CreatureId => isCreature(c) && !!names[c] && all.indexOf(c) === i).slice(0, ROOM_MAX);
  const wall = Array.isArray(r.wall) && r.wall.length === 3 && r.wall.every(isAlbum) ? r.wall.map(albumRef) : fallback.wall;
  return { names, room, wall };
}

export function loadArrangement(store: Storage, key: string, fallback: Arrangement): Arrangement {
  try {
    const raw = store.getItem(key);
    return raw === null ? fallback : check(JSON.parse(raw), fallback);
  } catch { return fallback; }
}

export const saveArrangement = (store: Storage, key: string, a: Arrangement) => store.setItem(key, JSON.stringify(a));
```

- [ ] **Step 4: Run everything.**
- [ ] **Step 5: Commit:** `feat: the showcase's arrangement rules`.

### Task 8: Data for the showcase: top 20 artists, all albums, search

**Files:**
- Modify: `src/data/types.ts`, `src/data/live.ts`, `src/data/load.ts`, `src/ui/source.ts`, `src/ui/live.ts`, `tests/unit/live.test.ts`, `tests/unit/api.test.ts`, `tests/e2e/spotify.ts`

- [ ] **Step 1: Write the failing tests.**
  - In `tests/unit/api.test.ts`, change the expected top-artists path to `'/me/top/artists?limit=20&time_range=medium_term'`.
  - In `tests/unit/live.test.ts`, change the `toArtists` test so all 6 come back, with ranks 1 to 6. Add this, extending the import with `toArtistRefs` and `toAlbumRefs`:

```ts
describe('search results', () => {
  it('keep only what the showcase stores, and skip albums without a cover', () => {
    expect(toArtistRefs([artist('z1')])).toEqual([{ id: 'z1', name: 'Artist z1', spotifyUrl: 'https://open.spotify.com/artist/z1' }]);
    expect(toAlbumRefs([album('y1'), album('y2', { images: [] })])).toEqual([{ id: 'y1', name: 'Album y1', imageUrl: 'https://i.scdn.co/image/y1', spotifyUrl: 'https://open.spotify.com/album/y1', artistNames: ['One'] }]);
  });
});
```

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**

In `src/data/types.ts`:
- change `Artist`'s `rank: 1 | 2 | 3 | 4 | 5` to `rank: number`;
- append `export type { ArtistRef, AlbumRef } from './arrangement';`.

In `src/data/live.ts`:
- in `toArtists`, remove `.slice(0, 5)` and the cast, so it's `rank: i + 1`;
- append:

```ts
export const toArtistRefs = (items: SArtist[]): ArtistRef[] => items.map((a) => ({ id: a.id, name: a.name, spotifyUrl: a.external_urls.spotify }));
export const toAlbumRefs = (items: SAlbum[]): AlbumRef[] => items.filter((a) => a.images[0]).map((a) => ({ id: a.id, name: a.name, imageUrl: a.images[0].url, spotifyUrl: a.external_urls.spotify, artistNames: a.artists.map((x) => x.name) }));
```

  with `ArtistRef` and `AlbumRef` imported from `./types`.

In `src/data/load.ts`:
- the top-artists path becomes `/me/top/artists?limit=20&time_range=medium_term`;
- `albums: rankAlbums(tracks, Infinity)`.

In `src/ui/source.ts`:
- `Source.releases` takes `ArtistRef`;
- add `search?: { artists(q: string): Promise<ArtistRef[]>; albums(q: string): Promise<AlbumRef[]> }`.

In `src/ui/live.ts`, add this to the source object, importing `toArtistRefs`, `toAlbumRefs` and `SArtist`:

```ts
    search: {
      artists: (q) => guard(api.get<{ artists: { items: SArtist[] } }>(`/search?type=artist&limit=10&q=${encodeURIComponent(q)}`)).then((b) => toArtistRefs(b?.artists.items ?? [])),
      albums: (q) => guard(api.get<{ albums: { items: SAlbum[] } }>(`/search?type=album&limit=10&q=${encodeURIComponent(q)}`)).then((b) => toAlbumRefs(b?.albums.items ?? [])),
    },
```

In `tests/e2e/spotify.ts`:
- add a 5th top track whose album is the compilation, so there's a 4th top album to suggest: `track('tt5', 'Hit Five', 1, RELEASES[3])` in `TOP`;
- add a `searches: string[]` array to the returned object;
- add this route before the 404:

```ts
    if (p === '/search') {
      searches.push(u.search);
      return u.searchParams.get('type') === 'artist'
        ? r.fulfill({ json: { artists: { items: [{ id: 'ar9', name: 'Gil Scott', genres: [], images: img('ar9'), ...link('artist', 'ar9') }], next: null } } })
        : r.fulfill({ json: { albums: { items: [album('sr1', 'Search Result', 'album', '2020-01-01')], next: null } } });
    }
```

  and return `{ plays, searches }`.

- [ ] **Step 4: Run everything.** The room still shows 5 fans and 3 covers, because Part 1's room slices the first 5 and 3.
- [ ] **Step 5: Commit:** `feat: top 20 artists, every ranked album, and Spotify search`.

### Task 9: The showcase, the room drawn from the arrangement, and the cards

**Files:**
- Create: `src/ui/showcase.ts`, `src/ui/drag.ts` (click path only here; dragging comes in Task 10), `tests/e2e/showcase.spec.ts`
- Replace: `src/ui/room.ts`
- Delete: `src/ui/inventory.ts`, `tests/e2e/inventory.spec.ts`
- Modify: `src/main.ts`, `src/ui/live.ts`, `src/demo/source.ts`, `src/ui/room.css`, `tests/e2e/a11y.spec.ts`

- [ ] **Step 1: Write the failing tests** `tests/e2e/showcase.spec.ts`:

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };

const room = (page: Page) => page.getByRole('list', { name: 'Your room' });
const roster = (page: Page) => page.getByRole('list', { name: 'Roster' });
const card = (page: Page) => page.locator('dialog.card');
const count = (page: Page) => page.locator('.showcase .count');

test('your top 5 start in the room as the first five creatures; the other 8 wait in the roster', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(room(page).locator('button.artist')).toHaveText(ARTISTS.map((a) => a.name));
  await expect(room(page).locator('button.creature').first()).toHaveAccessibleName('Ghost, named after Ada Loop');
  await expect(roster(page).locator('button.creature')).toHaveCount(8);
  await expect(count(page)).toHaveText('5 of 5');
  await expect(page.locator('.fan')).toHaveCount(5);
  await expect(page.locator('.showcase')).toContainText('little weirdos by pebonius');
});

test('naming a roster creature after an artist moves the name, and it can then join the room', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  const horseman = roster(page).getByRole('button', { name: 'Horseman', exact: true });
  await horseman.click();
  await expect(card(page).getByRole('heading', { name: 'Horseman' })).toBeVisible();
  await expect(card(page).getByRole('button', { name: 'Add to room' })).toBeDisabled();
  await card(page).getByRole('button', { name: 'Cy Tape', exact: true }).click();
  await expect(card(page)).toContainText('Named after Cy Tape.');
  await expect(count(page)).toHaveText('4 of 5'); // the frog lost the name, so it left the room
  await card(page).getByRole('button', { name: 'Add to room' }).click();
  await expect(count(page)).toHaveText('5 of 5');
  await expect(room(page).getByRole('button', { name: 'Cy Tape', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(page.locator('[data-creature="horseman"]')).toBeFocused();
  await expect(page.locator('.side')).toBeHidden(); // Escape in a card doesn't touch the panel
});

test('search finds any artist on Spotify only when you press Search, and a full room says so', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await roster(page).getByRole('button', { name: 'Spook', exact: true }).click();
  const box = card(page).getByRole('searchbox', { name: 'Search Spotify for an artist' });
  await box.fill('gil');
  expect(spotify.searches).toEqual([]);
  await card(page).getByRole('button', { name: 'Search' }).click();
  await card(page).getByRole('button', { name: 'Gil Scott', exact: true }).click();
  expect(spotify.searches[0]).toContain('type=artist');
  expect(spotify.searches[0]).toContain('limit=10');
  await card(page).getByRole('button', { name: 'Add to room' }).click();
  await expect(card(page)).toContainText('The room is full. Move a creature to the roster first.');
});

test('Back to roster and Remove name', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await room(page).locator('[data-creature="cat"]').click();
  await card(page).getByRole('button', { name: 'Back to roster' }).click();
  await expect(count(page)).toHaveText('4 of 5');
  await expect(page.locator('.fan')).toHaveCount(4);
  await card(page).getByRole('button', { name: 'Remove name' }).click();
  await expect(card(page)).toContainText('No name yet.');
});

test('only artists in the room open the crate', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await room(page).locator('[data-creature="ghost"]').click();
  await card(page).getByRole('button', { name: 'Back to roster' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: ARTISTS[0].name, exact: true })).toHaveCount(0);
  await room(page).getByRole('button', { name: ARTISTS[1].name, exact: true }).click();
  await expect(page.locator('.albums h2')).toHaveText(ARTISTS[1].name);
});

test('the arrangement survives a reload', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await room(page).locator('[data-creature="cat"]').click();
  await card(page).getByRole('button', { name: 'Back to roster' }).click();
  await page.reload();
  await expect(count(page)).toHaveText('4 of 5');
  await expect(roster(page).locator('[data-creature="cat"]')).toHaveAccessibleName('Cat, named after Bo Static');
});

test('an empty room asks for a creature', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  for (const c of ['ghost', 'cat', 'frog', 'raptor', 'gelatine']) {
    await page.locator(`.showcase [data-creature="${c}"]`).click();
    await card(page).getByRole('button', { name: 'Back to roster' }).click();
    await page.keyboard.press('Escape');
  }
  await expect(page.getByText('Add a creature from the roster to start.')).toBeVisible();
});

test('the demo room can be rearranged, but its search asks you to sign in', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await expect(room(page).locator('button.artist')).toHaveText(snapshot.artists.map((a) => a.name));
  await roster(page).getByRole('button', { name: 'Walter', exact: true }).click();
  await expect(card(page).getByRole('searchbox', { name: 'Sign in to search Spotify' })).toBeDisabled();
});
```

In `tests/e2e/a11y.spec.ts`:
- in the album-box test, replace the inventory click with `await page.locator('.fan').first().click();`;
- add "an open creature card has no serious or critical axe violations" (open Horseman from the roster).

In `tests/e2e/panel.spec.ts`, the Escape test already uses `[data-artist=…]`, so it keeps working.

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement.**

Create `src/ui/drag.ts`. Task 10 fills in the drag; for now it wires the click:

```ts
export type Drop = { to: 'room'; slot?: number } | { to: 'roster' };

/** A press without movement is a click; Task 10 adds dragging. */
export function draggable(el: HTMLElement, _label: () => string, _onDrop: (d: Drop) => void, onClick: () => void) {
  el.addEventListener('click', onClick);
}
```

Create `src/ui/showcase.ts`:

```ts
import type { Source } from './source';
import type { Member } from './room';
import { CREATURES, spriteOf, titleOf, type CreatureId } from '../room/creatures';
import { drawCreature } from '../room/skeleton';
import { addToRoom, hang, nameCreature, toRoster, unname, ROOM_MAX, type AlbumRef, type Arrangement, type ArtistRef, type Refusal } from '../data/arrangement';
import { ApiError } from '../spotify/api';
import { messageFor } from './messages';
import { draggable, type Drop } from './drag';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);
export const REFUSED: Record<Refusal, string> = { full: 'The room is full. Move a creature to the roster first.', unnamed: 'Name it after an artist first.' };

export type ShowcaseOptions = {
  sheets: Map<string, HTMLImageElement>; source: Source; topArtists: ArtistRef[]; topAlbums: AlbumRef[];
  get(): Arrangement; set(a: Arrangement): void; openCrate(m: Member): void; drop(c: CreatureId, d: Drop): void;
};

export function mountShowcase(col: HTMLElement, o: ShowcaseOptions) {
  const root = make('section', { className: 'showcase' });
  root.setAttribute('aria-label', 'Showcase');
  root.innerHTML = `<h2 id="room-heading">Your room <span class="count"></span></h2>
    <ul class="crew" aria-labelledby="room-heading"></ul>
    <h2 id="roster-heading">Roster</h2>
    <ul class="roster" aria-labelledby="roster-heading" data-drop="roster"></ul>
    <h2 id="wall-heading">On the wall</h2>
    <ul class="wall-row" aria-labelledby="wall-heading"></ul>
    <p class="status" role="status"></p>
    <p class="credit">Creatures: little weirdos by pebonius, CC0. You: Liberated Pixel Cup skeleton and clothing by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3, recoloured.</p>`;
  col.append(root);
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const crew = q('.crew'), roster = q('.roster'), wallRow = q('.wall-row'), status = q('.status'), count = q('.count');
  const dialog = make('dialog', { className: 'card' });
  dialog.setAttribute('aria-labelledby', 'card-title');
  document.body.append(dialog);
  let back = () => {};
  dialog.addEventListener('close', () => back());

  const sprite = (c: CreatureId) => {
    const cv = make('canvas', { className: 'mini', width: 44, height: 44 });
    cv.setAttribute('aria-hidden', 'true');
    drawCreature(cv.getContext('2d')!, o.sheets.get(spriteOf(c))!, 22, 40, 1);
    return cv;
  };
  const creatureButton = (c: CreatureId) => {
    const named = o.get().names[c];
    const b = make('button', { type: 'button', className: 'creature' });
    b.dataset.creature = c;
    b.setAttribute('aria-label', named ? `${titleOf(c)}, named after ${named.name}` : titleOf(c));
    b.append(sprite(c), make('span', { textContent: named ? named.name : titleOf(c) }));
    draggable(b, () => (named ? named.name : titleOf(c)), (d) => o.drop(c, d), () => openCard(c));
    return b;
  };

  function render() {
    const a = o.get();
    count.textContent = `${a.room.length} of ${ROOM_MAX}`;
    crew.replaceChildren(...Array.from({ length: ROOM_MAX }, (_, i) => {
      const li = make('li');
      li.dataset.drop = 'room';
      li.dataset.slot = String(i);
      const c = a.room[i];
      if (!c) { li.className = 'empty'; li.append(make('span', { textContent: 'empty' })); return li; }
      const artist = a.names[c]!;
      const open = make('button', { type: 'button', className: 'artist', textContent: artist.name });
      open.dataset.artist = artist.id;
      open.addEventListener('click', () => o.openCrate({ creature: c, artist }));
      li.append(creatureButton(c), open);
      return li;
    }));
    roster.replaceChildren(...CREATURES.filter((c) => !a.room.includes(c)).map((c) => { const li = make('li'); li.append(creatureButton(c)); return li; }));
    wallRow.replaceChildren(...a.wall.map((al, i) => {
      const li = make('li');
      const swap = make('button', { type: 'button', textContent: 'Swap' });
      swap.setAttribute('aria-label', `Swap ${al.name} on the wall`);
      swap.addEventListener('click', () => openWall(i));
      li.append(make('img', { src: al.imageUrl, alt: '' }), make('a', { href: al.spotifyUrl, textContent: al.name }), swap);
      return li;
    }));
  }

  function searchForm(label: string, msg: HTMLElement, run: (q: string) => Promise<void>) {
    const form = make('form', { className: 'search' });
    const can = !!o.source.search;
    const input = make('input', { type: 'search', name: 'q', disabled: !can });
    const lab = make('label');
    lab.append(can ? label : 'Sign in to search Spotify', input);
    form.append(lab, make('button', { type: 'submit', textContent: 'Search', disabled: !can }));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (text.length < 2) { msg.textContent = 'Type at least 2 letters.'; return; }
      msg.textContent = 'Searching…';
      try { await run(text); msg.textContent = ''; } catch (err) { msg.textContent = messageFor(err instanceof ApiError ? err.kind : 'failed'); }
    });
    return form;
  }
  const closeButton = () => { const b = make('button', { type: 'button', textContent: 'Close' }); b.addEventListener('click', () => dialog.close()); return b; };

  function openCard(c: CreatureId) {
    back = () => root.querySelector<HTMLElement>(`[data-creature="${c}"]`)?.focus();
    const fill = (said = '') => {
      const a = o.get(), named = a.names[c], inRoom = a.room.includes(c);
      const msg = make('p', { className: 'msg', textContent: said });
      msg.setAttribute('role', 'status');
      const h = make('h2', { id: 'card-title', tabIndex: -1, textContent: titleOf(c) });
      const picks = (artists: ArtistRef[]) => {
        const ul = make('ul', { className: 'picks' });
        for (const ar of artists) {
          const b = make('button', { type: 'button', textContent: ar.name });
          b.setAttribute('aria-pressed', String(named?.id === ar.id));
          b.addEventListener('click', () => { o.set(nameCreature(o.get(), c, ar)); fill(`Named after ${ar.name}.`); });
          const li = make('li'); li.append(b); ul.append(li);
        }
        return ul;
      };
      const results = make('div', { className: 'results' });
      const act = (label: string, disabled: boolean, run: () => Arrangement | Refusal) => {
        const b = make('button', { type: 'button', textContent: label, disabled });
        b.addEventListener('click', () => { const r = run(); if (typeof r === 'string') { msg.textContent = REFUSED[r]; return; } o.set(r); fill(); });
        return b;
      };
      const actions = make('div', { className: 'actions' });
      actions.append(
        act('Add to room', inRoom || !named, () => addToRoom(o.get(), c)),
        act('Back to roster', !inRoom, () => toRoster(o.get(), c)),
        act('Remove name', !named, () => unname(o.get(), c)),
        closeButton(),
      );
      dialog.replaceChildren(h, make('p', { textContent: named ? `Named after ${named.name}.` : 'No name yet.' }), make('h3', { textContent: 'Your top artists' }), picks(o.topArtists),
        searchForm('Search Spotify for an artist', msg, async (text) => { const found = await o.source.search!.artists(text); results.replaceChildren(found.length ? picks(found) : make('p', { textContent: 'No artists found.' })); }),
        results, actions, msg);
      h.focus();
    };
    fill();
    dialog.showModal();
  }

  function openWall(i: number) {
    back = () => root.querySelectorAll<HTMLElement>('.wall-row button')[i]?.focus();
    const msg = make('p', { className: 'msg' });
    msg.setAttribute('role', 'status');
    const picks = (albums: AlbumRef[]) => {
      const ul = make('ul', { className: 'album-picks' });
      for (const al of albums) {
        const b = make('button', { type: 'button', className: 'album-pick' });
        b.setAttribute('aria-label', `Hang ${al.name}`);
        b.append(make('img', { src: al.imageUrl, alt: '' }), make('span', { textContent: al.name }));
        b.addEventListener('click', () => { o.set(hang(o.get(), i, al)); dialog.close(); });
        const li = make('li');
        li.append(b, make('a', { href: al.spotifyUrl, textContent: 'Open in Spotify' }));
        ul.append(li);
      }
      return ul;
    };
    const results = make('div', { className: 'results' });
    const h = make('h2', { id: 'card-title', tabIndex: -1, textContent: `Frame ${i + 1} on the wall` });
    dialog.replaceChildren(h, make('p', { textContent: `Now: ${o.get().wall[i]?.name ?? 'empty'}.` }), make('h3', { textContent: 'Your top albums' }), picks(o.topAlbums),
      searchForm('Search Spotify for an album', msg, async (text) => { const found = await o.source.search!.albums(text); results.replaceChildren(found.length ? picks(found) : make('p', { textContent: 'No albums found.' })); }),
      results, msg, closeButton());
    dialog.showModal();
    h.focus();
  }

  return { render, openWall, say: (t: string) => { status.textContent = t; } };
}
```

Replace `src/ui/room.ts`. It's Part 1's file with the crew taken from the arrangement and re-placed on every change, the showcase mounted, and the inventory gone:

```ts
// src/ui/room.ts
import type { RoomModel } from '../data/types';
import type { Source } from './source';
import { mountPanel } from './panel';
import { mountShowcase, REFUSED } from './showcase';
import { draggable, type Drop } from './drag';
import logoUrl from '../assets/spotify/logo-white.svg';
import { CELL, project } from '../room/grid';
import { buildScene, coverAt, wallpaperRow, FAN_SPOTS } from '../room/scene';
import { loadSheets } from '../room/skeleton';
import type { CreatureId } from '../room/creatures';
import { bpmFor, stepMs } from '../room/tempo';
import { paint, type Pointer } from '../room/render';
import { addToRoom, defaults, loadArrangement, saveArrangement, toRoster, type AlbumRef, type Arrangement, type ArtistRef } from '../data/arrangement';

export type Rug = { trackName: string; isPlaying: boolean } | null;
export type Member = { artist: ArtistRef; creature: CreatureId };
export type RoomOptions = { key: string; topArtists: ArtistRef[]; topAlbums: AlbumRef[] };
const FONT = 'bold 14px Consolas, "Cascadia Mono", monospace';

export async function mountRoom(el: HTMLElement, model: RoomModel, source: Source, opts: RoomOptions) {
  el.innerHTML = `<h1 class="sr-only">${model.owner.isDemo ? "John's room" : 'Your room'}</h1>
    <div class="layout"><div class="room-col">
    <div class="bar"></div>
    <p class="hint" hidden>Add a creature from the roster to start.</p>
    <div class="scene" data-drop="room"><div class="fit"><div class="stage"><canvas class="room" width="1120" height="980" role="img"></canvas></div></div></div>
    <p class="sr-only" id="now" aria-live="polite"></p>
    <p class="logo"><img src="${logoUrl}" alt="Spotify" width="100"></p>
    </div></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)!;
  const layout = $('.layout'), col = $('.room-col'), bar = $('.bar'), hint = $('.hint'), scene = $('.scene'), fit = $('.fit'), stage = $('.stage'), now = $('#now');
  const canvas = $<HTMLCanvasElement>('canvas.room');
  const sheets = await loadSheets();

  let arr: Arrangement = loadArrangement(localStorage, opts.key, defaults(opts.topArtists, opts.topAlbums));
  let crew: Member[] = [];
  let shown: number | null = null; // the welcome reveals the crew one at a time
  let scale = 1;
  let wallTimer = 0;
  const names = () => crew.map((m) => m.artist.name);

  const wallpaper = () => {
    const s = scale;
    if (!crew.length) { scene.style.backgroundImage = 'none'; return; }
    const w = Math.ceil(col.clientWidth / s), left = (col.clientWidth / s - 1120) / 2, k = Math.ceil(left / CELL.w);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: 980 });
    const g = c.getContext('2d')!;
    g.font = FONT; g.textBaseline = 'top'; g.fillStyle = '#3a3a3a';
    for (let r = 11; r < 70; r += 3) [...wallpaperRow(names(), r, -k, Math.ceil(w / CELL.w) + 2)].forEach((ch, j) => g.fillText(ch, left + (j - k) * CELL.w, r * CELL.h));
    Object.assign(scene.style, { backgroundImage: `url(${c.toDataURL()})`, backgroundSize: `${w * s}px ${980 * s}px` });
  };
  const refit = () => {
    scale = Math.min(1, col.clientWidth / 1120);
    stage.style.transform = `scale(${scale})`;
    stage.style.setProperty('--s', String(scale));
    Object.assign(fit.style, { width: `${1120 * scale}px`, height: `${980 * scale}px`, overflow: 'hidden' });
    scene.style.height = `${980 * scale}px`;
    clearTimeout(wallTimer);
    wallTimer = window.setTimeout(wallpaper, 100);
  };
  new ResizeObserver(refit).observe(col);
  layout.addEventListener('transitionend', refit);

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
  const draw = () => paint(ctx, buildScene({ names: names(), fans: visible().map((m) => m.artist.name), track: rug?.trackName ?? null, covers: arr.wall.length, step }), sheets, visible().map((m) => m.creature), moving() ? step : null, pointer);

  function placeWall() {
    stage.querySelectorAll('.cover, .frame-hit').forEach((n) => n.remove());
    arr.wall.forEach((album, i) => {
      const [c, r] = coverAt(i as 0 | 1 | 2);
      const hit = Object.assign(document.createElement('button'), { type: 'button', className: 'frame-hit' });
      hit.setAttribute('aria-label', `Swap ${album.name} on the wall`);
      Object.assign(hit.style, { left: `${(c - 1) * CELL.w}px`, top: `${(r - 1) * CELL.h}px` });
      hit.addEventListener('click', () => showcase.openWall(i));
      const link = Object.assign(document.createElement('a'), { className: 'cover', href: album.spotifyUrl });
      Object.assign(link.style, { left: `${c * CELL.w}px`, top: `${r * CELL.h}px` });
      link.append(Object.assign(document.createElement('img'), { src: album.imageUrl, alt: `${album.name}, open in Spotify` }));
      stage.append(hit, link); // the link sits on top: the cover opens Spotify, the frame around it swaps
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
    wallpaper();
    draw();
    showcase.render();
  }
  function apply(next: Arrangement) {
    arr = next;
    saveArrangement(localStorage, opts.key, arr);
    refresh();
  }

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
    scene,
  };
  source.playback?.onState((s) => { if (s) handle.setNowPlaying({ trackName: s.trackName, isPlaying: !s.paused }); });
  return handle;
}
```

In `src/ui/live.ts`, pass the options: `mountRoom(app, model, {...source}, { key: 'chill-session.arrangement.me', topArtists: model.artists, topAlbums: model.albums })`.

In `src/demo/source.ts`, add:

```ts
import type { AlbumRef } from '../data/types';
/** The demo's wall choices: its top albums, then every saved release, without repeats. */
export function demoAlbums(top: AlbumRef[]): AlbumRef[] {
  const all = [...top, ...Object.values(saved).flatMap((s) => s.releases.map((r) => ({ id: r.id, name: r.name, imageUrl: r.imageUrl, spotifyUrl: r.spotifyUrl, artistNames: r.artists.map((a) => a.name) })))];
  return all.filter((a, i) => all.findIndex((b) => b.id === a.id) === i);
}
```

In `src/main.ts`, the demo branch becomes:

```ts
  const demo = snapshot as unknown as RoomModel;
  void mountRoom(app, demo, demoSource, { key: 'chill-session.arrangement.demo', topArtists: demo.artists, topAlbums: demoAlbums(demo.albums) });
```

Then:
- delete `src/ui/inventory.ts` and `tests/e2e/inventory.spec.ts` with `git rm`;
- move `.inventory a` style rules out: delete the `.inventory`, `.inventory a` and `.credit` rules from `room.css`;
- add:

```css
.hint { text-align: center; color: #ffd25a; margin: 0.5rem 0; }
.frame-hit { position: absolute; width: 128px; height: 140px; padding: 0; border: 0; background: transparent; cursor: pointer; }
.showcase { max-width: 72ch; margin: 1.5rem auto; padding: 0 1rem; }
.showcase h2 { font-size: 1rem; margin: 1.25rem 0 0.5rem; }
.showcase .count { color: #999; font-weight: normal; }
.crew, .roster, .wall-row, .picks, .album-picks { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.crew li { display: grid; gap: 0.25rem; justify-items: center; min-width: 12ch; }
.crew li.empty { border: 2px dashed #666; color: #999; place-items: center; min-height: 6rem; }
.creature { display: grid; justify-items: center; gap: 0.1rem; padding: 0.25rem 0.5rem; font-size: 13px; user-select: none; }
.mini { image-rendering: pixelated; }
.wall-row li { display: grid; gap: 0.25rem; justify-items: start; width: 12ch; }
.wall-row img, .album-pick img { display: block; width: 64px; height: 64px; border-radius: 4px; }
@media (min-width: 1024px) { .wall-row img, .album-pick img { border-radius: 8px; } }
.wall-row a { color: #fff; overflow-wrap: anywhere; }
.showcase .credit { color: #999; margin-top: 1.5rem; }
.showcase .status { color: #ffd25a; min-height: 1.5em; }
dialog.card { background: #000; color: #fff; border: 2px solid #fff; max-width: min(90vw, 56ch); padding: 1rem 1.5rem; }
dialog.card::backdrop { background: rgba(0, 0, 0, 0.7); }
dialog.card .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem; }
dialog.card .msg { color: #ffd25a; min-height: 1.5em; }
dialog.card .search { display: flex; gap: 0.5rem; align-items: end; margin-top: 0.75rem; }
dialog.card .search label { display: grid; gap: 0.25rem; }
dialog.card input { font: inherit; padding: 0.4rem; background: #000; color: #fff; border: 2px solid #fff; }
.album-pick { display: grid; justify-items: center; gap: 0.25rem; width: 12ch; }
.album-picks a { color: #999; font-size: 12px; }
```

- [ ] **Step 4: Run everything.** All should pass. If `demo.spec` still expects `.fan` from the inventory, it now comes from the room (5 fans).
- [ ] **Step 5: Look and commit.** Screenshot the showcase at 1600 px and 390 px. Commit: `feat: the showcase: name creatures after artists and choose who is in the room`.

### Task 10: Dragging creatures

**Files:**
- Modify: `src/ui/drag.ts`, `src/ui/room.css`, `tests/e2e/showcase.spec.ts`

- [ ] **Step 1: Write the failing test.** Append to `showcase.spec.ts`:

```ts
const dragTo = async (page: Page, from: import('@playwright/test').Locator, to: import('@playwright/test').Locator) => {
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
  await page.mouse.up();
};

test('dragging a creature out to the roster and back into the room picture', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await dragTo(page, room(page).locator('[data-creature="frog"]'), roster(page));
  await expect(count(page)).toHaveText('4 of 5');
  await expect(card(page)).toBeHidden(); // a drag is not a click
  await dragTo(page, roster(page).locator('[data-creature="frog"]'), page.locator('canvas.room'));
  await expect(count(page)).toHaveText('5 of 5');
  await dragTo(page, page.locator('.fan').first(), roster(page));
  await expect(count(page)).toHaveText('4 of 5');
  await expect(page.locator('.side')).toBeHidden(); // dragging a fan doesn't open the crate
});
```

- [ ] **Step 2: Run it and see it fail.**
- [ ] **Step 3: Implement.** Replace `src/ui/drag.ts`:

```ts
export type Drop = { to: 'room'; slot?: number } | { to: 'roster' };

/** Mouse drag with a typed label following the pointer; a press without movement stays a click.
 *  shortcut: touch screens scroll instead of dragging; phones use the creature card's buttons. */
export function draggable(el: HTMLElement, label: () => string, onDrop: (d: Drop) => void, onClick: () => void) {
  let dragged = false;
  el.addEventListener('click', () => { if (dragged) { dragged = false; return; } onClick(); });
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    dragged = false;
    const x0 = e.clientX, y0 = e.clientY;
    let ghost: HTMLElement | null = null;
    const move = (m: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
        ghost = Object.assign(document.createElement('div'), { className: 'ghost', textContent: `[ ${label()} ]` });
        ghost.setAttribute('aria-hidden', 'true');
        document.body.append(ghost);
      }
      Object.assign(ghost.style, { left: `${m.clientX + 10}px`, top: `${m.clientY + 10}px` });
    };
    const end = (u: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (!ghost) return;
      ghost.remove();
      dragged = true;
      if (u.type === 'pointercancel') return;
      const hit = document.elementFromPoint(u.clientX, u.clientY)?.closest<HTMLElement>('[data-drop]');
      if (!hit) return;
      onDrop(hit.dataset.drop === 'roster' ? { to: 'roster' } : { to: 'room', slot: hit.dataset.slot === undefined ? undefined : Number(hit.dataset.slot) });
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}
```

Add to `room.css`: `.ghost { position: fixed; z-index: 10; pointer-events: none; background: #000; border: 2px dashed #fff; padding: 0.1rem 0.5ch; font-size: 13px; }`.

When a drop lands outside the element, the click goes to a common ancestor, not `el`, so `dragged` would stay `true`. It's reset on the next `pointerdown`, so it can't swallow a later real click.

- [ ] **Step 4: Run everything.**
- [ ] **Step 5: Commit:** `feat: drag creatures between the roster and the room`.

### Task 11: Swapping the wall

**Files:**
- Create: `tests/e2e/wall.spec.ts`
- Modify: `tests/e2e/a11y.spec.ts`

The code for this already exists from Task 9 (`openWall` and `.frame-hit`). This task proves it.

- [ ] **Step 1: Write the tests** `tests/e2e/wall.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('clicking a wall frame in the room swaps it for one of your top albums', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.frame-hit').first().click();
  const card = page.locator('dialog.card');
  await expect(card.getByRole('heading', { name: 'Frame 1 on the wall' })).toBeVisible();
  await expect(card.getByRole('button', { name: /^Hang / })).toHaveText(['Second Wind', 'First Light', 'Night Bus', 'Best Of']);
  await card.getByRole('button', { name: 'Hang Best Of' }).click();
  await expect(card).toBeHidden();
  await expect(page.locator('a.cover').first()).toHaveAttribute('href', 'https://open.spotify.com/album/cp1');
  await expect(page.locator('.wall-row')).toContainText('Best Of');
  await page.reload();
  await expect(page.locator('a.cover').first()).toHaveAttribute('href', 'https://open.spotify.com/album/cp1');
});

test('any album can go on the wall through search, from the showcase', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.wall-row').getByRole('button', { name: /^Swap / }).nth(2).click();
  const card = page.locator('dialog.card');
  await card.getByRole('searchbox', { name: 'Search Spotify for an album' }).fill('result');
  await card.getByRole('button', { name: 'Search' }).click();
  await card.getByRole('button', { name: 'Hang Search Result' }).click();
  await expect(page.locator('a.cover').nth(2)).toHaveAttribute('href', 'https://open.spotify.com/album/sr1');
});
```

  In `a11y.spec.ts`, add "the wall card has no serious or critical axe violations".
- [ ] **Step 2: Run them.** These may pass on the first run, since the code came in Task 9. Say so in the report. Fix any failure.
- [ ] **Step 3: Run everything.** `covers.spec` must still pass: room covers are whole, linked, and on top of their frame button.
- [ ] **Step 4: Commit:** `test: swapping albums on the wall`.

### Task 12: Part 2 checks

- [ ] **Step 1:** Add `/search` to the hosts test flow, which stays on `api.spotify.com`. Add a console check that opens a creature card and runs a search.
- [ ] **Step 2: Run everything:** `npm test`, `npx playwright test`, `npm run build`, `npm run check:repo`.
- [ ] **Step 3:** Take screenshots at 1600 px and 390 px of the showcase and an open card.
- [ ] **Step 4: Commit:** `test: hosts and console for the showcase`.

---

# Part 3: the welcome

### Task 13: Sunbeam, reveal and tour

**Files:**
- Create: `src/ui/welcome.ts`, `tests/e2e/welcome.spec.ts`
- Modify: `src/ui/live.ts`, `src/ui/room.css`, `tests/e2e/spotify.ts`

- [ ] **Step 1: Write the failing tests.**

In `tests/e2e/spotify.ts`:
- add `welcome?: boolean` to `StubOptions`;
- at the top of `stubSpotify`, add this, so every other test skips the welcome:

```ts
  if (!o.welcome) await page.addInitScript(() => localStorage.setItem('chill-session.welcomed', '1'));
```

Create `tests/e2e/welcome.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('the welcome plays once: sunbeam, your top 5, then three cards', async ({ page }) => {
  await stubSpotify(page, { welcome: true });
  await page.goto('/?room=me');
  await expect(page.locator('.welcome .beam')).toBeVisible();
  await expect(page.locator('.welcome-line')).toHaveText('Your top 5 artists from the last 6 months on Spotify.', { timeout: 10_000 });
  const tour = page.getByRole('dialog', { name: 'Welcome' });
  await expect(tour).toContainText("They're in your room now.");
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Rename or swap creatures in the roster below.');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Click the wall to hang any album.');
  await tour.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.welcome')).toHaveCount(0);
  await expect(page.locator('.fan')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('canvas.room')).toBeVisible();
  await expect(page.locator('.welcome')).toHaveCount(0);
});

test('Skip ends the welcome at once, and Show the welcome replays it', async ({ page }) => {
  await stubSpotify(page, { welcome: true });
  await page.goto('/?room=me');
  await page.locator('.welcome').getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.welcome')).toHaveCount(0);
  await expect(page.locator('.fan')).toHaveCount(5);
  await page.getByRole('button', { name: 'Show the welcome' }).click();
  await expect(page.locator('.welcome .beam')).toBeVisible();
});

test('the demo room never shows the welcome', async ({ page }) => {
  await stubSpotify(page, { signedIn: false, welcome: true });
  await page.goto('/?room=demo');
  await expect(page.locator('canvas.room')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator('.welcome')).toHaveCount(0);
});
```

- [ ] **Step 2: Run them and see them fail.**
- [ ] **Step 3: Implement** `src/ui/welcome.ts`:

```ts
// Plays once after sign-in: a sunbeam, the crew stepping in, then a three-card tour.
const KEY = 'chill-session.welcomed';
const CARDS = [
  "They're in your room now. Click one to open their albums and play a song.",
  'Rename or swap creatures in the roster below. Any artist on Spotify can join.',
  'Click the wall to hang any album.',
];
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) => Object.assign(document.createElement(tag), props);

export const welcomed = (store: Storage = localStorage) => store.getItem(KEY) !== null;

export function playWelcome(scene: HTMLElement, room: { reveal(n: number | null): void }, count: number, after: () => void) {
  scene.querySelector('.welcome')?.remove();
  const layer = make('div', { className: 'welcome' });
  const beam = make('pre', { className: 'beam', textContent: Array.from({ length: 48 }, (_, i) => ' '.repeat(i * 2) + '/  /  /  /  /  /  /  /').join('\n') });
  beam.setAttribute('aria-hidden', 'true');
  const line = make('p', { className: 'welcome-line' });
  line.setAttribute('role', 'status');
  const tour = make('div', { className: 'tour', hidden: true });
  tour.setAttribute('role', 'dialog');
  tour.setAttribute('aria-label', 'Welcome');
  const skipNow = make('button', { type: 'button', className: 'skip-intro', textContent: 'Skip' });
  layer.append(beam, line, tour, skipNow);
  scene.append(layer);
  room.reveal(0);
  const timers: number[] = [];
  const later = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
  for (let i = 1; i <= count; i++) later(2000 + 500 * i, () => room.reveal(i));
  later(2000 + 500 * count + 300, () => {
    line.textContent = count === 1 ? 'Your top artist from the last 6 months on Spotify.' : `Your top ${count} artists from the last 6 months on Spotify.`;
    show(0);
  });

  function show(n: number) {
    skipNow.remove();
    tour.hidden = false;
    const last = n === CARDS.length - 1;
    const next = make('button', { type: 'button', textContent: last ? 'Done' : 'Next' });
    next.addEventListener('click', () => (last ? end() : show(n + 1)));
    const skip = make('button', { type: 'button', textContent: 'Skip' });
    skip.addEventListener('click', end);
    tour.replaceChildren(make('p', { textContent: CARDS[n] }), next, skip);
    next.focus();
  }
  function end() {
    timers.forEach(clearTimeout);
    layer.remove();
    room.reveal(null);
    localStorage.setItem(KEY, '1');
    after();
  }
  skipNow.addEventListener('click', end);
  skipNow.focus();
}
```

In `src/ui/live.ts`, after `const room = await mountRoom(...)`, add this, importing `playWelcome` and `welcomed` from `./welcome`:

```ts
  const welcome = () => playWelcome(room.scene, room, Math.min(5, room.crewCount()), () => app.querySelector<HTMLElement>('.bar button')?.focus());
  const again = Object.assign(document.createElement('button'), { type: 'button', className: 'again', textContent: 'Show the welcome' });
  again.addEventListener('click', welcome);
  app.querySelector('.logo')!.after(again);
  if (!welcomed()) welcome();
```

Add to `room.css`:

```css
.welcome { position: absolute; inset: 0; z-index: 5; overflow: hidden; display: grid; place-items: center; align-content: center; gap: 1rem; background: rgba(0, 0, 0, 0.6); animation: settle 0.6s ease 2s forwards; }
@keyframes settle { to { background: rgba(0, 0, 0, 0.3); } }
.beam { position: absolute; top: 0; left: 0; margin: 0; color: #ffd25a; pointer-events: none; animation: sweep 2s ease-out forwards; }
@keyframes sweep { from { transform: translate(-60%, -60%); opacity: 0; } to { transform: none; opacity: 0.55; } }
.welcome-line { position: relative; margin: 0; padding: 0.25rem 1ch; background: #000; color: #ffd25a; font-weight: bold; text-align: center; }
.welcome-line:empty { display: none; }
.tour { position: relative; display: grid; gap: 0.75rem; justify-items: start; max-width: 40ch; padding: 1rem; background: #000; border: 2px solid #ffd25a; }
.skip-intro { position: absolute; right: 1rem; bottom: 1rem; }
.again { display: block; margin: 0.5rem auto; }
```

It plays even with reduced motion set, as the room's dance does (John's call). Skip is always there.

- [ ] **Step 4: Run everything.**
- [ ] **Step 5: Commit:** `feat: a one-time sunbeam welcome with a short tour`.

### Task 14: Final checks, docs and John's real check

- [ ] **Step 1:** Add "the welcome's tour card has no serious or critical axe violations" to `a11y.spec.ts`.
- [ ] **Step 2: Run everything:** `npm test`, `npx playwright test`, `npm run build`, `npm run check:repo`.
- [ ] **Step 3: Update the docs.**
  - `docs/NEXT_SESSION.md`: Parts 1 to 3 are built. Still outstanding: John runs `/save-demo` in his Chrome, and the real check.
  - The memory `build-without-gates.md` covers this plan too.
- [ ] **Step 4: Screenshots.** Take a final set at 1600 px and 390 px: the demo, the crate, the now-playing view, the showcase, the card, and the welcome (stubbed). Send them to John with SendUserFile.
- [ ] **Step 5: Commit:** `docs: crate, player, showcase and welcome built`.
- [ ] **Step 6: Report to John,** and ask him to do this in his own Chrome on `http://127.0.0.1:5173`:
  - sign out and in again, to see the welcome;
  - play a song and watch the record turn;
  - rename a creature through search;
  - swap a wall frame;
  - run `/save-demo` and say where the file saved.

  The browser pane can't play Spotify.

## Self-review

- **Spec coverage:**

  | Spec section | Task |
  |---|---|
  | §3 layout | 2 |
  | §4 crate | 3, 4 |
  | §5 player | 3, 5 |
  | §6 showcase | 7, 9, 10, 11 |
  | §7 welcome | 13 |
  | §8 data | 8 (demo wall in 9) |
  | §9 saving | 7, 9 (welcome flag in 13) |
  | §10 testing | every task; 6, 12, 14 |
  | §1 "not a game" | Global Constraints; all 13 creatures available from the start in Task 9 |

- **Deviations from the spec, to tell John:**
  - The wall frame is clickable around the cover: the cover itself stays the Spotify link, as the cover rules require. The showcase also has a Swap button per frame.
  - Drag is mouse only. On a phone, a touch scrolls, and the card's buttons do the same job.
- **Names used across tasks:**
  - `Member`, `CreatureId`, `Arrangement`, `ArtistRef`, `AlbumRef`, `Drop`, `REFUSED`;
  - `mountPanel(layout, source, sheets)`, `panel.open(artist, creature)`, `mountPlayer(host, playback, sheets)` with `show`, `fail` and `setCreature`;
  - `mountShowcase(col, options)` with `render`, `openWall` and `say`;
  - the room handle with `setNowPlaying`, `reveal`, `crewCount` and `scene`;
  - `playWelcome(scene, room, count, after)`.
