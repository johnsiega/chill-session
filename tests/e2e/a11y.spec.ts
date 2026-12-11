// tests/e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { stubNetwork } from './helpers';
import { stubSpotify } from './spotify';

const serious = async (page: import('@playwright/test').Page) => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);

for (const [name, url] of [['landing page', '/'], ['demo room', '/?room=demo']] as const) {
  test(`${name} has no serious or critical axe violations`, async ({ page }) => {
    await stubNetwork(page); await page.goto(url); await page.waitForLoadState('networkidle');
    expect(await serious(page)).toEqual([]);
  });
}

test('the open album box has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.getByRole('list', { name: 'Room inventory' }).getByRole('button').first().click();
  await expect(page.locator('.releases a').first()).toBeVisible();
  expect(await serious(page)).toEqual([]);
});

test('the player with a song list has no serious or critical axe violations', async ({ page }) => {
  await stubSpotify(page); await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await expect(page.locator('.tracks button')).toHaveCount(3);
  expect(await serious(page)).toEqual([]);
});

