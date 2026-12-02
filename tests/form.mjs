// Demo request form. Requests to docs.google.com are intercepted, so nothing is ever sent to the real Google Form.
import { browser, checker, sleep } from './lib.mjs';
const b = await browser(); const { ev, cmd, load, shot } = b; const { check, finish } = checker('Demo request form');
const GF = 'https://docs.google.com/forms/d/e/1FAIpQLSe1DMN6TilbQ_fRjMVvfwYNQpElvY3ozRbwdsL5BJEX5S6D5w/formResponse';
const reqs = []; let mode = 'ok';
b.on(m => {
  if (m.method !== 'Fetch.requestPaused') return;
  const r = m.params.request; reqs.push({ url: r.url, method: r.method, body: r.postData });
  if (mode === 'ok') cmd('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, body: Buffer.from('ok').toString('base64') });
  else {
    const fail = () => cmd('Fetch.failRequest', { requestId: m.params.requestId, errorReason: 'InternetDisconnected' });
    if (mode === 'slow-fail') setTimeout(fail, 600); else fail();
  }
});
await cmd('Fetch.enable', { patterns: [{ urlPattern: '*docs.google.com*' }] });
const fill = o => ev(`(()=>{const f=document.getElementById('dr-form');${Object.entries(o).map(([k, v]) => `f.${k}.value=${JSON.stringify(v)};`).join('')}})()`);
const role = v => ev(`document.getElementById('dr-role').value=${JSON.stringify(v)}`);
const submit = () => ev(`document.getElementById('dr-submit').click()`);
const state = () => ev(`[document.getElementById('dr-done').hidden, document.getElementById('dr-error').hidden, document.getElementById('dr-error').textContent]`);
const decode = body => decodeURIComponent(body.replace(/\+/g, ' '));
const ERR = "Sorry, your request didn't send. Please try again, or email hello@skiteamhub.com.";

for (const w of [390, 1280]) {
  await load(w); reqs.length = 0; mode = 'ok';
  check(`${w} fits`, await ev('document.documentElement.scrollWidth<=innerWidth'), true);
  check(`${w} bring links`, await ev(`[...document.querySelectorAll('a')].filter(a=>a.textContent==='Bring Ski Team Hub to your club').map(a=>a.getAttribute('href')+'|'+a.target)`), ['#demo-request|']);
  check(`${w} role options`, await ev(`[...document.querySelectorAll('#dr-role option')].map(o=>o.value)`), ['', 'Club Director', 'Coach', 'Office/admin', 'Parent', 'Other']);
  check(`${w} controls >=48px`, await ev(`[...document.querySelectorAll('#dr-form input:not([type=checkbox]):not(#dr-website), #dr-form select, #dr-submit, .dr-check span')].filter(e=>e.getBoundingClientRect().height<48).length`), 0);
  check(`${w} honeypot offscreen`, await ev(`document.querySelector('.dr-hp').getBoundingClientRect().right<0`), true);

  // validation
  await submit(); await sleep(300);
  check(`${w} empty blocked`, [reqs.length, await ev(`document.activeElement.id`)], [0, 'dr-name']);
  await fill({ name: 'Test', email: 'not-an-email', club: 'Club' }); await role('Coach'); await submit(); await sleep(300);
  check(`${w} bad email blocked`, [reqs.length, await ev(`document.activeElement.id`)], [0, 'dr-email']);
  await fill({ email: 'a@b.co' });
  await ev(`document.querySelectorAll('input[name=interest]').forEach(b=>{b.checked=false;b.dispatchEvent(new Event('change'))})`);
  await submit(); await sleep(300);
  check(`${w} no interest blocked`, reqs.length, 0);
  await ev(`['Pilot for my club','Try Demo'].forEach(v=>{const b=document.querySelector('input[value="'+v+'"]');b.checked=true;b.dispatchEvent(new Event('change'))})`);

  // network failure, then a successful retry
  mode = 'fail'; await submit(); await sleep(800);
  check(`${w} failure shows error`, await state(), [true, false, ERR]);
  check(`${w} button re-enabled`, await ev(`[document.getElementById('dr-submit').disabled, document.getElementById('dr-submit').textContent]`), [false, 'Send request']);
  mode = 'ok'; reqs.length = 0; await submit(); await sleep(800);
  check(`${w} one request`, reqs.length, 1);
  check(`${w} request fields`, reqs[0] && [reqs[0].method, reqs[0].url, decode(reqs[0].body)],
    ['POST', GF, 'entry.1810121834=Test&entry.1266354845=a@b.co&entry.538195223=Club&entry.467391896=Coach&entry.1633690277=Try Demo&entry.1633690277=Pilot for my club']);
  check(`${w} thank-you after retry (old error hidden and cleared)`, [await state(), await ev(`[document.activeElement.id, document.getElementById('dr-done').textContent.trim().replace(/\\s+/g,' ')]`)],
    [[false, true, ''], ['dr-done', "Request sent Thanks — I'll email you the demo link and passcode within a day."]]);

  // second failure is announced again: the alert's text is re-inserted, not just un-hidden
  await load(w); mode = 'fail';
  await fill({ name: 'R', email: 'r@x.co', club: 'C' }); await role('Coach');
  await submit(); await sleep(800); mode = 'slow-fail'; await submit(); await sleep(100);
  check(`${w} error cleared while resending`, await ev(`[document.getElementById('dr-error').hidden, document.getElementById('dr-error').textContent]`), [true, '']);
  await sleep(700);
  check(`${w} second failure shows error`, await state(), [true, false, ERR]);
  mode = 'ok';

  // Pilot only -> walkthrough message
  await load(w); reqs.length = 0;
  await fill({ name: 'P', email: 'p@x.co', club: 'C' }); await role('Coach'); await submit(); await sleep(800);
  check(`${w} pilot-only thank-you`, [reqs.length, await ev(`document.getElementById('dr-done-text').textContent`)], [1, "Thanks — I'll reply within a day from hello@skiteamhub.com."]);

  // arriving via "Try the live demo" -> Try Demo only -> demo message
  await load(w); reqs.length = 0;
  await ev(`document.querySelector('a[data-interest="Try Demo"]').click()`); await sleep(300);
  await fill({ name: 'T', email: 't@x.co', club: 'C' }); await role('Parent'); await submit(); await sleep(800);
  check(`${w} try-button thank-you`, [reqs[0] && decode(reqs[0].body).split('&').filter(x => x.startsWith('entry.1633690277')), await ev(`document.getElementById('dr-done-text').textContent`)],
    [['entry.1633690277=Try Demo'], "Thanks — I'll email you the demo link and passcode within a day."]);

  // honeypot: nothing sent, fake success
  await load(w); reqs.length = 0;
  await fill({ name: 'Bot', email: 'bot@x.co', club: 'X', website: 'http://spam' }); await role('Other'); await submit(); await sleep(600);
  check(`${w} honeypot: no request, fake success`, [reqs.length, (await state())[0]], [0, false]);

  // hero button scrolls so the section starts right under the (now compact) sticky header
  await load(w);
  await ev(`[...document.querySelectorAll('#top a')].find(a=>a.textContent==='Bring Ski Team Hub to your club').click()`); await sleep(1500);
  const pos = await ev(`(()=>{const s=document.getElementById('demo-request').getBoundingClientRect().top, h=document.querySelector('header').getBoundingClientRect().bottom;return [location.hash, Math.abs(s-h)<=2]})()`);
  check(`${w} hero button scrolls form to just under the header`, pos, ['#demo-request', true]);
  await shot(`${w}-form`, await ev(`(()=>{const r=document.getElementById('demo-request').getBoundingClientRect();return {x:0,y:r.top+scrollY,width:innerWidth,height:r.height}})()`));
}
check('nothing reached Google', reqs.every(r => r.url.startsWith('https://docs.google.com')), true);
check('no JS errors', b.errors, []);
b.close(); finish();
