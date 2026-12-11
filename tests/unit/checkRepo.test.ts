import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { forbidden } from '../../scripts/check-repo.mjs';

describe('forbidden', () => {
  it('flags .env at the root and in subfolders', () => {
    expect(forbidden(['.env', 'sub/.env'])).toEqual(['.env', 'sub/.env']);
  });
  it('flags .env variants such as .env.local', () => {
    expect(forbidden(['.env.local', '.env.production'])).toEqual(['.env.local', '.env.production']);
  });
  it('allows .env.example', () => {
    expect(forbidden(['.env.example'])).toEqual([]);
  });
  it('flags anything under art/private-covers/', () => {
    expect(forbidden(['art/private-covers/a.jpg', 'art/private-covers/x/y.png'])).toEqual(['art/private-covers/a.jpg', 'art/private-covers/x/y.png']);
  });
  it('allows look-alike names that are not secrets', () => {
    expect(forbidden(['docs/env.md', 'src/.envy.ts', 'art/kits/rowdy/idle.png', 'art/private-covers.md'])).toEqual([]);
  });
});

it('passes on the current repo', () => {
  expect(execFileSync('node', ['scripts/check-repo.mjs'], { encoding: 'utf8' })).toContain('repo check ok');
});
