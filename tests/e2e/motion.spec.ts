import { test, expect, type Page } from '@playwright/test';
import { stubNetwork } from './helpers';

// The title never animates, so a change in this strip can only come from the mouse.
const title = (page: Page) => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, 1120, 100).data.reduce((h, v, i) => (h + v * (i % 9973)) % 1e9, 0));

test('the mouse scatters the characters, and they settle when it leaves', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('a.cover')).toHaveCount(3);
  await expect.poll(() => title(page)).toBeGreaterThan(0);
  const still = await title(page);
  await page.locator('canvas').hover({ position: { x: 400, y: 50 } });
  expect(await title(page)).not.toBe(still);
  await page.mouse.move(0, 0);
  expect(await title(page)).toBe(still);
});
