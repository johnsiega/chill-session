import { test, expect, type Page } from '@playwright/test';
import { stubSpotify } from './spotify';

const sdk = (page: Page) => page.evaluate(() => (window as unknown as { __sdk: { calls: string[] } }).__sdk.calls);
const emit = (page: Page, state: unknown) => page.evaluate((s) => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', s), state);
const halfway = { paused: false, position: 92_500, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } };

test('the player waits for an album, lists its songs, and plays the clicked song in this browser', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  const player = page.getByRole('region', { name: 'Player' });
  await expect(player).toContainText('Pick an album');
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await expect(player.locator('.tracks button')).toHaveText([/^01 Opening\s*3:05$/, /^02 Halfway\s*3:05$/, /^03 Closing\s*3:05$/]);
  await expect(player.getByRole('link', { name: 'First Light', exact: true })).toHaveAttribute('href', 'https://open.spotify.com/album/al1');
  await expect(player.getByRole('img', { name: 'Spotify', exact: true })).toBeVisible();
  await expect(player.getByRole('button', { name: 'Play', exact: true })).toBeDisabled();
  await player.getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays).toEqual([{ device: 'dev1', body: { context_uri: 'spotify:album:al1', offset: { uri: 'spotify:track:tr2' } } }]);
  expect(await sdk(page)).toContain('activate');
  await emit(page, halfway);
  await expect(player.getByRole('button', { name: 'Pause', exact: true })).toBeEnabled();
  await expect(player.locator('[aria-current="true"]')).toContainText('Halfway');
  await expect(player.locator('.progress')).toHaveText(/^=====-----\s+1:3\d \/ 3:05$/);
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  await player.getByRole('button', { name: 'Pause', exact: true }).click();
  expect(await sdk(page)).toContain('toggle');
});

test('closing the panel keeps the music going, and reopening shows the same release', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: /02 Halfway/ }).click();
  await emit(page, halfway);
  await page.keyboard.press('Escape');
  await expect(page.locator('#now')).toHaveText('Now playing: Halfway');
  expect(await sdk(page)).not.toContain('toggle');
  await page.locator('.fan').nth(1).click();
  await expect(page.getByRole('region', { name: 'Player' }).locator('[aria-current="true"]')).toContainText('Halfway');
});

test('a free account sees the Premium notice and cannot start songs', async ({ page }) => {
  await stubSpotify(page, { sdk: 'free' });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  const player = page.getByRole('region', { name: 'Player' });
  await expect(player).toContainText('Playing here needs Spotify Premium.');
  await expect(player.locator('.tracks button').first()).toBeDisabled();
});

test('a paused song stills the room and a playing one starts it, at the room’s own beat', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await emit(page, { ...halfway, paused: true });
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeHidden(); // paused song → still room, by the existing rule
  await emit(page, halfway);
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
});

test('a song Spotify refuses leaves you signed in and the player usable', async ({ page }) => {
  await stubSpotify(page, { fail: { '/me/player/play': { status: 403, body: { error: { status: 403, reason: 'UNKNOWN' } } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  const player = page.getByRole('region', { name: 'Player' });
  await player.getByRole('button', { name: /02 Halfway/ }).click();
  await expect(player).toContainText("Spotify didn't answer. Try again later.");
  await expect(player.getByRole('button', { name: /01 Opening/ })).toBeEnabled();
  await expect(page).toHaveURL(/room=me/);
});

