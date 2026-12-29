// The three videos (coaches just coach; moving up; headcount): a local still picture with a play button each. The files are
// on this site (no YouTube), and each loads only after its own play button is pressed, when a <video> player takes the picture's place.
import { statSync } from 'node:fs';
import { browser, checker, rectOf } from './lib.mjs';
const b = await browser(); const { ev, cmd, load, shot } = b; const { check, finish } = checker('Demo video');
const FILE = 'video/coaches-just-coach.mp4', FILE2 = 'video/moving-up.mp4', FILE3 = 'video/headcount.mp4';

const seen = [];   // every URL the page asks for
b.on(m => { if (m.method === 'Network.requestWillBeSent') seen.push(m.params.request.url); });
await cmd('Network.enable');
const youtube = () => seen.filter(u => /^https?:\/\/[^/]*(youtube|ytimg|googlevideo)/.test(u));
const mp4 = () => seen.filter(u => u.endsWith('.mp4'));

check('video file is small enough for the site (under 8 MB)', statSync(new URL('../' + FILE, import.meta.url)).size < 8e6, true);
check('second video file is under 8 MB too', statSync(new URL('../' + FILE2, import.meta.url)).size < 8e6, true);
check('third video file is under 8 MB too', statSync(new URL('../' + FILE3, import.meta.url)).size < 8e6, true);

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
    ["This video shows the big picture: what Ski Team Hub does and why it's different.", 'vid-credit']);
  check(`${w} the "updating often" note comes last and covers all the videos`, await ev(`(()=>{const n=document.getElementById('videos-note');return [n.textContent, n.previousElementSibling.id, n.nextElementSibling]})()`),
    ["I'm updating the app often right now, so some screens in the live demo may look a little different from these videos.", 'vid3-credit', null]);
  check(`${w} no links in the video section`, await ev(`document.querySelectorAll('#video a').length`), 0);
  check(`${w} before play: no player, video file not loaded`, [await ev(`document.querySelectorAll('#vid video, iframe').length`), mp4()], [0, []]);
  check(`${w} second video: heading, line, credit, in order under the first`, await ev(`(()=>{const h=document.getElementById('moving-up'),v=document.getElementById('vid2');return [h.textContent, h.previousElementSibling.id, h.nextElementSibling.textContent, h.nextElementSibling.nextElementSibling===v, v.nextElementSibling.textContent, getComputedStyle(h).fontSize===getComputedStyle(document.querySelector('#video h2')).fontSize]})()`),
    ['Moving up, with nothing missed', 'vid-note', 'An athlete changes teams, and the parent adds the missing member ID on their phone.', true, 'Narration voice: Piper (Joe voice, CC0).', true]);
  await ev(`document.getElementById('vid2').scrollIntoView()`);
  await b.waitFor(`document.querySelector('#vid2 img').complete && document.querySelector('#vid2 img').naturalWidth>0`, 'second thumbnail loaded');
  check(`${w} second video: its own picture, play button, same size as the first`, await ev(`(()=>{const i=document.querySelector('#vid2 img'),p=document.getElementById('vid2-play'),r=id=>{const x=document.getElementById(id).getBoundingClientRect();return [Math.round(x.width),Math.round(x.height)].join()};return [i.getAttribute('src'), i.alt, i.naturalWidth, i.naturalHeight, i.loading, p.textContent, r('vid')===r('vid2')]})()`),
    ['img/video-thumbnail-moving-up.jpg', 'Ski Team Hub video: moving up, with nothing missed', 1280, 720, 'lazy', 'Play the video (30 seconds)', true]);
  check(`${w} third video: heading, line, credit, in order under the second`, await ev(`(()=>{const h=document.getElementById('headcount-video'),v=document.getElementById('vid3');return [h.textContent, h.previousElementSibling.id, h.nextElementSibling.textContent, h.nextElementSibling.nextElementSibling===v, v.nextElementSibling.id, v.nextElementSibling.textContent, getComputedStyle(h).fontSize===getComputedStyle(document.querySelector('#video h2')).fontSize]})()`),
    ['Every group, accounted for', 'vid2-credit', 'A storm rolls in, the office starts a check-in, and coaches confirm their groups with one tap.', true, 'vid3-credit', 'Narration voice: Piper (Joe voice, CC0).', true]);
  await ev(`document.getElementById('vid3').scrollIntoView()`);
  await b.waitFor(`document.querySelector('#vid3 img').complete && document.querySelector('#vid3 img').naturalWidth>0`, 'third thumbnail loaded');
  check(`${w} third video: its own picture, play button, same size as the first`, await ev(`(()=>{const i=document.querySelector('#vid3 img'),p=document.getElementById('vid3-play'),r=id=>{const x=document.getElementById(id).getBoundingClientRect();return [Math.round(x.width),Math.round(x.height)].join()};return [i.getAttribute('src'), i.alt, i.naturalWidth, i.naturalHeight, i.loading, p.textContent, r('vid')===r('vid3')]})()`),
    ['img/video-thumbnail-headcount.jpg', 'Ski Team Hub video: every group, accounted for', 1280, 720, 'lazy', 'Play the video (30 seconds)', true]);
  check(`${w} no video file loads before play`, mp4(), []);
  await shot(`${w}-video`, await ev(rectOf('#video')));

  const before = await ev(`Math.round(document.getElementById('vid').getBoundingClientRect().height)`);
  await ev(`document.getElementById('vid-play').click()`);
  await b.waitFor(`document.querySelector('#vid video')`, 'player appears');
  check(`${w} after play: the site's own video, with controls, focused, same size`, await ev(`(()=>{const v=document.querySelector('#vid video');return [v.getAttribute('src'), v.controls, v.playsInline, v.getAttribute('poster'), v.title, document.getElementById('vid-play'), document.activeElement===v, Math.round(document.getElementById('vid').getBoundingClientRect().height)]})()`),
    [FILE, true, true, 'img/video-thumbnail.jpg', 'Ski Team Hub video: coaches just coach', null, true, before]);
  check(`${w} playing the first leaves the others alone`, [await ev(`document.querySelectorAll('#vid2 video, #vid3 video').length`), mp4().filter(u => u.endsWith(FILE2) || u.endsWith(FILE3))], [0, []]);
  await ev(`document.getElementById('vid2-play').click()`);
  await b.waitFor(`document.querySelector('#vid2 video')`, 'second player appears');
  check(`${w} second video plays the same way`, await ev(`(()=>{const v=document.querySelector('#vid2 video');return [v.getAttribute('src'), v.controls, v.playsInline, v.getAttribute('poster'), v.title, document.activeElement===v]})()`),
    [FILE2, true, true, 'img/video-thumbnail-moving-up.jpg', 'Ski Team Hub video: moving up, with nothing missed', true]);
  check(`${w} playing the second leaves the third alone`, [await ev(`document.querySelectorAll('#vid3 video').length`), mp4().filter(u => u.endsWith(FILE3))], [0, []]);
  await ev(`document.getElementById('vid3-play').click()`);
  await b.waitFor(`document.querySelector('#vid3 video')`, 'third player appears');
  check(`${w} third video plays the same way`, await ev(`(()=>{const v=document.querySelector('#vid3 video');return [v.getAttribute('src'), v.controls, v.playsInline, v.getAttribute('poster'), v.title, document.activeElement===v]})()`),
    [FILE3, true, true, 'img/video-thumbnail-headcount.jpg', 'Ski Team Hub video: every group, accounted for', true]);
  check(`${w} nothing from YouTube, ever`, youtube(), []);
}
check('no page errors', b.errors, []);
b.close(); finish();
