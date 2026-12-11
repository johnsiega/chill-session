// Fails if secrets or private cover art are tracked. Usage: npm run check:repo
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function forbidden(paths) {
  return paths.filter((p) => (/(^|\/)\.env(\..+)?$/.test(p) && !p.endsWith('.env.example')) || p.startsWith('art/private-covers/'));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const bad = forbidden(execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean));
  if (bad.length) { console.error('Tracked files that must never be committed:\n' + bad.join('\n')); process.exit(1); }
  console.log('repo check ok');
}
