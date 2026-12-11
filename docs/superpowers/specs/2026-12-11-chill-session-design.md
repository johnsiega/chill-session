# Chill Session: Design Spec

> Status: design agreed in brainstorming, December 11, 2026 (Asia/Manila). John approved this written version on December 11, 2026.
> How it gets built: `docs/DEVELOPMENT_PROCESS.md`. Asset prompts and their history: `docs/prompts/asset-master.md`.

## 1. Concept

Chill Session turns your Spotify taste into a loud, hand-styled isometric room. Your devil mascot hangs out there with five superfan NPCs and a display of your top albums, and the room reacts to whatever you're playing.

It's a **UI/UX showcase piece**, John's "developer niche" portfolio project. Success means a stranger opens the demo room and wants to stay in it.

**Who uses it:**
- **The public:** "Peek at John's room", the demo room built from a saved snapshot of John's data.
- **John plus up to 4 invited friends:** connect Spotify and get their own live room. Spotify's Personal tier caps an app at 5 allow-listed users, and the app owner needs Premium (John has it).

## 2. Look

- **Room:** an isometric cutaway (references: the Roomiify render and a pixel-art shop with an RPG dialogue box).
- **Art style:** a clean **modern rubber-hose cartoon**:
  - bold outlines;
  - simple cel shading (at most two tones, plus a small highlight);
  - chaotic in content: crooked, crowded, stickers, motion lines;
  - never chaotic in how it's rendered.

  This was set through the bake-off; see `docs/prompts/asset-master.md`.
- **UI:** an RPG dialogue box with a portrait frame for the NPCs, plus cards for albums and artists.
- **Pixel mode:** a stretch goal. It's a filter over the room that **never touches album art**.

## 3. Room experience

1. **Landing:** two doors: "Peek at John's room" and "Connect Spotify".
2. **Moving in:** on first load, boxes drop in and unpack, and the niche kit assembles itself. This is the signature moment.
3. **Room contents:**
   - **Top 5 albums** on front-facing displays (a record shelf, crate or easel). Never on angled isometric walls, because skewing the covers would distort them.
     - Covers and the Spotify logo are **real DOM `<img>` elements inside `<a href=spotifyUrl>`**, positioned over the canvas. That way the link-back is a real link, and nothing in the scene can filter or transform the artwork.
     - Hover glow, the lift, camera zoom and the moving-in animation move or light the **frame/prop only, never the cover**. During zoom, the cover layer repositions but doesn't rescale. It's hidden during the unpack animation and appears once its display has landed.
   - **The now-playing frame** sits on the turntable, with an "Open in Spotify" link.
   - **Your mascot** sits centre stage.
   - **5 superfan NPCs**, one per top artist. Each is an original character carrying a banner with the artist's name. **No likenesses of real artists.** The banner art is generated **blank**, and the engine draws the artist name on it as live text: AI-drawn text comes out garbled, and the name must match Spotify's exactly.
   - **A window** follows your real time of day.
4. **Reactions:**
   - playing → the mascot vibes at the track's tempo;
   - paused → idle, then dozing;
   - energy → light intensity;
   - genres → the niche kit.
5. **Interaction:**
   - hover → the object lifts and glows;
   - click an NPC → its dialogue box;
   - click an album → its card (title, artist, Open in Spotify);
   - a few props hide easter eggs;
   - the camera pans and zooms slightly on focus. The isometric camera is fixed, so there's no tilt.
6. **Make it yours:** swap furniture within your kit, switch kits, change the mascot's outfit.
7. **Share:** a "room postcard" image. Covers are unaltered, the Spotify logo is included, and the caption carries the links.

**Accessibility:**
- Everything clickable in the canvas is mirrored in a DOM "room inventory" list.
- Everything works by keyboard, and Escape closes dialogs.
- `prefers-reduced-motion` turns off the bob, pan and unpacking animation.

**Cut on purpose:** walking around, multiplayer, visiting other people's rooms, AI generation at runtime, and live LLM dialogue.

## 4. How Spotify data drives the room

| Room element | Source | Rule |
|---|---|---|
| Top 5 artists → NPCs | `GET /me/top/artists?limit=5&time_range=medium_term` | Rank order. The banner shows the name exactly as Spotify returns it. |
| Top 5 albums → displays | `GET /me/top/tracks?limit=50&time_range=medium_term` | Count tracks per `album.id`, rank by count, and break ties by the best (lowest) track rank. If there are fewer than 5 albums, show what exists. |
| Now playing → turntable + mascot state | `GET /me/player/currently-playing`, polled every 15 s while the tab is visible | 204 or `is_playing: false` → idle/doze. |
| Niche kit | Genres from the top artists | Keyword lookup table → kit. Empty genres → a "pick your vibe" picker (this is a feature, not an error state). |
| Tempo / energy (optional) | ReccoBeats, by Spotify track ID | Missing → default to 100 BPM and neutral lights. |
| Real top albums (optional, later) | Last.fm `user.getTopAlbums` | Only if the user scrobbles. Otherwise the derived ranking above. |

**Scopes:** `user-top-read` and `user-read-currently-playing`. Nothing else.

## 5. Constraints (checked December 11, 2026)

- **The name can't contain "Spotify"** (design guidelines).
- **Artwork stays in its original form:** no crop, skew, overlay, blur or animation. Corners are rounded 4 px (8 px on large screens). Every cover has a link back to Spotify and appears with the Spotify logo.
- **No real beat-sync:** audio-analysis is unavailable. The tempo bob is a loose animation, and we never play audio.
  - Known policy risk: the "do not synchronize sound recordings with visual media" clause. We play no audio, so we consider this low risk.
- **Cover copies:** the demo snapshot stores Spotify's image URLs. The browser caches images at runtime. Downloaded cover files may exist only in the gitignored `art/private-covers/`, **never in the public repo**. John confirmed this split on December 11.
- **No AI at runtime:** NPC lines are templates filled with Spotify metadata. The OpenRouter key exists only in the local `.env`, used for offline asset generation.

## 6. Asset pipeline

The full history is in `docs/prompts/asset-master.md`.

- **Characters (mascot, NPCs):** FLUX 3.1 (`black-forest-labs/flux-3-1-image`), $0.015 per image, won 3 of 3 character rankings.
- **Props:** Seedream 5.5 (`bytedance-seed/seedream-5-5`), $0.02 per image, with a real transparent background, won the prop ranking.
- **The room shell** (floor, walls, window frame) is drawn **in code**, so the isometric geometry is exact.
- **The prompt** is fixed blocks (Style, Tone, Character lock, Reference use, Anatomy, Subject, View, Background, Avoid). Only Subject and Kit change between assets.
- **The reference chain:** airbrushed original → `mascot-pick-r3.png` → `mascot-canonical.png` (round 4, approved December 11).
- **Background removal:** characters come on flat grey and get cut out with rembg (free, local). Seedream props come transparent.
- **Budget:** $7.74 of OpenRouter credit; about $0.82 spent on the bake-off. About 60 assets at 3 tries each comes to roughly $3.20.
- **Tools:** free only (rembg, Pixelorama/Piskel if pixel touch-ups are ever needed, Photoshop CS6 already owned).

## 7. Niche kits

**v1 ships 2 kits:**
- **Rowdy:** rock, punk, metal and alt; matches the mascot.
- **Cozy Chaos:** lo-fi, bedroom pop, indie, R&B.

Later candidates: Club (electronic, dance), Block Party (hip-hop, rap), Stage Lights (pop, K-pop, OPM).

Each kit is:
- a palette for the code-drawn shell;
- about 12 props;
- a mascot outfit;
- 5 NPC colourways.
