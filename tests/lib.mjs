// Shared helpers: start headless Chrome, drive it over the DevTools protocol, record checks.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const PAGE = process.env.PAGE || pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), '../index.html')).href;
export const SHOTS = process.env.SHOTS ? resolve(process.env.SHOTS) : null;   // optional screenshot folder
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function browser() {
  const profile = mkdtempSync(join(tmpdir(), 'sth-test-'));
  // Port 0 lets Chrome pick a free port, so suites never collide with each other or with a stale Chrome.
  // CHROME_FLAGS adds flags, e.g. --no-sandbox on Linux CI runners.
  const extra = (process.env.CHROME_FLAGS || '').split(/\s+/).filter(Boolean);
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', ...extra,
    '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { await sleep(100); }
  }
  if (!port) { proc.kill(); throw new Error('Chrome did not start (set CHROME to its path)'); }
  process.on('exit', () => proc.kill());   // never leave Chrome running, even if a suite crashes
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(1));   // runner timeout or Ctrl-C
  let target;
  for (let i = 0; i < 50 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch {}
    if (!target) await sleep(100);
  }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = {}; const listeners = []; const errors = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(JSON.stringify(m.params.args));
    if (m.method) [...listeners].forEach(f => f(m));
  };
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async expr => {
    const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(expr + ' => ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result.result.value;
  };
  await cmd('Runtime.enable'); await cmd('Page.enable');
  // Resolves on the next DevTools event with this method (registered before the action that causes it).
  const nextEvent = (method, timeout = 10000) => new Promise((res, rej) => {
    const off = () => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); };
    const t = setTimeout(() => { off(); rej(new Error(`timed out waiting for ${method}`)); }, timeout);
    const f = m => { if (m.method === method) { clearTimeout(t); off(); res(m.params); } };
    listeners.push(f);
  });
  // Polls a page expression until it is truthy; throws with the last value if it never is.
  const waitFor = async (expr, what = expr, timeout = 5000) => {
    const end = Date.now() + timeout; let v;
    while (Date.now() < end) { v = await ev(expr); if (v) return v; await sleep(25); }
    throw new Error(`timed out waiting for ${what} (last value ${JSON.stringify(v)})`);
  };
  // Navigates and waits for the load event and web fonts, so layout is final.
  const load = async (width, height = 844, scale = 1) => {
    await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: width < 900 });
    const loaded = nextEvent('Page.loadEventFired');
    await cmd('Page.navigate', { url: PAGE }); await loaded;
    await ev('document.fonts.ready.then(() => true)');
  };
  const shot = async (name, clip) => {
    if (!SHOTS) return;
    mkdirSync(SHOTS, { recursive: true });
    const r = await cmd('Page.captureScreenshot', clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {});
    writeFileSync(join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64'));
  };
  const close = () => { try { ws.close(); } catch {} proc.kill(); setTimeout(() => rmSync(profile, { recursive: true, force: true }), 500); };
  return { cmd, ev, load, shot, close, errors, waitFor, nextEvent, on: f => listeners.push(f) };
}

export function checker(suite) {
  const results = [];
  const check = (name, got, want) => {
    const ok = JSON.stringify(got) === JSON.stringify(want);
    results.push({ ok, line: `${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : `  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`}` });
    if (process.env.VERBOSE) console.log('  ' + results.at(-1).line);   // live progress
  };
  const finish = () => {
    const failed = results.filter(r => !r.ok).length;
    console.log(`\n${suite}\n` + results.map(r => '  ' + r.line).join('\n') + `\n  ${results.length - failed} passed, ${failed} failed`);
    process.exitCode = failed ? 1 : 0;
    return failed;
  };
  return { check, finish };
}

// Clip rectangle around an element, for screenshots.
export const rectOf = sel => `(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return {x:0,y:Math.max(0,r.top+scrollY-10),width:innerWidth,height:r.height+20}})()`;
