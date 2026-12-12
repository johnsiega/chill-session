// tests/e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { stubNetwork } from './helpers';
import { stubSpotify, load } from './spotify';

const serious = async (page: import('@playwright/test').Page) => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);

for (const [name, url] of [['landing page', '/'], ['demo room', '/?room=demo']] as const) {
  test(`${name} has no serious or critical axe violations`, async ({ page }) => {
    await stubNetwork(page); await page.goto(url); await page.waitForLoadState('networkidle');
    expect(await serious(page)).toEqual([]);
  });
}

test('the open album box has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.locator('.spine').first().hover(); // the popup record too
  await expect(page.locator('.peek')).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test('the player with a song list has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await expect(page.locator('.tracks button')).toHaveCount(3);
  expect(await serious(page)).toEqual([]);
});


test('the now-playing view has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await page.getByRole('button', { name: /02 Halfway/ }).click();
  await page.evaluate(() => (window as unknown as { __sdk: { player: { emit(e: string, d: unknown): void } } }).__sdk.player.emit('player_state_changed', { paused: false, position: 1000, duration: 185_000, track_window: { current_track: { uri: 'spotify:track:tr2', name: 'Halfway' } } }));
  await expect(page.locator('.now-title')).toHaveText('Halfway');
  expect(await serious(page)).toEqual([]);
});

test('an open creature card has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.getByRole('button', { name: 'Horseman', exact: true }).click();
  await expect(page.locator('dialog.card')).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test('the wall card has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.locator('.stage .tags button').first().click();
  await expect(page.locator('dialog.card')).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test('the welcome and the tour card have no serious or critical axe violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await stubSpotify(page, { welcome: true }); await page.goto('/?room=me');
  const welcome = page.getByRole('region', { name: 'Welcome' });
  await expect(welcome).toBeVisible();
  expect(await serious(page)).toEqual([]);
  for (let i = 0; i < 5; i++) await welcome.getByRole('button', { name: 'Next' }).click();
  await welcome.getByRole('button', { name: 'Walk in' }).click();
  await expect(page.locator('.driver-popover')).toBeVisible();
  expect(await serious(page)).toEqual([]);
});
