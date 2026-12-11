// Production asset generation into art/ with one manifest record per image.
// Usage: node scripts/gen-asset.mjs --kit=rowdy --ids=npc-1,npc-2 --tries=3 --dry-run   (prints count and estimate, reads no key)
//        node scripts/gen-asset.mjs --kit=rowdy --ids=npc-1 --tries=3                   (spends credit: needs OPENROUTER_API_KEY in .env)
//        node scripts/gen-asset.mjs --approve=art/out/rowdy/npc-1-2.png --id=npc-1       (cut out into art/kits/<kit>/)
// Leave out --ids to run the whole kit.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { modelFor, buildPrompt, estimate, addRecord, approve } from './lib/assets.mjs';

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const opts = {
  kit: arg('kit'),
  ids: arg('ids')?.split(','),
  tries: Number(arg('tries') ?? 3),
  dryRun: process.argv.includes('--dry-run'),
  approve: arg('approve'),
  id: arg('id'),
};

const fail = (msg) => { console.error(msg); process.exit(1); };
const MANIFEST = 'art/manifest.json';
const readManifest = () => JSON.parse(readFileSync(MANIFEST, 'utf8'));
const saveManifest = (m) => writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n');
const p = JSON.parse(readFileSync('bakeoff/prompts.json', 'utf8'));

if (opts.approve) {
  if (!opts.id) fail('--approve needs --id=<asset id>');
  const m = readManifest();
  const rec = m.find((r) => r.file === opts.approve);
  if (!rec) fail(`${opts.approve} is not in manifest`);
  if (!existsSync(opts.approve)) fail(`${opts.approve} is missing on disk`);
  const kitAssets = JSON.parse(readFileSync(`art/kits/${rec.kit}/assets.json`, 'utf8'));
  if (!kitAssets.some((a) => a.id === opts.id)) fail(`unknown asset "${opts.id}" in kit ${rec.kit}`);
  const shipped = `art/kits/${rec.kit}/${opts.id}.png`;
  if (m.some((r) => r.file === shipped)) fail(`${shipped} is already approved; remove it from the manifest first to swap it`);
  execFileSync('python', ['scripts/cutout.py', opts.approve, shipped], { stdio: 'inherit' }); // every kind: Seedream's transparency is unreliable
  saveManifest(approve(m, opts.approve, shipped));
  console.log(`approved ${opts.approve} -> ${shipped}`);
  process.exit(0);
}

if (!opts.kit) fail('--kit=<kit> is required');
if (!Number.isInteger(opts.tries) || opts.tries < 1) fail('--tries must be a whole number of at least 1');
if (!p.kits?.[opts.kit] || !existsSync(`art/kits/${opts.kit}/assets.json`)) fail(`unknown kit "${opts.kit}"`);
const all = JSON.parse(readFileSync(`art/kits/${opts.kit}/assets.json`, 'utf8'));
const assets = (opts.ids ?? all.map((a) => a.id)).map((id) => all.find((a) => a.id === id) ?? fail(`unknown asset "${id}"`));

const est = estimate(assets, opts.tries);
const cap = est + 0.05;
const models = [...new Set(assets.map((a) => modelFor(a.kind).id))];
console.log(`${assets.length * opts.tries} images (${assets.length} assets x ${opts.tries} tries) on ${models.join(' + ')}: about $${est.toFixed(2)}, spend cap $${cap.toFixed(2)}.`);
for (const a of assets) console.log(`  ${a.id} (${a.kind}) -> ${modelFor(a.kind).id}`);

if (opts.dryRun) {
  console.log(`\nSample prompt (${assets[0].id}):\n\n${buildPrompt(p, assets[0], opts.kit)}`);
  process.exit(0);
}

process.loadEnvFile('.env');
const key = process.env.OPENROUTER_API_KEY;
if (!key) fail('Put OPENROUTER_API_KEY=... in .env (copy .env.example).');
const ref = 'data:image/png;base64,' + readFileSync(p.reference).toString('base64');
const out = `art/out/${opts.kit}`;
mkdirSync(out, { recursive: true });
let spent = 0;

run: for (const a of assets) {
  const model = modelFor(a.kind);
  for (let t = 0; t < opts.tries; t++) {
    if (spent >= cap) { console.log(`Spend cap $${cap.toFixed(2)} reached, stopping.`); break run; }
    const res = await fetch('https://openrouter.ai/api/v1/images', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: model.id, prompt: buildPrompt(p, a, opts.kit), aspect_ratio: '1:1',
        ...(a.kind !== 'prop' && { input_references: [{ type: 'image_url', image_url: { url: ref } }] }),
        ...model.params,
      }),
    });
    const body = await res.json().catch(() => ({}));
    const img = body.data?.[0];
    if (!res.ok || !img) {
      console.log(`FAIL ${a.id}: ${res.status} ${body.error?.message ?? JSON.stringify(body)}`);
      if ([401, 402, 403].includes(res.status)) { console.log('OpenRouter refused the key, so every other call would fail too: stopping.'); process.exitCode = 1; break run; }
      continue;
    }
    const bytes = img.b64_json ? Buffer.from(img.b64_json, 'base64') : Buffer.from(await (await fetch(img.url)).arrayBuffer());
    const ext = (img.media_type ?? 'image/png').split('/')[1].replace('jpeg', 'jpg');
    let n = 1;
    while (existsSync(`${out}/${a.id}-${n}.${ext}`)) n++; // never overwrite an earlier try
    const file = `${out}/${a.id}-${n}.${ext}`;
    writeFileSync(file, bytes);
    let cost = body.usage?.cost;
    if (cost === undefined) { cost = model.price; console.log('  warning: no usage.cost in the response; logging the list price instead'); }
    spent += cost;
    saveManifest(addRecord(readManifest(), { file, kit: opts.kit, kind: a.kind, promptVersion: p.version, model: model.id, cost, approved: false })); // saved per image so a crash loses nothing
    console.log(`ok ${file}  $${cost.toFixed(4)}  (total $${spent.toFixed(4)})`);
  }
}
console.log(`\nDone. Spent $${spent.toFixed(4)}. Tries are in ${out}/ (gitignored); approve one per asset with --approve.`);
