// tests/e2e/hosts.spec.ts
import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

const ALLOWED = new Set(['127.0.0.1:4173', 'i.scdn.co', 'open.spotify.com']);

test('the landing page and demo room only contact allow-listed hosts', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http')) hosts.add(u.host); });
  await stubNetwork(page);
  await page.goto('/'); await page.waitForLoadState('networkidle');
  await page.goto('/?room=demo'); await page.waitForLoadState('networkidle');
  expect([...hosts].filter((h) => !ALLOWED.has(h))).toEqual([]);
});
