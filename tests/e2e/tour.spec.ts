import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, type StubOptions } from './spotify';

const card = (page: Page) => page.locator('.driver-popover');
const caption = (page: Page) => page.getByRole('dialog', { name: 'Tour' });
const covers = (page: Page) => page.locator('.cover:visible');
/** Through the welcome and into the tour. */
async function walkIn(page: Page, { still = true, ...o }: StubOptions & { still?: boolean } = {}) {
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' });
  const stub = await stubSpotify(page, { welcome: true, ...o });
  await page.goto('/?room=me');
  const welcome = page.getByRole('region', { name: 'Welcome' });
  await welcome.getByRole('button', { name: 'Walk in' }).or(welcome.getByRole('button', { name: 'Skip' })).first().waitFor();
  for (let i = 0; i < 5 && !(await welcome.getByRole('button', { name: 'Walk in' }).isVisible()); i++) await welcome.getByRole('button', { name: 'Next' }).click();
  await welcome.getByRole('button', { name: 'Walk in' }).click();
  return stub;
}

test('the tour goes creature, record, songs, then the wall, and never starts a song', async ({ page }) => {
  const stub = await walkIn(page);
  await expect(card(page)).toContainText('These are your artists.');
  await expect(page.locator('.stage .cover').first()).toBeHidden(); // empty frames while the page is dimmed
  await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(card(page)).toContainText('see it. Click it to open its songs.');
  await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(card(page)).toContainText('Now pick a song.');
  await expect(page.locator('.now img')).toBeHidden();
  await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(caption(page)).toContainText('Your wall.');
  await expect(card(page)).toHaveCount(0);
  await expect(covers(page)).toHaveCount(3);
  await caption(page).getByRole('button', { name: 'Next' }).click();
  await expect(caption(page)).toContainText('The cover took you to its songs.');
  await expect(page.locator('.side .now img')).toBeVisible();
  await caption(page).getByRole('button', { name: 'Done' }).click();
  await expect(caption(page)).toHaveCount(0);
  await expect(page.locator('.side')).toBeVisible();
  expect(stub.plays).toEqual([]);
});

test('left alone, the guide drives it to the end', async ({ page }) => {
  test.setTimeout(60_000);
  const stub = await walkIn(page, { still: false });
  await expect(page.locator('.tour-cursor')).toBeVisible();
  await expect(caption(page)).toContainText('The cover took you to its songs.', { timeout: 45_000 });
  expect(stub.plays).toEqual([]);
});

test('Skip on a card ends it and hangs the covers', async ({ page }) => {
  await walkIn(page);
  await card(page).getByRole('button', { name: 'Skip' }).click();
  await expect(card(page)).toHaveCount(0);
  await expect(covers(page)).toHaveCount(3);
});

test('Escape ends the tour without closing the panel', async ({ page }) => {
  await walkIn(page);
  await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(card(page)).toContainText('Click it to open its songs.');
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('.side')).toBeVisible();
  await expect(page.locator('.side h2')).toBeFocused(); // not dropped to the top of the page
});

test('a real click of your own takes over', async ({ page }) => {
  await walkIn(page);
  await expect(card(page)).toBeVisible();
  await page.mouse.click(5, 500);
  await expect(card(page)).toHaveCount(0);
  await expect(covers(page)).toHaveCount(3);
});

for (const [name, path, json] of [
  ['an artist with no records', 'artists/*/albums**', { items: [], next: null }],
  ['songs that never arrive', 'albums/*/tracks**', { items: [], next: null }],
] as const) {
  test(`${name} ends the tour cleanly`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await walkIn(page);
    await page.route(`https://api.spotify.com/v1/${path}`, (r) => r.fulfill({ json })); // registered last, so it wins
    await card(page).getByRole('button', { name: 'Next' }).click();
    if (path.startsWith('albums')) await card(page).getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('body.touring')).toHaveCount(0, { timeout: 10_000 });
    await expect(card(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('on a phone the tour reaches the wall in the row under the room', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await walkIn(page);
  for (let i = 0; i < 3; i++) await card(page).getByRole('button', { name: 'Next' }).click();
  await expect(caption(page)).toContainText('Your wall.');
  await caption(page).getByRole('button', { name: 'Next' }).click();
  await expect(caption(page)).toContainText('The cover took you to its songs.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
