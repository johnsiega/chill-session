import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';
import { stubSpotify, load } from './spotify';

test('landing page loads with its title and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveTitle('Chill Session');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chill Session');
  expect(errors).toEqual([]);
});

test('the demo room logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('.stage .cover')).toHaveCount(3);
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

test('the live room logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await expect(page.locator('.tracks button')).toHaveCount(3);
  await page.getByRole('button', { name: /02 Halfway/ }).click();
  await page.evaluate(() => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', { paused: false, position: 1000, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } }));
  await expect(page.locator('.now-title')).toHaveText('Halfway');
  expect(errors).toEqual([]);
});


test('the showcase card and search log no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Horseman', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search Spotify for an artist' }).fill('gil');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('button', { name: 'Gil Scott' })).toBeVisible();
  expect(errors).toEqual([]);
});
