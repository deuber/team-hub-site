// Demo video: a local still picture with a play button; nothing from YouTube loads until the visitor
// presses play, then a youtube-nocookie.com player takes its place. YouTube requests are answered
// inside the browser, so the tests never reach YouTube.
import { browser, checker, rectOf } from './lib.mjs';
const b = await browser(); const { ev, cmd, load, shot } = b; const { check, finish } = checker('Demo video');
const EMBED = 'https://www.youtube-nocookie.com/embed/rIjzQeSgxYg?autoplay=1';

const seen = [];   // every URL the page asks for
b.on(m => {
  if (m.method === 'Network.requestWillBeSent') seen.push(m.params.request.url);
  if (m.method === 'Fetch.requestPaused') cmd('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200,
    responseHeaders: [{ name: 'Content-Type', value: 'text/html' }], body: Buffer.from('<p>player</p>').toString('base64') });
});
await cmd('Network.enable');
await cmd('Fetch.enable', { patterns: ['youtube.com', 'youtube-nocookie.com', 'ytimg.com', 'googlevideo.com'].map(h => ({ urlPattern: `https://*${h}/*` })) });
const youtube = () => seen.filter(u => /^https?:\/\/[^/]*(youtube|ytimg|googlevideo)/.test(u));   // by host: the local file is youtube-thumbnail.jpg

for (const w of [390, 1280]) {
  await load(w); seen.length = 0;
  await ev(`document.getElementById('video').scrollIntoView()`);
  await b.waitFor(`document.querySelector('#vid img').complete && document.querySelector('#vid img').naturalWidth>0`, 'thumbnail loaded');
  check(`${w} no horizontal overflow`, await ev('document.documentElement.scrollWidth<=innerWidth'), true);
  check(`${w} title and line`, await ev(`[document.querySelector('#video h2').textContent, document.querySelector('#video h2+p').textContent]`),
    ['See it in a minute', 'From the office in a web browser to the mountain on a phone.']);
  check(`${w} right after the intro`, await ev(`document.getElementById('top').nextElementSibling.id`), 'video');
  check(`${w} local thumbnail with alt text`, await ev(`(()=>{const i=document.querySelector('#vid img');return [i.getAttribute('src'), i.alt, i.naturalWidth, i.naturalHeight]})()`),
    ['img/youtube-thumbnail.jpg', 'Ski Team Hub demo video: from the office to the mountain', 1280, 720]);
  check(`${w} player is 16:9 with rounded corners`, await ev(`(()=>{const v=document.getElementById('vid'),r=v.getBoundingClientRect();return [Math.abs(r.width/r.height-16/9)<0.01, getComputedStyle(v).borderTopLeftRadius]})()`), [true, '16px']);
  if (w === 390) check(`390 full width of the content column`, await ev(`Math.round(document.getElementById('vid').getBoundingClientRect().width)`), 390 - 48);
  check(`${w} play button named`, await ev(`(()=>{const p=document.getElementById('vid-play');return [p.tagName, p.textContent, p.getBoundingClientRect().height>=44]})()`),
    ['BUTTON', 'Play the video (1 minute)', true]);
  check(`${w} narration credit under the video`, await ev(`document.querySelector('#video .vid-credit')?.textContent`), 'Narration voice: Piper, trained on LibriTTS (CC BY 4.0).');
  check(`${w} no site-hosted video file`, await ev(`!document.querySelector('#video video') && !document.documentElement.innerHTML.includes('.mp4')`), true);
  check(`${w} Watch on YouTube link`, await ev(`[...document.querySelectorAll('#video a')].map(a=>a.textContent+'|'+a.href)`), ['Watch on YouTube|https://www.youtube.com/watch?v=rIjzQeSgxYg']);
  check(`${w} before play: no player, nothing from YouTube`, [await ev(`document.querySelectorAll('iframe').length`), youtube()], [0, []]);
  await shot(`${w}-video`, await ev(rectOf('#video')));

  const before = await ev(`Math.round(document.getElementById('vid').getBoundingClientRect().height)`);
  await ev(`document.getElementById('vid-play').click()`);
  await b.waitFor(`document.querySelector('#vid iframe')`, 'player appears');
  check(`${w} after play: the no-cookie player, focused, same size`, await ev(`(()=>{const f=document.querySelector('#vid iframe');return [f.src, f.title, document.getElementById('vid-play'), document.activeElement===f, Math.round(document.getElementById('vid').getBoundingClientRect().height)]})()`),
    [EMBED, 'Ski Team Hub demo video', null, true, before]);
  const end = Date.now() + 3000; while (!youtube().length && Date.now() < end) await new Promise(r => setTimeout(r, 25));
  check(`${w} after play: only youtube-nocookie.com asked`, [...new Set(youtube().map(u => new URL(u).host))], ['www.youtube-nocookie.com']);
}
check('no page errors', b.errors, []);
b.close(); finish();
