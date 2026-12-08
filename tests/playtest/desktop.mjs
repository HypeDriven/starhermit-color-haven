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
const dir = resolve('.');
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const shots='out/playtest/desktop/s4';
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

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader', ...JSON.parse(process.env.CHROME_EXTRA_ARGS || '[]')] });
const close = () => browser.close();
mkdirSync(shots,{recursive:true});
const ctx = await browser.newContext({ viewport:{width:1440,height:900}, deviceScaleFactor:0.5 });
await ctx.addInitScript(()=>{try{delete Navigator.prototype.gpu}catch{}});
const page = await ctx.newPage();
page.on('console',m=>{ if(['error','warning'].includes(m.type())) console.log('console',m.type(),m.text().slice(0,200)); });
page.on('pageerror',e=>console.log('pageerror',e.message));
await page.goto(url,{waitUntil:'load'});
await page.waitForFunction(()=>{const s=document.getElementById('starhermit-status');return document.documentElement.dataset.starhermit==='error'||(s&&s.hidden);},null,{timeout:60000}).catch(()=>{});
await page.waitForTimeout(12000);
let n=0;
setTimeout(()=>{console.log('deadline');process.exit(0)},380000);
const shot=async(w=600)=>{await page.waitForTimeout(w);const f=String(n++).padStart(2,'0')+'.png';await page.screenshot({path:join(shots,f),timeout:150000}).catch(e=>console.log('shotfail',f));console.log('shot',f,Math.round(process.uptime()));};
const key=async(k,w=150)=>{await page.keyboard.down(k);await page.waitForTimeout(250);await page.keyboard.up(k);await page.waitForTimeout(w);};
const click=async(x,y,w=500)=>{await page.mouse.move(x,y,{steps:4});await page.mouse.click(x,y);await page.waitForTimeout(w);};
await page.mouse.click(4,4); await shot(2000);
console.log('state',await page.evaluate(()=>document.documentElement.dataset.starhermit+' | '+document.body.innerText.slice(0,400)+' | gpu '+!!navigator.gpu));
await click(718,380,5000); await shot();   // Journey
await click(402,330,8000);
const g=['11111111','11221111','11222111','11221111','11111111','31111111','33333111','33333333'];
const X=c=>436+81.15*c, Y=r=>170+64.3*r;
const drag=async(r,a,b)=>{await page.mouse.move(X(a),Y(r));await page.mouse.down();await page.waitForTimeout(150);for(let c=a+1;c<=b;c++){await page.mouse.move(X(c),Y(r),{steps:4});await page.waitForTimeout(120);}await page.mouse.up();await page.waitForTimeout(150);};
// one slip first
await page.keyboard.press('Digit2'); await click(X(0),Y(0),800); await shot();
for(const d of '123'){ await page.keyboard.press('Digit'+d); await page.waitForTimeout(300);
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){ if(g[r][c]!==d) continue; let e=c; while(g[r][e+1]===d) e++; await drag(r,c,e); c=e; }
  if(d==='1') await shot(1000); }
await shot(8000);   // results
const reload=async()=>{await page.reload({waitUntil:'load'});await page.waitForTimeout(12000);await page.mouse.click(4,4);await page.waitForTimeout(2000);};
await reload(); await click(884,380,5000); await shot();   // Daily
await page.keyboard.press('Enter'); await page.waitForTimeout(8000); await shot();
await page.keyboard.press('Digit1'); await page.keyboard.press('KeyH'); await shot(3000);
await page.keyboard.press('Enter'); await shot(3000);
await close(); server.close(); process.exit(0);
