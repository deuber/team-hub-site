// Hero roll call preview, headcount preview, role tabs and sticky header, at 390px and 1280px.
import { browser, checker, sleep, rectOf } from './lib.mjs';
const b = await browser(); const { ev, cmd, load, shot } = b; const { check, finish } = checker('Interactions');
const key = async k => { for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: { ArrowRight: 39, ArrowLeft: 37, End: 35, Home: 36 }[k] }); };
const banner = () => ev(`document.getElementById('rc-banner').textContent`);
const click = sel => ev(`document.querySelector(${JSON.stringify(sel)}).click()`);

for (const w of [390, 1280]) {
  await load(w);
  check(`${w} no horizontal overflow`, await ev('document.documentElement.scrollWidth<=innerWidth'), true);
  check(`${w} buttons >=44px`, await ev(`[...document.querySelectorAll('.th button')].filter(b=>b.offsetParent).filter(b=>b.getBoundingClientRect().height<44).map(b=>b.textContent)`), []);
  check(`${w} hidden things not rendered`, await ev(`[...document.querySelectorAll('.th [hidden]')].filter(e=>e.getClientRects().length).length`), 0);
  await shot(`${w}-hero`, await ev(rectOf('#rc')));

  // roll call
  check(`${w} initial counts`, await ev(`document.getElementById('rc-counts').textContent`), '1 present1 late0 absent3 to mark');
  await click('.rc-row[data-i="0"] [data-v=present]');
  check(`${w} toggle clears`, await ev(`document.querySelector('.rc-row[data-i="0"] [data-v=present]').getAttribute('aria-pressed')`), 'false');
  check(`${w} nudge before use`, await ev(`document.getElementById('rc-signal').classList.contains('rc-nudge')`), true);
  await click('#rc-signal');
  check(`${w} nudge gone after use`, await ev(`document.getElementById('rc-signal').classList.contains('rc-nudge')`), false);
  await click('.rc-row[data-i="2"] [data-v=absent]');
  await click('.rc-row[data-i="3"] [data-v=late]');
  check(`${w} offline banner`, await banner(), 'No cell service · 2 athletes waitingSaved on phone');
  await click('#rc-rest');
  check(`${w} rest offline banner`, await banner(), 'No cell service · 4 athletes waitingSaved on phone');
  check(`${w} undo shown`, await ev(`[!document.getElementById('rc-undo').hidden, document.getElementById('rc-undo-text').textContent]`), [true, '2 athletes marked present']);
  await shot(`${w}-hero-offline`, await ev(rectOf('#rc')));
  await click('#rc-undo-btn');
  check(`${w} undo restores`, [await ev(`document.getElementById('rc-counts').textContent`), await banner()], ['0 present2 late1 absent2 to mark', 'No cell service · 2 athletes waitingSaved on phone']);
  await click('#rc-signal');
  check(`${w} sending`, await banner(), 'Sending…');
  await sleep(1400);   // sent at 1.2s
  check(`${w} sent`, [await banner(), await ev(`document.getElementById('rc-banner').className`)], ['✓ 2 marks sent', 'rc-banner is-sent']);
  await shot(`${w}-hero-sent`, await ev(rectOf('#rc')));
  await sleep(2500);   // 3.9s: still showing (fades at 4.2s)
  check(`${w} sent still showing ~3s`, await ev(`document.getElementById('rc-banner').hidden`), false);
  await sleep(500);    // 4.4s: fading
  check(`${w} fading`, await ev(`document.getElementById('rc-banner').classList.contains('is-fading')`), true);
  await sleep(600);    // 5.0s: gone (hidden at 4.6s)
  check(`${w} banner cleared`, await ev(`document.getElementById('rc-banner').hidden`), true);
  await click('#rc-reset');
  check(`${w} nudge stays off after reset`, await ev(`document.getElementById('rc-signal').classList.contains('rc-nudge')`), false);
  check(`${w} reset`, await ev(`document.getElementById('rc-counts').textContent`), '1 present1 late0 absent3 to mark');

  // headcount
  await click('#hc-start');
  check(`${w} hc started`, await ev(`[document.getElementById('hc-summary').textContent, document.activeElement.id]`), ['0 of 3 groups confirmed · 3 waiting', 'hc-summary']);
  await click('.hc-group[data-g="0"] [data-v=here]');
  await click('.hc-group[data-g="1"] [data-v=here]');
  await click('.hc-group[data-g="2"] [data-v=missing]');
  check(`${w} hc summary`, await ev(`document.getElementById('hc-summary').textContent`), '2 of 3 groups confirmed · 1 needs follow-up');
  check(`${w} hc meeting point`, await ev(`document.querySelector('.hc-group[data-g="0"] .hc-meet').textContent`), 'Meeting point: Top of Falcon chair, 2:30 PM');
  check(`${w} hc no pin yet`, await ev(`document.querySelector('.hc-group[data-g="0"] .hc-pin').hidden`), true);
  await click('.hc-group[data-g="0"] .hc-share');
  check(`${w} hc pin`, await ev(`[document.querySelector('.hc-group[data-g="0"] .hc-pin').hidden, document.querySelector('.hc-group[data-g="0"] .hc-pin').textContent, document.querySelector('.hc-group[data-g="0"] .hc-share').getAttribute('aria-pressed'), document.querySelector('.hc-group[data-g="1"] .hc-pin').hidden]`), [false, '📍 Coach · Shared just now · accurate to about 20 m · gone in 2 hours · Open in Maps', 'true', true]);
  check(`${w} hc share keeps status`, await ev(`document.getElementById('hc-summary').textContent`), '2 of 3 groups confirmed · 1 needs follow-up');
  await shot(`${w}-headcount`, await ev(rectOf('#hc')));
  await click('#hc-reset');
  check(`${w} hc reset`, await ev(`[document.getElementById('hc-live').hidden, document.activeElement.id]`), [true, 'hc-start']);
  await click('#hc-start');
  check(`${w} hc reset clears pins`, await ev(`[...document.querySelectorAll('.hc-pin')].every(p => p.hidden && p.textContent === '') && [...document.querySelectorAll('.hc-share')].every(b => b.getAttribute('aria-pressed') === 'false')`), true);
  await click('#hc-reset');

  // role tabs, keyboard
  await ev(`document.getElementById('rs-tab-coach').focus()`);
  await key('ArrowRight');
  check(`${w} arrow -> office`, await ev(`[document.activeElement.id, document.getElementById('rs-panel-office').hidden, document.getElementById('rs-panel-coach').hidden]`), ['rs-tab-office', false, true]);
  await key('ArrowLeft'); await key('ArrowLeft');
  check(`${w} wrap -> parent`, await ev(`document.activeElement.id`), 'rs-tab-parent');
  await key('Home');
  check(`${w} home -> coach`, await ev(`document.activeElement.id`), 'rs-tab-coach');

  // sticky, compact header
  await ev(`scrollTo(0, 2000)`); await sleep(300);
  check(`${w} header sticky+compact`, await ev(`[document.querySelector('header').getBoundingClientRect().top, document.querySelector('header').classList.contains('th-compact')]`), [0, true]);
  check(`${w} compact header <=56px`, await ev(`document.querySelector('header').getBoundingClientRect().height<=56`), true);
}
check('no JS errors', b.errors, []);
b.close(); finish();
