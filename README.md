# Chill Session

A web page that turns your Spotify taste into a room typed in ASCII: your top artists move in as creatures, your albums hang on the wall, and you can dig through records and play them.

**[Open it](https://johnsiega.github.io/chill-session/)** or **[peek at the demo room](https://johnsiega.github.io/chill-session/?room=demo)** (no sign-in).

![The welcome screen: five pixel creatures, each named after an artist, under a big TOP 5 title](docs/screenshots/welcome.png)

## What you can do

- **Meet your top 5.** On your first visit, your five most played artists from the last 6 months step out one at a time, then a short tour shows you around.
- **Dig through records.** Click a creature to see that artist's albums and singles, and click one to see its songs.
- **Play in the browser.** Pick a song and it plays in this tab (Spotify Premium).
- **Make the room yours.** Give a creature to a different artist, or swap the album on a wall frame. Your choices stay in your browser.

![A creature's record crate open beside the room, listing albums by name and year](docs/screenshots/crate.png)

These screenshots use made-up covers. Signed in, you see your own.

## Before you sign in

- **Sign-in is by invite.** Spotify caps this kind of app at 5 listed accounts. Everyone else can use the demo room.
- **Playing music needs Spotify Premium.** The rest of the room works without it.
- **The demo room is a preview.** Its creatures and wall are there, but its record crates have no songs yet and it can't play.

Found a bug? [Open an issue](https://github.com/johnsiega/chill-session/issues).

## Your data

There is no server of mine. The page talks to Spotify from your browser and keeps your sign-in in that browser's local storage. **Sign out** removes it.

## Run it yourself

You need Node 22 and a Spotify app from the [developer dashboard](https://developer.spotify.com/dashboard).

1. Add `http://127.0.0.1:5173/callback` to your Spotify app's redirect URIs.
2. Put your app's client ID in [`src/spotify/config.ts`](src/spotify/config.ts). It is public by design: sign-in uses PKCE, with no client secret.
3. Install and start:

```bash
git clone https://github.com/johnsiega/chill-session.git
cd chill-session
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. Use `127.0.0.1`, not `localhost`, or Spotify will reject the redirect.

## Tests

```bash
npm test
npx playwright install chromium
npm run e2e
```

The browser tests use a fake Spotify, so they need no account.

## How it is built

TypeScript and Vite, with the room drawn on a plain 2D canvas. The tour uses [driver.js](https://driverjs.com/) and [mouse-animations](https://www.npmjs.com/package/mouse-animations). Design notes and plans are in [`docs/`](docs/). Changes reach `main` through a pull request, and only after the unit and browser tests pass; merging [publishes the site](.github/workflows/pages.yml) to GitHub Pages.

## Credits

- Skeleton and armor sprites from the [Liberated Pixel Cup](https://opengameart.org/node/11165), by Johannes Sjölund (wulax) and contributors, CC BY-SA 3.0 / GPL 3. The skeleton is recolored here, and the recolored sprites are shared under the same license.
- Creatures: [little weirdos](https://opengameart.org/content/little-weirdos) by pebonius, CC0.
- Music data, cover art and the Spotify logo belong to Spotify and the rights holders. This project is not affiliated with Spotify.

## License

The code is under the [MIT license](LICENSE). The sprites above keep their own licenses, and Spotify's logo and content are not covered by it.
