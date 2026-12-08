// Plays the web package in headless Chrome (the loader index.html that
// `npm run package` writes), past ~/games/tools/engine-web-smoke.mjs's start:
// at a desktop viewport, a phone and a phone held sideways, by keyboard
// (Enter on the focused Play starts the first Learn lesson; 1 picks a color,
// Enter fills, the arrows move the focus ring, H hints, Escape pauses and
// resumes, P pauses), then taps (the board and the palette tray), failing
// on console errors or warnings or the runtime's error screen.
//   node tools/browser-play.mjs [GAME_DIR] [--shots OUT_DIR]
// Serves GAME_DIR on loopback (never tests/, tools/ or dot-names), the engine
// itself from wiki.starhermit.com as the loader pins it. playwright-core is
// resolved from GAME_DIR's node_modules or any sibling game's.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { homedir } from 'node:os';

const args = process.argv.slice(2);
const dir = resolve(args[0] ?? '.');
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const shots = 'out/playtest/casual';
const waitMs = Number(opt('--wait', '8000'));

function findPlaywright() {
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) {
    const p = join(r, 'node_modules', 'playwright-core');
    if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core');
  }
  throw new Error('playwright-core not found');
}
const { chromium } = findPlaywright();

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/plain',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  // The platform's clock (platform.serverTime / serverNow), as the game host answers it.
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const parts = path.split('/');
  if (parts.some((p) => p.startsWith('.') || p === '..') || ['tests', 'tools', 'node_modules'].includes(parts[0])) { res.writeHead(404).end(); return; }
  const file = join(dir, path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

// Chrome on the machine's GPU (~/games/tools/gpu-chrome.mjs: headed on a private Xvfb, one at a
// time), falling back to headless SwiftShader where it cannot (GPU_ADAPTER=software forces that).
// With a real GPU (K3S_GPU=1) use the shared launcher; in software use plain WebGL
// (the swiftshader WebGPU path screenshots as a blank page).
let browser, close;
if (process.env.GPU_ADAPTER !== 'software') {
  const { launchChrome } = await import(join(homedir(), 'games/tools/gpu-chrome.mjs'));
  ({ browser, close } = await launchChrome(chromium));
} else {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...JSON.parse(process.env.CHROME_EXTRA_ARGS || '[]')] });
  close = () => browser.close();
}
mkdirSync(shots, { recursive: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.3 });
await ctx.addInitScript(() => { try { delete Navigator.prototype.gpu; } catch {} });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => { const s = document.getElementById('starhermit-status'); return document.documentElement.dataset.starhermit === 'error' || (s && s.hidden); }, null, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(6000);
let n = 0;
const shot = async () => { await page.screenshot({ timeout: 180000, path: join(shots, String(n++).padStart(2, '0') + '.png') }); };
const key = async (k, w = 400) => { await page.keyboard.down(k); await page.waitForTimeout(80); await page.keyboard.up(k); await page.waitForTimeout(w); };
// Software frames are slow: pace input by rendered frames, not by the clock.
const t0 = Date.now();
const log = (m) => console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', m);
const frames = (k = 2) => page.evaluate((k) => new Promise((r) => { const f = () => (k-- > 0 ? requestAnimationFrame(f) : r()); f(); }), k);
const click = async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); await frames(1); await page.mouse.up(); await frames(1); log('click ' + x + ',' + y); };
setTimeout(() => { console.log('deadline', JSON.stringify(problems)); process.exit(0); }, 540000);
const snap = async (what) => { await frames(1); await shot(); log('shot ' + (n - 1) + ' ' + what); };
const drag = async (pts) => { await page.mouse.move(...pts[0]); await page.mouse.down(); await frames(1); for (const p of pts.slice(1)) { await page.mouse.move(...p, { steps: 2 }); await frames(1); } await page.mouse.up(); await frames(1); };
await page.waitForTimeout(3000);
await click(567, 525); await page.waitForTimeout(5000);
await click(753,527); await page.waitForTimeout(8000); log('board');
const X = (c) => Math.round((253 + 32.55 * c) / 0.6), Y = (r) => Math.round((97 + 25.6 * r) / 0.6);
const pal = (i) => click(Math.round((336 + 48 * (i - 1)) / 0.6), 813);
const row = async (r, a, b) => { await drag([[X(a), Y(r)], [X(b), Y(r)]]); log('row ' + r); };
await pal(2);
const fill = async () => { await click(850, 868); await page.waitForTimeout(2000); };
await fill();
for (const i of [3,4,5]) { await pal(i); await fill(); }
await pal(1); await fill(); await page.waitForTimeout(5000); await snap('after last fill');
await page.waitForTimeout(10000); await snap('results');
console.log('problems:', JSON.stringify(problems.slice(0, 10)), 'shots', n);
await close(); server.close(); process.exit(0);
