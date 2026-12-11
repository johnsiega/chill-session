import { test, expect } from '@playwright/test';

test('landing page loads with its title and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page).toHaveTitle('Chill Session');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chill Session');
  expect(errors).toEqual([]);
});
