# Where to pick up (written 2026-12-11)

Branch `phase-1`. Nothing has been pushed and there's no GitHub repo yet; ask John before creating one.

## Start here (John's nitpicks, second round, 2026-12-11)
Walkthrough mock: `docs/mockups/2026-12-11-sequence.html`, opened through the dev server (Play, Pause, Back, Next). It replaces `2026-12-11-nitpicks.html` wherever they differ. No app code changed yet; get John's yes first.

John decided:
- Landing: as drafted. Welcome: yes, with "TOP 5" in ASCII, the names under the creatures, and the stepped star-shaped light from his sample.
- A guided tour: driver.js for highlights, mouse-animations for the click ripple, our own cursor (FakeCursor is archived; mouse-animations cannot move a cursor).
- Layout stays room left, panel right. Not full-page views.
- Crate: much bigger text and a much bigger popup record. No covers in the crate.
- Now playing: bigger, without the creature holding the record.
- A wall cover opens that artist's panel on that album's songs.
- Skills: anti-slop and emil-design-eng.

Rules for the build:
- driver.js dims everything outside the highlight, so the tour runs with empty wall frames. Never let a highlight, popover or ripple fall on a cover.
- The guide never starts a song: that would take over the user's playback. The user's own click ends the tour.
- driver.js and mouse-animations are devDependencies for the mock. Using them in the app makes them its first runtime dependencies.
- Left for the build: the big record popup covers the end of a few neighbouring spines (the build could keep a column free for it). A real click anywhere ends the guided demo.
- Open question: welcome as one artist per full screen (as mocked, ending on all five) or all five at once?

## First round (kept for the original wording)
Mocks: `docs/mockups/2026-12-11-nitpicks.html`, opened through the dev server at http://127.0.0.1:5173/docs/mockups/2026-12-11-nitpicks.html. Get John's yes on them before building.

1. The welcome takes the whole screen. Not a card under the room.
2. The name wallpaper fills the whole page.
3. Clicking a wall cover opens that album in the player. It does not go to Spotify.
4. Drop the "Your room" list; the room already shows it.
5. The albums and singles crate is much bigger.
6. Now playing is much bigger.
7. One click on an album loads it and shows only its songs. No "Load into player" button, no tabs left over.
8. The landing page is redesigned.

Inferences in the mock, to confirm: "On the wall" is dropped too; Rename and "Back to roster" move to the crate header (keyboard and touch need them once the list goes); each wall frame gets an `[open spotify]` link (our reading: Spotify says artwork must be "accompanied by" a link back, not that it must be the link; the policy page read was dated effective 2027-01-07). Also in the mock, to confirm: the crate and album views replace the whole page (the room is hidden while browsing), and on phones the wall covers sit in a row under the room. `covers.spec` and the wall tests assume the cover is the link and will need updating.

Skills John asked to use for the build: https://github.com/miqdadbadjuber/anti-slop and https://www.ui-skills.com/skills/jakubkrehel/better-ui, with frontend-design.

## Done
- **Phase 0:** done; Gate 0 approved.
- **Phase 1 art:** 16 Rowdy assets are approved in `art/kits/rowdy/`: 4 mascot poses, 5 NPCs, and 7 props (album-easel, turntable, couch, amp-stack, record-crate, guitar-stand, beanbag).
- **Art is closed (John, 2026-12-11):** no more assets and no more generating, because the room was getting too crowded. mini-fridge, skull-lamp, boot-cactus, wall-flyers and speaker-table were generated (18 tries, $0.36) and then dropped. They're still listed in `art/kits/rowdy/assets.json`, which `tests/unit/genAssetCli.test.ts` uses.
- **gen-asset:** every approved asset goes through `scripts/cutout.py` (isnet-anime, after laying the image on flat grey), and a run stops at the first 401, 402 or 403 from OpenRouter.

## Money
- **OpenRouter key:** the limit is **$3.00**, with **$2.05** used: the bake-off $0.83 plus production $1.215. That leaves **$0.95** on the key.
- **Account:** about $5.69 left.

## Next steps, in order
**Gate 1 approved** (2026-12-11): `slot` with `angle` is on the 5 banners, the easel and the turntable; prompt v4 is finalized.

1. Typed room (demo): built; `docs/superpowers/plans/2026-12-11-typed-room.md`.
2. Artist panel, ASCII player, sign-in: Tasks 0-7 and 9 of `docs/superpowers/plans/2026-12-11-artist-panel-and-player.md` are built. Real playback worked in John's Chrome.
3. Crate, player, showcase and welcome: all of `docs/superpowers/plans/2026-12-11-crate-player-showcase.md` is built and committed.

Left, both needing John signed in, in his own Chrome (the app's browser pane has no Widevine):
- **A real check** of the new work: sign out and in (for the welcome), play a song, rename a creature through search, swap a wall frame.
- **The demo discographies** (old plan Task 8): open `/save-demo` on the dev server, download the file, put it at `src/demo/discography.json`, then replace the empty-crate demo test in `tests/e2e/panel.spec.ts` and add the discography test to `tests/unit/snapshot.test.ts`.
