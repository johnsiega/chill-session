# Chill Session: the typed room (design spec)

> Status: John approved the look on December 11, 2026 (Asia/Manila). This written version is waiting for review.
> Replaces §2, §3, §6 and §7 of `2026-12-11-chill-session-design.md`. Its §1 (concept and audience), §4 (data) and §5 (constraints) still apply, with the changes below.
> Look reference: `docs/mockups/2026-12-11-typed-room-creatures.html` (open it in a browser). John approved its lineup on December 11.

## 1. Look

- An isometric two-wall room, **black and white**, drawn in **typed characters on one grid**.
- Block-letter title. Top artists' names repeat dimly behind the room.
- **Only these are not typed characters:** your skeleton and the four creatures (coloured pixel art with a thick white and black border) and the album covers (real images).
- No dialogue box and no generated Rowdy art.

## 2. Room contents

| Item | Detail |
|---|---|
| You | Purple skeleton with plate helmet and shoulder armour, on the couch |
| Four fans | Top 4 artists in rank order, each with a name tag: ghost, cat, frog, raptor |
| Covers | Top 3 albums, upright on the right wall in typed frames |
| Now playing | The round record rug, with the track name in the middle |
| Furniture | Window with moon, couch, TV on a cabinet, boombox, fairy lights |

The inventory and background names cover all top 5 artists; the inventory also lists all top 5 albums. §4's niche-kit row no longer applies.

Your skeleton uses the Liberated Pixel Cup layers. The creatures are from "little weirdos" by pebonius (CC0), in their own colours.

**Known weakness, accepted:** the typed couch, TV and boombox are harder to read than solid shapes. Improve them with fewer, larger strokes. Do not add furniture.

**Roster:** `src/assets/weirdos/` also holds creatures not cast yet (gelatine, horseman, spook). Head-only ones aren't room characters.

## 3. Interaction and motion

- **Landing:** "Peek at John's room" and "Connect Spotify".
- Click a fan: artist card. Click a cover: opens Spotify.
- The mouse pushes nearby characters aside.
- **Tempo bob:** your skeleton dances, the creatures hop in turns (one frame each), the record turns, lights and boombox blink at the track's tempo (ReccoBeats; missing means 100 BPM). Paused or nothing playing: everything rests.
- It follows tempo only. **Never align motion to beats or playback position** (Spotify policy: no synchronising recordings with visuals; the loose bob is a known, accepted risk).
- A visible pause button. The room always starts moving, even with `prefers-reduced-motion` set (John's call, December 11); the button is the way to stop it.
- **Music (John's call, December 11):** Spotify's own embed player sits under the room with the top artist. Nothing starts by itself, and the dancing stays unsynced to the audio. This replaces "we never play audio" in the original spec.

## 4. Rules

- **Covers:** unaltered, square, 4 px corners (8 px on large screens), nothing drawn over them, each linking to Spotify, with the Spotify logo shown. The mockup has no logo yet.
- **Names** come from Spotify exactly as returned.
- **Sprite licence:** Liberated Pixel Cup, Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3 (from the web listing; the zip has no licence file). Verify on the download page before publishing. Visible credit; recoloured sprites are shared under the same licence.
- **Accessibility:** the canvas is one labelled image. A DOM "room inventory" list mirrors everything clickable and works by keyboard. Decorative text is not announced.
- **Small screens:** the room scales down as a whole; covers stay square.

## 5. Build

- Plain 2D canvas, no PixiJS and no new runtime dependency. Covers are `<img>` inside `<a>` over the canvas.
- Units: **grid** (characters, lines, projection; pure and unit-tested), **room** (furniture as data drawn onto the grid), **sprites** (your layered, tinted skeleton and the creatures), **tempo** (BPM to animation step; pure and unit-tested), **overlay** (covers, logo, cards, inventory).
- The block-letter title is stored as static text.
- Tests: unit tests for the pure units and album ranking; Playwright with Spotify mocked for covers, links, keyboard, reduced motion and axe. John approves each failing test first.

## 6. Not in v1

Left out until asked for: niche kits, furniture swapping, easter eggs, moving-in animation, time-of-day window, room postcard, camera pan and zoom.

The Rowdy art, `gen-asset` and the `slot` field stay in the repo, unused by this room.
