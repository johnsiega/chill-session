// tests/e2e/helpers.ts
import type { Page } from '@playwright/test';
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Covers come from a fixture and every Spotify or ReccoBeats call is aborted. */
export async function stubNetwork(page: Page) {
  await page.route('https://open.spotify.com/embed/**', (r) => r.fulfill({ body: '<!doctype html><title>player stub</title>', contentType: 'text/html' }));
  await page.route('https://i.scdn.co/**', (r) => r.fulfill({ body: PNG_1PX, contentType: 'image/png' }));
  for (const host of ['api.spotify.com', 'accounts.spotify.com', 'api.reccobeats.com']) await page.route(`https://${host}/**`, (r) => r.abort());
}
