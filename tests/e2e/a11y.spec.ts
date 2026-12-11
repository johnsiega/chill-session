// tests/e2e/a11y.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { stubNetwork } from './helpers';

const serious = async (page: import('@playwright/test').Page) => (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`);

for (const [name, url] of [['landing page', '/'], ['demo room', '/?room=demo']] as const) {
  test(`${name} has no serious or critical axe violations`, async ({ page }) => {
    await stubNetwork(page); await page.goto(url); await page.waitForLoadState('networkidle');
    expect(await serious(page)).toEqual([]);
  });
}

test('the open artist card has no serious or critical axe violations', async ({ page }) => {
  await stubNetwork(page); await page.goto('/?room=demo');
  await page.getByRole('list', { name: 'Room inventory' }).getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await serious(page)).toEqual([]);
});
