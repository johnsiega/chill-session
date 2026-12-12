import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

for (const width of [1600, 800, 390]) {
  test(`the room is centred with no sideways scrolling at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubNetwork(page);
    await page.goto('/?room=demo');
    await expect(page.locator('.cover:visible')).toHaveCount(3);
    await expect.poll(async () => {
      const room = (await page.locator('canvas.room').boundingBox())!;
      const space = await page.evaluate(() => document.documentElement.clientWidth);
      return Math.abs(room.x - (space - room.x - room.width));
    }).toBeLessThan(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const cover = (await page.locator('.cover:visible img').first().boundingBox())!;
    expect(Math.abs(cover.width - cover.height)).toBeLessThan(0.5);
  });
}
