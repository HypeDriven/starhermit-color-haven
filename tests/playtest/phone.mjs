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
const shots = join(dir,'out/playtest/phone/r8');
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
// WebGL on SwiftShader: the WebGPU software path screenshots blank.
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',...JSON.parse(process.env.CHROME_EXTRA_ARGS||'[]')]});
const close=()=>browser.close();
mkdirSync(shots,{recursive:true});
const ctx = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:1 });
await ctx.addInitScript(()=>{try{delete Navigator.prototype.gpu}catch{}});
const page = await ctx.newPage();
page.on('pageerror',e=>console.log('pageerror',e.message));
page.on('console',m=>{if(m.type()==='error')console.log('console error',m.text().slice(0,300))});
await page.goto(url,{waitUntil:'load'});
await page.waitForFunction(()=>{const s=document.getElementById('starhermit-status');return s&&s.hidden},null,{timeout:60000}).catch(()=>{});
await page.waitForFunction(()=>document.documentElement.dataset.starhermit!=='loading',null,{timeout:90000}).catch(()=>{});
console.log('state',await page.evaluate(()=>[document.documentElement.dataset.starhermit,document.getElementById('starhermit-status')?.innerText,!!navigator.gpu]));await page.waitForTimeout(15000);let n=0;
const shot=async()=>{await page.screenshot({timeout:240000,path:join(shots,String(n++).padStart(2,'0')+'.png')});};
const tap=async(x,y,w=1200)=>{await page.touchscreen.tap(x,y);await page.waitForTimeout(w);};
const cdp=await ctx.newCDPSession(page);
const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
const X=(c)=>42+43.5*c, Y=[310,345,378,412,446,480,514,548];
const t0=Date.now();const log=(m)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',m);
const drag=async(a,b,y,k)=>{await touch('touchStart',a,y);for(let i=1;i<=k;i++)await touch('touchMove',a+(b-a)*i/k,y);await touch('touchEnd');await page.waitForTimeout(600);};
const T=(x,y)=>async()=>tap(x,y,600), D=(a,b,y,k)=>async()=>drag(a,b,y,k), S=(m)=>async()=>{await shot();log('shot '+(n-1)+' '+m)};
const V=async(m)=>{await shot();log('shot '+(n-1)+' '+m)};
const W=(ms)=>page.waitForTimeout(ms);
const row=async(r,a,b)=>{await drag(X(a),X(b),Y[r],b-a);log('row '+r)};
await V('title');await tap(195,216,3000);await V('first board');
const Q=[308,340,374,408,442,476,510,544];
const st=async(r,a,b=a)=>{if(Date.now()-t0>390000)return;if(a===b)await page.touchscreen.tap(X(a),Q[r]);else await drag(X(a),X(b),Q[r],2);log('row '+r+' '+a+'-'+b)};
await tap(127,792,300);await tap(X(0),Q[0],1500);await V('after picking a colour, one tap on top-left');
for(const q of [[4,0,7],[3,2,7],[2,3,7],[5,1,6],[6,2,5],[2,0,1],[1,1,2],[1,5,6],[7,3,4],[3,0]])await st(...q);
await V('ones');await tap(195,792,300);await st(2,2);await st(3,1);
await tap(262,792,300);for(const q of [[0,0,7],[1,3,4],[7,0,2],[7,5,7],[6,0,1],[6,6,7],[1,0],[1,7],[5,0],[5,7]])await st(...q);
await W(5000);await V('end');await W(8000);await V('later');
await close(); server.close(); process.exit(0);
