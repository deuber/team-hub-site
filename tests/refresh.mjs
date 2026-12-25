// Opened from a home-screen icon there's no reload button, so the page checks for a newer version itself.
// A small local server plays the site, with a "last changed" time the test can move forward.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { browser, checker, sleep } from './lib.mjs';

const root = new URL('../', import.meta.url);
let changed = Date.UTC(2026, 0, 1), pages = 0, checks = 0, down = false, stale = 0;
const server = createServer(async (q, r) => {
  const path = q.url.split('?')[0];
  if (path === '/') {
    if (down) return q.socket.destroy();
    if (q.method === 'HEAD') checks++; else if (q.headers['sec-fetch-mode'] === 'navigate') pages++;   // pages: real page loads only
    const time = q.method === 'GET' && stale ? stale : changed;   // stale: a server still handing out the old page
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'last-modified': new Date(time).toUTCString(), 'cache-control': 'max-age=600' });
    return r.end(q.method === 'HEAD' ? undefined : await readFile(new URL('index.html', root)));
  }
  try {
    const body = await readFile(fileURLToPath(new URL('.' + path, root)));
    r.writeHead(200, { 'content-type': path.endsWith('.mp4') ? 'video/mp4' : path.endsWith('.svg') ? 'image/svg+xml' : 'image/jpeg' }); r.end(body);
  } catch { r.writeHead(404); r.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const HOME = `http://127.0.0.1:${server.address().port}/`;

const b = await browser(); const { ev, cmd } = b; const { check, finish } = checker('Home-screen refresh');
await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
const open = async (url = HOME) => {
  await cmd('Page.navigate', { url: 'about:blank' });
  const loaded = b.nextEvent('Page.loadEventFired'); await cmd('Page.navigate', { url }); await loaded; await sleep(300);
};
const newVersion = () => { changed += 60000; };
// Leave for some minutes and come back; says how many times the page was loaded and checked because of that.
const comeBack = async (minutes = 1) => {
  const p = pages, c = checks;
  await ev(`window.__vis='hidden';document.dispatchEvent(new Event('visibilitychange'));window.__skip=(window.__skip||0)+${minutes * 60000};window.__vis='';document.dispatchEvent(new Event('visibilitychange'))`);
  await sleep(700);
  return [pages - p, checks - c];
};
// The test's own clock and visibility, and a retry that takes 1 second in place of a minute.
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const real=Object.getOwnPropertyDescriptor(Document.prototype,'visibilityState').get,now=Date.now.bind(Date),st=window.setTimeout.bind(window);Date.now=()=>now()+(window.__skip||0);window.setTimeout=(f,ms,...a)=>st(f,ms===60000?1000:ms,...a);Object.defineProperty(document,'visibilityState',{get:()=>window.__vis||real.call(document)})})()` });

await open(); newVersion();
check('ordinary tab: never checks or reloads', await comeBack(), [0, 0]);

const { result: { identifier } } = await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator, 'standalone', { value: true })` });
await cmd('Network.enable'); await cmd('Network.clearBrowserCache');
await open();
check('from the icon, nothing new: checks, no reload', await comeBack(), [0, 1]);
newVersion();
check('newer version: reloads once (and checks again after)', await comeBack(), [1, 2]);
check('then settled', await comeBack(), [0, 1]);

newVersion();
await open();   // the phone's own 10-minute copy is now old
check('opened with an old copy: gets the new one', await ev('Date.parse(document.lastModified)'), changed);

await cmd('Runtime.evaluate', { expression: `document.getElementById('vid2-play').click()`, userGesture: true });   // a real tap: sound may play
await b.waitFor(`(()=>{const v=document.querySelector('#vid2 video');return v&&!v.paused&&v.currentTime>0})()`, 'movie playing'); newVersion();
check('movie playing: left alone, even after a long time', await comeBack(30), [0, 0]);
await ev(`document.querySelector('#vid2 video').pause()`);
check('movie paused, back soon: keeps its place', await comeBack(2), [0, 0]);
check('movie paused, back after 15 minutes: gets the new version', (await comeBack(15))[0], 1);

await open(); await ev(`[...document.querySelectorAll('.th-header a, .th-header button')].find(x=>/Try the live demo/.test(x.textContent)).click()`); await sleep(900); newVersion();
check('"Try the live demo" tapped, nothing typed: gets the new version', (await comeBack())[0], 1);
await open(); newVersion();
await ev(`(()=>{const f=document.querySelector('#dr-form input:not([type=checkbox]):not([type=hidden])');f.value='A';})()`);
check('something typed in the form: left alone, even after a long time', await comeBack(30), [0, 0]);
await open(); newVersion(); await ev(`document.getElementById('dr-done').hidden=false`);
check('thank-you message, back soon: left alone', await comeBack(2), [0, 0]);
check('thank-you message, back after 15 minutes: gets the new version', (await comeBack(15))[0], 1);

await open(); newVersion(); down = true;
check('no connection: keeps the page', [await comeBack(), await ev(`!!document.getElementById('vid2')`)], [[0, 0], true]);
down = false;

await cmd('Network.clearBrowserCache'); await open(); stale = changed; newVersion();
check('server still handing out the old page: no pointless reload', (await comeBack())[0], 0);
stale = 0; { const p = pages; await sleep(1500);
check('and gets the new one by itself a minute later', [pages - p, await ev('Date.parse(document.lastModified)')], [1, changed]); }

await cmd('Page.removeScriptToEvaluateOnNewDocument', { identifier });
for (const w of [390, 1280]) {
  await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 900 });
  await open(HOME + '#moving-up'); await ev('document.fonts.ready.then(() => true)'); await sleep(1200);
  check(`${w} #moving-up: heading below the header, movie on screen`, await ev(`(()=>{const t=id=>document.getElementById(id).getBoundingClientRect(),h=document.querySelector('.th-header').getBoundingClientRect().bottom;return [t('moving-up').top>=h, t('moving-up').top<h+60, t('vid2').bottom<=innerHeight]})()`), [true, true, true]);
}
check('no page errors', b.errors, []);
b.close(); server.closeAllConnections(); server.close(); finish();
