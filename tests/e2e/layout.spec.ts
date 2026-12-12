import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('Pause motion and Sign out sit in the page’s top-right corner, clear of the title and the panel', async ({ page }) => {
  await stubSpotify(page);
  const corner = async () => {
    const out = (await page.getByRole('button', { name: 'Sign out' }).boundingBox())!, motion = (await page.getByRole('button', { name: 'Pause motion' }).boundingBox())!;
    expect(await page.evaluate(() => document.documentElement.clientWidth) - out.x - out.width).toBeLessThanOrEqual(12);
    expect(out.y).toBeLessThanOrEqual(12);
    return { left: motion.x, bottom: motion.y + motion.height };
  };
  for (const width of [1911, 1280, 1000, 390]) {
    await page.setViewportSize({ width, height: 909 });
    await page.goto('/?room=me');
    await expect(page.locator('.fan')).toHaveCount(5);
    const { left, bottom } = await corner(), room = (await page.locator('canvas.room').boundingBox())!;
    const titleRight = room.x + room.width * (0.5 + 0.35); // the title is 97 of the canvas's 140 columns
    expect(titleRight <= left || room.y >= bottom, `title clear at ${width}`).toBe(true);
  }
  await page.setViewportSize({ width: 1911, height: 909 });
  await page.locator('.fan').first().click();
  expect((await page.getByRole('button', { name: '[x] Close' }).boundingBox())!.y).toBeGreaterThanOrEqual((await corner()).bottom);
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
