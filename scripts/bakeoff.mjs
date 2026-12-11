// Bake-off: same prompts, 3 OpenRouter image models, blind-labelled results.
// Usage: node scripts/bakeoff.mjs --dry-run   (prints the plan, spends nothing)
//        node scripts/bakeoff.mjs             (needs OPENROUTER_API_KEY in .env)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const RUNS = Number(process.argv.find((a) => a.startsWith('--runs='))?.slice(7) ?? 2); // tries per model per test
const MAX_SPEND = 1.5;     // USD: stop before going past this
const MODELS = {
  'black-forest-labs/flux-3-1-image': { resolution: '1K', quality: 'high', output_format: 'png' },
  'bytedance-seed/seedream-5-5': { resolution: '1K', output_format: 'png', background: 'transparent' },
  'google/gemini-nano-banana-3': { resolution: '1K', background: 'transparent' },
};

const dryRun = process.argv.includes('--dry-run');
// --only=flux,seedream keeps just the models whose id contains one of those words
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
if (only) for (const m of Object.keys(MODELS)) if (!only.some((w) => m.includes(w))) delete MODELS[m];
if (!Object.keys(MODELS).length) throw new Error('--only matched no model');
const p = JSON.parse(readFileSync('bakeoff/prompts.json', 'utf8'));
// --kit=rowdy adds that kit's KIT block after the subject
const kit = process.argv.find((a) => a.startsWith('--kit='))?.slice(6);
if (kit && !p.kits?.[kit]) throw new Error(`unknown kit "${kit}"; known: ${Object.keys(p.kits ?? {}).join(', ')}`);
// --tests=mascot,npc keeps just those tests
const onlyTests = process.argv.find((a) => a.startsWith('--tests='))?.slice(8).split(',');
if (onlyTests) p.tests = p.tests.filter((t) => onlyTests.includes(t.id));
if (!p.tests.length || !(RUNS >= 1)) throw new Error('--tests matched nothing or --runs is not a number >= 1');
const ref = 'data:image/png;base64,' + readFileSync(p.reference).toString('base64');

const prompt = (t) => [p.style, t.usesCharacterLock && p.characterLock, t.reference, t.id !== 'prop' && p.anatomy, t.subject, kit && p.kits[kit], p.view, p.background, p.avoid]
  .filter(Boolean).join('\n\n');

// Every (model, test, run) job, then shuffled so file names don't reveal the model.
const jobs = Object.keys(MODELS).flatMap((model) =>
  p.tests.flatMap((test) => Array.from({ length: RUNS }, (_, i) => ({ model, test: test.id, run: i + 1, text: prompt(test), withRef: Boolean(test.reference) }))));
for (let i = jobs.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [jobs[i], jobs[j]] = [jobs[j], jobs[i]]; }
jobs.forEach((job, i) => { job.blind = `${job.test}-${String(i + 1).padStart(2, '0')}`; });
console.assert(new Set(jobs.map((j) => j.blind)).size === jobs.length, 'blind ids must be unique');

if (dryRun) {
  console.log(`${jobs.length} images planned (${Object.keys(MODELS).length} models x ${p.tests.length} tests x ${RUNS} runs), cap $${MAX_SPEND}.`);
  console.log('\nSample prompt (mascot test):\n\n' + prompt(p.tests[0]));
  process.exit(0);
}

process.loadEnvFile('.env');
const key = process.env.OPENROUTER_API_KEY;
if (!key) throw new Error('Put OPENROUTER_API_KEY=... in .env (copy .env.example).');

// Each run gets its own folder, so a re-run never mixes up blind names.
const out = `bakeoff/out/${new Date().toISOString().replace(/[:.]/g, '-')}`;
mkdirSync(out, { recursive: true });
const keyFile = `${out}/key.json`;
const results = [];
let spent = 0;

for (const job of jobs) {
  if (spent >= MAX_SPEND) { console.log(`Spend cap $${MAX_SPEND} reached, stopping.`); break; }
  const res = await fetch('https://openrouter.ai/api/v1/images', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: job.model, prompt: job.text, aspect_ratio: '1:1',
      ...(job.withRef && { input_references: [{ type: 'image_url', image_url: { url: ref } }] }),
      ...MODELS[job.model],
    }),
  });
  const body = await res.json().catch(() => ({}));
  const img = body.data?.[0];
  if (!res.ok || !img) { console.log(`FAIL ${job.blind}: ${res.status} ${body.error?.message ?? JSON.stringify(body)}`); continue; }
  const bytes = img.b64_json ? Buffer.from(img.b64_json, 'base64') : Buffer.from(await (await fetch(img.url)).arrayBuffer());
  const file = `${job.blind}.${(img.media_type ?? 'image/png').split('/')[1].replace('jpeg', 'jpg')}`;
  writeFileSync(`${out}/${file}`, bytes);
  const cost = body.usage?.cost;
  if (cost === undefined) console.log('  warning: no usage.cost in response, so the spend cap cannot count this image; your key limit is the real guard');
  spent += cost ?? 0;
  results.push({ file, model: job.model, test: job.test, run: job.run, cost });
  writeFileSync(keyFile, JSON.stringify(results, null, 2)); // saved after each image so a crash loses nothing
  console.log(`ok ${job.blind}  $${cost.toFixed(4)}  (total $${spent.toFixed(4)})`);
}
console.log(`\nDone. Spent $${spent.toFixed(4)}. Judge the images in ${out}/ with bakeoff/SCORECARD.md BEFORE opening key.json.`);
