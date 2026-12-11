import { test, expect, type Page } from '@playwright/test';
import { stubSpotify, ARTISTS } from './spotify';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };

const room = (page: Page) => page.getByRole('list', { name: 'Your room' });
const roster = (page: Page) => page.getByRole('list', { name: 'Roster' });
const card = (page: Page) => page.locator('dialog.card');
const count = (page: Page) => page.locator('.showcase .count');

test('your top 5 start in the room as the first five creatures; the other 8 wait in the roster', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await expect(room(page).locator('button.artist')).toHaveText(ARTISTS.map((a) => a.name));
  await expect(room(page).locator('button.creature').first()).toHaveAccessibleName('Ghost, named after Ada Loop');
  await expect(roster(page).locator('button.creature')).toHaveCount(8);
  await expect(count(page)).toHaveText('5 of 5');
  await expect(page.locator('.fan')).toHaveCount(5);
  await expect(page.locator('.showcase')).toContainText('little weirdos by pebonius');
});

test('naming a roster creature after an artist moves the name, and it can then join the room', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click(); // the panel is open, so Escape in the card must leave it
  const horseman = roster(page).getByRole('button', { name: 'Horseman', exact: true });
  await horseman.click();
  await expect(card(page).getByRole('heading', { name: 'Horseman' })).toBeVisible();
  await expect(card(page).getByRole('button', { name: 'Add to room' })).toBeDisabled();
  await card(page).getByRole('button', { name: 'Cy Tape', exact: true }).click();
  await expect(card(page)).toContainText('Named after Cy Tape.');
  await expect(count(page)).toHaveText('4 of 5'); // the frog lost the name, so it left the room
  await card(page).getByRole('button', { name: 'Add to room' }).click();
  await expect(count(page)).toHaveText('5 of 5');
  await expect(room(page).getByRole('button', { name: 'Cy Tape', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(page.locator('.showcase [data-creature="horseman"]')).toBeFocused();
  await expect(page.locator('.side')).toBeVisible(); // Escape in a card doesn't touch the panel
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

test('Back to roster and Remove name', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await room(page).locator('[data-creature="cat"]').click();
  await card(page).getByRole('button', { name: 'Back to roster' }).click();
  await expect(count(page)).toHaveText('4 of 5');
  await expect(page.locator('.fan')).toHaveCount(4);
  await card(page).getByRole('button', { name: 'Remove name' }).click();
  await expect(card(page)).toContainText('No name yet.');
});

test('only artists in the room open the crate', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await room(page).locator('[data-creature="ghost"]').click();
  await card(page).getByRole('button', { name: 'Back to roster' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: ARTISTS[0].name, exact: true })).toHaveCount(0);
  await room(page).getByRole('button', { name: ARTISTS[1].name, exact: true }).click();
  await expect(page.locator('.albums h2')).toHaveText(ARTISTS[1].name);
});

test('the arrangement survives a reload', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  await room(page).locator('[data-creature="cat"]').click();
  await card(page).getByRole('button', { name: 'Back to roster' }).click();
  await page.reload();
  await expect(count(page)).toHaveText('4 of 5');
  await expect(roster(page).locator('[data-creature="cat"]')).toHaveAccessibleName('Cat, named after Bo Static');
});

test('an empty room asks for a creature', async ({ page }) => {
  await stubSpotify(page);
  await page.goto('/?room=me');
  for (const c of ['ghost', 'cat', 'frog', 'raptor', 'gelatine']) {
    await page.locator(`.showcase [data-creature="${c}"]`).click();
    await card(page).getByRole('button', { name: 'Back to roster' }).click();
    await page.keyboard.press('Escape');
  }
  await expect(page.getByText('Add a creature from the roster to start.')).toBeVisible();
});

test('the demo room can be rearranged, but its search asks you to sign in', async ({ page }) => {
  await stubSpotify(page, { signedIn: false });
  await page.goto('/?room=demo');
  await expect(room(page).locator('button.artist')).toHaveText(snapshot.artists.map((a) => a.name));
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
  await dragTo(page, room(page).locator('[data-creature="frog"]'), roster(page));
  await expect(count(page)).toHaveText('4 of 5');
  await expect(card(page)).toBeHidden(); // a drag is not a click
  await dragTo(page, roster(page).locator('[data-creature="frog"]'), page.locator('canvas.room'));
  await expect(count(page)).toHaveText('5 of 5');
  await dragTo(page, page.locator('.fan').first(), roster(page));
  await expect(count(page)).toHaveText('4 of 5');
  await expect(page.locator('.side')).toBeHidden(); // dragging a fan doesn't open the crate
});
