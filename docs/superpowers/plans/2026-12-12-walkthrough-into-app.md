# Walkthrough into the app: implementation plan

**Goal:** build the approved walkthrough (`docs/mockups/2026-12-11-sequence.html`) into the app.

**Architecture:** the mock is the spec for look, copy and order. The panel becomes one view (`{ artist, album | null }`): the crate, or one album's songs. The welcome replaces the room on screen; the tour is a separate chunk loaded only when it runs.

**Tech:** Vite, TypeScript, Canvas 2D, Vitest, Playwright. driver.js and mouse-animations move to `dependencies` (the app's first).

## Constraints
- Covers: whole, square, 8px corners (4px under 1024px), nothing drawn over them, and a link back to Spotify beside each one.
- The welcome hides the room, so it is never on top of a cover. The tour runs with empty frames.
- `Ripple` turns itself on when made: switch it off at once, and on only for the guide's own taps, never on a cover.
- The guide never starts a song. Any real click outside its card ends it. Escape ends it without closing the panel.
- Reduced motion: nothing clicks by itself; the cards wait for Next.
- No em dashes in copy. Touch targets 44px. Keyboard reaches everything the mouse does.
- Tests never call real Spotify. Never commit `.env` or `art/private-covers/`.

## Decisions the mock left open
1. **Wall album data:** `AlbumRef` gains optional `artists` (id, name, link) from data we already fetch. Walls saved before this are filled in from your top albums; if an album still has none, its panel shows plain names and no `< Records`.
2. **Pause while browsing:** a strip at the bottom of the panel shows the playing song with `[||]`, and its name goes back to that album.
3. **Keyboard:** with the "Your room" list gone, the creatures in the room become real buttons named after their artists. Rename and Back to roster sit in the crate's header.
4. **Welcome data:** it shows your Spotify top artists, not whoever is in the room, so "top 5" is true on a replay. With fewer artists the title counts down (`TOP 3`). With none there is no welcome.
5. **"On the wall" list:** gone. Each frame has `[open spotify]` and `[swap]`. Under 1000px the covers sit in a row under the room.
6. **Tour end:** if there is no creature, no records or a failed load, the tour stops and the room is simply there.

## Tasks (test first, one commit each)
1. **Landing and wallpaper.** `src/ui/landing.ts`, `src/ui/wallpaper.ts` (new), `src/room/render.ts`, `src/room/scene.ts`, `src/ui/room.css`. The typed title, one line, two buttons and John's room beside them; names behind the whole page; the canvas paints only the room's own outline.
2. **Panel.** `src/ui/panel.ts`, `src/ui/player.ts`, `src/data/arrangement.ts`, `src/data/live.ts`, `src/demo/source.ts`, `src/ui/room.ts`. Big spines with one popup record; one click shows the album's songs; the cover sits beside the title and controls; wall covers open their album. Deletes the typed frames, the front record, "Load into player" and the creature holding a record.
3. **Showcase.** `src/ui/showcase.ts`, `src/ui/room.ts`. Roster only; creature buttons in the room; Rename and Back to roster in the crate.
4. **Welcome.** `src/ui/welcome.ts`, `src/ui/burst.ts` (new), `src/room/title.ts`. One artist at a time out of the light, then all five, then Walk in.
5. **Tour.** `src/ui/tour.ts` (new). Creature, record, songs, wall.
6. **Finish.** All unit and browser tests, `check:repo`, build, screenshots at 1911 and 390, notes.
