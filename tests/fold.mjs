// Header fits and both hero buttons are visible without scrolling, from small phones to laptop.
import { browser, checker, sleep } from './lib.mjs';
const b = await browser(); const { ev, load, shot } = b; const { check, finish } = checker('Header and fold');
const SIZES = [[320, 568], [360, 640], [375, 667], [390, 664], [414, 736], [430, 932], [640, 800], [1280, 800]];
const measure = `(()=>{const hero=t=>[...document.querySelectorAll('#top a')].find(a=>a.textContent===t).getBoundingClientRect();
  const n=document.querySelector('.nav-demo').getBoundingClientRect(), ic=document.querySelector('.logo-icon').getBoundingClientRect();
  const a=hero('Try the live demo'), c=hero('Bring Ski Team Hub to your club');
  return {fits:document.documentElement.scrollWidth<=innerWidth, navInside:n.right<=innerWidth, navOneLine:n.height<=50,
    icon:Math.round(ic.width), bothVisible:a.bottom<=innerHeight&&c.bottom<=innerHeight}})()`;
for (const [w, h] of SIZES) {
  await load(w, h, 2);
  const top = await ev(measure);
  check(`${w}x${h} top: header fits, 40px icon, both hero buttons above the fold`, top, { fits: true, navInside: true, navOneLine: true, icon: 40, bothVisible: true });
  await shot(`fold-${w}x${h}`);
  await ev('scrollTo(0,2000)'); await sleep(400);
  const { bothVisible, ...scrolled } = await ev(measure);
  check(`${w}x${h} scrolled: header fits, 36px icon`, scrolled, { fits: true, navInside: true, navOneLine: true, icon: 36 });
}
b.close(); finish();
