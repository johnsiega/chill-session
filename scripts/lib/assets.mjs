// Pure helpers for scripts/gen-asset.mjs: prompt building, model choice, cost estimate, manifest records.
export const MODELS = {
  character: { id: 'black-forest-labs/flux-3-1-image', price: 0.015, params: { resolution: '1K', quality: 'high', output_format: 'png' } },
  prop: { id: 'bytedance-seed/seedream-5-5', price: 0.02, params: { resolution: '1K', output_format: 'png', background: 'transparent' } },
};

const KINDS = ['mascot', 'npc', 'prop'];

/** @param {string} kind 'mascot' | 'npc' | 'prop', checked at runtime @returns {{ id: string, price: number, params: object }} */
export function modelFor(kind) {
  if (!KINDS.includes(kind)) throw new Error(`unknown kind "${kind}"`);
  return kind === 'prop' ? MODELS.prop : MODELS.character;
}

/** @param {any} p prompts.json @param {{ id: string, kind: string, subject: string, view?: string }} asset `view` replaces the shared VIEW block @param {string} kit @returns {string} */
export function buildPrompt(p, asset, kit) {
  if (!p.kits?.[kit]) throw new Error(`unknown kit "${kit}"; known: ${Object.keys(p.kits ?? {}).join(', ')}`);
  modelFor(asset.kind);
  // The REFERENCE USE text lives on the bake-off test with the same id, so it is never duplicated.
  const referenceUse = p.tests.find((/** @type {any} */ t) => t.id === asset.kind)?.reference;
  return [p.style, asset.kind === 'mascot' && p.characterLock, referenceUse, asset.kind !== 'prop' && p.anatomy,
    asset.subject, p.kits[kit], asset.view ?? p.view, p.background, p.avoid].filter(Boolean).join('\n\n');
}

/** @param {{ kind: string }[]} assets @param {number} tries @returns {number} USD */
export function estimate(assets, tries) {
  return assets.reduce((sum, a) => sum + modelFor(a.kind).price * tries, 0);
}

/** @param {any[]} manifest @param {any} rec AssetRecord @returns {any[]} a new array */
export function addRecord(manifest, rec) {
  if (!rec.file) throw new Error('record needs file');
  if (!rec.promptVersion) throw new Error('record needs promptVersion');
  if (typeof rec.cost !== 'number') throw new Error('record needs a numeric cost');
  modelFor(rec.kind);
  return [...manifest, rec];
}

/** @param {any[]} manifest @param {string} file @param {string} shippedFile @returns {any[]} a new array */
export function approve(manifest, file, shippedFile) {
  if (!manifest.some((r) => r.file === file)) throw new Error(`${file} is not in manifest`);
  return manifest.map((r) => (r.file === file ? { ...r, file: shippedFile, approved: true } : r));
}
