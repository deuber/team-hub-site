// Demo video: a local still picture with a play button. The video file is on this site (no YouTube),
// and it loads only after the visitor presses play, when a <video> player takes the picture's place.
import { statSync } from 'node:fs';
import { browser, checker, rectOf } from './lib.mjs';
const b = await browser(); const { ev, cmd, load, shot } = b; const { check, finish } = checker('Demo video');
const FILE = 'video/coaches-just-coach.mp4';

const seen = [];   // every URL the page asks for
b.on(m => { if (m.method === 'Network.requestWillBeSent') seen.push(m.params.request.url); });
await cmd('Network.enable');
const youtube = () => seen.filter(u => /^https?:\/\/[^/]*(youtube|ytimg|googlevideo)/.test(u));
const mp4 = () => seen.filter(u => u.endsWith('.mp4'));

check('video file is small enough for the site (under 8 MB)', statSync(new URL('../' + FILE, import.meta.url)).size < 8e6, true);

for (const w of [390, 1280]) {
  await load(w); seen.length = 0;
  await ev(`document.getElementById('video').scrollIntoView()`);
  await b.waitFor(`document.querySelector('#vid img').complete && document.querySelector('#vid img').naturalWidth>0`, 'thumbnail loaded');
  check(`${w} no horizontal overflow`, await ev('document.documentElement.scrollWidth<=innerWidth'), true);
  check(`${w} title and line`, await ev(`[document.querySelector('#video h2').textContent, document.querySelector('#video h2+p').textContent]`),
    ['See it in a minute', 'Coaches just coach: roll call and one-tap Share on the phone, while the office does the managing.']);
  check(`${w} right after the intro`, await ev(`document.getElementById('top').nextElementSibling.id`), 'video');
  check(`${w} local thumbnail with alt text`, await ev(`(()=>{const i=document.querySelector('#vid img');return [i.getAttribute('src'), i.alt, i.naturalWidth, i.naturalHeight]})()`),
    ['img/video-thumbnail.jpg', 'Ski Team Hub video: coaches just coach', 1280, 720]);
  check(`${w} player is 16:9 with rounded corners`, await ev(`(()=>{const v=document.getElementById('vid'),r=v.getBoundingClientRect();return [Math.abs(r.width/r.height-16/9)<0.01, getComputedStyle(v).borderTopLeftRadius]})()`), [true, '16px']);
  if (w === 390) check(`390 full width of the content column`, await ev(`Math.round(document.getElementById('vid').getBoundingClientRect().width)`), 390 - 48);
  check(`${w} play button named`, await ev(`(()=>{const p=document.getElementById('vid-play');return [p.tagName, p.textContent, p.getBoundingClientRect().height>=44]})()`),
    ['BUTTON', 'Play the video (1 minute)', true]);
  check(`${w} narration credit under the video`, await ev(`(()=>{const c=document.getElementById('vid-credit');return [c.textContent, c.previousElementSibling.id]})()`), ['Narration voice: Piper (Joe voice, CC0).', 'vid']);
  check(`${w} note under the credit`, await ev(`(()=>{const n=document.getElementById('vid-note');return [n.textContent, n.previousElementSibling.id]})()`),
    ["This video shows the big picture: what Ski Team Hub does and why it's different. I'm updating the app often right now, so some screens in the live demo may look a little different.", 'vid-credit']);
  check(`${w} no links in the video section`, await ev(`document.querySelectorAll('#video a').length`), 0);
  check(`${w} before play: no player, video file not loaded`, [await ev(`document.querySelectorAll('#vid video, iframe').length`), mp4()], [0, []]);
  await shot(`${w}-video`, await ev(rectOf('#video')));

  const before = await ev(`Math.round(document.getElementById('vid').getBoundingClientRect().height)`);
  await ev(`document.getElementById('vid-play').click()`);
  await b.waitFor(`document.querySelector('#vid video')`, 'player appears');
  check(`${w} after play: the site's own video, with controls, focused, same size`, await ev(`(()=>{const v=document.querySelector('#vid video');return [v.getAttribute('src'), v.controls, v.playsInline, v.getAttribute('poster'), v.title, document.getElementById('vid-play'), document.activeElement===v, Math.round(document.getElementById('vid').getBoundingClientRect().height)]})()`),
    [FILE, true, true, 'img/video-thumbnail.jpg', 'Ski Team Hub video: coaches just coach', null, true, before]);
  check(`${w} nothing from YouTube, ever`, youtube(), []);
}
check('no page errors', b.errors, []);
b.close(); finish();
