import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';

const roomAndSide = async (page: Page) => ({ room: (await page.locator('canvas.room').boundingBox())!, side: (await page.locator('.side').boundingBox())! });

test('clicking a fan slides the room left and fills the album box: albums, then singles, from every page', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const before = (await page.locator('canvas.room').boundingBox())!;
  await page.locator('.fan').first().click();
  const box = page.getByRole('region', { name: 'Albums and singles' });
  await expect(box.getByRole('heading', { level: 2 })).toHaveText(ARTISTS[0].name);
  await expect(box.getByRole('heading', { level: 3 })).toHaveText(['Albums', 'Singles and EPs']);
  await expect(box.locator('.releases a')).toHaveText(['Second Wind', 'First Light', 'Night Bus']);
  await expect(box.getByRole('button', { name: 'Load Second Wind into the player' })).toBeVisible();
  await expect.poll(async () => { const { room, side } = await roomAndSide(page); return room.x + room.width <= side.x + 1 && room.width < before.width; }).toBe(true);
  await expect(box.locator('.frame.top')).toHaveText(/^\+[=#]+\+$/);
});

test('Escape slides the room back, centred, and returns focus to the artist', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const artist = page.getByRole('list', { name: 'Room inventory' }).getByRole('button', { name: ARTISTS[1].name });
  await artist.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.albums h2')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.side')).toBeHidden();
  await expect(artist).toBeFocused();
  await expect.poll(async () => {
    const room = (await page.locator('canvas.room').boundingBox())!, space = await page.evaluate(() => document.documentElement.clientWidth);
    return Math.abs(room.x - (space - room.x - room.width));
  }).toBeLessThan(1);
});

test('the Close button closes the panel too', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: '[x] Close' }).click();
  await expect(page.locator('.side')).toBeHidden();
});

test('on a phone the album box stacks under the room without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.releases a')).toHaveCount(3);
  const { room, side } = await roomAndSide(page);
  expect(side.y).toBeGreaterThanOrEqual(room.y + room.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

for (const [width, radius] of [[1280, 8], [390, 4]] as const) {
  test(`album box covers are unaltered with ${radius}px corners at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page);
    await page.goto('/?room=me');
    await page.locator('.fan').first().click();
    const img = page.locator('.release img').first();
    await img.scrollIntoViewIfNeeded();
    expect(await img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }; }))
      .toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
  });
}

test('a used-up quota shows its message in the album box, and the room stays', async ({ page }) => {
  await stubSpotify(page, { fail: { '/artists/ar1/albums': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums [role="alert"]')).toHaveText("Spotify's limit for this app is used up. Try again later.");
  await expect(page.locator('a.cover')).toHaveCount(3);
});

test('the demo room opens the album box too (empty until Task 8 saves its data)', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums')).toContainText('No albums or singles to show.');
});
