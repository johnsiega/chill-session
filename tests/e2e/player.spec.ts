import { test, expect } from '@playwright/test';
import snapshot from '../../src/demo/snapshot.json' with { type: 'json' };
import { stubNetwork } from './helpers';

for (const width of [1280, 390]) {
  test(`Spotify's player sits under the room with the top artist at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubNetwork(page);
    await page.goto('/?room=demo');
    const player = page.locator('iframe[title="Spotify player"]');
    await expect(player).toHaveAttribute('src', `https://open.spotify.com/embed/artist/${snapshot.artists[0].id}`);
    const room = (await page.locator('.fit').boundingBox())!;
    const box = (await player.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(room.y + room.height - 1);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  });
}
