import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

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
