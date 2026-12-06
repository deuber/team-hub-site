// Header fits and both hero buttons are visible without scrolling, from small phones to laptop.
// The hero has almost no spare room on small phones: anything added to it must keep both buttons
// above the fold at 320x568 (smallest iPhone) and 390x664 (390px iPhone with Safari's toolbars showing).
import { browser, checker, sleep } from './lib.mjs';
const b = await browser(); const { ev, load, shot } = b; const { check, finish } = checker('Header and fold');
const SIZES = [[320, 568], [360, 640], [375, 667], [390, 664], [414, 736], [430, 932], [640, 800], [1280, 800]];
const LABEL = { '320x568': ' (smallest phone)', '390x664': ' (iPhone, Safari toolbars showing)' };
const measure = `(()=>{const hero=t=>[...document.querySelectorAll('#top a')].find(a=>a.textContent===t).getBoundingClientRect();
  const n=document.querySelector('.nav-demo').getBoundingClientRect(), ic=document.querySelector('.logo-icon').getBoundingClientRect();
  const a=hero('Try the live demo'), c=hero('Bring Ski Team Hub to your club');
  return {fits:document.documentElement.scrollWidth<=innerWidth, navInside:n.right<=innerWidth, navOneLine:n.height<=50,
    icon:Math.round(ic.width), bothVisible:a.bottom<=innerHeight&&c.bottom<=innerHeight, spare:Math.round(innerHeight-Math.max(a.bottom,c.bottom))}})()`;
for (const [w, h] of SIZES) {
  await load(w, h, 2);
  const { spare, ...top } = await ev(measure);
  if (LABEL[w + 'x' + h]) console.log(`  info ${w}x${h}: ${spare}px to spare below the lower hero button`);
  check(`${w}x${h}${LABEL[w + 'x' + h] || ''} top: header fits, 40px icon, both hero buttons above the fold`, top, { fits: true, navInside: true, navOneLine: true, icon: 40, bothVisible: true });
  await shot(`fold-${w}x${h}`);
  await ev('scrollTo(0,2000)'); await sleep(400);
  const { bothVisible, spare: _, ...scrolled } = await ev(measure);
  check(`${w}x${h} scrolled: header fits, 36px icon`, scrolled, { fits: true, navInside: true, navOneLine: true, icon: 36 });
}
b.close(); finish();
