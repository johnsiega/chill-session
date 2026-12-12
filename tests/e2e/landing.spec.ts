import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';
import { stubSpotify } from './spotify';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };

for (const [width, height] of [[1911, 909], [390, 844]] as const) {
  test(`the landing page says what it is, beside John's room, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await stubNetwork(page);
    await page.goto('/');
    await expect(page.getByText('A room made of your Spotify taste.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Connect Spotify' })).toBeInViewport();
    await expect(page.getByRole('link', { name: "Peek at John's room" })).toBeInViewport();
    await expect(page.getByRole('img', { name: 'Spotify', exact: true })).toBeVisible();
    const room = page.getByRole('img', { name: /^John's room/ });
    await expect(room).toBeVisible();
    // something is drawn in it, not just an empty canvas
    await expect.poll(() => room.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 200))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

test('someone already signed in gets Open your room', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'Open your room' }).click();
  await expect(page).toHaveURL(/\?room=me$/);
});

test('the name wallpaper covers the whole page, on the landing page and in a room', async ({ page }) => {
  await page.setViewportSize({ width: 1911, height: 909 });
  await stubNetwork(page);
  for (const url of ['/', '/?room=demo']) {
    await page.goto(url);
    const wall = page.locator('#wall');
    await expect(wall).toContainText(snapshot.artists[0].name);
    expect(await wall.evaluate((w) => { const r = w.getBoundingClientRect(); return [r.left, r.top, r.right >= document.documentElement.clientWidth, r.bottom >= innerHeight, w.scrollWidth >= r.width, w.scrollHeight >= r.height]; })).toEqual([0, 0, true, true, true, true]);
  }
});
