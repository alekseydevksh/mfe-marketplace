import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
const [, , label] = process.argv;
function walk(d) {
  return readdirSync(d).flatMap((f) => {
    const p = path.join(d, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const gz = (f) => gzipSync(readFileSync(f)).length;
const out = {};
for (const app of ['shell', 'header', 'catalog', 'cart']) {
  const dir = `apps/${app}/dist`;
  const js = walk(dir).filter((f) => f.endsWith('.js') && !f.includes('mockServiceWorker'));
  const total = js.reduce((a, f) => a + gz(f), 0);
  const m = JSON.parse(readFileSync(`${dir}/mf-manifest.json`));
  const ex = {};
  for (const e of m.exposes || []) {
    const files = [...e.assets.js.sync, ...e.assets.js.async];
    ex[e.name] = { gz: files.reduce((a, f) => a + gz(path.join(dir, f)), 0), files: files.length };
  }
  const sh = (m.shared || []).map((s) => `${s.name}${s.assets?.js?.sync?.length ? '' : ''}`);
  out[app] = { totalGz: total, files: js.length, exposes: ex, shared: sh };
}
console.log(label, JSON.stringify(out, null, 1));
