import { test, expect } from '@playwright/test';
import { stubSpotify, ARTISTS, type StubOptions } from './spotify';

test('Connect Spotify asks for the six permissions and opens your live room', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/');
  const authorize = page.waitForRequest(/accounts\.spotify\.com\/authorize/);
  await page.getByRole('button', { name: 'Connect Spotify' }).click();
  expect(new URL((await authorize).url()).searchParams.get('scope')).toBe('user-top-read user-read-currently-playing streaming user-read-email user-read-private user-modify-playback-state');
  await expect(page).toHaveURL(/\?room=me$/);
  await expect(page.locator('.fan')).toHaveCount(ARTISTS.length);
  for (const a of ARTISTS) await expect(page.getByRole('button', { name: a.name, exact: true })).toBeVisible();
  await expect(page.locator('.stage .cover')).toHaveCount(3);
  await expect(page.locator('#now')).toHaveText('Now playing: Hit One');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('chill-session.tokens')!).access)).toBe('acc2');
});

test('the room says when nothing is playing', async ({ page }) => {
  await stubSpotify(page, { nowPlaying: null });
  await page.goto('/?room=me');
  await expect(page.locator('#now')).toHaveText('Nothing playing');
});

test('Sign out returns to the landing page, signed out', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Connect Spotify' })).toBeVisible();
  await page.goto('/?room=me');
  await expect(page.getByRole('button', { name: 'Connect Spotify' })).toBeVisible();
});

const cases: [string, StubOptions, string][] = [
  ['an account not on the app’s list', { fail: { '/me': { status: 403 } } }, 'This room is invite-only. Ask John to add your Spotify account.'],
  ['an expired sign-in', { expired: true, refresh: 'invalid_grant' }, 'Sign in again.'],
  ['a used-up quota', { fail: { '/me': { status: 429, body: { reason: 'QUOTA_EXCEEDED' } } } }, "Spotify's limit for this app is used up. Try again later."],
];
for (const [name, options, text] of cases) {
  test(`${name} lands on the landing page with the right message`, async ({ page }) => {
    await stubSpotify(page, options);
    await page.goto('/?room=me');
    await expect(page.getByRole('alert')).toHaveText(text);
  });
}
