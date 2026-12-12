import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, load } from './spotify';

const sdk = (page: Page) => page.evaluate(() => (window as unknown as { __sdk: { calls: string[] } }).__sdk.calls);
const emit = (page: Page, state: unknown) => page.evaluate((s) => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', s), state);
const halfway = { paused: false, position: 92_500, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } };
const player = (page: Page) => page.getByRole('region', { name: 'Player' });
const strip = (page: Page) => page.locator('.strip');
const start = async (page: Page) => {
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await player(page).getByRole('button', { name: /02 Halfway/ }).click();
  await emit(page, halfway);
};

test('loading an album lists its songs, and clicking one plays it in this browser', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  const p = player(page);
  await expect(p.locator('.tracks button')).toHaveText([/^01 Opening\s*3:05$/, /^02 Halfway\s*3:05$/, /^03 Closing\s*3:05$/]);
  await expect(p.getByRole('link', { name: 'First Light', exact: true })).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  await expect(page.locator('.side').getByRole('img', { name: 'Spotify', exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Play', exact: true })).toBeHidden(); // nothing to play yet
  await p.getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays).toEqual([{ device: 'dev1', body: { context_uri: 'spotify:album:al1', offset: { uri: 'spotify:track:tr2' } } }]);
  expect(await sdk(page)).toContain('activate');
});

test('a playing song takes over the title, big, with the song list still below', async ({ page }) => {
  await page.setViewportSize({ width: 1911, height: 909 });
  await stubSpotify(page);
  await start(page);
  const p = player(page), title = p.locator('.now-title');
  await expect(title).toHaveText('Halfway');
  await expect(title.getByRole('link')).toHaveAttribute('href', 'https://open.spotify.com/track/tr2');
  await expect(p).toContainText('First Light');
  expect(await title.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(34);
  expect((await p.locator('.now img').boundingBox())!.width).toBeGreaterThan(280);
  expect((await p.getByRole('button', { name: 'Pause', exact: true }).boundingBox())!.height).toBeGreaterThanOrEqual(60);
  await expect(p.locator('.progress')).toHaveText(/^=====-----\s+1:3\d \/ 3:05$/);
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  await expect(p.locator('[aria-current="true"]')).toContainText('Halfway');
  await expect(p.locator('canvas')).toHaveCount(0); // no creature holding a record (John)
});

test('the next song updates the title without moving your focus', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  const first = player(page).getByRole('button', { name: /01 Opening/ });
  await first.focus();
  await emit(page, { ...halfway, track_window: { current_track: { uri: 'spotify:track:tr3', name: 'Closing' } } });
  await expect(player(page).locator('.now-title')).toHaveText('Closing');
  await expect(first).toBeFocused();
});

test('Pause sends a toggle, and a paused song offers Play', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  await player(page).getByRole('button', { name: 'Pause', exact: true }).click();
  expect(await sdk(page)).toContain('toggle');
  await emit(page, { ...halfway, paused: true });
  await expect(player(page).getByRole('button', { name: 'Play', exact: true })).toBeVisible();
});

test('while you browse, a strip keeps the playing song: pause it, or go back to its album', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  await expect(strip(page)).toBeHidden(); // the album view already shows it
  await page.keyboard.press('Escape');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  expect(await sdk(page)).not.toContain('toggle');
  await page.locator('.fan').nth(1).click();
  await expect(page.locator('.side h2')).toHaveText('Bo Static');
  await strip(page).getByRole('button', { name: 'Pause' }).click();
  expect(await sdk(page)).toContain('toggle');
  await load(page, 'Second Wind'); // its stubbed songs are the same three, so use the crate to check the way back
  await page.getByRole('button', { name: '< Records' }).click();
  await strip(page).getByRole('button', { name: 'Halfway' }).click();
  await expect(page.locator('.side h2')).toHaveText('Ada Loop');
  await expect(player(page).locator('.now-title')).toHaveText('Halfway');
  await expect(player(page)).toContainText('First Light');
});

test('a free account sees the Premium notice and cannot start songs', async ({ page }) => {
  await stubSpotify(page, { sdk: 'free' });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await expect(player(page)).toContainText('Playing here needs Spotify Premium.');
  await expect(player(page).locator('.tracks button').first()).toBeDisabled();
});

test('a paused song stills the room and a playing one starts it, at the room’s own beat', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await emit(page, { ...halfway, paused: true });
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeHidden();
  await emit(page, halfway);
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
});

test('a song Spotify refuses leaves you signed in and the player usable', async ({ page }) => {
  await stubSpotify(page, { fail: { '/me/player/play': { status: 403, body: { error: { status: 403, reason: 'UNKNOWN' } } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await player(page).getByRole('button', { name: /02 Halfway/ }).click();
  await expect(player(page)).toContainText("Spotify didn't answer. Try again later.");
  await expect(player(page).getByRole('button', { name: /01 Opening/ })).toBeEnabled();
  await expect(page).toHaveURL(/room=me/);
});
