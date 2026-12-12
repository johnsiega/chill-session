import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, load, ARTISTS } from './spotify';

const crate = (page: Page) => page.getByRole('region', { name: 'Albums and singles' });
const player = (page: Page) => page.getByRole('region', { name: 'Player' });
const heading = (page: Page) => page.locator('.side h2');
const openFirst = async (page: Page) => { await page.goto('/?room=me'); await page.locator('.fan').first().click(); };

test('clicking a creature keeps the room on the left and opens the crate on the right, newest first', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await openFirst(page);
  await expect(heading(page)).toHaveText(ARTISTS[0].name);
  await expect(crate(page).locator('.spine')).toHaveText([/Second Wind.*2022/, /First Light.*2018/]);
  await expect(crate(page).locator('img')).toHaveCount(0); // no covers in the crate (John)
  const room = (await page.locator('canvas.room').boundingBox())!, side = (await page.locator('.side').boundingBox())!;
  expect(room.x + room.width).toBeLessThanOrEqual(side.x + 1);
});

test('the crate is big enough to read at a glance', async ({ page }) => {
  await page.setViewportSize({ width: 1911, height: 909 });
  await stubSpotify(page);
  await openFirst(page);
  const spine = page.locator('.spine').first();
  expect(await spine.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(30);
  await spine.hover();
  await expect(page.locator('.peek')).toHaveText('Second Wind (2022)');
  expect((await page.locator('.peek canvas').boundingBox())!.width).toBeGreaterThan(240);
});

test('one click on a record goes straight to its songs, and Records goes back', async ({ page }) => {
  await stubSpotify(page);
  await openFirst(page);
  await page.locator('.spine', { hasText: 'First Light' }).click();
  await expect(crate(page)).toBeHidden(); // no list, no tabs left over
  await expect(page.getByRole('button', { name: 'Singles and EPs' })).toBeHidden();
  await expect(player(page).locator('.now-title')).toHaveText('First Light');
  await expect(player(page)).toContainText('Pick a song.');
  await expect(player(page).locator('.tracks button')).toHaveCount(3);
  await page.getByRole('button', { name: '< Records' }).click();
  await expect(player(page)).toBeHidden();
  await expect(page.locator('.spine', { hasText: 'First Light' })).toBeFocused();
});

test('the cover and title are there while the songs still load', async ({ page }) => {
  await stubSpotify(page);
  await page.route('https://api.spotify.com/v1/albums/**', async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.fallback(); });
  await openFirst(page);
  await load(page, 'First Light');
  await expect(player(page).locator('.now-title')).toHaveText('First Light');
  await expect(player(page)).toContainText('Loading…');
  await expect(player(page).locator('.tracks button')).toHaveCount(3);
});

test('a slow album never replaces the one you opened after it', async ({ page }) => {
  await stubSpotify(page);
  await page.route('https://api.spotify.com/v1/albums/al1/**', async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.fulfill({ json: { items: [], next: null } }); });
  await openFirst(page);
  await load(page, 'First Light');
  await page.getByRole('button', { name: '< Records' }).click();
  await load(page, 'Second Wind');
  await expect(player(page).locator('.tracks button')).toHaveCount(3);
  await page.waitForTimeout(1000);
  await expect(player(page).locator('.now-title')).toHaveText('Second Wind');
  await expect(player(page).locator('.tracks button')).toHaveCount(3);
});

test('tabs switch between albums and singles, and arrow keys walk the records', async ({ page }) => {
  await stubSpotify(page);
  await openFirst(page);
  await page.locator('.spine').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.spine').nth(1)).toBeFocused();
  await expect(page.locator('.peek')).toContainText('First Light');
  await page.getByRole('button', { name: 'Singles and EPs' }).click();
  await expect(page.getByRole('button', { name: 'Singles and EPs' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.spine')).toHaveText([/Night Bus.*2023/]);
});

test('a creature opens from the keyboard, and Escape closes the panel and returns to it', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const artist = page.getByRole('button', { name: ARTISTS[1].name, exact: true });
  await artist.focus();
  await page.keyboard.press('Enter');
  await expect(heading(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).toBeHidden();
  await expect(artist).toBeFocused();
  await expect.poll(async () => {
    const room = (await page.locator('canvas.room').boundingBox())!, space = await page.evaluate(() => document.documentElement.clientWidth);
    return Math.abs(room.x - (space - room.x - room.width));
  }).toBeLessThan(1);
});

test('the Close button closes the panel too', async ({ page }) => {
  await stubSpotify(page);
  await openFirst(page);
  await page.getByRole('button', { name: '[x] Close' }).click();
  await expect(page.locator('.side')).toBeHidden();
});

test('on a phone the panel comes into view under the room, and a tap opens a record', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSpotify(page);
  await openFirst(page);
  await expect(page.locator('.spine')).toHaveCount(2);
  await expect(heading(page)).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await load(page, 'Night Bus');
  await expect(player(page).locator('.now-title')).toBeInViewport();
  await expect(player(page).locator('.tracks button')).toHaveCount(3);
});

for (const [width, radius] of [[1280, 8], [390, 4]] as const) {
  test(`the album cover is unaltered with ${radius}px corners at ${width}px wide, with a Spotify link beside it`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page);
    await openFirst(page);
    await load(page, 'Second Wind');
    const img = player(page).locator('.now img');
    await expect(player(page).locator('.now-title a')).toHaveAttribute('href', 'https://open.spotify.com/album/al2');
    await img.evaluate((e) => e.getAnimations({ subtree: false }).length); // the panel has settled
    await expect.poll(() => img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }; }))
      .toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
  });
}

test('a used-up quota shows its message in the crate, and the room stays', async ({ page }) => {
  await stubSpotify(page, { fail: { '/artists/ar1/albums': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } });
  await openFirst(page);
  await expect(crate(page).getByRole('alert')).toHaveText("Spotify's limit for this app is used up. Try again later.");
  await expect(page.locator('.stage .cover')).toHaveCount(3);
});

test('songs that fail to load say so under the album', async ({ page }) => {
  await stubSpotify(page, { fail: { '/albums/al1/tracks': { status: 500 } } });
  await openFirst(page);
  await load(page, 'First Light');
  await expect(player(page).getByRole('alert')).toHaveText("Spotify didn't answer. Try again later.");
  await expect(player(page).locator('.now-title')).toHaveText('First Light');
});

test('the demo room opens the crate too (empty until /save-demo fills it)', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.fan').first().click();
  await expect(crate(page)).toContainText('No albums or singles to show.');
});

for (const [width, height] of [[1911, 909], [390, 844]] as const) {
  test(`long album names wrap instead of being cut off at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await stubSpotify(page);
    const long = ["(What's the Story) Morning Glory?", 'Standing on the Shoulder of Giants'];
    await page.route('https://api.spotify.com/v1/artists/*/albums**', (r) => r.fulfill({ json: { items: long.map((name, i) => ({ id: `long${i}`, name, album_type: 'album', release_date: '1995-01-01', images: [{ url: 'https://i.scdn.co/image/x' }], uri: `spotify:album:long${i}`, artists: [], external_urls: { spotify: 'https://open.spotify.com/album/x' } })), next: null } }));
    await openFirst(page);
    await expect(page.locator('.spine .n')).toHaveText(long);
    expect(await page.locator('.spine .n').evaluateAll((ns) => ns.map((n) => n.scrollWidth <= n.clientWidth && n.scrollHeight <= n.parentElement!.clientHeight))).toEqual([true, true]);
  });
}

test('hovering a wall cover puts no white edge around the art', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  const cover = page.locator('.stage .cover').first();
  await cover.hover();
  await expect(cover).toHaveCSS('background-color', 'rgb(0, 0, 0)');
});
