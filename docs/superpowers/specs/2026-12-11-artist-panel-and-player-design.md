# Artist Panel, ASCII Player and Sign-in: Design Spec

Approved section by section by John on December 11, 2026. Builds on `2026-12-11-typed-room-design.md` (the typed room) and `2026-12-11-chill-session-design.md` §4 (live data rules).

## 1. What this round builds

Clicking an artist slides the room to the left. The right side fills with a red-and-black typed **album box** holding that artist's albums and singles, and under it a typed **ASCII player**. Signing in with Spotify turns the demo room into **your live room**, and the player really plays, in the browser, for Premium accounts.

### John's decisions (December 11)
| Question | Decision |
|---|---|
| Layout after a click | Room on the left; album box top right; player bottom right |
| Player | Our own ASCII player (Spotify's Web Playback SDK), not Spotify's embed. Non-Premium listeners get a notice |
| Scope | Includes sign-in, so the player really plays |
| Whose room when signed in | Your live room (top artists, top albums, now playing) |
| Releases in the album box | Albums, then singles and EPs. No compilations, no "appears on" |
| Player before an album is picked | Empty: "Pick an album" |
| Getting back | Close or Escape slides the room back; the music keeps playing |
| How the panels are built | Typed page elements: real characters for the frames, real links and buttons |

## 2. Look and layout

**Before any click** the room is centred, exactly as now.

**After a click, wide screens:**
```
+------------------------------+---------------------------+
|                              | +=#=#=#=#=#=#=#=#=#=#=#=+ |
|                              | # Kendrick Lamar        # |  album box, red frame,
|           ROOM               | # Albums                # |  scrolls inside if long
|    (slides left, scales      | # [cvr] [cvr] [cvr]     # |
|     to fit its column)       | # Singles and EPs       # |
|                              | # [cvr] [cvr] [cvr] ... # |
|                              | +=#=#=#=#=#=#=#=#=#=#=#=+ |
|                              | +-----------------------+ |
|                              | | [cvr] DAMN.           | |  player
|                              | | Kendrick Lamar  (logo)| |
|                              | | [>] ====------ 1:02   | |
|                              | | 01 BLOOD.        1:58 | |
|  [x Close]                   | | 02 DNA.          3:05 | |
+------------------------------+---------------------------+
```
- **Narrow screens and phones** stack: room, album box, player.
- **The slide** is about 300 ms, triggered only by the user's click.
- **Frames** are strings of real characters (`+=#=#=+`, `#`, `|`) generated to the box's size in character cells. Nothing that looks typed is drawn with CSS borders.

**Tokens:**
| Token | Value | Use |
|---|---|---|
| Black | `#000000` | Page and album box background |
| White | `#FFFFFF` | Text, room |
| Red | `#FF3B30` | Album box frame and headings (5.9:1 on black) |
| Player ground | `#191414` | Player background, required by Spotify for playing views (or a colour taken from the cover) |
| Dim | `#999999` | Secondary text (track lengths, credits) |

- **Type:** the room's monospace stack (`Consolas, "Cascadia Mono", monospace`). No new fonts. Names bold; lengths and labels regular.
- **Covers:** the real image, unaltered, corners 4 px (8 px from 1024 px wide) as seen on screen. Frames go around covers, never over them. In the album box a cover is a button that loads the release into the player, and the release name under it is the link to Spotify. Everywhere else the cover itself links to Spotify.
- **Player controls:** play/pause, and clicking a song in the list. The typed progress bar (`====------`) is information only, with no seeking (Spotify's recommendation for playing views). The player shows the Spotify logo; album and artist names link to Spotify.
- **The room** keeps its look and motion; the rug shows whatever is playing.

## 3. Interaction

- Clicking a creature, or an artist in the room inventory, opens the panels for that artist. It replaces today's artist card dialog.
- Clicking another artist while open swaps the album box. The player keeps whatever it has.
- The player says "Pick an album" until a cover in the box is clicked. Then it lists that release's songs. Nothing plays until a song is clicked.
- **Close** (a button) or **Escape** slides the room back and hides both panels. The music keeps playing and the rug shows it. Opening an artist again shows the player still on that release.
- Focus moves into the album box on open and back to the artist that opened it on close.

## 4. Sign-in

- "Connect Spotify" on the landing page goes live, using the existing PKCE helpers in `src/spotify/auth.ts`. Browser only, Client ID only, no client secret.
- `/callback` becomes a real route (today it only runs the DEV checks in `src/dev/checks.ts`, which this round retires). It checks `state`, exchanges the code and opens your room.
- Tokens are kept in `localStorage`, so you stay signed in on that browser until **Sign out** or Spotify's 6-month refresh-token limit. An `invalid_grant` on refresh means sign in again.
- **Scopes:** `user-top-read`, `user-read-currently-playing`, `streaming`, `user-read-email`, `user-read-private` (the last three are required by the Web Playback SDK), `user-modify-playback-state` (to start a chosen song on the browser device).

## 5. Your live room

| Room part | Source | Rule |
|---|---|---|
| Four creatures + the inventory list | `GET /me/top/artists?limit=5&time_range=medium_term` | Rank order; names exactly as returned |
| Three covers on the wall | `GET /me/top/tracks?limit=50&time_range=medium_term` | Count tracks per album, rank by count, ties by best track rank. Show what exists |
| Rug | `GET /me/player/currently-playing` every 15 s while the tab is visible, and immediately from the player's own state changes | 204 or not playing → "nothing playing" |
| Dance speed | None | Fixed 100 BPM. Spotify no longer offers tempo |
| Album box | `GET /artists/{id}/albums?include_groups=album,single` (all pages) | Fetched on click. Two groups: Albums, then Singles and EPs, each newest first |
| Player song list | `GET /albums/{id}/tracks` (all pages) | Fetched when a cover is clicked |

**The demo room** (`?room=demo`) stays as today plus the album box, from discographies and song lists saved once into the demo snapshot. Its player lists songs with play greyed out and "Sign in with Spotify Premium to play."

## 6. The player

- When signed in, the page loads Spotify's Web Playback SDK and creates a browser device named "Chill Session".
- Clicking a song calls `PUT /me/player/play?device_id=<ours>` with the release as `context_uri` and the song as the offset, so the release carries on from there. Play/pause uses the SDK.
- The first click also activates the SDK's audio element, which browsers require before sound.
- Closing the panels keeps playing. Leaving the page ends the device and the music.
- If playback moves to another device, our player shows stopped and the rug follows the real now-playing song.
- **The room's motion never follows the song's beat or position.**

## 7. Messages

| Situation | What the user sees |
|---|---|
| Account not among the app's 5 allowed users (403) | "This room is invite-only. Ask John to add your Spotify account." |
| Free account (SDK `account_error`) | In the player: "Playing here needs Spotify Premium." The rest works |
| Signed out by Spotify (`invalid_grant`) | Back to the landing page: "Sign in again." |
| App quota used up (429 with `reason: QUOTA_EXCEEDED`) | "Spotify's limit for this app is used up. Try again later." The room keeps what it loaded |
| Fewer than 5 artists or 3 albums, or nothing playing | The room shows what exists; the rug says "nothing playing" |
| Any other Spotify failure | "Spotify didn't answer. Try again later." |
| The browser can't run Spotify's player (no Widevine) | In the player: "This browser can't play Spotify." |

## 8. Spotify rules this round depends on (checked December 11, 2026)

- **Personal tier:** at most 5 users, and the developer needs Premium. The Web Playback SDK plays only for Premium listeners.
- **Endpoints:** everything in §5 and §6 is on the February 2026 "still available" list. Artist top tracks, related artists, recommendations, audio features, popularity and the `product` field are gone.
- **Covers:** unaltered, rounded 4/8 px, linked to Spotify, with the Spotify logo.
- **Playing views:** Spotify logo; cover not cropped or overlaid; background from the cover or `#191414`; link to Spotify; play/pause recommended as the only control; progress for information.
- **Embeds:** must be shown unaltered and never hidden, which is why we use the SDK rather than restyling the embed. The embed added under the room on December 11 is removed.
- **No syncing visuals to recordings** (see §6).

## 9. Testing

- **Unit:** mapping Spotify responses to the room model; top-album ranking; release grouping; token storage, refresh and expiry; mapping each error to its message.
- **Browser (Spotify fully stubbed: sign-in, Web API and a fake SDK script):** slide, close, Escape, focus; wide and stacked layouts; both album box groups; the song list; a song click requests the right `context_uri`, offset and device; the Premium, invite-only and signed-out messages; the greyed demo player; axe; the allowed-hosts list (adds `accounts.spotify.com`, `api.spotify.com` and the SDK's host; drops `open.spotify.com` embeds).
- **Real check:** John signs in himself on `http://127.0.0.1:5173` and plays a song. Claude never types his login.

## 10. Not in this round

- Time ranges, the last 50 songs, queue, saved songs and albums, followed artists, playlists, profile picture.
- Saving an album, following an artist, creating a playlist.
- A starter screen choosing between free and Premium listening.
- Publishing the site (a second redirect URI comes with it).

## 11. Risks

- **Tokens in `localStorage`** can be read by any script on the page. We load no third-party scripts except Spotify's SDK, and the page has no user-generated HTML.
- **Spotify changes:** the personal tier and SDK rules changed twice this year. The plan's first task re-reads the SDK docs and the endpoint list.
- **Not every browser can play:** the SDK needs Widevine. The Claude app's browser pane doesn't have it, so the real playback check happens in John's own Chrome.
