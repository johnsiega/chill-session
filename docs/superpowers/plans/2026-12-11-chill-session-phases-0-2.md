# Chill Session, Phases 0–2: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:executing-plans to run this plan inline, one task at a time. Steps use checkbox (`- [ ]`) syntax for tracking. John approves every red test before it's implemented, and every gate. Don't use subagent-driven mode: the per-test approval loop is John's.

**Goal:** a working toolchain with the Phase 0 checks recorded, a production asset generator with the approved Rowdy kit, and a demo room rendered from the snapshot that passes every Phase 2 browser test.

**Architecture:** a Vite + TypeScript static app. Everything Spotify-shaped stops at the `RoomModel` contract (`src/data/types.ts`). A PixiJS canvas draws the room. Album covers, the Spotify logo, the dialogue box, the cards and the room inventory are plain DOM over the canvas, tied to it by a tiny event bus. The assets are generated offline by `scripts/gen-asset.mjs` and logged per image in `art/manifest.json`.

**Tech stack:**
- Vite and TypeScript;
- PixiJS v8;
- Vitest;
- `@playwright/test` and `@axe-core/playwright`, against `vite preview`;
- Node 22 (`process.loadEnvFile`);
- rembg with the `isnet-anime` model, run locally in Python through `scripts/cutout.py`;
- OpenRouter: FLUX 3.1 for characters, Seedream 5.5 for props.

Sources:
- `docs/DEVELOPMENT_PROCESS.md` (process, phases, tests, cut order);
- `docs/superpowers/specs/2026-12-11-chill-session-design.md` (the what and why);
- `docs/prompts/asset-master.md` and `bakeoff/prompts.json` (prompt v4 and the canonical reference).

## Global Constraints

**Repo safety:**
- Never read, print or commit `.env`. John pastes the OpenRouter key himself. Scripts load it only with `process.loadEnvFile('.env')`.
- `art/private-covers/` is never committed.

**Spending:**
- Anything that spends OpenRouter credit needs John's OK first, with a dry-run cost estimate. About $6.90 is left.
- Characters (mascot, NPCs) use FLUX 3.1 (`black-forest-labs/flux-3-1-image`) at $0.015 per image.
- Props use Seedream 5.5 (`bytedance-seed/seedream-5-5`) at $0.02 per image.

**Spotify:**
- PKCE in the browser, with the Client ID only and no client secret, anywhere.
- Redirect URI: `http://127.0.0.1:5173/callback`. Vite must bind `127.0.0.1:5173` with `strictPort`.
- Scopes, exactly: `user-top-read user-read-currently-playing`.
- John creates the Spotify app himself, because doing so accepts Spotify's terms.
- The app name never contains "Spotify".

**Album covers:**
- A cover is an `<img>` inside `<a href="https://open.spotify.com/...">`, in a DOM layer over the canvas.
- Never filter, scale, rotate, skew, crop or overlay a cover, and don't animate it (repositioning is allowed). No ancestor may do it either.
- Corner radius is 4 px, or 8 px on large screens.
- The Spotify logo is visible.

**Runtime:**
- No AI calls at runtime.
- No backend.
- No analytics.
- Fonts are self-hosted through `@fontsource`. A font CDN would fail the hosts test.
- Allowed network hosts: the site's own host, `api.spotify.com`, `accounts.spotify.com`, `i.scdn.co` and `api.reccobeats.com`.

**Process:**
- Tests come first. Every implementation task starts with a stub that has the real signature and throws `not implemented`, plus the test, and a red run whose failure is an *assertion or `not implemented`* error, never a module-not-found. John approves the red run before the implementation.
- No live Spotify calls in any test.
- Use frontend-design in Phase 2 for the UI tokens, the type and the dialogue-box look.
- Ask before creating the GitHub repo (`chill-session`) or pushing anything. Ask once before the first local commit; the plan assumes branch `phase-0`, then `phase-1` and `phase-2`.

**Facts checked while writing this plan (Dec 11):**
- Spotify oEmbed (`open.spotify.com/oembed`) returns `thumbnail_url` on `image-cdn-ak.spotifycdn.com` at 300 px.
- The same image hash is served at `https://i.scdn.co/image/ab67616d0000b273<hash>` (640 px), with `Access-Control-Allow-Origin: *`.
- So the snapshot stores `i.scdn.co` URLs, the host the Web API returns.

---

## File map (Phases 0–2)

| File | Responsibility | Task |
|---|---|---|
| `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts` | Toolchain | 0.1 |
| `index.html`, `src/main.ts` | Entry and routing (landing, or `?room=demo`) | 0.1, 2.5 |
| `scripts/check-repo.mjs` | Fails if `.env*` (except `.env.example`) or `art/private-covers/` is tracked | 0.2 |
| `src/data/types.ts` | The §6 contracts: `RoomModel`, `Album`, `Artist`, `NowPlaying`, `KitId`, `AssetRecord` | 0.3 |
| `src/demo/snapshot.json` | The hand-written demo room | 0.3 |
| `src/spotify/auth.ts` | PKCE: verifier, challenge, authorize URL, code exchange | 0.4 |
| `src/spotify/config.ts` | Public Client ID and redirect URI | 0.5 |
| `src/dev/checks.ts` | DEV-only probe for the Phase 0 checks; deleted in Phase 4 | 0.5 |
| `scripts/lib/assets.mjs` | Pure: prompt builder, model choice, estimate, manifest records | 1.1 |
| `art/kits/rowdy/assets.json` | The Rowdy asset list (id, kind, subject) | 1.1 |
| `scripts/gen-asset.mjs` | CLI: dry-run estimate, generate, approve (cut out and ship) | 1.2 |
| `art/manifest.json` | One record per generated image | 1.2 |
| `src/styles/tokens.css` | UI tokens, type, dialogue-box look (frontend-design) | 2.1 |
| `src/room/iso.ts` | Pure: tile to screen, depth sort | 2.2 |
| `src/room/layout.ts` | Pure: `RoomModel` to placed items on tiles | 2.3 |
| `src/data/dialogue.ts` | Pure: NPC template lines | 2.4 |
| `src/room/bus.ts` | Event bus: `focus(id)`, `open(id)`, `close` | 2.4 |
| `src/ui/landing.ts` | The two doors | 2.5 |
| `src/room/{scene,shell,displays,npcs,mascot}.ts` | The PixiJS scene | 2.6 |
| `src/ui/covers.ts` | The DOM covers layer and the Spotify logo | 2.7 |
| `src/ui/{inventory,dialogue,cards}.ts` | Inventory list, NPC dialogue, album and artist cards | 2.8 |
| `src/room/camera.ts` | Pure camera math, plus applying it | 2.9 |
| `tests/unit/*.test.ts` | Vitest | each task |
| `tests/e2e/*.spec.ts`, `tests/e2e/helpers.ts` | Playwright | 0.1, 2.5–2.10 |

Two deviations from §5 of the process doc, both small:
- `src/data/types.ts` holds the contracts, so they exist before `mapRoom.ts` (Phase 4).
- `src/room/{iso,layout,bus}.ts` are pure helpers split out so they can be unit-tested.

---

# Phase 0: Setup and checks

### Task 0.1: Toolchain and the first browser test

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `playwright.config.ts`, `index.html`, `src/main.ts`, `tests/e2e/console.spec.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces:
  - `npm test` (Vitest, `tests/unit/**/*.test.ts`);
  - `npm run e2e` (Playwright against `vite preview` on `http://127.0.0.1:4173`);
  - `npm run dev` on `http://127.0.0.1:5173`.

- [ ] **Step 1: Branch, and install the toolchain** (setup, not implementation)

```bash
git switch -c phase-0
npm init -y
npm i -D vite typescript vitest @playwright/test @axe-core/playwright @types/node
npx playwright install chromium
```

Write `package.json` `"type": "module"` and these scripts:

```json
"scripts": {
  "dev": "vite",
  "build": "tsc --noEmit && vite build",
  "preview": "vite preview",
  "test": "vitest run",
  "e2e": "playwright test",
  "check:repo": "node scripts/check-repo.mjs"
}
```

`vite.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { host: '127.0.0.1', port: 5173, strictPort: true }, // the Spotify redirect URI depends on this exact origin
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
```

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "ESNext", "moduleResolution": "bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"], "types": ["vite/client", "node"],
    "strict": true, "noEmit": true, "resolveJsonModule": true, "allowJs": true, "skipLibCheck": true
  },
  "include": ["src", "tests", "vite.config.ts", "playwright.config.ts"]
}
```

`playwright.config.ts`:

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: { command: 'npm run build && npm run preview', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
});
```

Append to `.gitignore`:

```text
.env.*
!.env.example
dist/
test-results/
playwright-report/
art/out/
```

Stub entry, written deliberately unfinished: `index.html` with an empty `<title></title>`, an empty `<main id="app"></main>` and `<script type="module" src="/src/main.ts"></script>`. `src/main.ts` is `export {};`.

- [ ] **Step 2: Write the failing test** `tests/e2e/console.spec.ts`

```ts
import { test, expect } from '@playwright/test';

test('landing page loads with its title and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveTitle('Chill Session');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chill Session');
  expect(errors).toEqual([]);
});
```

- [ ] **Step 3: Run it red.** Run `npm run e2e`. Expected: FAIL, `toHaveTitle` received `""`. **Stop for John's OK.**
- [ ] **Step 4: Implement.** Set `<title>Chill Session</title>`. `src/main.ts` renders `<h1>Chill Session</h1>` into `#app`.
- [ ] **Step 5: Run it green.** Run `npm run e2e`. Expected: 1 passed.
- [ ] **Step 6: Commit** (after John's one-time OK on local commits)

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts playwright.config.ts index.html src/main.ts tests/e2e/console.spec.ts .gitignore
git commit -m "chore: Vite, TypeScript, Vitest and Playwright toolchain"
```

### Task 0.2: Repo safety check

**Files:**
- Create: `scripts/check-repo.mjs`, `tests/unit/checkRepo.test.ts`

**Interfaces:**
- Produces:
  - `forbidden(paths: string[]): string[]`;
  - the CLI `npm run check:repo`, which exits 1 and lists any offending files.
  - CI uses it in Phase 7.

- [ ] **Step 1: Stub** `scripts/check-repo.mjs`

```js
// Fails if secrets or private cover art are tracked. Usage: npm run check:repo
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function forbidden(paths) {
  throw new Error('not implemented');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bad = forbidden(execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean));
  if (bad.length) { console.error('Tracked files that must never be committed:\n' + bad.join('\n')); process.exit(1); }
  console.log('repo check ok');
}
```

- [ ] **Step 2: Write the failing test** `tests/unit/checkRepo.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { forbidden } from '../../scripts/check-repo.mjs';

describe('forbidden', () => {
  it('flags .env at the root and in subfolders', () => {
    expect(forbidden(['.env', 'sub/.env'])).toEqual(['.env', 'sub/.env']);
  });
  it('flags .env variants such as .env.local', () => {
    expect(forbidden(['.env.local', '.env.production'])).toEqual(['.env.local', '.env.production']);
  });
  it('allows .env.example', () => {
    expect(forbidden(['.env.example'])).toEqual([]);
  });
  it('flags anything under art/private-covers/', () => {
    expect(forbidden(['art/private-covers/a.jpg', 'art/private-covers/x/y.png'])).toEqual(['art/private-covers/a.jpg', 'art/private-covers/x/y.png']);
  });
  it('allows look-alike names that are not secrets', () => {
    expect(forbidden(['docs/env.md', 'src/.envy.ts', 'art/kits/rowdy/idle.png', 'art/private-covers.md'])).toEqual([]);
  });
});

it('passes on the current repo', () => {
  expect(execFileSync('node', ['scripts/check-repo.mjs'], { encoding: 'utf8' })).toContain('repo check ok');
});
```

- [ ] **Step 3: Run it red.** Run `npm test`. Expected: 6 failed, `Error: not implemented`. **Stop for John's OK.**
- [ ] **Step 4: Implement**

```js
export function forbidden(paths) {
  return paths.filter((p) => (/(^|\/)\.env(\..+)?$/.test(p) && !p.endsWith('.env.example')) || p.startsWith('art/private-covers/'));
}
```

- [ ] **Step 5: Run it green.** Run `npm test`. Expected: 6 passed.
- [ ] **Step 6: Commit** with `git commit -m "feat: repo safety check for .env and private covers"`.

### Task 0.3: Data contracts and the hand-written demo snapshot

**Files:**
- Create: `src/data/types.ts`, `src/demo/snapshot.json`, `tests/unit/snapshot.test.ts`

**Interfaces:**
- Produces: the types below, used everywhere after this. `snapshot.json` is a valid `RoomModel`.

- [ ] **Step 1: Write `src/data/types.ts`** (the §6 contract, verbatim)

```ts
export type KitId = 'rowdy' | 'cozy-chaos';
export type Album = { id: string; name: string; artistNames: string[]; imageUrl: string; spotifyUrl: string; trackCount: number; bestRank: number };
export type Artist = { id: string; name: string; genres: string[]; rank: 1 | 2 | 3 | 4 | 5; imageUrl?: string; spotifyUrl: string; topTrackNames: string[] };
export type NowPlaying = { trackName: string; artistNames: string[]; album: Pick<Album, 'name' | 'imageUrl' | 'spotifyUrl'>; isPlaying: boolean; tempo?: number; energy?: number };
export type RoomModel = { owner: { displayName: string; isDemo: boolean }; kit: KitId | null; albums: Album[]; artists: Artist[]; nowPlaying: NowPlaying | null };
export type AssetRecord = { file: string; kit: KitId | 'core'; kind: 'mascot' | 'npc' | 'prop'; promptVersion: string; model: string; cost: number; approved: boolean };
```

Stub: `src/demo/snapshot.json` is `{}`.

- [ ] **Step 2: Write the failing test** `tests/unit/snapshot.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import snapshot from '../../src/demo/snapshot.json';
import type { RoomModel } from '../../src/data/types';

const room = snapshot as unknown as RoomModel;
const COVER = /^https:\/\/i\.scdn\.co\/image\/[0-9a-f]{40}$/;
const OPEN = (kind: string) => new RegExp(`^https://open\\.spotify\\.com/${kind}/[A-Za-z0-9]{22}$`);

describe('demo snapshot', () => {
  it('is a demo room for John on the Rowdy kit', () => {
    expect(room.owner).toEqual({ displayName: expect.stringMatching(/\S/), isDemo: true });
    expect(room.kit).toBe('rowdy');
  });
  it('has 5 albums with unique ids, ranked by track count then best rank', () => {
    expect(room.albums).toHaveLength(5);
    expect(new Set(room.albums.map((a) => a.id)).size).toBe(5);
    for (let i = 1; i < room.albums.length; i++) {
      const [a, b] = [room.albums[i - 1], room.albums[i]];
      expect(a.trackCount > b.trackCount || (a.trackCount === b.trackCount && a.bestRank < b.bestRank)).toBe(true);
    }
  });
  it('uses Spotify image CDN and open.spotify.com URLs for every album', () => {
    expect(room.albums).toHaveLength(5);
    for (const a of room.albums) {
      expect(a.imageUrl).toMatch(COVER);
      expect(a.spotifyUrl).toMatch(OPEN('album'));
      expect(a.spotifyUrl.endsWith(a.id)).toBe(true);
      expect(a.name.trim()).not.toBe('');
      expect(a.artistNames.length).toBeGreaterThan(0);
    }
  });
  it('has 5 artists in rank order 1..5, each with a link and at least one top track', () => {
    expect(room.artists).toHaveLength(5);
    expect(room.artists.map((a) => a.rank)).toEqual([1, 2, 3, 4, 5]);
    for (const a of room.artists) {
      expect(a.spotifyUrl).toMatch(OPEN('artist'));
      expect(a.spotifyUrl.endsWith(a.id)).toBe(true);
      expect(Array.isArray(a.genres)).toBe(true);
      expect(a.topTrackNames.length).toBeGreaterThan(0);
      if (a.imageUrl) expect(a.imageUrl).toMatch(COVER);
    }
  });
  it('has a now-playing entry that is null or uses the same URL rules', () => {
    expect(room).toHaveProperty('nowPlaying'); // present: null is allowed, missing is not
    if (room.nowPlaying) {
      expect(room.nowPlaying.trackName.trim()).not.toBe('');
      expect(room.nowPlaying.artistNames.length).toBeGreaterThan(0);
      expect(room.nowPlaying.album.imageUrl).toMatch(COVER);
      expect(room.nowPlaying.album.spotifyUrl).toMatch(OPEN('album'));
    }
  });
});
```

- [ ] **Step 3: Run it red.** Run `npm test -- snapshot`. Expected: assertion failures (`owner` undefined, length 0). **Stop for John's OK, and ask for John's 5 albums and 5 artists (Spotify links), or "you pick".**
- [ ] **Step 4: Implement.** Fill the snapshot from John's links.
  - For each link, read `https://open.spotify.com/oembed?url=<link>` (public, no account).
  - Take the 40-hex hash from the end of `thumbnail_url`, and build `https://i.scdn.co/image/<prefix><hash>`. The prefix is `ab67616d0000b273` for albums (640 px); for artists, check the prefix the oEmbed thumbnail uses, then confirm the URL returns 200.
  - Names come from the oEmbed `title`, verbatim.
  - `trackCount`, `bestRank`, `genres` and `topTrackNames` are hand-written stand-ins; Phase 4 replaces them with real data.
  - `nowPlaying` is the rank-1 album's first track, with `isPlaying: true`.
- [ ] **Step 5: Run it green.** Run `npm test`. Expected: all passed.
- [ ] **Step 6: Commit** with `git commit -m "feat: RoomModel contracts and hand-written demo snapshot"`.

### Task 0.4: PKCE helpers

**Files:**
- Create: `src/spotify/auth.ts`, `tests/unit/pkce.test.ts`

**Interfaces:**
- Produces:

```ts
export const SCOPES: readonly ['user-top-read', 'user-read-currently-playing'];
export function createVerifier(): string;                                   // 43–128 chars, unreserved charset
export function challengeFor(verifier: string): Promise<string>;            // base64url(SHA-256(verifier)), no padding
export function authorizeUrl(o: { clientId: string; redirectUri: string; challenge: string; state: string }): string;
export type TokenResponse = { access_token: string; token_type: string; expires_in: number; refresh_token?: string; scope: string };
export function exchangeCode(o: { clientId: string; redirectUri: string; code: string; verifier: string }, fetchFn?: typeof fetch): Promise<TokenResponse>;
```

- [ ] **Step 1: Stub.** Each function body is `throw new Error('not implemented')`. `SCOPES` is declared with its final value, because it's a constant, not behaviour.
- [ ] **Step 2: Write the failing test** `tests/unit/pkce.test.ts`

```ts
import { describe, it, expect, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { createVerifier, challengeFor, authorizeUrl, exchangeCode } from '../../src/spotify/auth';

const oracle = (v: string) => createHash('sha256').update(v).digest('base64url'); // independent of WebCrypto

describe('createVerifier', () => {
  it('is 43–128 chars of the RFC 7636 unreserved set', () => {
    const v = createVerifier();
    expect(v.length).toBeGreaterThanOrEqual(43);
    expect(v.length).toBeLessThanOrEqual(128);
    expect(v).toMatch(/^[A-Za-z0-9\-._~]+$/);
  });
  it('is random each time', () => {
    expect(createVerifier()).not.toBe(createVerifier());
  });
});

describe('challengeFor', () => {
  it('is base64url SHA-256 of the verifier, without padding', async () => {
    for (const v of ['dBjftJeZ4CVP-mJ0FqrqTTSMzH6V-pbZ9qa4ah9iWo4', 'a'.repeat(128), createVerifier()]) {
      const c = await challengeFor(v);
      expect(c).toBe(oracle(v));
      expect(c).not.toMatch(/[+/=]/);
    }
  });
});

describe('authorizeUrl', () => {
  it('asks Spotify for a PKCE code with exactly our two scopes', () => {
    const u = new URL(authorizeUrl({ clientId: 'cid', redirectUri: 'http://127.0.0.1:5173/callback', challenge: 'ch', state: 'st' }));
    expect(u.origin + u.pathname).toBe('https://accounts.spotify.com/authorize');
    expect(Object.fromEntries(u.searchParams)).toEqual({
      response_type: 'code', client_id: 'cid', redirect_uri: 'http://127.0.0.1:5173/callback',
      code_challenge_method: 'S256', code_challenge: 'ch', state: 'st',
      scope: 'user-top-read user-read-currently-playing',
    });
  });
});

describe('exchangeCode', () => {
  const args = { clientId: 'cid', redirectUri: 'http://127.0.0.1:5173/callback', code: 'abc', verifier: 'ver' };
  it('posts a form with the verifier and no client secret, and returns the token JSON', async () => {
    const token = { access_token: 't', token_type: 'Bearer', expires_in: 3600, scope: 'user-top-read' };
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(token), { status: 200 }));
    await expect(exchangeCode(args, fetchFn)).resolves.toEqual(token);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://accounts.spotify.com/api/token');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toBe('application/x-www-form-urlencoded');
    expect(new Headers(init.headers).has('authorization')).toBe(false);
    expect(Object.fromEntries(new URLSearchParams(String(init.body)))).toEqual({
      grant_type: 'authorization_code', code: 'abc', redirect_uri: 'http://127.0.0.1:5173/callback', client_id: 'cid', code_verifier: 'ver',
    });
  });
  it('throws with the status when Spotify refuses', async () => {
    const fetchFn = vi.fn(async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(exchangeCode(args, fetchFn)).rejects.toThrow(/400/);
  });
});
```

- [ ] **Step 3: Run it red.** Run `npm test -- pkce`. Expected: failures with `not implemented`. **Stop for John's OK.**
- [ ] **Step 4: Implement**

```ts
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const SCOPES = ['user-top-read', 'user-read-currently-playing'] as const;

export function createVerifier(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(64))); // 86 chars
}

export async function challengeFor(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
}

export function authorizeUrl(o: { clientId: string; redirectUri: string; challenge: string; state: string }): string {
  const q = new URLSearchParams({ response_type: 'code', client_id: o.clientId, redirect_uri: o.redirectUri,
    code_challenge_method: 'S256', code_challenge: o.challenge, state: o.state, scope: SCOPES.join(' ') });
  return `https://accounts.spotify.com/authorize?${q}`;
}

export type TokenResponse = { access_token: string; token_type: string; expires_in: number; refresh_token?: string; scope: string };

export async function exchangeCode(o: { clientId: string; redirectUri: string; code: string; verifier: string }, fetchFn: typeof fetch = fetch): Promise<TokenResponse> {
  const res = await fetchFn('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: o.code, redirect_uri: o.redirectUri, client_id: o.clientId, code_verifier: o.verifier }),
  });
  if (!res.ok) throw new Error(`Spotify token exchange failed: ${res.status}`);
  return res.json();
}
```

- [ ] **Step 5: Run it green.** Run `npm test`. Expected: all passed.
- [ ] **Step 6: Commit** with `git commit -m "feat: PKCE helpers for Spotify sign-in"`.

### Task 0.5: Spotify app, and the three live checks

This task has no unit test: `src/dev/checks.ts` is a throwaway DEV-only probe, not product code. Phase 4 deletes it and builds the real sign-in, under test, on `auth.ts`.

**Files:**
- Create: `src/spotify/config.ts`, `src/dev/checks.ts`
- Modify: `src/main.ts`, `docs/DEVELOPMENT_PROCESS.md` §10

- [ ] **Step 1: John creates the Spotify app** in the dashboard:
  - Name: "Chill Session" (no "Spotify").
  - Redirect URI: `http://127.0.0.1:5173/callback`.
  - API: Web API.

  He pastes the Client ID in chat. It's public by design under PKCE, so it gets committed.
- [ ] **Step 2: Write `src/spotify/config.ts`**

```ts
export const CLIENT_ID = '<John's Client ID>';
export const REDIRECT_URI = `${location.origin}${import.meta.env.BASE_URL}callback`;
```

- [ ] **Step 3: Write `src/dev/checks.ts`** and load it from `main.ts` only when `import.meta.env.DEV` and the path is `/checks` or `/callback`.
  - **Genres:** a sign-in button stores the verifier and state in `sessionStorage`, then redirects to `authorizeUrl(...)`. On `/callback`, it checks the state, calls `exchangeCode`, then:
    - `GET https://api.spotify.com/v1/me/top/artists?limit=5&time_range=medium_term` → prints each `name` and `genres`;
    - `GET .../me/top/tracks?limit=1` → keeps the track id.
  - **ReccoBeats:** `fetch('https://api.reccobeats.com/v1/audio-features?ids=<track id>')` from the page → prints tempo and energy, or the error (CORS shows as a `TypeError`). Before the run, confirm the endpoint shape with one `curl`.
  - **Canvas:** `new Image()` with `crossOrigin = 'anonymous'`, the source set to the snapshot's first `imageUrl`, `drawImage` onto a canvas, then `toDataURL()` → prints `ok`, or the `SecurityError`.
  - Every result goes into one `<pre>`. Nothing is sent anywhere else.
- [ ] **Step 4: Run the checks.**
  - I run the ReccoBeats and canvas checks myself in the browser pane on `npm run dev`. They need no account.
  - John signs in himself for the genres check. I never type his credentials.
- [ ] **Step 5: Record the results** under the §10 checklist item "Phase 0 checks recorded", one line each: genres (present / empty), ReccoBeats (ok / CORS / down), canvas (ok / tainted).
  - If a check fails, apply the §9 response: the vibe picker, a fixed 100 BPM, or cutting the postcard. Record the decision there.
- [ ] **Step 6: Commit** with `git commit -m "chore: Spotify app config and Phase 0 live checks"`.

### GATE 0: John approves Phase 0
Show:
- `npm test` and `npm run e2e` green;
- `npm run check:repo` ok;
- the three check results and any cut they trigger.

---

# Phase 1: The gen-asset script and the Rowdy kit

### Task 1.1: Asset prompt builder, model choice, estimate, manifest records

**Files:**
- Create: `scripts/lib/assets.mjs`, `art/kits/rowdy/assets.json`, `tests/unit/genAsset.test.ts`

**Interfaces:**
- Consumes: `bakeoff/prompts.json` (v4) as-is. The REFERENCE USE text for each kind is reused from the test with the same id (`mascot`, `npc`, `prop`), so no prompt text is duplicated.
- Produces:

```js
export const MODELS; // { character: { id, price, params }, prop: { id, price, params } }
export function modelFor(kind /* 'mascot'|'npc'|'prop' */);          // → MODELS.character | MODELS.prop
export function buildPrompt(prompts, asset /* {id, kind, subject} */, kit /* 'rowdy'|'cozy-chaos' */); // → string
export function estimate(assets, tries);                              // → USD number
export function addRecord(manifest /* AssetRecord[] */, rec);         // → new array; validates rec
export function approve(manifest, file, shippedFile);                 // → new array; that record gets approved: true, file: shippedFile
```

- [ ] **Step 1: Write `art/kits/rowdy/assets.json`.** This is the asset list: 4 mascot poses, 5 NPCs and 12 props. Every subject starts with `SUBJECT:` and asks for no words.

```json
[
  { "id": "mascot-idle", "kind": "mascot", "subject": "SUBJECT: the mascot standing in a relaxed neutral pose facing the viewer, arms loose at its sides, feet a little apart, cheeky grin. Nothing else in the picture." },
  { "id": "mascot-vibe-a", "kind": "mascot", "subject": "SUBJECT: the mascot head-banging, leaning to the viewer's left, one glove throwing devil horns high, knees bent, motion lines around the head. Nothing else in the picture." },
  { "id": "mascot-vibe-b", "kind": "mascot", "subject": "SUBJECT: the mascot head-banging, leaning to the viewer's right, the other glove throwing devil horns high, knees bent, motion lines around the head. Nothing else in the picture." },
  { "id": "mascot-doze", "kind": "mascot", "subject": "SUBJECT: the mascot sitting on the floor slumped forward, fast asleep, eyes closed, a small round snot bubble at the nose, arms in its lap. Nothing else in the picture." },
  { "id": "npc-1", "kind": "npc", "subject": "SUBJECT: an ORIGINAL superfan: toxic-green round head, spiky mohawk, ripped black vest, noodle limbs, white four-finger gloves, plain black sneakers. Standing, holding a blank flat rectangular cardboard banner above its head with both hands, the banner facing the viewer straight on." },
  { "id": "npc-2", "kind": "npc", "subject": "SUBJECT: an ORIGINAL superfan: hot-pink round head, two messy space buns, oversized striped sweater, noodle limbs, white four-finger gloves, plain chunky boots. Standing, holding a blank flat rectangular cardboard banner above its head with both hands, the banner facing the viewer straight on." },
  { "id": "npc-3", "kind": "npc", "subject": "SUBJECT: an ORIGINAL superfan: tangerine round head, a beanie pulled low, round sunglasses, baggy cargo shorts, noodle limbs, white four-finger gloves, plain high-top sneakers. Standing, holding a blank flat rectangular cardboard banner above its head with both hands, the banner facing the viewer straight on." },
  { "id": "npc-4", "kind": "npc", "subject": "SUBJECT: an ORIGINAL superfan: electric-blue round head, long shaggy fringe over the eyes, studded wristbands, plain black jeans, noodle limbs, white four-finger gloves, plain boots. Standing, holding a blank flat rectangular cardboard banner above its head with both hands, the banner facing the viewer straight on." },
  { "id": "npc-5", "kind": "npc", "subject": "SUBJECT: an ORIGINAL superfan: lemon-yellow round head, a single tall blue spike of hair, a safety-pin covered denim jacket, noodle limbs, white four-finger gloves, plain sneakers. Standing, holding a blank flat rectangular cardboard banner above its head with both hands, the banner facing the viewer straight on." },
  { "id": "album-easel", "kind": "prop", "subject": "SUBJECT: a small scrappy wooden easel facing the viewer straight on, holding an empty plain light-grey square board with no picture, stickers slapped on its legs. No characters." },
  { "id": "turntable", "kind": "prop", "subject": "SUBJECT: a beat-up turntable on a low road case, a plain black record on the platter, and an empty plain light-grey square frame leaning upright against it, facing the viewer straight on. No characters." },
  { "id": "couch", "kind": "prop", "subject": "SUBJECT: a sagging beat-up couch with a torn cushion, duct-tape patches and crooked stickers. No characters." },
  { "id": "amp-stack", "kind": "prop", "subject": "SUBJECT: a wobbly stack of two guitar amps with tangled cables and a chain hanging off the top. No characters." },
  { "id": "record-crate", "kind": "prop", "subject": "SUBJECT: an overflowing wooden record crate, vinyl sleeves spilling out (sleeves are plain solid colours with no artwork), stickers slapped crookedly on its sides. No characters." },
  { "id": "guitar-stand", "kind": "prop", "subject": "SUBJECT: an electric guitar with a plain body on a leaning stand, a safety pin dangling from the strap. No characters." },
  { "id": "mini-fridge", "kind": "prop", "subject": "SUBJECT: a dented mini fridge covered in crooked stickers, door slightly open. No characters." },
  { "id": "skull-lamp", "kind": "prop", "subject": "SUBJECT: a floor lamp whose shade is a grinning cartoon skull, its cord tangled on the floor. No characters." },
  { "id": "boot-cactus", "kind": "prop", "subject": "SUBJECT: a spiky cactus growing out of an old combat boot. No characters." },
  { "id": "wall-flyers", "kind": "prop", "subject": "SUBJECT: a messy cluster of torn gig flyers taped to each other, flyers show only simple shapes like bolts and skulls, no words. No characters." },
  { "id": "speaker-table", "kind": "prop", "subject": "SUBJECT: a busted speaker cabinet used as a side table, a mug and a tangle of cables on top. No characters." },
  { "id": "beanbag", "kind": "prop", "subject": "SUBJECT: a slumped toxic-green beanbag with a safety-pinned patch. No characters." }
]
```

- [ ] **Step 2: Stub** `scripts/lib/assets.mjs`. `MODELS` takes its final values (copied from `bakeoff.mjs`). Every function throws `not implemented`.

```js
export const MODELS = {
  character: { id: 'black-forest-labs/flux-3-1-image', price: 0.015, params: { resolution: '1K', quality: 'high', output_format: 'png' } },
  prop: { id: 'bytedance-seed/seedream-5-5', price: 0.02, params: { resolution: '1K', output_format: 'png', background: 'transparent' } },
};
```

- [ ] **Step 3: Write the failing test** `tests/unit/genAsset.test.ts`

```ts
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODELS, modelFor, buildPrompt, estimate, addRecord, approve } from '../../scripts/lib/assets.mjs';

const p = JSON.parse(readFileSync('bakeoff/prompts.json', 'utf8'));
const rowdy = JSON.parse(readFileSync('art/kits/rowdy/assets.json', 'utf8'));
const ref = (id: string) => p.tests.find((t: { id: string }) => t.id === id).reference;
const asset = (kind: string) => ({ id: 'x', kind, subject: 'SUBJECT: test subject.' });

describe('modelFor', () => {
  it('uses FLUX for characters and Seedream for props', () => {
    expect(modelFor('mascot')).toBe(MODELS.character);
    expect(modelFor('npc')).toBe(MODELS.character);
    expect(modelFor('prop')).toBe(MODELS.prop);
    expect(MODELS.character.id).toBe('black-forest-labs/flux-3-1-image');
    expect(MODELS.prop.id).toBe('bytedance-seed/seedream-5-5');
  });
  it('rejects an unknown kind', () => {
    expect(() => modelFor('boss')).toThrow(/kind/);
  });
});

describe('buildPrompt', () => {
  it('mascot: style, character lock, mascot reference use, anatomy, subject, kit, view, background, avoid, in that order', () => {
    const s = buildPrompt(p, asset('mascot'), 'rowdy');
    const order = [p.style, p.characterLock, ref('mascot'), p.anatomy, 'SUBJECT: test subject.', p.kits.rowdy, p.view, p.background, p.avoid].map((b) => s.indexOf(b));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('npc: no character lock, npc reference use, anatomy', () => {
    const s = buildPrompt(p, asset('npc'), 'rowdy');
    expect(s).not.toContain(p.characterLock);
    expect(s).toContain(ref('npc'));
    expect(s).toContain(p.anatomy);
  });
  it('prop: no character lock, no reference use, no anatomy', () => {
    const s = buildPrompt(p, asset('prop'), 'rowdy');
    expect(s).not.toContain(p.characterLock);
    expect(s).not.toContain('REFERENCE USE');
    expect(s).not.toContain(p.anatomy);
    expect(s).toContain(p.kits.rowdy);
  });
  it('rejects an unknown kit', () => {
    expect(() => buildPrompt(p, asset('prop'), 'disco')).toThrow(/kit/);
  });
});

describe('estimate', () => {
  it('prices the Rowdy kit at 3 tries: 9 characters x $0.015 + 12 props x $0.02, x 3', () => {
    expect(estimate(rowdy, 3)).toBeCloseTo(1.125, 6);
  });
});

describe('manifest records', () => {
  const rec = { file: 'art/out/rowdy/npc-1-1.png', kit: 'rowdy', kind: 'npc', promptVersion: 'v4', model: MODELS.character.id, cost: 0.015, approved: false };
  it('appends without mutating the input', () => {
    const m: unknown[] = [];
    expect(addRecord(m, rec)).toEqual([rec]);
    expect(m).toEqual([]);
  });
  it('rejects a record without promptVersion or with a non-number cost', () => {
    expect(() => addRecord([], { ...rec, promptVersion: '' })).toThrow(/promptVersion/);
    expect(() => addRecord([], { ...rec, cost: undefined })).toThrow(/cost/);
  });
  it('approve marks only the named try and points it at the shipped file', () => {
    const other = { ...rec, file: 'art/out/rowdy/npc-1-2.png' };
    const out = approve([rec, other], rec.file, 'art/kits/rowdy/npc-1.png');
    expect(out[0]).toMatchObject({ file: 'art/kits/rowdy/npc-1.png', approved: true });
    expect(out[1]).toEqual(other);
  });
  it('approve throws for a file that is not in the manifest', () => {
    expect(() => approve([rec], 'art/out/rowdy/nope.png', 'x.png')).toThrow(/not in manifest/);
  });
});

describe('rowdy asset list', () => {
  it('has 4 mascot poses, 5 NPCs and 12 props with unique ids', () => {
    const count = (k: string) => rowdy.filter((a: { kind: string }) => a.kind === k).length;
    expect([count('mascot'), count('npc'), count('prop')]).toEqual([4, 5, 12]);
    expect(new Set(rowdy.map((a: { id: string }) => a.id)).size).toBe(rowdy.length);
    for (const a of rowdy) expect(a.subject).toMatch(/^SUBJECT: /);
  });
});
```

- [ ] **Step 4: Run it red.** Run `npm test -- genAsset`. Expected: `not implemented` failures; only the asset-list test passes. **Stop for John's OK.**
- [ ] **Step 5: Implement**

```js
const KINDS = ['mascot', 'npc', 'prop'];

export function modelFor(kind) {
  if (!KINDS.includes(kind)) throw new Error(`unknown kind "${kind}"`);
  return kind === 'prop' ? MODELS.prop : MODELS.character;
}

export function buildPrompt(p, asset, kit) {
  if (!p.kits?.[kit]) throw new Error(`unknown kit "${kit}"; known: ${Object.keys(p.kits ?? {}).join(', ')}`);
  modelFor(asset.kind);
  const referenceUse = p.tests.find((t) => t.id === asset.kind)?.reference;
  return [p.style, asset.kind === 'mascot' && p.characterLock, referenceUse, asset.kind !== 'prop' && p.anatomy,
    asset.subject, p.kits[kit], p.view, p.background, p.avoid].filter(Boolean).join('\n\n');
}

export function estimate(assets, tries) {
  return assets.reduce((sum, a) => sum + modelFor(a.kind).price * tries, 0);
}

export function addRecord(manifest, rec) {
  if (!rec.file) throw new Error('record needs file');
  if (!rec.promptVersion) throw new Error('record needs promptVersion');
  if (typeof rec.cost !== 'number') throw new Error('record needs a numeric cost');
  modelFor(rec.kind);
  return [...manifest, rec];
}

export function approve(manifest, file, shippedFile) {
  if (!manifest.some((r) => r.file === file)) throw new Error(`${file} is not in manifest`);
  return manifest.map((r) => (r.file === file ? { ...r, file: shippedFile, approved: true } : r));
}
```

- [ ] **Step 6: Run it green.** Run `npm test`. Expected: all passed.
- [ ] **Step 7: Commit** with `git commit -m "feat: asset prompt builder, estimate and manifest records"`.

### Task 1.2: The `gen-asset.mjs` CLI

**Files:**
- Create: `scripts/gen-asset.mjs`, `art/manifest.json` (`[]`), `tests/unit/genAssetCli.test.ts`

**Interfaces:**
- Consumes: `scripts/lib/assets.mjs` (Task 1.1).
- Produces:

```text
node scripts/gen-asset.mjs --kit=rowdy --ids=npc-1,npc-2 --tries=3 --dry-run   # count, models, estimate, sample prompt; reads no key
node scripts/gen-asset.mjs --kit=rowdy --ids=npc-1 --tries=3                   # generates into art/out/rowdy/<id>-<n>.png, one manifest record per image
node scripts/gen-asset.mjs --approve=art/out/rowdy/npc-1-2.png --id=npc-1       # cut out (characters) or copy (props) to art/kits/rowdy/npc-1.png
```

- [ ] **Step 1: Stub.** The script parses its flags, then throws `not implemented`.
- [ ] **Step 2: Write the failing test** `tests/unit/genAssetCli.test.ts` (dry-run only, so there's no network and no key)

```ts
import { it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';

const run = (...args: string[]) => spawnSync('node', ['scripts/gen-asset.mjs', ...args], { encoding: 'utf8' });

it('dry-run prints the image count, the model and the estimate without needing a key', () => {
  const r = run('--kit=rowdy', '--ids=mascot-idle,album-easel', '--tries=2', '--dry-run');
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('4 images');
  expect(r.stdout).toContain('flux-3-1-image');
  expect(r.stdout).toContain('seedream-5-5');
  expect(r.stdout).toContain('$0.07'); // 2 x 0.015 + 2 x 0.02
});

it('rejects an unknown asset id', () => {
  const r = run('--kit=rowdy', '--ids=nope', '--dry-run');
  expect(r.status).not.toBe(0);
  expect(r.stderr).toMatch(/unknown asset "nope"/);
});

it('rejects --tries that is not a whole number of at least 1', () => {
  for (const tries of ['0', '1.5', 'abc']) {
    const r = run('--kit=rowdy', '--ids=mascot-idle', `--tries=${tries}`, '--dry-run');
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/--tries/);
  }
});
```

- [ ] **Step 3: Run it red.** Run `npm test -- genAssetCli`. Expected: non-zero status, `not implemented` on stderr. **Stop for John's OK.**
- [ ] **Step 4: Implement.** Reuse `bakeoff.mjs`'s request shape and guards:
  - `process.loadEnvFile('.env')` only when not in `--dry-run`. If the key is missing, throw the same message as `bakeoff.mjs`. Never print the key.
  - `input_references` holds the canonical reference for mascot and NPC assets; props send none.
  - `aspect_ratio: '1:1'`, plus `modelFor(kind).params`.
  - The spend cap is the dry-run estimate plus $0.05. Stop once `spent` reaches it. Warn when `usage.cost` is missing.
  - Write each image, then rewrite `art/manifest.json` straight away (`addRecord`), so a crash loses nothing.
  - **Approve:** `python scripts/cutout.py <in> art/kits/<kit>/<id>.png` for every kind (see Task 1.3; Seedream often ignores `background: transparent`, so props are cut out too), then `approve(...)` and save.
  - **Refusal:** a 401, 402 or 403 from OpenRouter (bad key, no credit, key limit) stops the run with exit code 1; other failures move on to the next try. Tested in `genAssetCli.test.ts` with a preloaded fake `fetch` in a temp folder, so the real `.env` is never read.
  - The `--kit` for `--approve` is read from the manifest record.
- [ ] **Step 5: Run it green.** Run `npm test`. Expected: all passed. Then run `node scripts/gen-asset.mjs --kit=rowdy --ids=npc-1 --tries=1 --dry-run` and read the printed prompt by eye.
- [ ] **Step 6: Commit** with `git commit -m "feat: gen-asset CLI with dry-run estimate and manifest logging"`.

### Task 1.3: rembg (needs John's OK)

- [x] `pip install "rembg[cpu,cli]"` (done, December 11). It installs into the user Scripts folder, which isn't on PATH, so call it from Python, never as `rembg`.
- [x] **Pin the model.** rembg 2.0.91 defaults to `bria-rmbg` (977 MB, ran out of memory here, non-commercial licence; deleted). `u2net` and `isnet-anime` (168 MB each, Apache-2.0) were compared on a copy of the canonical mascot. John picked `isnet-anime`: it keeps the white gloves solid.
- [x] **`scripts/cutout.py`** (tests first, `tests/py/test_cutout.py`, run with `npm run test:py`):
  - it runs `isnet-anime`;
  - `clean()` then clears pixels with alpha 1-249 whose source colour is within 12 of the background grey (read from the top-left pixel). That removes the half-transparent smear the model leaves in enclosed gaps.
  - Alpha 250 and above is never touched, because the glove and skull-clip shading lives there. A first version that cleared up to 254 punched holes in the gloves; a test now guards it.

### Tasks 1.4–1.6: Generate the Rowdy kit (each run needs John's OK and a cost estimate)

Each run follows the same loop:
1. Dry-run, and show John the estimate.
2. On his OK, run it.
3. John picks one try per asset, or asks for a retry (at most 3 tries per asset).
4. `--approve`.

| Task | Run | Images | Estimate |
|---|---|---|---|
| 1.4 | 4 mascot poses × 3 (FLUX) | 12 | $0.18 |
| 1.5 | 5 NPCs × 3 (FLUX) | 15 | $0.23 |
| 1.6 | 12 props × 3 (Seedream) | 36 | $0.72 |
| | **Rowdy total** | 63 | **about $1.13** (leaves about $5.77) |

- [ ] **1.4 Mascot poses.** Check every try: two arms and two legs, white gloves, star on the cheek, skull clip, piercing.
  - The poses must share framing, so swaps don't jump. If the feet don't line up, John picks the closest set; Phase 3 anchors each pose at the bottom centre of its opaque bounds.
- [ ] **1.5 NPCs.** Check for a blank banner facing straight on, no copied mascot accessories, no brand marks and no real-person likeness.
- [ ] **1.6 Props.** The easel and the turntable must each have a flat, front-facing, empty board. A cover will sit on it.
- [ ] **Slots (contract change, flagged for John at Gate 1).** Phase 2 needs to know where on a sprite the name or cover goes, so add an optional field to `AssetRecord`: `slot?: { x: number; y: number; w: number; h: number }`, in px of the shipped PNG.
  - The field is set by hand for the 5 NPC banners, the easel board and the turntable frame. I read each board's rectangle off the cut-out in the browser pane; John checks it at Gate 2.
  - Update `src/data/types.ts`, and add `slot` to the shape `addRecord` accepts.
- [ ] **Commit** the approved PNGs and `art/manifest.json`. Raw tries stay in the gitignored `art/out/`.

### GATE 1: John approves the Rowdy kit
Show:
- every approved asset, on a contact sheet;
- the manifest spend total against the budget;
- the `slot` contract change.

Ask whether v4 is "Prompt finalized"; if so, record it in `docs/prompts/asset-master.md`.

---

# Phase 2: The room renderer on the demo snapshot

Tests and pure modules are written in full below. The Pixi and visual tasks fix file names, exports and CSS variable names; their bodies depend on the approved sprite sizes (Gate 1) and on frontend-design's tokens (Task 2.1), and get written at that point, against these tests.

Shared browser-test helper, created in Task 2.5:

```ts
// tests/e2e/helpers.ts
import type { Page } from '@playwright/test';
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Covers are served from a fixture and every Spotify or ReccoBeats call is aborted, so tests never touch a real account. */
export async function stubNetwork(page: Page) {
  await page.route('https://i.scdn.co/**', (r) => r.fulfill({ body: PNG_1PX, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }));
  for (const host of ['api.spotify.com', 'accounts.spotify.com', 'api.reccobeats.com']) await page.route(`https://${host}/**`, (r) => r.abort());
}
export const inventory = (page: Page) => page.getByRole('list', { name: 'Room inventory' });
```

### Task 2.1: UI tokens, type and the dialogue-box look (frontend-design)

**Files:**
- Create: `src/styles/tokens.css`

**Interfaces:**
- Produces these CSS custom properties. Their values come from frontend-design; the names are fixed now.
  - Colour: `--cs-bg`, `--cs-ink`, `--cs-ink-muted`, `--cs-panel`, `--cs-panel-edge`, `--cs-accent`, `--cs-accent-2`, `--cs-focus`.
  - Type: `--cs-font-display`, `--cs-font-body`, `--cs-text-sm`, `--cs-text-md`, `--cs-text-lg`.
  - Space: `--cs-space-1` to `--cs-space-4`.
  - Shape: `--cs-radius-cover` (4px, or 8px at `min-width: 1024px`), `--cs-radius-panel`, `--cs-border`, `--cs-shadow`.

- [ ] **Step 1:** Invoke `frontend-design:frontend-design` with:
  - the Rowdy palette from `prompts.json`;
  - the rubber-hose art;
  - the RPG dialogue box with a portrait frame;
  - text contrast that must pass axe AA;
  - fonts installed as `@fontsource/<family>` (self-hosted).
- [ ] **Step 2:** Write `tokens.css`, `.dialogue` (the box, the portrait frame and the line area), `.card`, `.inventory`, and a visible `:focus-visible` ring that uses `--cs-focus`.
- [ ] **Step 3:** Show John a static preview page in the browser pane, with the dialogue box, a card and the inventory, using snapshot data. This is a visual review, not a test.
- [ ] **Step 4: Commit** with `git commit -m "feat: UI tokens, type and dialogue box look"`.

### Task 2.2: Isometric math and depth sort

**Files:**
- Create: `src/room/iso.ts`, `tests/unit/iso.test.ts`

**Interfaces:**
- Produces:

```ts
export const TILE_W = 64, TILE_H = 32;
export type Tile = { x: number; y: number };
export function toScreen(t: Tile, origin?: { x: number; y: number }): { x: number; y: number };
export function depthSort<T extends Tile & { id: string }>(items: readonly T[]): T[];
```

- [ ] **Step 1: Stub** (the constants are final; the functions throw `not implemented`).
- [ ] **Step 2: Failing test**

```ts
import { describe, it, expect } from 'vitest';
import { toScreen, depthSort } from '../../src/room/iso';

describe('toScreen', () => {
  it('maps tile axes to the 2:1 isometric diamond', () => {
    expect(toScreen({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(toScreen({ x: 1, y: 0 })).toEqual({ x: 32, y: 16 });
    expect(toScreen({ x: 0, y: 1 })).toEqual({ x: -32, y: 16 });
    expect(toScreen({ x: 2, y: 2 })).toEqual({ x: 0, y: 64 });
  });
  it('offsets by the origin', () => {
    expect(toScreen({ x: 1, y: 0 }, { x: 100, y: 10 })).toEqual({ x: 132, y: 26 });
  });
});

describe('depthSort', () => {
  it('draws farther tiles (smaller x + y) first', () => {
    const items = [{ id: 'front', x: 3, y: 3 }, { id: 'back', x: 0, y: 0 }, { id: 'mid', x: 1, y: 2 }];
    expect(depthSort(items).map((i) => i.id)).toEqual(['back', 'mid', 'front']);
  });
  it('breaks equal depth by x, then by id, so the order is deterministic', () => {
    const items = [{ id: 'b', x: 1, y: 1 }, { id: 'c', x: 2, y: 0 }, { id: 'a', x: 1, y: 1 }];
    expect(depthSort(items).map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });
  it('does not mutate its input', () => {
    const items = [{ id: 'z', x: 5, y: 5 }, { id: 'y', x: 0, y: 0 }];
    depthSort(items);
    expect(items.map((i) => i.id)).toEqual(['z', 'y']);
  });
});
```

- [ ] **Step 3: Run it red** (`npm test -- iso`). **Stop for John's OK.**
- [ ] **Step 4: Implement**

```ts
export function toScreen(t: Tile, origin = { x: 0, y: 0 }) {
  return { x: origin.x + ((t.x - t.y) * TILE_W) / 2, y: origin.y + ((t.x + t.y) * TILE_H) / 2 };
}
export function depthSort<T extends Tile & { id: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x || a.id.localeCompare(b.id));
}
```

- [ ] **Step 5: Run it green**, then **commit** with `git commit -m "feat: isometric projection and depth sort"`.

### Task 2.3: Room layout

**Files:**
- Create: `src/room/layout.ts`, `tests/unit/layout.test.ts`

**Interfaces:**
- Consumes: `RoomModel` (0.3), `Tile` and `toScreen` (2.2).
- Produces:

```ts
export const ROOM_TILES = 8;
export type Placed = Tile & { id: string; kind: 'display' | 'turntable' | 'mascot' | 'npc' | 'prop'; ref?: string /* album or artist id */; asset: string /* asset id */ };
export function layout(model: RoomModel): Placed[];
```

The rules:
- Displays stand along the back of the room, in album rank order, left to right on screen. They stay at the back because the DOM covers sit above the canvas, so nothing may stand in front of a display.
- The turntable stands at the back centre, and the mascot in the middle.
- The NPCs stand in the front half, in artist rank order.
- Props fill fixed free tiles.

- [ ] **Step 1: Stub.**
- [ ] **Step 2: Failing test**

```ts
import { describe, it, expect } from 'vitest';
import snapshot from '../../src/demo/snapshot.json';
import type { RoomModel } from '../../src/data/types';
import { layout, ROOM_TILES } from '../../src/room/layout';
import { toScreen } from '../../src/room/iso';

const room = snapshot as unknown as RoomModel;
const of = (items: ReturnType<typeof layout>, kind: string) => items.filter((i) => i.kind === kind);

describe('layout', () => {
  it('places one display per album, in rank order left to right on screen', () => {
    const d = of(layout(room), 'display');
    expect(d.map((i) => i.ref)).toEqual(room.albums.map((a) => a.id));
    const xs = d.map((i) => toScreen(i).x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
  });
  it('shows only the albums that exist when there are fewer than 5', () => {
    expect(of(layout({ ...room, albums: room.albums.slice(0, 3) }), 'display')).toHaveLength(3);
  });
  it('places one NPC per artist in rank order, all in front of every display', () => {
    const items = layout(room);
    const npcs = of(items, 'npc');
    expect(npcs.map((n) => n.ref)).toEqual(room.artists.map((a) => a.id));
    const backmostNpc = Math.min(...npcs.map((n) => n.x + n.y));
    const frontmostDisplay = Math.max(...of(items, 'display').map((d) => d.x + d.y));
    expect(backmostNpc).toBeGreaterThan(frontmostDisplay);
  });
  it('places exactly one mascot and one turntable', () => {
    const items = layout(room);
    expect(of(items, 'mascot')).toHaveLength(1);
    expect(of(items, 'turntable')).toHaveLength(1);
  });
  it('keeps every item on its own tile inside the room', () => {
    const items = layout(room);
    expect(new Set(items.map((i) => `${i.x},${i.y}`)).size).toBe(items.length);
    for (const i of items) {
      expect(i.x).toBeGreaterThanOrEqual(0); expect(i.y).toBeGreaterThanOrEqual(0);
      expect(i.x).toBeLessThan(ROOM_TILES); expect(i.y).toBeLessThan(ROOM_TILES);
    }
  });
  it('gives every item a unique id', () => {
    const items = layout(room);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
});
```

- [ ] **Step 3: Run it red. Stop for John's OK.**
- [ ] **Step 4: Implement.** Use fixed tile tables:
  - displays on the back row (`y = 0`, `x = 1..5`);
  - the turntable at `{x: 6, y: 1}`;
  - the mascot at `{x: 3, y: 3}`;
  - the NPCs on `x + y >= 7` tiles;
  - the props on the remaining fixed tiles.

  Map albums and artists onto the tables by index. Ids are `display-<albumId>`, `npc-<artistId>`, `mascot`, `turntable` and `prop-<assetId>`.
- [ ] **Step 5: Run it green**, then **commit** with `git commit -m "feat: room layout from RoomModel"`.

### Task 2.4: Dialogue templates and the event bus

**Files:**
- Create: `src/data/dialogue.ts`, `src/room/bus.ts`, `tests/unit/dialogue.test.ts`, `tests/unit/bus.test.ts`

**Interfaces:**
- Produces:

```ts
// dialogue.ts
export function linesFor(artist: Artist, seed?: number): string[]; // 3 lines, deterministic for a seed
// bus.ts
export type RoomEventType = 'focus' | 'open' | 'close';
export function emit(type: RoomEventType, id: string | null): void;
export function on(type: RoomEventType, fn: (id: string | null) => void): () => void; // returns off()
```

- [ ] **Step 1: Stubs.**
- [ ] **Step 2: Failing tests**

```ts
// tests/unit/dialogue.test.ts
import { describe, it, expect } from 'vitest';
import { linesFor } from '../../src/data/dialogue';
import type { Artist } from '../../src/data/types';

const artist = (over: Partial<Artist> = {}): Artist => ({ id: 'a', name: 'Band', genres: [], rank: 1, spotifyUrl: 'https://open.spotify.com/artist/a', topTrackNames: ['Song'], ...over });

describe('linesFor', () => {
  it('inserts artist and track names verbatim: case, spacing and $ signs untouched', () => {
    const odd = artist({ name: '$uicideboy$', topTrackNames: ['  tUnE  $& yArDs '] });
    const all = [0, 1, 2, 3, 4, 5].flatMap((s) => linesFor(odd, s)).join('\n');
    expect(all).toContain('$uicideboy$');
    expect(all).toContain('  tUnE  $& yArDs ');
  });
  it('returns 3 non-empty lines with no leftover placeholders', () => {
    for (let s = 0; s < 6; s++) {
      const lines = linesFor(artist(), s);
      expect(lines).toHaveLength(3);
      for (const l of lines) {
        expect(l.trim()).not.toBe('');
        expect(l).not.toMatch(/\{|\}|undefined|null/);
      }
    }
  });
  it('still returns 3 non-empty lines when the artist has no top tracks', () => {
    for (let s = 0; s < 6; s++) {
      const lines = linesFor(artist({ topTrackNames: [] }), s);
      expect(lines).toHaveLength(3);
      for (const l of lines) expect(l).not.toMatch(/\{track\}|undefined/);
    }
  });
  it('is deterministic for a seed, and varies across seeds', () => {
    expect(linesFor(artist(), 2)).toEqual(linesFor(artist(), 2));
    const distinct = new Set([0, 1, 2, 3, 4, 5].map((s) => linesFor(artist(), s).join('|')));
    expect(distinct.size).toBeGreaterThan(1);
  });
});
```

```ts
// tests/unit/bus.test.ts
import { it, expect, vi } from 'vitest';
import { emit, on } from '../../src/room/bus';

it('delivers an event only to listeners of that type, until they unsubscribe', () => {
  const open = vi.fn(), focus = vi.fn();
  const offOpen = on('open', open); on('focus', focus);
  emit('open', 'npc-1');
  expect(open).toHaveBeenCalledWith('npc-1');
  expect(focus).not.toHaveBeenCalled();
  offOpen(); emit('open', 'npc-2');
  expect(open).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 3: Run them red. Stop for John's OK.**
- [ ] **Step 4: Implement.** Templates are an array of functions `(a, track?) => string` that build lines with template literals. That way `$` in names is never treated as a replace pattern. Track templates are skipped when there's no track. The seed rotates the start index.
  - Bus: `const t = new EventTarget()`. `emit` dispatches `new CustomEvent(type, { detail: id })`. `on` adds a listener and returns its remover.
- [ ] **Step 5: Run them green**, then **commit** with `git commit -m "feat: NPC dialogue templates and room event bus"`.

### Task 2.5: Landing and the demo route

**Files:**
- Create: `src/ui/landing.ts`, `tests/e2e/helpers.ts`, `tests/e2e/demo.spec.ts`
- Modify: `src/main.ts`

**Interfaces:**
- Produces:
  - `/` renders the landing: an `h1`, a link "Peek at John's room" (`href="?room=demo"`), and a "Connect Spotify" button that is disabled with "Coming soon" until Phase 4.
  - `/?room=demo` mounts the room (Tasks 2.6–2.8).

- [ ] **Step 1: Failing test** `tests/e2e/demo.spec.ts`

```ts
import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json';
import { stubNetwork, inventory } from './helpers';

test('the demo room renders 5 album covers and 5 NPCs with no login and no Spotify API calls', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', (r) => { if (/api\.spotify\.com|accounts\.spotify\.com/.test(r.url())) apiCalls.push(r.url()); });
  await stubNetwork(page);
  await page.goto('/');
  await page.getByRole('link', { name: "Peek at John's room" }).click();
  await expect(page).toHaveURL(/\?room=demo$/);
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('.cover img')).toHaveCount(5);
  const npcs = inventory(page).getByRole('button', { name: / superfan$/ });
  await expect(npcs).toHaveCount(5);
  await expect(npcs).toHaveText(snapshot.artists.map((a) => `${a.name} superfan`));
  expect(apiCalls).toEqual([]);
});
```

- [ ] **Step 2: Run it red** (the landing link is missing). **Stop for John's OK.**
- [ ] **Steps 3 and onward:** implement the landing, then continue into Tasks 2.6–2.8. This test turns green only once the scene, the covers and the inventory exist. That's expected, and it's said at each stop.

### Task 2.6: The PixiJS scene (shell, displays, NPCs with live banner text, mascot idle)

**Files:**
- Create: `src/room/scene.ts`, `src/room/shell.ts`, `src/room/displays.ts`, `src/room/npcs.ts`, `src/room/mascot.ts`
- Install: `npm i pixi.js`

**Interfaces:**
- Consumes: `layout` (2.3), `depthSort` and `toScreen` (2.2), `bus` (2.4), and the approved PNGs plus their `slot` values from `art/manifest.json` (Gate 1). The PNGs load with `import.meta.glob('/art/kits/rowdy/*.png', { eager: true, query: '?url', import: 'default' })`.
- Produces:

```ts
export type Rect = { x: number; y: number; w: number; h: number };       // CSS px relative to the canvas element
export type RoomHandle = {
  slotRects(): Map<string /* albumId | 'now-playing' */, Rect>;          // where each cover goes, in current camera space
  setHover(id: string | null): void;                                      // lift + glow on the sprite only
  onCamera(fn: () => void): () => void;                                   // fires after any pan or zoom, for the covers layer
  destroy(): void;
};
export function mountRoom(el: HTMLElement, model: RoomModel): Promise<RoomHandle>;
```

- [ ] **Shell:** the floor diamond and two back walls, drawn with `Graphics` in the kit palette.
- [ ] **Sprites:** placed with `toScreen` and added in `depthSort` order. Each is anchored at the bottom centre, with `eventMode = 'static'` and `cursor = 'pointer'`.
  - `pointerover`/`pointerout` emit `focus`, and `pointertap` emits `open`.
- [ ] **NPC banners:** a Pixi `Text` holding `artist.name` verbatim, fitted inside the NPC's `slot` with no case change and wrapped or shrunk to fit.
- [ ] **Lift and glow:** `setHover` raises the sprite 6 px and adds a glow filter to **that sprite only**. The covers layer is DOM, so no filter can reach it.
- [ ] **Verify:** `npm run dev`, `/?room=demo`, looked at in the browser pane. `demo.spec.ts` covers stay red until 2.7.

### Task 2.7: The covers layer and the Spotify logo

**Files:**
- Create: `src/ui/covers.ts`, `tests/e2e/covers.spec.ts`
- Download (needs John's OK): the official Spotify logo from Spotify's design and branding guidelines page, to `src/assets/spotify-logo.svg`.

**Interfaces:**
- Consumes: `RoomHandle.slotRects()` and `onCamera` (2.6).
- Produces: `mountCovers(el: HTMLElement, model: RoomModel, room: RoomHandle): () => void` (returns a cleanup function).
  - Each cover is `<a class="cover" href={spotifyUrl} target="_blank" rel="noopener"><img src={imageUrl} alt="{name} by {artists}" width height></a>`.
  - The size is fixed in CSS px and square, centred on its slot with `left` and `top` only.
  - The Spotify logo is `<img alt="Spotify">`, placed near the displays, never over a cover.

- [ ] **Step 1: Failing test** `tests/e2e/covers.spec.ts`

```ts
import { test, expect, type Page } from '@playwright/test';
import { stubNetwork, inventory } from './helpers';

const translateOnly = (t: string) => t === 'none' || /^matrix\(1, 0, 0, 1, [-\d.e]+, [-\d.e]+\)$/.test(t);

async function coverFacts(page: Page) {
  return page.locator('.cover img').evaluateAll((imgs) => imgs.map((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2]];
    const chain: { transform: string; filter: string; opacity: string }[] = [];
    for (let n: Element | null = el; n && n !== document.documentElement; n = n.parentElement) {
      const s = getComputedStyle(n); chain.push({ transform: s.transform, filter: s.filter, opacity: s.opacity });
    }
    return {
      chain, objectFit: cs.objectFit, w: r.width, h: r.height,
      radii: [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius],
      topmost: pts.every(([x, y]) => document.elementFromPoint(x, y) === el),
      href: el.closest('a')?.getAttribute('href') ?? '',
    };
  }));
}

async function expectCoverRules(page: Page) {
  const facts = await coverFacts(page);
  expect(facts).toHaveLength(5);
  for (const f of facts) {
    for (const link of f.chain) {                       // the img and every ancestor
      expect(translateOnly(link.transform), link.transform).toBe(true);
      expect(link.filter).toBe('none');
      expect(link.opacity).toBe('1');
    }
    expect(f.objectFit).not.toBe('cover');              // never cropped
    expect(f.w).toBe(f.h);                              // square box, so never squashed
    expect(new Set(f.radii).size).toBe(1);
    expect(['4px', '8px']).toContain(f.radii[0]);
    expect(f.topmost).toBe(true);                       // nothing overlaps it
    expect(f.href).toMatch(/^https:\/\/open\.spotify\.com\//);
  }
  await expect(page.getByRole('img', { name: 'Spotify' })).toBeVisible();
  return facts;
}

test.beforeEach(async ({ page }) => { await stubNetwork(page); await page.goto('/?room=demo'); await expect(page.locator('.cover img')).toHaveCount(5); });

test('covers follow the artwork rules at rest', async ({ page }) => { await expectCoverRules(page); });

test('covers follow the artwork rules while their display is hovered', async ({ page }) => {
  await page.locator('.cover').first().hover();
  await expectCoverRules(page);
});

test('covers keep their size and the rules after the camera zooms to a focused object', async ({ page }) => {
  const before = await expectCoverRules(page);
  await inventory(page).getByRole('button', { name: / superfan$/ }).first().focus();
  await page.waitForTimeout(600); // let the camera tween finish
  const after = await expectCoverRules(page);
  expect(after.map((f) => [f.w, f.h])).toEqual(before.map((f) => [f.w, f.h]));
});
```

- [ ] **Step 2: Run it red. Stop for John's OK.**
- [ ] **Step 3: Implement** `covers.ts`. On mount and on every `onCamera`, set `style.left` and `style.top` only. Hovering a cover calls `room.setHover(displayId)`. The radius uses `var(--cs-radius-cover)`.
- [ ] **Step 4: Run it green** (the zoom case needs 2.9; until then it's red and noted), then **commit**.

### Task 2.8: Inventory, NPC dialogue, album and artist cards

**Files:**
- Create: `src/ui/inventory.ts`, `src/ui/dialogue.ts`, `src/ui/cards.ts`, `tests/e2e/keyboard.spec.ts`

**Interfaces:**
- Consumes: `bus` (2.4), `linesFor` (2.4), `RoomModel`.
- Produces:
  - `<ul aria-label="Room inventory">` holds one `<button>` per object:
    - `"{album} by {artists}"` for albums;
    - `"{artist} superfan"` for NPCs;
    - `"Now playing: {track}"` for the turntable;
    - `"Your mascot"` for the mascot.
  - Focus emits `focus(id)`; Enter and click emit `open(id)`.
  - The NPC dialogue is a native `<dialog class="dialogue">`, opened with `showModal()`. It has a portrait (the NPC sprite PNG with alt text), the name and the lines, plus "Next" and "Close" buttons. Escape closes it, and focus returns to the opener.
  - An album card is a `<dialog class="card">` with the title, the artists and an "Open in Spotify" link. The card's cover follows the same DOM rules: it's unaltered and sits inside the link.

- [ ] **Step 1: Failing test** `tests/e2e/keyboard.spec.ts`

```ts
import { test, expect, type Page, type Locator } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json';
import { stubNetwork, inventory } from './helpers';

async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab never reached the target');
}

test.beforeEach(async ({ page }) => { await stubNetwork(page); await page.goto('/?room=demo'); });

test('Tab reaches the inventory, Enter on an NPC opens its dialogue, Escape closes it and returns focus', async ({ page }) => {
  const npc = inventory(page).getByRole('button', { name: `${snapshot.artists[0].name} superfan` });
  await tabTo(page, npc);
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(snapshot.artists[0].name);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(npc).toBeFocused();
});

test('Enter on an album opens its card with an Open in Spotify link to that album', async ({ page }) => {
  const a = snapshot.albums[0];
  const album = inventory(page).getByRole('button', { name: `${a.name} by ${a.artistNames.join(', ')}` });
  await tabTo(page, album);
  await page.keyboard.press('Enter');
  const card = page.getByRole('dialog');
  await expect(card.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute('href', a.spotifyUrl);
  await page.keyboard.press('Escape');
  await expect(album).toBeFocused();
});

test('clicking an NPC sprite on the canvas opens the same dialogue as the inventory', async ({ page }) => {
  await inventory(page).getByRole('button', { name: `${snapshot.artists[1].name} superfan` }).click();
  await expect(page.getByRole('dialog')).toContainText(snapshot.artists[1].name);
});
```

- [ ] **Step 2: Run it red. Stop for John's OK.**
- [ ] **Step 3: Implement** the three modules on top of tokens.css. The canvas `open` events and the inventory clicks go through the same `bus` handler, so there's one code path.
- [ ] **Step 4: Run it green** (`npm run e2e -- keyboard demo`), then **commit**.

### Task 2.9: Camera pan and zoom on focus

**Files:**
- Create: `src/room/camera.ts`, `tests/unit/camera.test.ts`
- Modify: `src/room/scene.ts`

**Interfaces:**
- Produces:

```ts
export type Camera = { x: number; y: number; scale: number };
export const FOCUS_SCALE = 1.12;
/** Centre the target in the viewport at `scale`, clamped so the room never leaves the view. */
export function cameraFor(target: { x: number; y: number }, viewport: { w: number; h: number }, room: { w: number; h: number }, scale: number): Camera;
```

- [ ] **Step 1: Failing test**

```ts
import { describe, it, expect } from 'vitest';
import { cameraFor, FOCUS_SCALE } from '../../src/room/camera';

const vp = { w: 800, h: 600 }, room = { w: 800, h: 600 };

describe('cameraFor', () => {
  it('at scale 1 with the room filling the view, does not move', () => {
    expect(cameraFor({ x: 400, y: 300 }, vp, room, 1)).toEqual({ x: 0, y: 0, scale: 1 });
  });
  it('centres a central target when zoomed', () => {
    const c = cameraFor({ x: 400, y: 300 }, vp, room, FOCUS_SCALE);
    expect(c.scale).toBe(FOCUS_SCALE);
    expect(c.x + 400 * FOCUS_SCALE).toBeCloseTo(400);
    expect(c.y + 300 * FOCUS_SCALE).toBeCloseTo(300);
  });
  it('clamps at the edges so no empty space shows', () => {
    const c = cameraFor({ x: 0, y: 0 }, vp, room, FOCUS_SCALE);
    expect(c).toEqual({ x: 0, y: 0, scale: FOCUS_SCALE });
    const d = cameraFor({ x: 800, y: 600 }, vp, room, FOCUS_SCALE);
    expect(d.x).toBeCloseTo(800 - 800 * FOCUS_SCALE);
    expect(d.y).toBeCloseTo(600 - 600 * FOCUS_SCALE);
  });
});
```

- [ ] **Step 2: Run it red. Stop for John's OK.**
- [ ] **Step 3: Implement**

```ts
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export function cameraFor(t: { x: number; y: number }, vp: { w: number; h: number }, room: { w: number; h: number }, scale: number): Camera {
  return {
    x: clamp(vp.w / 2 - t.x * scale, vp.w - room.w * scale, 0),
    y: clamp(vp.h / 2 - t.y * scale, vp.h - room.h * scale, 0),
    scale,
  };
}
```

  - In `scene.ts`: on `focus(id)`, tween the stage to `cameraFor(...)` over 400 ms. On `focus(null)` or `close`, tween back to scale 1. Call the `onCamera` listeners on every tick, so the covers reposition.
  - Phase 3 adds the reduced-motion jump-cut.
- [ ] **Step 4: Run it green** (`npm test`, and `npm run e2e -- covers`: the zoom case now passes), then **commit**.

### Task 2.10: Accessibility, console and hosts

**Files:**
- Create: `tests/e2e/a11y.spec.ts`, `tests/e2e/hosts.spec.ts`
- Modify: `tests/e2e/console.spec.ts`

- [ ] **Step 1: Failing tests**

```ts
// tests/e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { stubNetwork, inventory } from './helpers';

const serious = (r: Awaited<ReturnType<AxeBuilder['analyze']>>) => r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);

for (const [name, url] of [['landing page', '/'], ['demo room', '/?room=demo']] as const) {
  test(`${name} has no serious or critical axe violations`, async ({ page }) => {
    await stubNetwork(page); await page.goto(url); await page.waitForLoadState('networkidle');
    expect(serious(await new AxeBuilder({ page }).analyze())).toEqual([]);
  });
}

test('the open NPC dialogue has no serious or critical axe violations', async ({ page }) => {
  await stubNetwork(page); await page.goto('/?room=demo');
  await inventory(page).getByRole('button', { name: / superfan$/ }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(serious(await new AxeBuilder({ page }).analyze())).toEqual([]);
});
```

```ts
// tests/e2e/hosts.spec.ts
import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

const ALLOWED = new Set(['127.0.0.1:4173', 'api.spotify.com', 'accounts.spotify.com', 'i.scdn.co', 'api.reccobeats.com']);

test('the landing page and demo room only contact allow-listed hosts', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) hosts.add(u.host); });
  await stubNetwork(page);
  await page.goto('/'); await page.waitForLoadState('networkidle');
  await page.goto('/?room=demo'); await page.waitForLoadState('networkidle');
  expect([...hosts].filter((h) => !ALLOWED.has(h))).toEqual([]);
});
```

Add to `console.spec.ts`:

```ts
import { stubNetwork } from './helpers';

test('the demo room logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('.cover img')).toHaveCount(5);
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});
```

- [ ] **Step 2: Run them.** Whatever fails is a real defect: show it red, **stop for John's OK**, then fix the cause, not the test.
- [ ] **Step 3:** Get the full suite green: `npm test && npm run e2e && npm run check:repo`. Then **commit**.

### GATE 2: John approves the room v0
Show:
- the demo room in the browser pane, with hover, an NPC dialogue, an album card and the camera zoom;
- the full suite green;
- the `slot` placement on the banners and easels, to confirm by eye.

Phase 3 (mascot states and reduced motion) starts only after his OK.

---

## Self-review

**Spec coverage (Phases 0–2):**
- §8 Phase 0 gate: toolchain (0.1), snapshot (0.3), Spotify app and the three checks (0.5), plus the repo check (0.2) and PKCE (0.4, pulled forward because the genres check needs a token).
- Phase 1: gen-asset and the manifest (1.1–1.2), rembg (1.3), and the Rowdy kit with John's approval (1.4–1.6, Gate 1).
- Phase 2: the shell, displays, NPCs and depth sort (2.2, 2.3, 2.6), hover and click (2.6, 2.8), the dialogue box, cards and inventory (2.8), the demo, keyboard, covers, accessibility and console tests (2.5, 2.7, 2.8, 2.10), and the hosts test (2.10, claim §1).

**Deliberately not in these phases:**
- `mapRoom` and `kits` (Phases 4 and 6);
- the time-of-day window (Phase 5);
- mascot states and reduced motion (Phase 3);
- the GitHub repo, CI and deploy (Phase 7, and asked first).

**Contract changes flagged:**
- `AssetRecord.slot?` (Gate 1);
- `src/data/types.ts`, `iso.ts`, `layout.ts` and `bus.ts` as extra files.
