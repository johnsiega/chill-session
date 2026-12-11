import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

test('the welcome plays once: sunbeam, your top 5, then three cards', async ({ page }) => {
  await stubSpotify(page, { welcome: true });
  await page.goto('/?room=me');
  await expect(page.locator('.welcome .beam')).toBeVisible();
  await expect(page.locator('.welcome-line')).toHaveText('Your top 5 artists from the last 6 months on Spotify.', { timeout: 10_000 });
  const tour = page.getByRole('dialog', { name: 'Welcome' });
  await expect(tour).toContainText("They're in your room now.");
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Rename or swap creatures in the roster below.');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Click the wall to hang any album.');
  await tour.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.welcome, .welcome-panel')).toHaveCount(0);
  await expect(page.locator('.fan')).toHaveCount(5);
  await page.reload();
  await expect(page.locator('canvas.room')).toBeVisible();
  await expect(page.locator('.welcome')).toHaveCount(0);
});

test('Skip ends the welcome at once, and Show the welcome replays it', async ({ page }) => {
  await stubSpotify(page, { welcome: true });
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('.welcome, .welcome-panel')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Skip' })).toHaveCount(0);
  await expect(page.locator('.fan')).toHaveCount(5);
  await page.getByRole('button', { name: 'Show the welcome' }).click();
  await expect(page.locator('.welcome .beam')).toBeVisible();
});

test('the demo room never shows the welcome', async ({ page }) => {
  await stubSpotify(page, { signedIn: false, welcome: true });
  await page.goto('/?room=demo');
  await expect(page.locator('canvas.room')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator('.welcome')).toHaveCount(0);
});

test('replaying after rearranging the room doesn’t claim they are your top artists', async ({ page }) => {
  await stubSpotify(page, { welcome: true });
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.locator('.showcase [data-creature="ghost"]').click();
  await page.getByRole('button', { name: 'Back to roster' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Show the welcome' }).click();
  await expect(page.locator('.welcome-line')).toHaveText('4 creatures are in your room.', { timeout: 10_000 });
});

for (const width of [1280, 390]) {
  test(`nothing is drawn over the wall covers during the welcome at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page, { welcome: true });
    await page.goto('/?room=me');
    // the centre and all four corners of every cover must hit the cover image itself
    const clear = () => page.locator('a.cover img').evaluateAll((imgs) => imgs.map((img) => {
      img.scrollIntoView({ block: 'center' });
      const r = img.getBoundingClientRect(), d = Math.min(6, r.width / 5);
      return [[r.x + r.width / 2, r.y + r.height / 2], [r.x + d, r.y + d], [r.right - d, r.y + d], [r.x + d, r.bottom - d], [r.right - d, r.bottom - d]].every(([x, y]) => document.elementFromPoint(x, y) === img);
    }));
    await expect(page.locator('.welcome .beam')).toBeVisible();
    expect(await clear()).toEqual([true, true, true]);
    await expect(page.getByRole('dialog', { name: 'Welcome' })).toBeVisible({ timeout: 10_000 });
    expect(await clear()).toEqual([true, true, true]);
  });
}
