import { it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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

it('stops at the first refusal instead of trying the remaining calls', () => {
  // A copy of the project files in a temp folder, with a fake key: the real .env is never read and nothing is spent.
  const dir = mkdtempSync(join(tmpdir(), 'gen-asset-'));
  try {
    for (const f of ['bakeoff/prompts.json', 'art/kits/rowdy/assets.json', 'art/manifest.json', 'art/reference/mascot-canonical.png']) {
      mkdirSync(join(dir, f, '..'), { recursive: true });
      copyFileSync(f, join(dir, f));
    }
    writeFileSync(join(dir, '.env'), 'OPENROUTER_API_KEY=fake-test-key\n');
    const preload = pathToFileURL(resolve('tests/unit/fixtures/refusing-fetch.mjs')).href;
    const r = spawnSync('node', ['--import', preload, resolve('scripts/gen-asset.mjs'), '--kit=rowdy', '--ids=mini-fridge,beanbag', '--tries=3'],
      { cwd: dir, encoding: 'utf8' });
    expect(r.stdout.match(/FAKE_FETCH/g)).toHaveLength(1);
    expect(r.status).not.toBe(0);
    expect(r.stdout + r.stderr).toMatch(/403/);
    expect(readFileSync(join(dir, 'art/manifest.json'), 'utf8')).toBe(readFileSync('art/manifest.json', 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
