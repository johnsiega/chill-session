import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';

const roomAndSide = async (page: Page) => ({ room: (await page.locator('canvas.room').boundingBox())!, side: (await page.locator('.side').boundingBox())! });
const crate = (page: Page) => page.getByRole('region', { name: 'Albums and singles' });

test('clicking a fan slides the room left and fills the crate: newest album in front, the rest as spines', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const before = (await page.locator('canvas.room').boundingBox())!;
  await page.locator('.fan').first().click();
  const box = crate(page);
  await expect(box.getByRole('heading', { level: 2 })).toHaveText(ARTISTS[0].name);
  await expect(box.locator('.front .name')).toHaveText('Second Wind');
  await expect(box.locator('.front .year')).toHaveText('2022');
  await expect(box.locator('.spine .n')).toHaveText(['First Light', 'Night Bus']);
  await expect(box.getByRole('group', { name: 'Jump to' }).getByRole('button')).toHaveText(['Albums', 'Singles and EPs']);
  await expect(box.getByRole('button', { name: 'Load into player: Second Wind' })).toBeVisible();
  await expect.poll(async () => { const { room, side } = await roomAndSide(page); return room.x + room.width <= side.x + 1 && room.width < before.width; }).toBe(true);
  await expect(box.locator('.frame.top')).toHaveText(/^\+[=#]+\+$/);
});

test('a spine lifts on hover with the record peeking out, and a click brings it to the front', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  const box = crate(page), spine = box.getByRole('button', { name: 'Bring First Light to the front' });
  await spine.hover();
  await expect(spine).toHaveClass(/lifted/);
  await expect(box.locator('canvas.peek')).toBeVisible();
  await spine.click();
  await expect(box.locator('.front .name')).toHaveText('First Light');
  await expect(box.locator('.spine .n')).toHaveText(['Second Wind', 'Night Bus']);
});

test('arrow keys flip the crate and the tabs jump to a group', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  const box = crate(page), front = box.locator('.front .name');
  await box.locator('.load').focus();
  await page.keyboard.press('ArrowDown');
  await expect(front).toHaveText('First Light');
  await page.keyboard.press('ArrowDown');
  await expect(front).toHaveText('Night Bus');
  await page.keyboard.press('ArrowUp');
  await expect(front).toHaveText('First Light');
  await box.getByRole('button', { name: 'Singles and EPs' }).click();
  await expect(front).toHaveText('Night Bus');
  await expect(box.getByRole('button', { name: 'Singles and EPs' })).toHaveAttribute('aria-pressed', 'true');
  await box.getByRole('button', { name: 'Albums' }).click();
  await expect(front).toHaveText('Second Wind');
});

test('Escape slides the room back, centred, and returns focus to the artist', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  const artist = page.locator(`[data-artist="${ARTISTS[1].id}"]`);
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

test('on a phone the crate stacks under the room, and a tap brings a record to the front', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.spine')).toHaveCount(2);
  const { room, side } = await roomAndSide(page);
  expect(side.y).toBeGreaterThanOrEqual(room.y + room.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'Bring Night Bus to the front' }).click();
  await expect(page.locator('.front .name')).toHaveText('Night Bus');
});

for (const [width, radius] of [[1280, 8], [390, 4]] as const) {
  test(`the front cover is unaltered with ${radius}px corners at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page);
    await page.goto('/?room=me');
    await page.locator('.fan').first().click();
    const img = page.locator('.front-cover img');
    await img.scrollIntoViewIfNeeded();
    await expect(page.locator('.front-cover')).toHaveAttribute('href', 'https://open.spotify.com/album/al2');
    expect(await img.evaluate((e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: parseFloat(s.borderTopLeftRadius), square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e }; }))
      .toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
  });
}

test('a used-up quota shows its message in the crate, and the room stays', async ({ page }) => {
  await stubSpotify(page, { fail: { '/artists/ar1/albums': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums [role="alert"]')).toHaveText("Spotify's limit for this app is used up. Try again later.");
  await expect(page.locator('a.cover')).toHaveCount(3);
});

test('the demo room opens the crate too (empty until /save-demo fills it)', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.fan').first().click();
  await expect(page.locator('.albums')).toContainText('No albums or singles to show.');
});
