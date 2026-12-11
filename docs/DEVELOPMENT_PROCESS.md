# Chill Session: Development Process

> Status: approved plan, December 11, 2026 (Asia/Manila).
> Structure follows `D:\infoman-redesign\docs\DEVELOPMENT_PROCESS.md`. What we're building and why: `docs/superpowers/specs/2026-12-11-chill-session-design.md`.
> TDD is mandatory. The implementing agent writes the test first and shows it failing before it writes the implementation.
> John reviews and approves at every gate. He monitors the characters, the style guide and the room renderer; he doesn't draw or model 3D.
> The repo will be public. `.env` (OpenRouter key) and `art/private-covers/` are gitignored and must never be committed.

---

## 0. One-sentence definition

Chill Session is a static web app that turns your Spotify taste into a loud, cartoon isometric room: your devil mascot, five superfan NPCs for your top artists, and your top albums on display, all reacting to what's playing. It's built as John's UI/UX portfolio showcase.

---

## 1. Claims and evidence

| Claim | Evidence |
|---|---|
| Anyone can see it | The demo room loads from a saved snapshot with no login. A browser test opens it with Spotify blocked. |
| It's really *your* room | For a connected user, the albums, NPC banners and now-playing frame match their Spotify data. Unit tests cover the mapping, including ties and fewer than 5 albums. |
| Plays by Spotify's rules | Covers are real DOM images in their own layer: never rotated, cropped, filtered or overlaid, with a 4/8 px radius, each wrapped in an Open in Spotify link, with the Spotify logo on screen. A browser test checks computed styles and links, including after hover and zoom. No "Spotify" in the app name. |
| Accessible | Every clickable object in the canvas has a DOM equivalent in the room inventory. axe finds zero serious or critical issues. Everything works by keyboard. `prefers-reduced-motion` turns animation off. |
| One consistent art style | Every shipped asset was generated with the logged prompt version and model (`art/manifest.json`), and John approved each kit. |
| Cheap and free | The total asset spend is logged per image, against a budget of $7.74. There are no paid tools and no backend. |
| Private | No backend, no analytics. Friends' tokens and data never leave their browser. |
| Clean in the browser | No console errors on the demo room. Requests go only to the site's own host and allow-listed hosts (Spotify API, Spotify image CDN, ReccoBeats). |

---

## 2. Scope

### MVP (Phases 0–7)

1. **Landing:** "Peek at John's room" and "Connect Spotify".
2. **Demo room** from `src/demo/snapshot.json`, John's own data with Spotify image URLs.
3. **Live room** for John and up to 4 allow-listed friends: Spotify sign-in with PKCE, then the data mapping.
4. **Room scene:**
   - an isometric shell drawn in code;
   - top-5 album displays facing the viewer;
   - a now-playing turntable;
   - the mascot;
   - 5 superfan NPCs with name banners;
   - a time-of-day window.
5. **Mascot states:** idle, vibing (at the track's tempo) and dozing.
6. **Interaction:**
   - hover lift and glow;
   - NPC dialogue box (template lines);
   - album and artist cards;
   - a small camera pan and zoom;
   - the room inventory list, for keyboard and screen readers.
7. **Two niche kits** (Rowdy, Cozy Chaos), with a "pick your vibe" fallback.
8. **"Moving in"** first-load animation.
9. **Room postcard** export.
10. **Deploy** to GitHub Pages.

### Later

- More kits (Club, Block Party, Stage Lights).
- Last.fm real top albums.
- Pixel mode.
- Outfit and furniture swapping beyond kit defaults.
- Easter eggs.

### Out of scope

- Walking around, multiplayer, or visiting other people's rooms.
- AI generation or LLM calls at runtime.
- Playing audio.
- The Business tier (it needs a registered business).

---

## 3. Stack decisions

| Layer | Choice | Justification |
|---|---|---|
| Build | Vite + TypeScript | A fast dev server and a static output. This is an app, not a content site, so it isn't Astro. |
| Scene | PixiJS | A 2D WebGL scene graph with sprites, depth sorting, hit areas and filters (for the later pixel mode). |
| UI overlays | Plain DOM + CSS custom properties | The dialogue box, cards and inventory. They're accessible by default, and the tokens are declared first. |
| Auth | Spotify Authorization Code with PKCE, in the browser | No client secret, so no backend. Redirect: `http://127.0.0.1:5173/callback` in dev, the Pages URL in production. |
| Hosting | GitHub Pages via GitHub Actions | Free, HTTPS (Spotify requires it for non-loopback redirects), and tied to the repo. |
| Animation | Pose swaps + PixiJS tweens (squash and stretch) | Free. No Rive. Noodle limbs are handled by the pose sprites. |
| Assets | OpenRouter: FLUX 3.1 for characters, Seedream 5.5 for props | Bake-off winners; see `docs/prompts/asset-master.md`. Generated offline by `scripts/`, never at runtime. |
| Cutouts | rembg (local Python), model `isnet-anime`, via `scripts/cutout.py` | Free. Only characters need it; Seedream props come transparent. `isnet-anime` beat `u2net` on the canonical mascot (u2net turned the white gloves see-through). `scripts/cutout.py` then clears leftover background grey at alpha below 250 in enclosed gaps, such as between the legs. Pin the model by name: rembg 2.0.91 defaults to `bria-rmbg` (977 MB, ran out of memory, non-commercial licence). |
| Unit tests | Vitest | Data mapping, kit lookup, dialogue templates, PKCE helpers. |
| Browser tests | `@playwright/test` + `@axe-core/playwright`, against `vite preview` | Demo room, keyboard paths, cover rules, console, hosts, accessibility. |

---

## 4. Architecture

```text
Spotify Web API ──(PKCE token, in the browser)──┐        src/demo/snapshot.json
ReccoBeats (tempo/energy, optional) ────────────┤                │
                                                ▼                ▼
                     src/data/mapRoom.ts  (pure: API JSON → RoomModel)
                     src/data/kits.ts     (pure: genres → kit id | null)
                                                │ RoomModel
                         ┌──────────────────────┴──────────────────────┐
                         ▼                                             ▼
          src/room/  (PixiJS scene)                      src/ui/  (DOM overlays)
          shell · displays · mascot · npcs ·             dialogue · cards · inventory ·
          window · camera · postcard                     landing · vibe picker
                         └───── one event bus: focus(id) / open(id) ─────┘
```

- **One boundary:** everything Spotify-shaped stops at `mapRoom.ts`. The scene and UI only know `RoomModel`, so the demo and live rooms run the same code.
- **The covers layer is DOM, not canvas.** It's `src/ui/covers.ts`: each cover is an `<img>` inside `<a href=spotifyUrl>`, absolutely positioned over its display sprite, plus the Spotify logo.
  - The scene tells the layer where each display is. The layer repositions on pan or zoom, but never rotates, scales, filters or overlays the image.
  - Glow, lift and the moving-in animation apply to the display sprite only.
  - Pixel mode can't reach it, because it isn't in the canvas.
- **Polling:** now-playing every 15 s, only while `document.visibilityState === "visible"`. Back off on 429.

---

## 5. File structure

```text
chill-session/
  .env.example                 # OPENROUTER_API_KEY= (the real .env is gitignored)
  .gitignore                   # .env, node_modules/, bakeoff/out/, art/private-covers/
  .github/workflows/deploy.yml # test → build → deploy to Pages
  README.md
  art/
    reference/                 # mascot.png (original), mascot-pick-r3.png, mascot-canonical.png
    kits/{rowdy,cozy-chaos}/   # approved, cut-out PNGs
    manifest.json              # per asset: prompt version, model, cost, approved
    private-covers/            # gitignored
  bakeoff/                     # prompts.json, SCORECARD.md (out/ is gitignored)
  docs/
    DEVELOPMENT_PROCESS.md     # this file
    superpowers/specs/2026-12-11-chill-session-design.md
    prompts/asset-master.md    # EPDA prompt history
  scripts/
    bakeoff.mjs                # model comparison (done)
    gen-asset.mjs              # production generation into art/ + manifest (Phase 1)
  src/
    main.ts
    spotify/{auth,api}.ts
    data/{mapRoom,kits,dialogue}.ts
    demo/snapshot.json
    room/{scene,shell,displays,mascot,npcs,window,camera,postcard}.ts
    ui/{landing,dialogue,cards,inventory,covers,vibePicker}.ts
    styles/tokens.css
  tests/
    unit/{mapRoom,kits,dialogue,pkce}.test.ts
    e2e/{demo,keyboard,covers,a11y,console,hosts,reducedMotion}.spec.ts
```

---

## 6. Data contracts

```ts
type RoomModel = {
  owner: { displayName: string; isDemo: boolean };
  kit: KitId | null;                 // null → show the vibe picker
  albums: Album[];                   // ≤ 5, ranked
  artists: Artist[];                 // ≤ 5, ranked; one NPC each
  nowPlaying: NowPlaying | null;     // null → mascot idles, then dozes
};

type Album = {
  id: string; name: string; artistNames: string[];
  imageUrl: string;                  // Spotify CDN URL, used unaltered
  spotifyUrl: string;                // link-back, required
  trackCount: number; bestRank: number;  // the ranking evidence
};

type Artist = { id: string; name: string; genres: string[]; rank: 1|2|3|4|5;
                imageUrl?: string; spotifyUrl: string; topTrackNames: string[] };

type NowPlaying = { trackName: string; artistNames: string[]; album: Pick<Album,'name'|'imageUrl'|'spotifyUrl'>;
                    isPlaying: boolean; tempo?: number; energy?: number };   // tempo/energy from ReccoBeats

type KitId = 'rowdy' | 'cozy-chaos';

// art/manifest.json
type AssetRecord = { file: string; kit: KitId | 'core'; kind: 'mascot'|'npc'|'prop';
                     promptVersion: string; model: string; cost: number; approved: boolean };
```

**Top-album rule:**
1. From the top 50 tracks, group by `album.id`.
2. Sort by track count (descending), then by best track rank (ascending).
3. Take 5.

---

## 7. TDD strategy and test-review gate

**Rule:** the agent writes the test file and the function signature first, runs it against a stub, and pastes the failing output. Implementation starts only after John approves the test.

The test-review checklist is the same as Infoman's:
- tests named for behaviour;
- falsifiable;
- edge cases;
- no tautologies;
- network mocked, pure logic not mocked;
- deterministic: **no live Spotify calls in any test**, only fixtures;
- red-run evidence.

### Unit tests

- **mapRoom:**
  - 50 fixture tracks → the expected 5 albums in order, including a tie broken by best rank;
  - only 3 distinct albums → 3;
  - names and URLs copied exactly;
  - a 204 now-playing → `null`.
- **kits:**
  - `["metalcore","punk"]` → `rowdy`;
  - `["bedroom pop"]` → `cozy-chaos`;
  - `[]` → `null`;
  - mixed genres → the majority kit.
- **dialogue:** templates insert artist and track names verbatim (no case changes or trimming), and never produce an empty line.
- **pkce:** the verifier length is within 43–128, and the challenge is base64url SHA-256 of the verifier.

### Browser tests (against `vite preview`, with Spotify network routes blocked or mocked)

- **Demo:**
  - the demo room renders 5 album displays and 5 NPCs from the snapshot, with no login;
  - **zero requests to `api.spotify.com`**, so nobody's account is touched.
- **Keyboard:** Tab reaches the inventory; Enter on an NPC opens the dialogue; Escape closes it and returns focus.
- **Covers:** every `.cover img` has a computed `transform` of `none` or a pure translate (no rotate, skew or scale), `filter: none`, nothing overlapping it, and `border-radius` of 4 px or 8 px. Each sits inside an `<a>` whose `href` starts with `https://open.spotify.com/`. The Spotify logo is visible. The test also runs after hover and zoom.
- **Accessibility:** axe reports zero serious or critical issues on the landing page and the demo room.
- **Console and hosts:** zero `console.error`, and no requests outside the allow-list.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, there's no bob, pan or moving-in animation.

### Repo safety check

CI fails if `git ls-files` shows `.env` or anything in `art/private-covers/`.

---

## 8. Phases

Estimates assume an AI agent writes the code and John reviews at each gate. Asset phases are mostly John's judging time.

| Phase | Time | Gate |
|---|---|---|
| 0: Setup + checks | 2–3 h | Vite + TS + Vitest + Playwright installed. A hand-written `src/demo/snapshot.json` (5 albums, 5 artists, real Spotify image and open.spotify.com URLs) so Phase 2 has data; Phase 4 replaces it with John's real data. Spotify app created (redirect `http://127.0.0.1:5173/callback`). Real calls checked: do artist genres come back? Does ReccoBeats accept Spotify IDs from the browser? Can the postcard canvas draw `i.scdn.co` images? If any check fails, add a tiny proxy, or cut the feature. |
| 1: Style guide + first kit | 1–2 days (mostly John) | `mascot-canonical.png` is already approved (bake-off round 4). `gen-asset.mjs` and `art/manifest.json` exist. Rowdy kit: mascot poses (idle, vibe ×2, doze), 5 NPC colourways, about 12 props, all cut out. **John approves the kit.** |
| 2: Room renderer on the snapshot | 1–2 days | Isometric shell, displays, NPCs, depth sorting, hover/click, dialogue box, cards, inventory. Demo, keyboard, cover, accessibility and console tests pass. **John approves the room v0.** |
| 3: Mascot states | ~1 day | Idle → doze timer, vibe bob at tempo, squash and stretch. Reduced-motion test passes. |
| 4: Spotify sign-in + live data | 0.5–1 day | PKCE, `mapRoom` on real data. John and one friend each see their own room. Snapshot refreshed from John's data. |
| 5: Music reactions | 0.5 day | Now-playing poll, tempo and energy, time-of-day window. |
| 6: Second kit + vibe picker | 1–2 days | Cozy Chaos kit approved; genre → kit; picker for empty genres. |
| 7: Moving in, postcard, deploy | ~1 day | Signature animation, postcard export, GitHub Pages live, Pages URL added to the Spotify redirect URIs, friends invited. |

**Total: about 7–11 working days (2–3 weeks part-time).**

**Cut order:**
1. Postcard
2. The second kit (Rowdy only, plus the picker)
3. The moving-in animation (a simple fade)
4. ReccoBeats (fixed-tempo bob)

**Never cut:**
- Spotify artwork and attribution rules
- The demo room
- Keyboard and screen-reader equivalents
- `.env` never committed
- Tests first

---

## 9. Risks

| Risk | Response |
|---|---|
| Spotify changes Personal-tier rules again | The demo room needs no Spotify calls, so the portfolio piece survives. Live rooms are a bonus. |
| Genres come back empty | The vibe picker is designed as a feature. Checked in Phase 0. |
| ReccoBeats unavailable or blocked by CORS | A fixed 100 BPM bob. Checked in Phase 0. |
| The postcard can't draw covers (CORS) | Cut the postcard (it's first in the cut order) or add a proxy. |
| Assets drift from the style | Canonical reference, fixed prompt blocks, John's approval per kit, prompt version recorded per asset. |
| AI anatomy errors (extra limbs) | The ANATOMY block, simple poses, 3 tries per asset, John's gate. |
| Credits run out | Logged cost per image; FLUX/Seedream at about $0.015–0.02; about $7 left after the bake-off. |
| Real-artist likeness or brand marks in assets | Original NPCs only; AVOID block bans likenesses, logos and brand marks; checked at John's gate. |
| Album art or keys leak into the repo | `.gitignore`, plus the CI check in section 7. |
| "Sync to visual media" policy clause | No audio is ever played; the bob is loose and tempo-based. Revisit if Spotify objects. |

---

## 10. Completion checklist

- [x] Phase 0 checks recorded (genres, ReccoBeats, image CORS), December 11, 2026, from `src/dev/checks.ts` on `http://127.0.0.1:5173`:
  - **Genres: not available.** On the Personal tier, `GET /me/top/artists` returns only `external_urls, href, id, images, name, type, uri`, with no `genres` field (John's real top 5, signed in). Response, per §9: the "pick your vibe" picker is the normal path for live rooms, not a fallback. The demo room's kit is set by hand. The genre-keyword lookup (`kits.ts`) has nothing to read unless Spotify adds genres back; decide at Phase 6 whether to drop it.
  - **ReccoBeats: ok from the browser.** `GET https://api.reccobeats.com/v1/audio-features?ids=<Spotify track id>` returns `tempo` and `energy`. CORS reflects any origin, so GitHub Pages works too. No proxy needed.
  - **Canvas and covers: ok.** An `i.scdn.co` cover (`Access-Control-Allow-Origin: *`) drawn with `crossOrigin = 'anonymous'` exports via `toDataURL` without tainting. The postcard stays in scope.
  - **Gate 0 approved by John, December 11, 2026.** His decisions at the gate:
    - **Room data:** the demo room starts from John's hand-picked albums and artists, for now. The default, for the demo from Phase 4 on and for every live room, is Spotify's own data (top tracks and top artists).
    - **Theme:** the user either picks the kit, or lets their data decide. Genres don't exist, so "the data decides" has to come from another signal (for example ReccoBeats energy and tempo across the top tracks). That rule gets designed at Phase 6, with John's approval.
- [x] `mascot-canonical.png` approved (bake-off round 4)
- [ ] Rowdy kit approved, with a manifest entry for every asset
- [ ] Demo room passes every browser test, including the cover and accessibility tests
- [ ] John and at least one friend see their own live rooms
- [ ] Second kit and vibe picker done (or cut, as recorded)
- [ ] Live on GitHub Pages; `.env` and `art/private-covers/` not tracked
- [ ] `docs/prompts/asset-master.md` has the final prompt version marked "Prompt finalized"
