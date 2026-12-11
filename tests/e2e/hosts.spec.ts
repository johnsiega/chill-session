// tests/e2e/hosts.spec.ts
import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';
import { stubSpotify, load } from './spotify';

const ALLOWED = new Set(['127.0.0.1:4173', 'i.scdn.co', 'accounts.spotify.com', 'api.spotify.com', 'sdk.scdn.co']);

test('the landing page and demo room only contact allow-listed hosts', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) hosts.add(u.host); });
  await stubNetwork(page);
  await page.goto('/'); await page.waitForLoadState('networkidle');
  await page.goto('/?room=demo'); await page.waitForLoadState('networkidle');
  expect([...hosts].filter((h) => !ALLOWED.has(h))).toEqual([]);
});

test('the live room plays a song and only contacts allow-listed hosts', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) hosts.add(u.host); });
  const spotify = await stubSpotify(page, { expired: true });
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await load(page, 'First Light');
  await page.getByRole('region', { name: 'Player' }).getByRole('button', { name: /02 Halfway/ }).click();
  await expect.poll(() => spotify.plays.length).toBe(1);
  await page.getByRole('button', { name: 'Horseman', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search Spotify for an artist' }).fill('gil');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect.poll(() => spotify.searches.length).toBe(1);
  expect([...hosts].filter((h) => !ALLOWED.has(h))).toEqual([]);
  expect([...hosts]).toContain('sdk.scdn.co');
});

