import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';

const welcome = (page: Page) => page.getByRole('region', { name: 'Welcome' });
const open = async (page: Page, still = true) => {
  if (still) await page.emulateMedia({ reducedMotion: 'reduce' }); // no silhouette, Next drives it
  await stubSpotify(page, { welcome: true });
  await page.goto('/?room=me');
};

test('your top 5 step out one at a time, then stand together, and it plays only once', async ({ page }) => {
  await open(page);
  await expect(welcome(page).getByRole('heading', { name: 'Top 5' })).toBeAttached();
  for (const a of ARTISTS) {
    await expect(welcome(page).locator('figcaption')).toHaveText([a.name]);
    await welcome(page).getByRole('button', { name: 'Next' }).click();
  }
  await expect(welcome(page).locator('figcaption')).toHaveText(ARTISTS.map((a) => a.name));
  await expect(welcome(page)).toContainText('Your top 5 artists from the last 6 months on Spotify.');
  await welcome(page).getByRole('button', { name: 'Walk in' }).click();
  await expect(welcome(page)).toHaveCount(0);
  await expect(page.locator('.driver-popover')).toContainText('These are your artists.');
  await page.reload();
  await expect(page.locator('.fan')).toHaveCount(5);
  await expect(welcome(page)).toHaveCount(0);
});

test('on its own it walks through every artist to Walk in', async ({ page }) => {
  await page.clock.install();
  await open(page, false);
  await expect(welcome(page).locator('figcaption')).toHaveText([ARTISTS[0].name]);
  for (let i = 0; i < 25; i++) await page.clock.runFor(600);
  await expect(welcome(page).getByRole('button', { name: 'Walk in' })).toBeVisible();
});

test('Skip goes straight to the room with no tour, and Show the welcome replays it', async ({ page }) => {
  await open(page);
  await welcome(page).getByRole('button', { name: 'Skip' }).click();
  await expect(welcome(page)).toHaveCount(0);
  await expect(page.locator('.fan')).toHaveCount(5);
  await expect(page.locator('.driver-popover')).toHaveCount(0);
  await expect(page.locator('.stage .cover')).toHaveCount(3);
  await expect(page.locator('.stage .cover').first()).toBeVisible();
  await page.locator('.fan').first().click(); // a replay with the panel open closes it
  await page.getByRole('button', { name: 'Show the welcome' }).click();
  await expect(welcome(page)).toBeVisible();
  await expect(page.locator('.side')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(welcome(page)).toHaveCount(0);
});

test('while it plays, the room and its covers are gone, so nothing sits on a cover', async ({ page }) => {
  await open(page);
  await expect(welcome(page)).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await expect(page.locator('.cover:visible')).toHaveCount(0);
});

test('a replay after rearranging the room still shows your Spotify top artists', async ({ page }) => {
  await open(page);
  await welcome(page).getByRole('button', { name: 'Skip' }).click();
  await page.locator('.fan').first().click();
  await page.locator('.side').getByRole('button', { name: 'Back to roster' }).click();
  await page.getByRole('button', { name: 'Show the welcome' }).click();
  await expect(welcome(page).locator('figcaption')).toHaveText([ARTISTS[0].name]);
});

test('with three artists the title counts down to TOP 3', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stubSpotify(page, { welcome: true });
  await page.route('https://api.spotify.com/v1/me/top/artists**', (r) => r.fulfill({ json: { items: ARTISTS.slice(0, 3), next: null } }));
  await page.goto('/?room=me');
  await expect(welcome(page).getByRole('heading', { name: 'Top 3' })).toBeAttached();
});

test('with no top artists there is no welcome', async ({ page }) => {
  await stubSpotify(page, { welcome: true });
  await page.route('https://api.spotify.com/v1/me/top/artists**', (r) => r.fulfill({ json: { items: [], next: null } }));
  await page.goto('/?room=me');
  await expect(page.getByText('Add a creature from the roster to start.')).toBeVisible();
  await expect(welcome(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show the welcome' })).toHaveCount(0);
});

test('the demo room never shows the welcome', async ({ page }) => {
  await stubSpotify(page, { signedIn: false, welcome: true });
  await page.goto('/?room=demo');
  await expect(page.locator('canvas.room')).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.locator('.welcome')).toHaveCount(0);
});

for (const [width, height] of [[1911, 909], [390, 844]] as const) {
  test(`the Spotify logo and the buttons are on screen through the welcome at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    for (let i = 0; i <= ARTISTS.length; i++) {
      await expect(welcome(page).getByRole('img', { name: 'Spotify', exact: true })).toBeInViewport({ ratio: 1 });
      await expect(welcome(page).getByRole('button', { name: 'Pause motion' }).or(welcome(page).getByRole('button', { name: 'Play motion' }))).toBeInViewport({ ratio: 1 });
      if (i < ARTISTS.length) await welcome(page).getByRole('button', { name: 'Next' }).click();
    }
  });
}
