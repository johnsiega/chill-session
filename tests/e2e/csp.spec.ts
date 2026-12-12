import { test, expect, type Page } from '@playwright/test';
import { stubSpotify } from './spotify';

/** Records everything the Content Security Policy blocks, across page loads. */
async function watch(page: Page) {
  const blocked: string[] = [];
  await page.exposeFunction('blockedByCsp', (what: string) => blocked.push(what));
  await page.addInitScript(() => addEventListener('securitypolicyviolation', (e) =>
    (window as unknown as { blockedByCsp: (s: string) => void }).blockedByCsp(`${e.violatedDirective} ${e.blockedURI} ${e.sample}`)));
  return blocked;
}

test('the built page carries a Content Security Policy that blocks outside scripts', async ({ page }) => {
  const blocked = await watch(page);
  await page.goto('/');
  await page.evaluate(() => document.head.append(Object.assign(document.createElement('script'), { src: 'https://example.com/x.js' })));
  await expect.poll(() => blocked.join()).toContain('script-src');
});

test('nothing the app does is blocked: landing, demo, welcome, tour and panel', async ({ page }) => {
  test.setTimeout(90_000);
  const blocked = await watch(page);
  await stubSpotify(page, { welcome: true });
  await page.goto('/');
  await expect(page.locator('.landing')).toBeVisible();
  await page.goto('/?room=demo');
  await expect(page.locator('canvas.room')).toBeVisible();
  await page.goto('/?room=me'); // motion on, so the guide's cursor and click ripple run
  await page.getByRole('button', { name: 'Walk in' }).click({ timeout: 30_000 });
  await expect(page.getByRole('dialog', { name: 'Tour' })).toContainText('That is the whole tour', { timeout: 45_000 });
  await page.locator('.side .tracks button').first().click();
  await page.waitForTimeout(500);
  expect(blocked).toEqual([]);
});
