# Where to pick up (written 2026-12-12)

Public repo: https://github.com/johnsiega/chill-session, live at https://johnsiega.github.io/chill-session/. **Merging into `main` publishes the site.** `main` is protected: work on `phase-1`, push it, open a pull request, merge once the `test` check passes, then pull `main` and move `phase-1` up to it. Dependabot, secret scanning, push protection and CodeQL are on.

John still has to add `https://johnsiega.github.io/chill-session/callback` to the Spotify app's redirect URIs. The code is MIT licensed.

## Start here
John's walkthrough (`docs/mockups/2026-12-11-sequence.html`) is built into the app: `docs/superpowers/plans/2026-12-12-walkthrough-into-app.md`. 122 unit and 94 browser tests pass.

Left, needing John signed in, in his own Chrome (the app's browser pane has no Widevine):
- **A real check:** click **Show the welcome**, then **Walk in** for the tour (signing out doesn't reset it, and his browser has likely seen the old welcome). Play a song, open a wall cover, rename a creature through search, swap a frame. Browser tests use a fake Spotify.
- **The demo discographies** (old plan Task 8): until then the demo's records are empty and its wall albums show "No songs to show."

Choices made while building that John hasn't seen:
- The welcome always shows Spotify's top artists (not whoever is in the room), and counts down to TOP 3 with three.
- While you browse other records, a strip at the bottom keeps the playing song with Pause.
- The welcome has a Pause motion button. The covers don't animate in (Spotify: never alter artwork).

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
- How to fill the demo: open `/save-demo` on the dev server, download the file, put it at `src/demo/discography.json`, then replace the empty-crate demo test in `tests/e2e/panel.spec.ts` and add the discography test to `tests/unit/snapshot.test.ts`.
