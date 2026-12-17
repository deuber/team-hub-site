// Demo request form. Requests to docs.google.com are intercepted, so nothing is ever sent to the real Google Form.
// No fixed sleeps: each step waits for what the page does (focus moves, the thank-you or error appears, scrolling ends).
import { browser, checker } from './lib.mjs';
const b = await browser(); const { ev, cmd, load, shot } = b; const { check, finish } = checker('Demo request form');
const GF = 'https://docs.google.com/forms/d/e/1FAIpQLSe1DMN6TilbQ_fRjMVvfwYNQpElvY3ozRbwdsL5BJEX5S6D5w/formResponse';

// Fake network for Google: 'ok' answers 200, 'fail' fails at once, 'hold' keeps the request open until release().
const reqs = []; let mode = 'ok'; let held = null;
b.on(m => {
  if (m.method !== 'Fetch.requestPaused') return;
  const r = m.params.request; reqs.push({ url: r.url, method: r.method, body: r.postData });
  const fail = () => cmd('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'InternetDisconnected' });
  if (mode === 'ok') cmd('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, body: Buffer.from('ok').toString('base64') });
  else if (mode === 'hold') held = fail;
  else fail();
});
await cmd('Fetch.enable', { patterns: [{ urlPattern: '*docs.google.com*' }] });
// Resolves true when the next Google request is intercepted (false after 5s).
const reqArrives = () => Promise.race([b.nextEvent('Fetch.requestPaused', 5000).then(() => true), new Promise(r => setTimeout(() => r(false), 5000))]).catch(() => false);

// A wait that becomes a FAIL line (with the reason) instead of crashing the suite.
const until = (name, expr) => b.waitFor(expr, name).then(() => true, e => { check(name, e.message, 'condition met'); return false; });
const fill = o => ev(`(()=>{const f=document.getElementById('dr-form');${Object.entries(o).map(([k, v]) => `f.${k}.value=${JSON.stringify(v)};`).join('')}})()`);
const role = v => ev(`document.getElementById('dr-role').value=${JSON.stringify(v)}`);
const submit = () => ev(`document.getElementById('dr-submit').click()`);
const state = () => ev(`[document.getElementById('dr-done').hidden, document.getElementById('dr-error').hidden, document.getElementById('dr-error').textContent]`);
// The submit handler runs synchronously: if validation blocks it, the button never changes to "Sending…".
const notSending = () => ev(`document.getElementById('dr-submit').textContent==='Send request' && !document.getElementById('dr-submit').disabled`);
const DONE_SHOWN = `!document.getElementById('dr-done').hidden`;
const ERROR_SHOWN = `!document.getElementById('dr-error').hidden`;
const video = () => ev(`(()=>{const v=document.getElementById('dr-done-video');return v.hidden?'hidden':v.textContent+'|'+v.querySelector('a').getAttribute('href')})()`);
const VIDEO = 'While you wait, watch the 1-minute video.|#video';
const decode = body => decodeURIComponent(body.replace(/\+/g, ' '));
const ERR = "Sorry, your request didn't send. Please try again, or email hello@skiteamhub.com.";

for (const w of [390, 1280]) {
  await load(w); reqs.length = 0; mode = 'ok';
  check(`${w} fits`, await ev('document.documentElement.scrollWidth<=innerWidth'), true);
  check(`${w} bring links`, await ev(`[...document.querySelectorAll('a')].filter(a=>a.textContent==='Bring Ski Team Hub to your club').map(a=>a.getAttribute('href')+'|'+a.target)`), ['#demo-request|']);
  check(`${w} role options`, await ev(`[...document.querySelectorAll('#dr-role option')].map(o=>o.value)`), ['', 'Club Director', 'Coach', 'Office/admin', 'Parent', 'Other']);
  check(`${w} controls >=48px`, await ev(`[...document.querySelectorAll('#dr-form input:not([type=checkbox]):not(#dr-website), #dr-form select, #dr-submit, .dr-check span')].filter(e=>e.getBoundingClientRect().height<48).length`), 0);
  check(`${w} honeypot offscreen`, await ev(`document.querySelector('.dr-hp').getBoundingClientRect().right<0`), true);

  // validation: each blocked submit moves focus to the problem field and never starts sending
  await submit();
  check(`${w} empty blocked`, [await notSending(), await ev(`document.activeElement.id`)], [true, 'dr-name']);
  await fill({ name: 'Test', email: 'not-an-email', club: 'Club' }); await role('Coach'); await submit();
  check(`${w} bad email blocked`, [await notSending(), await ev(`document.activeElement.id`)], [true, 'dr-email']);
  await fill({ email: 'a@b.co' });
  await ev(`document.querySelectorAll('input[name=interest]').forEach(b=>{b.checked=false;b.dispatchEvent(new Event('change'))})`);
  await submit();
  check(`${w} no interest blocked`, [await notSending(), await ev(`document.activeElement.name`)], [true, 'interest']);
  check(`${w} nothing sent while blocked`, reqs.length, 0);
  await ev(`['Pilot for my club','Try Demo'].forEach(v=>{const b=document.querySelector('input[value="'+v+'"]');b.checked=true;b.dispatchEvent(new Event('change'))})`);

  // network failure, then a successful retry
  mode = 'fail'; await submit();
  if (await until(`${w} error appears after failure`, ERROR_SHOWN)) check(`${w} failure shows error`, await state(), [true, false, ERR]);
  check(`${w} button re-enabled`, await ev(`[document.getElementById('dr-submit').disabled, document.getElementById('dr-submit').textContent]`), [false, 'Send request']);
  mode = 'ok'; reqs.length = 0; await submit();
  if (await until(`${w} thank-you appears`, DONE_SHOWN)) {
    check(`${w} one request`, reqs.length, 1);
    check(`${w} request fields`, reqs[0] && [reqs[0].method, reqs[0].url, decode(reqs[0].body)],
      ['POST', GF, 'entry.1810121834=Test&entry.1266354845=a@b.co&entry.538195223=Club&entry.467391896=Coach&entry.1633690277=Try Demo&entry.1633690277=Pilot for my club']);
    check(`${w} thank-you after retry (old error hidden and cleared)`, [await state(), await ev(`[document.activeElement.id, document.getElementById('dr-done').textContent.trim().replace(/\\s+/g,' ')]`)],
      [[false, true, ''], ['dr-done', "Request sent Thanks — I'll email you the demo link and passcode within a day. While you wait, watch the 1-minute video."]]);
    check(`${w} Try Demo + Pilot: video line shown`, await video(), VIDEO);
  }

  // a second failure is announced again: the alert's text is cleared on resend and re-inserted, not just un-hidden
  await load(w); mode = 'fail';
  await fill({ name: 'R', email: 'r@x.co', club: 'C' }); await role('Coach');
  await submit(); await until(`${w} first error appears`, ERROR_SHOWN);
  mode = 'hold'; held = null;
  const arrived = reqArrives(); await submit();
  // while the resend is held open, the old error must already be hidden and empty
  const reached = await arrived;
  check(`${w} resend reached the network`, reached, true);
  check(`${w} error cleared while resending`, await ev(`[document.getElementById('dr-error').hidden, document.getElementById('dr-error').textContent]`), [true, '']);
  if (held) held();
  if (await until(`${w} second error appears`, ERROR_SHOWN)) check(`${w} second failure shows error`, await state(), [true, false, ERR]);
  mode = 'ok';

  // Pilot only -> walkthrough message
  await load(w); reqs.length = 0;
  await fill({ name: 'P', email: 'p@x.co', club: 'C' }); await role('Coach'); await submit();
  if (await until(`${w} pilot-only thank-you appears`, DONE_SHOWN))
    check(`${w} pilot-only thank-you`, [reqs.length, await ev(`document.getElementById('dr-done-text').textContent`)], [1, "Thanks — I'll reply within a day from hello@skiteamhub.com."]);
  check(`${w} pilot-only: video line shown`, await video(), VIDEO);

  // Just Curious only -> reply message and the video line
  await load(w); reqs.length = 0;
  await ev(`document.querySelectorAll('input[name=interest]').forEach(b=>{b.checked=b.value==='Just Curious';b.dispatchEvent(new Event('change'))})`);
  await fill({ name: 'J', email: 'j@x.co', club: 'C' }); await role('Parent'); await submit();
  if (await until(`${w} curious-only thank-you appears`, DONE_SHOWN))
    check(`${w} curious-only thank-you and video line`, [await ev(`document.getElementById('dr-done-text').textContent`), await video()], ["Thanks — I'll reply within a day from hello@skiteamhub.com.", VIDEO]);

  // arriving via "Try the live demo" -> Try Demo only -> demo message (ticking happens synchronously on click)
  await load(w); reqs.length = 0;
  await ev(`document.querySelector('a[data-interest="Try Demo"]').click()`);
  await fill({ name: 'T', email: 't@x.co', club: 'C' }); await role('Parent'); await submit();
  if (await until(`${w} try-button thank-you appears`, DONE_SHOWN))
    check(`${w} try-button thank-you`, [reqs[0] && decode(reqs[0].body).split('&').filter(x => x.startsWith('entry.1633690277')), await ev(`document.getElementById('dr-done-text').textContent`)],
      [['entry.1633690277=Try Demo'], "Thanks — I'll email you the demo link and passcode within a day."]);
  check(`${w} try-only: no video line`, await video(), 'hidden');

  // honeypot: fake success shown synchronously, nothing sent
  await load(w); reqs.length = 0;
  await fill({ name: 'Bot', email: 'bot@x.co', club: 'X', website: 'http://spam' }); await role('Other'); await submit();
  check(`${w} honeypot: no request, fake success`, [reqs.length, await notSending(), (await state())[0]], [0, true, false]);

  // hero button scrolls so the section starts right under the (now compact) sticky header; wait for scrolling to end
  await load(w);
  // set up the listener first (returning true so the evaluate call doesn't wait on the promise itself)
  await ev(`(window.__scrolled = new Promise(r => addEventListener('scrollend', () => r(true), { once: true })), true)`);
  await ev(`[...document.querySelectorAll('#top a')].find(a=>a.textContent==='Bring Ski Team Hub to your club').click()`);
  const ended = await Promise.race([ev('window.__scrolled'), new Promise(r => setTimeout(() => r(false), 5000))]);
  check(`${w} scrolling ends`, ended, true);
  const pos = await ev(`(()=>{const s=document.getElementById('demo-request').getBoundingClientRect().top, h=document.querySelector('header').getBoundingClientRect().bottom;return [location.hash, Math.abs(s-h)<=2]})()`);
  check(`${w} hero button scrolls form to just under the header`, pos, ['#demo-request', true]);
  await shot(`${w}-form`, await ev(`(()=>{const r=document.getElementById('demo-request').getBoundingClientRect();return {x:0,y:r.top+scrollY,width:innerWidth,height:r.height}})()`));
}
check('nothing reached Google', reqs.every(r => r.url.startsWith('https://docs.google.com')), true);
check('no JS errors', b.errors, []);
b.close(); finish();
