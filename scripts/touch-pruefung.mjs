// Echte Touch-Ereignisse in Edge ohne Fenster (Windows): node scripts/touch-pruefung.mjs <App-Ordner> <Ordner für Browserprofil>
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
const app = process.argv[2], tmp = process.argv[3], edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const w = ms => new Promise(r => setTimeout(r, ms)), srv = spawn(process.execPath, [app + '/scripts/serve.mjs'], { env: { ...process.env, PORT: '8742' } });
const br = spawn(edge, ['--headless=new', '--remote-debugging-port=9377', '--user-data-dir=' + mkdtempSync(tmp + '/edge-'), '--window-size=400,850', 'about:blank']);
const stopp = setTimeout(() => { console.log('Zeit abgelaufen'); ende(1); }, 50000); let ws;
const ende = async c => { clearTimeout(stopp); try { ws.send(JSON.stringify({ id: 9999, method: 'Browser.close' })); } catch {} srv.kill(); await w(800); br.kill(); process.exit(c); };
try {
  let t; for (let k = 0; k < 60 && !t; k++) { await w(200); t = await fetch('http://127.0.0.1:9377/json').then(r => r.json()).then(l => l.find(x => x.type === 'page')).catch(() => null); }
  ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let n = 0; const offen = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); offen.get(d.id)?.(d.result || d.error); };
  const c = (method, params = {}) => new Promise(r => { offen.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); }), js = async x => (await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.value;
  await c('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await c('Page.navigate', { url: 'http://localhost:8742/?demo=300' }); await w(1500); await js("document.addEventListener('lostpointercapture',e=>(window.lpc=(window.lpc||[]),lpc.push(e.target.className||e.target.tagName)),true);location.hash='#/traum/dt5'"); await w(700);
  const F = () => js("document.querySelector('.blattseite:not([inert]) footer span').textContent+' oben '+Math.round(document.querySelector('.blattseite:not([inert]) .blattrolle').scrollTop)");
  const wisch = async (x1, y1, x2, y2, ms = 160, extra) => { const p = (x, y) => [{ x, y }]; await c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(x1, y1) }); for (let k = 1; k <= 10; k++) { await w(ms / 10); await c('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(x1 + (x2 - x1) * k / 10, y1 + (y2 - y1) * k / 10) }); } await c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await w(800); return F(); };
  console.log('Start       ', await F()); console.log('links       ', await wisch(330, 380, 90, 400)); console.log('links schräg', await wisch(330, 380, 120, 480)); console.log('rechts      ', await wisch(80, 380, 320, 390)); console.log('kurz/langsam', await wisch(330, 380, 270, 380, 600)); console.log('kurz/schnell', await wisch(330, 380, 250, 380, 60));
  await js("document.querySelector('.blattseite:not([inert]) .blatttext').textContent='Wort '.repeat(900)"); console.log('senkrecht   ', await wisch(200, 650, 215, 300)); console.log('danach links', await wisch(330, 380, 90, 400)); console.log('Tippen: Menü', await js("document.querySelector('#buch').className"), await wisch(200, 600, 200, 600, 30), await js("document.querySelector('#buch').className"));
  console.log('abgegeben von', JSON.stringify(await js('window.lpc'))); await ende(0);
} catch (x) { console.log('Fehler', x.message); await ende(1); }
