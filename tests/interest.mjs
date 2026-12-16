// Every button that leads to the demo request form scrolls there and ticks the matching interest.
import { browser, checker, sleep } from './lib.mjs';
const b = await browser(); const { ev, load } = b; const { check, finish } = checker('Buttons to the request form');
const ticked = () => ev(`[...document.querySelectorAll('#dr-form input[name=interest]')].filter(b=>b.checked).map(b=>b.value)`);
for (const w of [390, 1280]) {
  await load(w);
  check(`${w} default interest`, await ticked(), ['Pilot for my club']);
  // header, hero (2), "See it for yourself"
  check(`${w} buttons`, await ev(`[...document.querySelectorAll('a[data-interest]')].map(a=>a.textContent+'→'+a.getAttribute('href'))`),
    ['Try the live demo→#demo-request', 'Try the live demo→#demo-request', 'Bring Ski Team Hub to your club→#demo-request', 'Try it in the demo→#demo-request', 'Try the live demo→#demo-request']);
  check(`${w} nothing opens the Google Form directly`, await ev(`[...document.querySelectorAll('a[href*="docs.google.com"]')].length`), 0);
  const n = await ev(`document.querySelectorAll('a[data-interest]').length`);
  for (let i = 0; i < n; i++) {
    const label = await ev(`(()=>{const a=document.querySelectorAll('a[data-interest]')[${i}];const t=a.textContent+(a.classList.contains('nav-demo')?' (header)':'');a.click();return t})()`);
    await sleep(1200);
    const want = label.startsWith('Try') ? ['Try Demo'] : ['Pilot for my club'];
    check(`${w} #${i} ${label}`, [await ticked(), await ev('location.hash'), await ev(`document.getElementById('demo-request').getBoundingClientRect().top < innerHeight`)], [want, '#demo-request', true]);
  }
}
check('no JS errors', b.errors, []);
b.close(); finish();
