import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('Pause motion and Sign out sit in the room’s top-right corner', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Pause motion' })).toBeVisible();
  const col = (await page.locator('.room-col').boundingBox())!, room = (await page.locator('canvas.room').boundingBox())!;
  for (const name of ['Pause motion', 'Sign out']) {
    const b = (await page.getByRole('button', { name }).boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(col.x + col.width + 1);
    expect(b.x).toBeGreaterThan(col.x + col.width / 2);
    expect(b.y + b.height).toBeLessThanOrEqual(room.y + 1);
  }
});

test('after the slide the room fits its column, centred in it', async ({ page }) => {
  await page.setViewportSize({ width: 1750, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect.poll(async () => {
    const col = (await page.locator('.room-col').boundingBox())!, room = (await page.locator('canvas.room').boundingBox())!;
    return room.width <= col.width + 1 && Math.abs(room.x - col.x - (col.x + col.width - room.x - room.width)) < 2;
  }).toBe(true);
});

test('the name wallpaper fills the room column beside the room', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect.poll(() => page.locator('.scene').evaluate((e) => getComputedStyle(e).backgroundImage)).toMatch(/^url\("data:image\/png/);
  const scene = (await page.locator('.scene').boundingBox())!, col = (await page.locator('.room-col').boundingBox())!;
  expect(Math.abs(scene.width - col.width)).toBeLessThan(1);
});
