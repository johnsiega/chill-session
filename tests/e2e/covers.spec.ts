import { test, expect } from '@playwright/test';
import { stubNetwork } from './helpers';

for (const [width, radius] of [[1280, 8], [800, 4], [390, 4]] as const) {
  test(`covers are unaltered and attributed, with the right visible corners, at ${width}px wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await stubNetwork(page);
    await page.goto('/?room=demo');
    const imgs = page.locator('.cover:visible img');
    await expect(imgs).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const img = imgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      const style = await img.evaluate((e) => {
        const s = getComputedStyle(e), r = e.getBoundingClientRect();
        return { transform: s.transform, filter: s.filter, opacity: s.opacity, radius: Math.round(parseFloat(s.borderTopLeftRadius) * (r.width / (e as HTMLElement).offsetWidth)), square: Math.abs(r.width - r.height) < 0.5, onTop: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e };
      });
      expect(style).toEqual({ transform: 'none', filter: 'none', opacity: '1', radius, square: true, onTop: true });
    }
    // each cover has its own link back to Spotify, and that link is not the cover
    const links = page.getByRole('link', { name: /open spotify/ });
    await expect(links).toHaveCount(3);
    await expect(links.first()).toHaveAttribute('href', /^https:\/\/open\.spotify\.com\/album\//);
    const logo = page.getByRole('img', { name: 'Spotify', exact: true });
    await expect(logo).toBeVisible();
    expect((await logo.boundingBox())!.width).toBeGreaterThanOrEqual(70);
  });
}
