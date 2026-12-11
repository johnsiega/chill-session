import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('clicking a wall frame in the room swaps it for one of your top albums', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.frame-hit span').first().click();
  const card = page.locator('dialog.card');
  await expect(card.getByRole('heading', { name: 'Frame 1 on the wall' })).toBeVisible();
  await expect(card.getByRole('button', { name: /^Hang / })).toHaveText(['Second Wind', 'First Light', 'Night Bus', 'Best Of']);
  await card.getByRole('button', { name: 'Hang Best Of' }).click();
  await expect(card).toBeHidden();
  await expect(page.locator('a.cover').first()).toHaveAttribute('href', 'https://open.spotify.com/album/cp1');
  await expect(page.locator('.wall-row')).toContainText('Best Of');
  await page.reload();
  await expect(page.locator('a.cover').first()).toHaveAttribute('href', 'https://open.spotify.com/album/cp1');
});

test('any album can go on the wall through search, from the showcase', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.wall-row').getByRole('button', { name: /^Swap / }).nth(2).click();
  const card = page.locator('dialog.card');
  await card.getByRole('searchbox', { name: 'Search Spotify for an album' }).fill('result');
  await card.getByRole('button', { name: 'Search' }).click();
  await card.getByRole('button', { name: 'Hang Search Result' }).click();
  await expect(page.locator('a.cover').nth(2)).toHaveAttribute('href', 'https://open.spotify.com/album/sr1');
});
