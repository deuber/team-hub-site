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
    q.method === 'HEAD' ? checks++ : pages++;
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
// Come back to the page, and say how many times it was loaded and checked because of that.
const comeBack = async () => {
  const p = pages, c = checks;
  await ev(`document.dispatchEvent(new Event('visibilitychange'))`); await sleep(700);
  return [pages - p, checks - c];
};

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

newVersion(); await ev(`document.getElementById('vid2-play').click()`);
check('video open: left alone', await comeBack(), [0, 0]);
await open(); newVersion();
await ev(`(()=>{const f=document.querySelector('#dr-form input:not([type=checkbox]):not([type=hidden])');f.value='A';})()`);
check('form started: left alone', await comeBack(), [0, 0]);
await open(); newVersion(); await ev(`document.getElementById('dr-done').hidden=false`);
check('thank-you message showing: left alone', await comeBack(), [0, 0]);

await open(); newVersion(); down = true;
check('no connection: keeps the page', [await comeBack(), await ev(`!!document.getElementById('vid2')`)], [[0, 0], true]);
down = false;

await cmd('Network.clearBrowserCache'); await open(); stale = changed; newVersion();
check('server still handing out the old page: one reload, not a loop', [(await comeBack())[0], (await comeBack())[0]], [1, 0]);
stale = 0;

await cmd('Page.removeScriptToEvaluateOnNewDocument', { identifier });
for (const w of [390, 1280]) {
  await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: 844, deviceScaleFactor: 1, mobile: w < 900 });
  for (const [id, vid] of [['moving-up', 'vid2'], ['headcount-video', 'vid3']]) {
    await open(HOME + '#' + id); await ev('document.fonts.ready.then(() => true)'); await sleep(1200);
    check(`${w} #${id}: heading below the header, movie on screen`, await ev(`(()=>{const t=id=>document.getElementById(id).getBoundingClientRect(),h=document.querySelector('.th-header').getBoundingClientRect().bottom;return [t('${id}').top>=h, t('${id}').top<h+60, t('${vid}').bottom<=innerHeight]})()`), [true, true, true]);
  }
}
check('no page errors', b.errors, []);
b.close(); server.closeAllConnections(); server.close(); finish();
