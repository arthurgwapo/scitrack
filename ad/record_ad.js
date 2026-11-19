// Records every screen clip for the SCI-TRACK ad at 2x resolution, with camera and cursor logs.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { CURSOR_CSS, injectCursor, startRec, helpers } = require('./reclib.js');

const BASE = 'http://localhost:8765/app.html';
const OUT = path.join(__dirname, 'clips');
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const CLEAN_CSS = '#banner{display:none!important} #toast{bottom:28px!important}';

async function openApp(browser, prefs, hash, mobile) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
    : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await ctx.addInitScript((p) => { try { localStorage.setItem('scitrack.ui.v1', JSON.stringify(p)); } catch (e) {} }, prefs);
  const page = await ctx.newPage();
  await page.goto(BASE + '#' + hash);
  await page.waitForTimeout(900);
  await page.addStyleTag({ content: CLEAN_CSS + (mobile ? ' #ad-cursor{display:none!important}' : '') });
  await page.evaluate((css) => { window.__AD_CSS = css; }, CURSOR_CSS);
  await page.evaluate(injectCursor);
  await page.waitForTimeout(300);
  return { ctx, page };
}
const P = (o) => Object.assign({ view: 'dashboard', level: 'division', role: 'division', tables: {} }, o);

const CLIPS = {
  async dash(b) {
    const { ctx, page } = await openApp(b, P({}), 'dashboard');
    const rec = await startRec(page, 'dash', OUT); const h = helpers(page, rec);
    h.cam(1.0, 640, 360); await h.wait(700);
    await h.move(page.locator('.hero-v'), 200); h.cam(1.9, 300, 330); await h.wait(1500);
    await h.move(page.locator('.hero-card .mchip'), 200); await h.wait(900);
    await h.move(page.locator('.attn-i').nth(0), 200); h.cam(1.7, 900, 330); await h.wait(1300);
    await h.move(page.locator('.attn-i').nth(1), 200); h.cam(1.7, 900, 380); await h.wait(1300);
    h.cam(1.15, 640, 400);
    await h.scrollTo(page.locator('#d-school-h'), 110);
    const rows = page.locator('section[aria-labelledby="d-school-h"] .hb-row');
    await h.move(rows.nth(0), 200); h.cam(1.45, 330, 300); await h.wait(900);
    await h.move(rows.nth(4), 900); await h.move(rows.nth(5), 1200);
    await rec.stop(); await ctx.close();
  },
  async drill(b) {
    const { ctx, page } = await openApp(b, P({}), 'dashboard');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('#d-school-h').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollBy(0, 160));
    await page.waitForTimeout(400);
    const rec = await startRec(page, 'drill', OUT); const h = helpers(page, rec);
    const rows = page.locator('section[aria-labelledby="d-school-h"] .hb-row');
    h.cam(1.35, 330, 330); await h.wait(500);
    await h.click(rows.nth(5), 300); h.cam(1.0, 640, 360); await h.wait(1400);
    h.cam(1.6, 330, 300); await h.wait(1200);
    h.cam(1.1, 640, 400);
    await h.scrollTo(page.locator('#s-teacher-h'), 100);
    const trows = page.locator('section[aria-labelledby="s-teacher-h"] .hb-row');
    await h.move(trows.nth(0), 200); h.cam(1.5, 960, 300); await h.wait(700);
    await h.click(trows.nth(0), 300); h.cam(1.0, 640, 360); await h.wait(1300);
    h.cam(1.7, 300, 330); await h.wait(1600);
    await rec.stop(); await ctx.close();
  },
  async lmc(b) {
    const { ctx, page } = await openApp(b, P({}), 'dashboard');
    await page.locator('#d-lmc-h').scrollIntoViewIfNeeded();
    await page.evaluate(() => { const el = document.getElementById('d-lmc-h'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70); });
    await page.waitForTimeout(400);
    const rec = await startRec(page, 'lmc', OUT); const h = helpers(page, rec);
    h.cam(1.0, 640, 360); await h.wait(600);
    const items = page.locator('section[aria-labelledby="d-lmc-h"] .lmc li');
    await h.move(items.nth(0), 200); h.cam(1.75, 960, 200); await h.wait(1600);
    await h.move(items.nth(1), 1200); h.cam(1.75, 960, 290);
    await h.move(items.nth(2), 1200); h.cam(1.75, 960, 360);
    await h.move(items.nth(3), 1300);
    h.cam(1.2, 900, 400); await h.wait(1500);
    await rec.stop(); await ctx.close();
  },
  async track(b) {
    const { ctx, page } = await openApp(b, P({ view: 'tracker' }), 'tracker');
    const rec = await startRec(page, 'track', OUT); const h = helpers(page, rec);
    h.cam(1.0, 640, 360); await h.wait(400);
    await h.move(page.locator('.tiles .tile').nth(1), 200); h.cam(1.8, 640, 230); await h.wait(900);
    h.cam(1.3, 640, 420);
    await h.click(page.locator('[data-action="track-open"]').first(), 300); await h.wait(500);
    h.cam(1.6, 640, 500); await h.wait(1500);
    await rec.stop(); await ctx.close();
  },
  async submit(b) {
    const { ctx, page } = await openApp(b, P({ view: 'submit', role: 'coord', roleSchool: 'S04', level: 'school' }), 'submit');
    let rec = await startRec(page, 'submit', OUT); let h = helpers(page, rec);
    h.cam(1.0, 640, 360); await h.wait(500);
    const firstMissing = page.locator('.class-list button:has(.pill.warn)').first();
    await h.move(firstMissing, 200); h.cam(1.6, 230, 360); await h.wait(500);
    await h.click(firstMissing, 400); h.cam(1.45, 820, 330);
    await h.type(page.locator('#f-items'), '50', 150);
    await h.type(page.locator('#f-takers'), '38', 150);
    await h.type(page.locator('#f-score'), '33.5', 300);
    await h.move(page.locator('#pv'), 200); h.cam(1.9, 700, 455); await h.wait(1800);
    await rec.stop();
    await page.locator('#lmc-c-0').scrollIntoViewIfNeeded();
    await page.locator('#lmc-c-0').fill('The mole concept');
    await page.locator('#lmc-p-0').fill('31');
    await page.locator('#lmc-c-1').fill('Percentage composition');
    await page.locator('#lmc-p-1').fill('44');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    rec = await startRec(page, 'next', OUT); h = helpers(page, rec);
    const save = page.locator('#resForm button[type="submit"]');
    h.cam(1.0, 640, 360); await h.wait(300);
    await h.move(save, 200); h.cam(1.7, 600, 520); await h.wait(400);
    await h.click(save, 200);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
    h.cam(1.25, 640, 380); await h.wait(900);
    h.cam(1.55, 230, 300); await h.wait(1700);
    await rec.stop(); await ctx.close();
  },
  async phone(b) {
    const { ctx, page } = await openApp(b, P({ view: 'submit', role: 'coord', roleSchool: 'S04', level: 'school' }), 'submit', true);
    const rec = await startRec(page, 'phone', OUT, { maxWidth: 780, maxHeight: 1688 }); const h = helpers(page, rec);
    await h.wait(700);
    await h.click(page.locator('.class-list button:has(.pill.warn)').first(), 600);
    await h.type(page.locator('#f-items'), '40', 100);
    await h.type(page.locator('#f-takers'), '35', 100);
    await h.type(page.locator('#f-score'), '27', 700);
    await h.click(page.locator('[data-action="step-next"]'), 600);
    await h.type(page.locator('#lmc-c-0'), 'Gas laws', 100);
    await h.type(page.locator('#lmc-p-0'), '41', 400);
    await h.click(page.locator('#resForm button[type="submit"]'), 1600);
    await rec.stop(); await ctx.close();
  },
  async roles(b) {
    const shots = [
      ['role_division', P({}), 'dashboard'],
      ['role_head', P({ role: 'head', roleSchool: 'S03', level: 'school' }), 'dashboard'],
      ['role_coord', P({ view: 'tracker', role: 'coord', roleSchool: 'S04', level: 'school' }), 'tracker'],
      ['role_teacher', P({ role: 'teacher', roleTeacher: 'T013', level: 'teacher' }), 'dashboard']
    ];
    for (const [name, prefs, hash] of shots) {
      const { ctx, page } = await openApp(b, prefs, hash);
      await page.addStyleTag({ content: '#ad-cursor{display:none!important}' });
      await page.screenshot({ path: path.join(OUT, name + '.png') });
      await ctx.close();
    }
  }
};

(async () => {
  const browser = await chromium.launch();
  for (const [name, fn] of Object.entries(CLIPS)) {
    if (only.length && !only.includes(name)) continue;
    const t = Date.now();
    await fn(browser);
    const metaFile = path.join(OUT, name + '.json');
    const info = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile)) : null;
    console.log(name.padEnd(7), info ? `${info.duration.toFixed(2)}s, ${info.fpsAvg.toFixed(1)} fps, ${info.log.length} events` : 'done', `(${((Date.now() - t) / 1000).toFixed(0)}s)`);
  }
  await browser.close();
})();
