import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };

const roster = (page: Page) => page.getByRole('list', { name: 'Roster' });
const card = (page: Page) => page.locator('dialog.card');
const fans = (page: Page) => page.locator('.fan');
const fan = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('your top 5 start in the room as the first five creatures; the other 8 wait in the roster', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(fans(page)).toHaveCount(5);
  for (const a of ARTISTS) await expect(fan(page, a.name)).toBeVisible();
  await expect(roster(page).locator('button.creature')).toHaveCount(8);
  await expect(page.getByRole('heading', { name: 'Your room' })).toHaveCount(1); // the page's own title, no list repeating the room
  await expect(page.locator('.showcase')).toContainText('little weirdos by pebonius');
});

test('naming a roster creature after an artist moves the name, and it can then join the room', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await fans(page).first().click(); // the panel is open, so Escape in the card must leave it
  await roster(page).getByRole('button', { name: 'Horseman', exact: true }).click();
  await expect(card(page).getByRole('heading', { name: 'Horseman' })).toBeVisible();
  await expect(card(page).getByRole('button', { name: 'Add to room' })).toBeDisabled();
  await card(page).getByRole('button', { name: 'Cy Tape', exact: true }).click();
  await expect(card(page)).toContainText('Named after Cy Tape.');
  await expect(fans(page)).toHaveCount(4); // the frog lost the name, so it left the room
  await card(page).getByRole('button', { name: 'Add to room' }).click();
  await expect(fans(page)).toHaveCount(5);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(fan(page, 'Cy Tape')).toBeFocused();
  await expect(page.locator('.side')).toBeVisible(); // Escape in a card doesn't touch the panel
});

test('Rename in the crate’s header renames the creature and shows the new artist', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await fan(page, 'Ada Loop').click();
  await page.locator('.side').getByRole('button', { name: 'Rename' }).click();
  await expect(card(page).getByRole('heading', { name: 'Ghost' })).toBeVisible();
  await card(page).getByRole('searchbox').fill('gil');
  await card(page).getByRole('button', { name: 'Search' }).click();
  await card(page).getByRole('button', { name: 'Gil Scott', exact: true }).click();
  await expect(page.locator('.side h2')).toHaveText('Gil Scott');
  await page.keyboard.press('Escape');
  await expect(page.locator('.side').getByRole('button', { name: 'Rename' })).toBeFocused();
  await expect(fan(page, 'Gil Scott')).toBeVisible();
});

test('Back to roster in the crate’s header sends the creature out and closes the crate', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await fan(page, 'Bo Static').click();
  await page.locator('.side').getByRole('button', { name: 'Back to roster' }).click();
  await expect(page.locator('.side')).toBeHidden();
  await expect(fans(page)).toHaveCount(4);
  await expect(roster(page).locator('[data-creature="cat"]')).toHaveAccessibleName('Cat, named after Bo Static');
  await expect(roster(page).locator('[data-creature="cat"]')).toBeFocused();
  await page.reload();
  await expect(fans(page)).toHaveCount(4); // saved
});

test('search finds any artist on Spotify only when you press Search, and a full room says so', async ({ page }) => {
  const spotify = await stubSpotify(page);
  await page.goto('/?room=me');
  await roster(page).getByRole('button', { name: 'Spook', exact: true }).click();
  const box = card(page).getByRole('searchbox', { name: 'Search Spotify for an artist' });
  await box.fill('gil');
  expect(spotify.searches).toEqual([]);
  await card(page).getByRole('button', { name: 'Search' }).click();
  await card(page).getByRole('button', { name: 'Gil Scott', exact: true }).click();
  expect(spotify.searches[0]).toContain('type=artist');
  expect(spotify.searches[0]).toContain('limit=10');
  await card(page).getByRole('button', { name: 'Add to room' }).click();
  await expect(card(page)).toContainText('The room is full. Move a creature to the roster first.');
});

test('Remove name on a creature in the room sends it out, unnamed', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await fan(page, 'Bo Static').click();
  await page.locator('.side').getByRole('button', { name: 'Rename' }).click();
  await card(page).getByRole('button', { name: 'Remove name' }).click();
  await expect(card(page)).toContainText('No name yet.');
  await expect(fans(page)).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(page.locator('.side').getByRole('button', { name: 'Rename' })).toBeHidden(); // no creature carries this artist now
});

test('an empty room asks for a creature', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  for (const a of ARTISTS) {
    await fan(page, a.name).click();
    await page.locator('.side').getByRole('button', { name: 'Back to roster' }).click();
  }
  await expect(page.getByText('Add a creature from the roster to start.')).toBeVisible();
});

test('the demo room can be rearranged, but its search asks you to sign in', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  for (const a of snapshot.artists) await expect(fan(page, a.name)).toBeVisible();
  await roster(page).getByRole('button', { name: 'Walter', exact: true }).click();
  await expect(card(page).getByRole('searchbox', { name: 'Sign in to search Spotify' })).toBeDisabled();
});

const dragTo = async (page: Page, from: import('@playwright/test').Locator, to: import('@playwright/test').Locator) => {
  const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
  await page.mouse.up();
};

test('dragging a creature out to the roster and back into the room picture', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2200 }); // the whole column on screen
  await stubSpotify(page);
  await page.goto('/?room=me');
  await dragTo(page, fan(page, 'Cy Tape'), roster(page));
  await expect(fans(page)).toHaveCount(4);
  await expect(page.locator('.side')).toBeHidden(); // a drag is not a click
  await dragTo(page, roster(page).locator('[data-creature="frog"]'), page.locator('canvas.room'));
  await expect(fans(page)).toHaveCount(5);
  await expect(card(page)).toBeHidden();
  await dragTo(page, fan(page, 'Ada Loop'), fan(page, 'Bo Static')); // onto another creature: they trade places
  await expect(fans(page).first()).toHaveAccessibleName('Bo Static');
});

test('a full room says so when you drop another creature in', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 2200 });
  await stubSpotify(page);
  await page.addInitScript(() => localStorage.setItem('chill-session.arrangement.me', JSON.stringify({ names: Object.fromEntries(['ghost', 'cat', 'frog', 'raptor', 'gelatine', 'skull'].map((c, i) => [c, { id: `x${i}`, name: `Artist ${i}`, spotifyUrl: 'https://open.spotify.com/artist/x' }])), room: ['ghost', 'cat', 'frog', 'raptor', 'gelatine'], wall: [] })));
  await page.goto('/?room=me');
  await expect(fans(page)).toHaveCount(5);
  const a = (await roster(page).locator('[data-creature="skull"]').boundingBox())!, b = (await page.locator('canvas.room').boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 20);
  await page.mouse.down();
  await page.mouse.move(a.x + 50, a.y + 50, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + 40, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator('.showcase .status')).toHaveText('The room is full. Move a creature to the roster first.');
});
