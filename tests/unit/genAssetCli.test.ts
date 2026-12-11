import { it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';

const run = (...args: string[]) => spawnSync('node', ['scripts/gen-asset.mjs', ...args], { encoding: 'utf8' });

it('dry-run prints the image count, the model and the estimate without needing a key', () => {
  const r = run('--kit=rowdy', '--ids=mascot-idle,album-easel', '--tries=2', '--dry-run');
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('4 images');
  expect(r.stdout).toContain('flux-3-1-image');
  expect(r.stdout).toContain('seedream-5-5');
  expect(r.stdout).toContain('$0.07'); // 2 x 0.015 + 2 x 0.02
});

it('rejects an unknown asset id', () => {
  const r = run('--kit=rowdy', '--ids=nope', '--dry-run');
  expect(r.status).not.toBe(0);
  expect(r.stderr).toMatch(/unknown asset "nope"/);
});

it('rejects --tries that is not a whole number of at least 1', () => {
  for (const tries of ['0', '1.5', 'abc']) {
    const r = run('--kit=rowdy', '--ids=mascot-idle', `--tries=${tries}`, '--dry-run');
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/--tries/);
  }
});
