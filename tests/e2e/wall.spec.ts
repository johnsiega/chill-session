import { test, expect } from '@playwright/test';
import { stubSpotify } from './spotify';

for (const width of [1280, 390]) {
  test(`clicking a wall cover opens that album's songs, not Spotify, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubSpotify(page);
    await page.goto('/?room=me');
    await page.getByRole('button', { name: 'Songs on First Light' }).click();
    await expect(page).toHaveURL(/room=me/);
    await expect(page.locator('.side h2')).toHaveText('Ada Loop');
    await expect(page.locator('.now-title')).toHaveText('First Light');
    await expect(page.locator('.tracks button')).toHaveCount(3);
    await page.getByRole('button', { name: /02 Halfway/ }).click(); // and it plays from that album
    await page.getByRole('button', { name: '< Records' }).click();
    await expect(page.locator('.spine')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Songs on First Light' })).toBeFocused();
  });
}

test('a song picked from a wall album plays from that album', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Songs on First Light' }).click();
  await page.getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays).toEqual([{ device: 'dev1', body: { context_uri: 'spotify:album:al1', offset: { uri: 'spotify:track:tr2' } } }]);
});

test('a wall saved before covers knew their artists still opens its records', async ({ page }) => {
  await stubSpotify(page);
  const old = (id: string, name: string) => ({ id, name, imageUrl: `https://i.scdn.co/image/${id}`, spotifyUrl: `https://open.spotify.com/album/${id}`, artistNames: ['Ada Loop'] });
  await page.addInitScript((wall) => localStorage.setItem('chill-session.arrangement.me', JSON.stringify({ names: {}, room: [], wall })), [old('al1', 'First Light'), old('al2', 'Second Wind'), old('zz1', 'Not In Your Top')]);
  await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Songs on First Light' }).click();
  await expect(page.getByRole('button', { name: '< Records' })).toBeVisible();
  await page.getByRole('button', { name: 'Songs on Not In Your Top' }).click();
  await expect(page.locator('.side h2')).toHaveText('Ada Loop');
  await expect(page.getByRole('button', { name: '< Records' })).toBeHidden(); // no id for that artist, so no crate to go to
  await expect(page.locator('.tracks button')).toHaveCount(3);
});

test('[swap] on a frame hangs one of your top albums, and it stays after a reload', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  const swap = page.locator('.stage .tags button').first();
  await swap.click();
  const card = page.locator('dialog.card');
  await expect(card.getByRole('heading', { name: 'Frame 1 on the wall' })).toBeVisible();
  await expect(card.getByRole('button', { name: /^Hang / })).toHaveText(['Second Wind', 'First Light', 'Night Bus', 'Best Of']);
  await card.getByRole('button', { name: 'Hang Best Of' }).click();
  await expect(card).toBeHidden();
  await expect(swap).toBeFocused();
  const link = page.locator('.stage .tags a').first();
  await expect(link).toHaveAttribute('href', 'https://open.spotify.com/album/cp1');
  await page.reload();
  await expect(link).toHaveAttribute('href', 'https://open.spotify.com/album/cp1');
});

test('any album can go on the wall through search', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.stage .tags button').nth(2).click();
  const card = page.locator('dialog.card');
  await card.getByRole('searchbox', { name: 'Search Spotify for an album' }).fill('result');
  await card.getByRole('button', { name: 'Search' }).click();
  await card.getByRole('button', { name: 'Hang Search Result' }).click();
  await expect(page.locator('.stage .tags a').nth(2)).toHaveAttribute('href', 'https://open.spotify.com/album/sr1');
  await page.getByRole('button', { name: 'Songs on Search Result' }).click();
  await expect(page.getByRole('button', { name: '< Records' })).toBeVisible();
});

test('the demo wall opens an album too, with a way to Spotify while its songs are not saved', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await page.locator('.stage .cover').first().click();
  await expect(page.locator('.side h2')).toHaveText('Kendrick Lamar');
  await expect(page.getByRole('region', { name: 'Player' })).toContainText('No songs to show.');
  await expect(page.locator('.now-title a')).toHaveAttribute('href', /^https:\/\/open\.spotify\.com\/album\//);
});
