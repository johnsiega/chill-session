# Chill Session: the typed room (design spec)

> Status: John approved the look on December 11, 2026 (Asia/Manila). This written version is waiting for review.
> Replaces §2, §3, §6 and §7 of `2026-12-11-chill-session-design.md`. Its §1 (concept and audience), §4 (data) and §5 (constraints) still apply, with the changes below.
> Look reference: `docs/mockups/2026-12-11-typed-room.html` (open it in a browser).

## 1. Look

- An isometric two-wall room, **black and white**, drawn in **typed characters on one grid**.
- Block-letter title. Top artists' names repeat dimly behind the room.
- **Only two things are not characters:** the skeletons (coloured pixel art with a thick white and black border) and the album covers (real images).
- No dialogue box and no generated Rowdy art.

## 2. Room contents

| Item | Detail |
|---|---|
| You | Purple skeleton with plate helmet and shoulder armour, on the couch |
| Two fans | Top 2 artists, each with a name tag. Green with blonde hair; pink in hood and robe |
| Covers | Top 3 albums, upright on the right wall in typed frames |
| Now playing | The round record rug, with the track name in the middle |
| Furniture | Window with moon, couch, TV on a cabinet, boombox, fairy lights |

The inventory and background names cover all top 5 artists; the inventory also lists all top 5 albums. §4's niche-kit row no longer applies.

Skeletons can be recoloured and redressed only from the layers in the sprite set.

**Known weakness, accepted:** the typed couch, TV and boombox are harder to read than solid shapes. Improve them with fewer, larger strokes. Do not add furniture.

**Roster (added by John, December 11):** besides the LPC skeletons, the creatures in `src/assets/weirdos/` (pebonius, CC0) can be room characters. They keep their own colours. Each is a single 32×32 frame, so they hop but don't dance. Head-only ones aren't room characters. Which character is which is still open.

## 3. Interaction and motion

- **Landing:** "Peek at John's room" and "Connect Spotify".
- Click a fan: artist card. Click a cover: opens Spotify.
- The mouse pushes nearby characters aside.
- **Tempo bob:** skeletons dance, the record turns, lights and boombox blink at the track's tempo (ReccoBeats; missing means 100 BPM). Paused or nothing playing: everything rests.
- It follows tempo only. **Never align motion to beats or playback position** (Spotify policy: no synchronising recordings with visuals; the loose bob is a known, accepted risk).
- A visible pause button. `prefers-reduced-motion` starts the room still and turns off the mouse push.

## 4. Rules

- **Covers:** unaltered, square, 4 px corners (8 px on large screens), nothing drawn over them, each linking to Spotify, with the Spotify logo shown. The mockup has no logo yet.
- **Names** come from Spotify exactly as returned.
- **Sprite licence:** Liberated Pixel Cup, Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3 (from the web listing; the zip has no licence file). Verify on the download page before publishing. Visible credit; recoloured sprites are shared under the same licence.
- **Accessibility:** the canvas is one labelled image. A DOM "room inventory" list mirrors everything clickable and works by keyboard. Decorative text is not announced.
- **Small screens:** the room scales down as a whole; covers stay square.

## 5. Build

- Plain 2D canvas, no PixiJS and no new runtime dependency. Covers are `<img>` inside `<a>` over the canvas.
- Units: **grid** (characters, lines, projection; pure and unit-tested), **room** (furniture as data drawn onto the grid), **sprites** (layered, tinted skeletons), **tempo** (BPM to animation step; pure and unit-tested), **overlay** (covers, logo, cards, inventory).
- The block-letter title is stored as static text.
- Tests: unit tests for the pure units and album ranking; Playwright with Spotify mocked for covers, links, keyboard, reduced motion and axe. John approves each failing test first.

## 6. Not in v1

Left out until asked for: niche kits, furniture swapping, easter eggs, moving-in animation, time-of-day window, room postcard, camera pan and zoom.

The Rowdy art, `gen-asset` and the `slot` field stay in the repo, unused by this room.
