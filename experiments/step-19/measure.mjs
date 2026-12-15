import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
const bin =
  process.env.HOME +
  '/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const url = process.argv[2] || 'http://localhost:4000/catalog';
const port = 9333 + Math.floor(Math.random() * 500);
const dir = process.argv[3] || '/private/tmp/claude-501/s/037967284440/scratchpad/profile';
const p = spawn(
  bin,
  [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${dir}-${port}`,
    '--no-sandbox',
    'about:blank',
  ],
  { stdio: 'ignore' },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tgt;
for (let i = 0; i < 50; i++) {
  try {
    tgt = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(
      (t) => t.type === 'page',
    );
    if (tgt) break;
  } catch {}
  await sleep(200);
}
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = {};
const reqs = new Map();
const consoleErr = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend[m.id]) {
    pend[m.id](m);
    delete pend[m.id];
  }
  if (m.method === 'Network.requestWillBeSent')
    reqs.set(m.params.requestId, { url: m.params.request.url, type: m.params.type });
  if (m.method === 'Network.loadingFinished') {
    const r = reqs.get(m.params.requestId);
    if (r) r.enc = m.params.encodedDataLength;
  }
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
    consoleErr.push(
      m.params.args
        .map((a) => a.value ?? a.description)
        .join(' ')
        .slice(0, 200),
    );
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pend[i] = r;
    ws.send(JSON.stringify({ id: i, method, params }));
  });
await send('Network.enable');
await send('Network.setBlockedURLs', { urls: ['*envelope*', '*sentry*'] });
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url });
await sleep(6000);
const all = [...new Map([...reqs.values()].map((r) => [r.type + ' ' + r.url, r])).values()];
const js = [
  ...new Map(
    all
      .filter((r) => r.url.endsWith('.js') && !r.url.includes('mockServiceWorker'))
      .map((r) => [r.url, r]),
  ).values(),
];
const _unused = all.filter((r) => r.url.endsWith('.js') && !r.url.includes('mockServiceWorker'));
let gz = 0;
const per = {};
for (const r of js) {
  const b = Buffer.from(await (await fetch(r.url)).arrayBuffer());
  const g = gzipSync(b).length;
  gz += g;
  const o = new URL(r.url).port;
  per[o] = (per[o] || 0) + g;
}
const api = all.filter((r) => /\/api\//.test(r.url));
const doc = await send('Runtime.evaluate', {
  expression:
    '(!!globalThis.__mpCartStore)+" storePublished; "+document.querySelectorAll("a,button").length+" links/buttons; h1="+(document.querySelector("h1")?.textContent||"")',
});
console.log(
  JSON.stringify(
    {
      url,
      requests: all.length,
      jsFiles: js.length,
      jsGzipBytes: gz,
      perPort: per,
      apiRequests: api.map((r) => r.url.replace(/https?:\/\/[^/]+/, '')),
      page: doc.result?.result?.value,
      console: consoleErr.slice(0, 5),
    },
    null,
    1,
  ),
);
ws.close();
p.kill();
process.exit(0);
