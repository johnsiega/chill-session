import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };
import { stubNetwork } from './helpers';

test('the inventory lists all artists and albums', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  const list = page.getByRole('list', { name: 'Room inventory' });
  await expect(list.getByRole('button')).toHaveText(snapshot.artists.map((a) => a.name));
  await expect(list.getByRole('link')).toHaveText(snapshot.albums.map((a) => a.name));
});

test('pressing Enter on an artist opens the album box with that artist’s name', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await page.getByRole('list', { name: 'Room inventory' }).getByRole('button').nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.albums h2')).toHaveText(snapshot.artists[1].name);
});
