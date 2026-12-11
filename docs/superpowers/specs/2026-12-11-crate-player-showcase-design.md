# Crate, Player, Showcase and Welcome: Design

Approved by John in conversation on 2026-12-11. It builds on `2026-12-11-artist-panel-and-player-design.md`, which this changes wherever the two disagree.

## 1. Decisions

| Topic | Decision |
|---|---|
| Album box | A record crate. One front record shows a whole cover, and the rest are typed spines behind it (option B). |
| Hover | The sleeve lifts and our own 8-bit vinyl peeks out of it. Album art is never partly shown. |
| Player | Grows to two thirds of the right side while a song plays, with the crate still visible above it (option C). |
| Record holder | The creature paired with the artist you opened. |
| Room | Up to 5 creatures, so the room gets a 5th fan spot. |
| Under the room | A showcase: your room, the roster, the wall and one credit block. It replaces today's buttons and credits. |
| Naming | Click a creature and pick an artist: your top 20 first, then search any artist on Spotify. |
| Wall | Click a frame to swap it: your top albums first, then search any album. Defaults to your top 3. |
| Playing | Only artists in the room can open the crate and player. |
| Welcome | Plays once after sign-in: a sunbeam, your top 5, then a three-card tour. Built last. |
| Not a game | Spotify's policy says "Do not create a game". All creatures are available from the start: no unlocking, collecting, scores or challenges. |

## 2. Look

- **Tokens stay as they are:** black `#000000`, white `#FFFFFF`, red `#FF3B30` (crate frame and headings, record label), player ground `#191414`, dim `#999999`. The type is the room's monospace stack.
- **One new colour:** sunshine `#FFD25A`, used only in the welcome.
- **The vinyl** is drawn in code as pixels: grooves in `#1a1a1a` and `#3a3a3a`, a red label and a white spindle hole. It's ours, never album art, and it's never drawn over a cover.
- **Covers** are unaltered and whole, with 4 px corners (8 px from 1024 px wide) as seen on screen, and they link to Spotify (directly, or through the name beside them).
- **Frames and spines** are typed characters.

## 3. Layout fixes (Part 1)

- **Pause motion and Sign out** become small typed buttons in the room column's top-right corner, aligned to the room. They no longer float centred over the whole page.
- **The room fits its column after the slide.** Today it measured 982 px wide inside a 954 px column, spilling under the panel. The fit is recomputed when the column's size settles, including after the slide transition ends.
- **The artist-name wallpaper** fills the whole room column, so there are no black bars to the left and right of the room. It is the same typed wallpaper, drawn behind the room at full column width.
- **The playing song's row** in the list keeps its number and name on the left. Today the `> ` marker becomes a flex item and pushes the name to the middle.

## 4. The crate (Part 1)

```
#  [Albums]  [Singles and EPs]                  #
#            .-"""-.                            #
#  |__ The Sun's Tirade _____________|          #  <- hovered: lifted, vinyl peeks
#  |__ IT'S BEEN AWFUL ______________|          #
#  +------------+                               #
#  |   cover    |  The House Is Burning         #
#  |   (whole)  |  2021                         #
#  +------------+  [ Load into player ]         #
```

- **Contents:** releases come from the same data as now (albums, then singles and EPs, each newest first).
- **The front record** shows:
  - the whole cover, as a link to Spotify;
  - the name, as a link to Spotify;
  - the release year;
  - a "Load into player" button.
- **Spines:** every other release is a typed spine button carrying its name, listed below the tabs in crate order.
  - Hovering or focusing a spine lifts it one line, and the vinyl peeks out above it.
  - Clicking or tapping it brings it to the front. It doesn't load it into the player.
- **Flipping:** the up and down arrow keys or the mouse wheel over the crate flip to the previous or next record.
- **Tabs:** the Albums and Singles and EPs tabs jump to the first record of their group. A tab shows only if its group has records.
- **Phones:** with no hover, a tap brings a record to the front.
- **Empty or failed:** "No albums or singles to show." and the existing messages stay.

## 5. The player (Part 1)

States:
1. **No album loaded.** The artist's creature stands in the middle holding the still vinyl in front of its lower body, with "Pick an album from the crate" under it.
2. **Album loaded, nothing from it playing.** The release header (cover link, name and artist links, Spotify logo) and the song list, as now.
3. **A song from this list playing or paused.**
   - The side switches to one third crate and two thirds player.
   - It shows the now-playing view: the creature holding the vinyl, a large whole cover (a link to Spotify), the song name, the artist links, `[||]`/`[>]`, the typed progress bar and times, the Spotify logo, and a "Songs" button.
   - "Songs" switches back to the list without stopping the music. Starting another song returns to the now-playing view.

- **The vinyl** turns at one steady speed while playing and stops when paused. It never follows the beat or position.
- **Unchanged:** play/pause stays the only control, and the messages and the demo's greyed-out state stay as specified before.
- **Pairing in Part 1:** artists pair with creatures by rank using `creatureFor(artist)`.
  - The defaults, in rank order, are `ghost`, `cat`, `frog`, `raptor` and `gelatine`.
  - Part 2 replaces the defaults with the saved arrangement behind the same function.

## 6. The showcase (Part 2)

```
 Your room  4 of 5
 [ghost: Kendrick Lamar] [cat: Hev Abi] [frog: Future] [raptor: Isaiah Rashad] [ empty ]
 Roster
 [gelatine: Oasis] [horseman] [spook] [pinkman] [rockman] [skull] [stareyes] [walter] [sam]
 On the wall  [cover] [cover] [cover]    Click a frame to swap it.
 Creatures: little weirdos by pebonius, CC0. You: Liberated Pixel Cup skeleton by
 wulax and contributors, CC BY-SA 3.0 / GPL 3, recoloured.
```

**Creatures**
- There are 13: `ghost`, `cat`, `frog`, `raptor`, `gelatine`, `horseman`, `spook` (full body), and `pinkman`, `rockman`, `skull`, `stareyes`, `walter`, `sam` (heads).
- `sam` uses `samnormal.png`. The other three sam faces aren't used.

**Naming**
- Clicking a creature in the room, the "Your room" row or the roster opens a typed card. It contains:
  - the creature's current artist;
  - a list of your top 20 artists;
  - a search box below the list, for artists on Spotify.
- Choosing an artist names the creature after them.
- An artist can belong to only one creature. Naming a second creature after them moves the name, and the first creature goes to the roster unnamed.
- The card also has "Add to room", "Back to roster" and "Remove name".
- Escape or Close returns focus to the creature.

**Room rules**
- At most 5 creatures can be in the room.
- Only a named creature can be in the room.
- Removing a creature's name sends it to the roster.

**Moving**
- Drag a named creature from the roster onto the room picture or the "Your room" row to add it.
- Drag a creature from the room picture or row onto the roster to remove it.
- Dropping onto an occupied spot swaps the two.
- A drop on a full room that isn't on a spot is refused, with "The room is full. Move a creature to the roster first."
- Dragging uses pointer events. Clicking through the card does everything dragging does.

**The wall**
- Clicking a wall frame, in the room or in the showcase, opens a card listing your top albums (ranked by your top songs) first, with a search box below it for albums on Spotify.
- Choosing one replaces that frame.

**Playing**
- Only creatures in the room open the crate and player. The room's screen-reader list and the "Your room" row list only those artists.
- With no one in the room, the room shows "Add a creature from the roster to start."

**Credits** are one block, as above.

## 7. The welcome (Part 3)

- **When it plays:** the first time your room opens in this browser after sign-in. A "Show the welcome" link under the room replays it. The demo room never shows it.
- **The sunbeam:** the room starts dim. A beam of typed light (`/` characters in sunshine) sweeps from the top left across the floor in about 2 seconds.
- **The reveal:**
  - Your room's creatures step in one at a time, about 0.5 seconds apart, each with its name tag.
  - A line reads "Your top 5 artists from the last 6 months on Spotify." It uses the real count when you have fewer than 5.
- **The tour:** three cards, each with Next and Skip:
  1. "They're in your room now. Click one to open their albums and play a song."
  2. "Rename or swap creatures in the roster below. Any artist on Spotify can join."
  3. "Click the wall to hang any album."
- **The ending:** the light settles and the room carries on. Skip ends everything at once. Focus moves through the cards and returns to the room.
- **Reduced motion:** it plays even with reduced motion set, as the room's dance does (John's call), and Skip is always available.

## 8. Data

**Live room requests**
- `/me/top/artists?limit=20&time_range=medium_term`: the first 5 fill the default room, and all 20 make up the naming list.
- `/me/top/tracks?limit=50&time_range=medium_term`: ranks every album. The top 3 are the default wall, and all of them are the wall suggestions.
- Search: `/search?type=artist&q=…&limit=10` and `/search?type=album&q=…&limit=10`. It only runs on Enter, with at least 2 characters.

**Types**
- The room renders from `ArtistRef` (`id`, `name`, `spotifyUrl`) and `AlbumRef` (`id`, `name`, `imageUrl`, `spotifyUrl`, `artistNames`).
- Searched artists have no rank or top tracks.
- The rug and wallpaper use the names of the artists in the room.

**The demo room**
- Its naming list is its 5 artists.
- Its wall suggestions are its saved albums plus `discography.json` releases, which the outstanding `/save-demo` step fills.
- Its search box is disabled and reads "Sign in to search Spotify."

## 9. Saving

- **Storage keys:** `localStorage` key `chill-session.arrangement.me` for your room and `chill-session.arrangement.demo` for the demo.
- **What's saved:**
  - creature → `ArtistRef` (or none);
  - the room's creature order (at most 5);
  - the wall's 3 `AlbumRef`s.
- **Checked on load:**
  - unknown creatures and duplicate artists are dropped;
  - the room is capped at 5 named creatures;
  - a wall with anything other than 3 valid albums falls back to the defaults;
  - unreadable data means the defaults.
- **First visit:** with no saved arrangement, the defaults apply (section 5's pairing and the top 3 albums).
- **The welcome:** `chill-session.welcomed` marks it as seen.
- **Signing out** keeps the arrangement. It belongs to this browser, not the tokens.

## 10. Testing

- **Unit tests:**
  - the arrangement rules: naming, moving the name, the 5 cap, named-only, swapping, and the checks on load;
  - album ranking for all albums;
  - search result mapping.
- **Browser tests, with Spotify stubbed:**
  - layout: the room fits after the slide, and the buttons sit in the room corner;
  - the crate: front record, spines, the peek on hover, flipping with keys, tabs, tap on a phone;
  - the player: each state, two thirds while playing, Songs and back, the vinyl stopping when paused;
  - the showcase: naming by list and by search, add and remove by clicks, one real mouse drag, the full-room message, swapping a wall frame, surviving a reload;
  - the welcome: plays once, Skip, the replay link;
  - accessibility, console and allowed websites for each new view.
- **A real check in John's Chrome** at the end of each part. The app's browser pane can't play Spotify.

## 11. Not in this round

The next-round Spotify features (time ranges, recently played, queue, library, playlists, saving and following), the free/Premium starter, more creature faces, and a room with more than 5 creatures.

## 12. Risks

- **Search uses quota.** Mitigated by searching on Enter only, with 10 results.
- **The arrangement lives in one browser,** so it doesn't follow you to another device.
- **The "no game" rule:** any future idea for unlocking, scoring or challenges needs checking against Spotify's policy first.
