import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };
import { stubNetwork } from './helpers';

test('the inventory lists all artists and albums, and a card opens and closes by keyboard', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  const list = page.getByRole('list', { name: 'Room inventory' });
  await expect(list.getByRole('button')).toHaveText(snapshot.artists.map((a) => a.name));
  await expect(list.getByRole('link')).toHaveText(snapshot.albums.map((a) => a.name));
  const first = list.getByRole('button').first();
  await first.focus();
  await page.keyboard.press('Enter');
  const card = page.getByRole('dialog');
  await expect(card.getByRole('heading')).toHaveText(snapshot.artists[0].name);
  await expect(card.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute('href', snapshot.artists[0].spotifyUrl);
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await expect(first).toBeFocused();
});

test('clicking a fan in the room opens that artist', async ({ page }) => {
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await page.locator('.fan').nth(1).click();
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText(snapshot.artists[1].name);
});
