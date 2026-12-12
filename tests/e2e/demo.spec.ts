// tests/e2e/demo.spec.ts
import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };
import { stubNetwork } from './helpers';

test('the demo room opens from the landing page with 3 linked covers and no Spotify API calls', async ({ page }) => {
  const apiCalls: string[] = [];
  page.on('request', (r) => { if (/api\.spotify\.com|accounts\.spotify\.com/.test(r.url())) apiCalls.push(r.url()); });
  await stubNetwork(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Connect Spotify/ })).toBeEnabled();
  await page.getByRole('link', { name: "Peek at John's room" }).click();
  await expect(page).toHaveURL(/\?room=demo$/);
  await expect(page.locator('canvas.room')).toBeVisible();
  const links = page.locator('.stage .tags a');
  await expect(links).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(links.nth(i)).toHaveAttribute('href', snapshot.albums[i].spotifyUrl);
  await expect(page.getByText(/Liberated Pixel Cup/)).toBeVisible();
  expect(apiCalls).toEqual([]);
});

test('the demo room has five fans, one per artist', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('.fan')).toHaveCount(5);
});
