import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, load } from './spotify';

const sdk = (page: Page) => page.evaluate(() => (window as unknown as { __sdk: { calls: string[] } }).__sdk.calls);
const emit = (page: Page, state: unknown) => page.evaluate((s) => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', s), state);
const halfway = { paused: false, position: 92_500, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } };
const player = (page: Page) => page.getByRole('region', { name: 'Player' });
const holder = (page: Page) => page.locator('.player canvas.holder').evaluate((c: HTMLCanvasElement) => c.toDataURL());
const start = async (page: Page) => {
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await player(page).getByRole('button', { name: /02 Halfway/ }).click();
  await emit(page, halfway);
};

test('before an album the artist’s creature holds a still record over a hint', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(player(page)).toContainText('Pick an album from the crate');
  await expect(player(page).locator('canvas.holder')).toBeVisible();
});

test('loading an album lists its songs, and clicking one plays it in this browser', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  const p = player(page);
  await expect(p.locator('.tracks button')).toHaveText([/^01 Opening\s*3:05$/, /^02 Halfway\s*3:05$/, /^03 Closing\s*3:05$/]);
  await expect(p.getByRole('link', { name: 'First Light', exact: true })).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  await expect(p.getByRole('img', { name: 'Spotify', exact: true })).toBeVisible();
  await expect(p.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
  await p.getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays).toEqual([{ device: 'dev1', body: { context_uri: 'spotify:album:al1', offset: { uri: 'spotify:track:tr2' } } }]);
  expect(await sdk(page)).toContain('activate');
});

test('a playing song grows the player into the now-playing view, and Songs goes back to the list', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await start(page);
  const p = player(page);
  await expect(p.locator('.now-title')).toHaveText('Halfway');
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await expect(p.locator('.progress')).toHaveText(/^=====-----\s+1:3\d \/ 3:05$/);
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  await expect.poll(async () => (await p.boundingBox())!.height / (await page.locator('.albums').boundingBox())!.height).toBeGreaterThan(1.6);
  await p.getByRole('button', { name: 'Songs' }).click();
  await expect(p.locator('[aria-current="true"]')).toContainText('Halfway');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
});

test('the now-playing cover is whole, linked and has 8px corners at 1280px', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await stubSpotify(page);
  await start(page);
  const img = player(page).locator('.now .cover-link img');
  await expect(player(page).locator('.now .cover-link')).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  expect(await img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5 }; }))
    .toEqual({ transform: 'none', filter: 'none', radius: 8, square: true });
});

test('the record turns while playing and stops when paused; Pause sends a toggle', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  const a = await holder(page);
  await expect.poll(() => holder(page)).not.toBe(a);
  await emit(page, { ...halfway, paused: true });
  await page.waitForTimeout(150);
  const b = await holder(page);
  await page.waitForTimeout(400);
  expect(await holder(page)).toBe(b);
  await emit(page, halfway);
  await player(page).getByRole('button', { name: 'Pause', exact: true }).click();
  expect(await sdk(page)).toContain('toggle');
});

test('closing the panel keeps the music going, and reopening shows the same song', async ({ page }) => {
  await stubSpotify(page);
  await start(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  expect(await sdk(page)).not.toContain('toggle');
  await page.locator('.fan').nth(1).click();
  await expect(player(page).locator('.now-title')).toHaveText('Halfway');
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
