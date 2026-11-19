// Shared recording helpers: CDP screencast at device resolution, a drawn cursor, and an action log.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const CURSOR_CSS = `
#ad-cursor{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483646;pointer-events:none;transform:translate(640px,420px);transition:transform .38s cubic-bezier(.22,.8,.25,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
#ad-cursor svg{display:block}
#ad-ring{position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #2a78d6;z-index:2147483645;pointer-events:none;opacity:0}
#ad-ring.go{animation:adring .5s ease-out}
@keyframes adring{0%{opacity:.9;transform:var(--p) scale(.3)}100%{opacity:0;transform:var(--p) scale(1.6)}}
`;
function injectCursor() {
  if (document.getElementById('ad-cursor')) return;
  const st = document.createElement('style'); st.textContent = window.__AD_CSS; document.head.appendChild(st);
  const c = document.createElement('div'); c.id = 'ad-cursor';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M4 2.5l15.5 11.2-6.6 1.1 3.9 7.6-3 1.5-3.9-7.7-5 4.6z" fill="#fff" stroke="#131722" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  document.body.appendChild(c);
  const r = document.createElement('div'); r.id = 'ad-ring'; document.body.appendChild(r);
  window.__adMove = (x, y) => { c.style.transform = `translate(${x - 4}px,${y - 2}px)`; };
  window.__adClick = (x, y) => { r.style.setProperty('--p', `translate(${x}px,${y}px)`); r.style.transform = `translate(${x}px,${y}px)`; r.classList.remove('go'); void r.offsetWidth; r.classList.add('go'); };
}

async function startRec(page, name, outRoot, opts) {
  opts = opts || {};
  const dir = path.join(outRoot, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  let n = 0;
  cdp.on('Page.screencastFrame', (f) => {
    const file = path.join(dir, 'frames', `f${String(n++).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ t: f.metadata.timestamp, file });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: opts.maxWidth || 2560, maxHeight: opts.maxHeight || 1440, everyNthFrame: 1 });
  const log = [];
  const now = () => Date.now() / 1000;
  const rec = {
    dir, frames, log, cdp,
    mark(type, data) { log.push(Object.assign({ t: now(), type }, data || {})); },
    async stop() {
      await page.waitForTimeout(300);
      await cdp.send('Page.stopScreencast');
      await page.waitForTimeout(200);
      if (!frames.length) throw new Error('no frames for ' + name);
      const t0 = frames[0].t, tEnd = now();
      const lines = [];
      frames.forEach((f, i) => {
        const next = i + 1 < frames.length ? frames[i + 1].t : tEnd;
        lines.push(`file '${f.file}'`, `duration ${Math.max(0.001, next - f.t).toFixed(4)}`);
      });
      lines.push(`file '${frames[frames.length - 1].file}'`);
      fs.writeFileSync(path.join(dir, 'list.txt'), lines.join('\n'));
      const out = path.join(outRoot, `${name}.mp4`);
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'),
        '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', out]);
      const meta = { name, duration: tEnd - t0, frames: frames.length, fpsAvg: frames.length / (tEnd - t0), log: log.map((e) => Object.assign({}, e, { t: +(e.t - t0).toFixed(3) })) };
      fs.writeFileSync(path.join(outRoot, `${name}.json`), JSON.stringify(meta, null, 1));
      fs.rmSync(path.join(dir, 'frames'), { recursive: true, force: true });
      return meta;
    }
  };
  return rec;
}

function helpers(page, rec, frame) {
  const root = frame || page;
  const wait = (ms) => page.waitForTimeout(ms);
  const center = async (loc) => { const b = await loc.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const curPos = { x: 640, y: 420 };
  const moveTo = async (x, y, ms) => {
    await page.evaluate(([a, b]) => window.__adMove(a, b), [x, y]);
    rec.mark('move', { x, y });
    curPos.x = x; curPos.y = y;
    await page.mouse.move(x, y, { steps: 8 });
    await wait(ms == null ? 450 : ms);
  };
  const move = async (loc, ms) => { await loc.scrollIntoViewIfNeeded(); const [x, y] = await center(loc); await moveTo(x, y, ms); };
  const click = async (loc, ms) => {
    await loc.scrollIntoViewIfNeeded();
    await wait(120);
    await move(loc, 380);
    await page.evaluate(([a, b]) => window.__adClick(a, b), [curPos.x, curPos.y]);
    rec.mark('click', { x: curPos.x, y: curPos.y });
    await loc.click();
    await wait(ms == null ? 600 : ms);
  };
  const type = async (loc, text, ms) => { await click(loc, 150); await loc.fill(''); rec.mark('type', { x: curPos.x, y: curPos.y }); await page.keyboard.type(text, { delay: 70 }); await wait(ms == null ? 300 : ms); };
  const scrollTo = async (loc, off) => {
    const y = await loc.evaluate((el, o) => el.getBoundingClientRect().top + window.scrollY - o, off == null ? 80 : off);
    rec.mark('scroll', {});
    await page.evaluate((v) => window.scrollTo({ top: Math.max(0, v), behavior: 'smooth' }), y);
    await wait(900);
  };
  const cam = (zoom, x, y) => rec.mark('cam', { zoom, x, y });
  return { wait, move, moveTo, click, type, scrollTo, cam, curPos };
}

module.exports = { CURSOR_CSS, injectCursor, startRec, helpers };
