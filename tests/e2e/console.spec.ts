import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';
import { stubSpotify } from './spotify';

test('landing page loads with its title and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveTitle('Chill Session');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chill Session');
  expect(errors).toEqual([]);
});

test('the demo room logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubNetwork(page);
  await page.goto('/?room=demo');
  await expect(page.locator('a.cover')).toHaveCount(3);
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

test('the live room logs no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await stubSpotify(page);
  await page.goto('/?room=me');
  await page.locator('.fan').first().click();
  await page.getByRole('button', { name: 'Load First Light into the player' }).click();
  await expect(page.locator('.tracks button')).toHaveCount(3);
  expect(errors).toEqual([]);
});

