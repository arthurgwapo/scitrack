// The built screens in a real browser against the real API. Clerk is replaced by a stand-in.
// Needs Playwright and a Postgres it may wipe.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from 'jose';
import { handle } from '../server/api.js';
import { clerkAuth } from '../server/auth.js';
import { seed } from '../db/seed.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL');
const client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
await client.connect();
const db = async (text, params) => (await client.query(text, params)).rows;
await client.query('drop schema public cascade; create schema public');
await client.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
const data = await seed(db);
// a class in the coordinator's school with no result yet for the current year
const cls = data.classes.find((c) => c.sy === '2026-2027' && c.school_id === 'S01');
await client.query("insert into users (email, role, school_id) values ('eps@example.test','division',null), ('coord@example.test','coord','S01')");

const page_ = await readFile(new URL('../web/index.html', import.meta.url));
let authenticate;
const server = createServer(async (req, res) => {
  if (req.url === '/api/config') return res.end(JSON.stringify({ clerkPublishableKey: 'pk_test_' + btoa('clerk.example.test$') }));
  if (!req.url.startsWith('/api/')) return res.setHeader('content-type', 'text/html'), res.end(page_);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const out = await handle(new Request(origin + req.url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), { db, authenticate });
  res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(await out.text());
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const pair = await generateKeyPair('RS256');
authenticate = clerkAuth({ issuer: 'https://clerk.example.test', origin, keys: createLocalJWKSet({ keys: [await exportJWK(pair.publicKey)] }) });
const mint = (email) => new SignJWT({ email, azp: origin }).setProtectedHeader({ alg: 'RS256' }).setSubject('u').setIssuer('https://clerk.example.test').setExpirationTime('5m').sign(pair.privateKey);

const browser = await chromium.launch();
const errors = [];
async function open(email, hash = '') {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.exposeFunction('mint', () => mint(email));
  const clerkStub = email
    ? 'window.Clerk = { load: async () => {}, user: {}, session: { getToken: () => window.mint() }, signOut: async () => {} };'
    : 'window.Clerk = { load: async () => {}, user: null, addListener() {}, mountSignIn(el) { el.textContent = "SIGN-IN FORM"; } };';
  await page.route('https://clerk.example.test/**', (route) => route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' },
    body: route.request().url().includes('clerk-js') ? clerkStub : 'window.__internal_ClerkUICtor = {};' }));
  await page.goto(origin + '/' + hash);
  return page;
}
const main = (page) => page.locator('#main');

try {
  const out = await open(null);
  await out.getByText('SIGN-IN FORM').waitFor();

  const stranger = await open('stranger@example.test');
  await stranger.getByText('This email has not been invited.').waitFor();

  const coord = await open('coord@example.test', '#submit');
  await coord.getByText(/Signed in as Coordinator/).waitFor();
  assert.equal(await coord.locator('#preview').isHidden(), true, 'no "Preview as" when signed in');
  const before = (await db('select count(*)::int as n from results'))[0].n;
  await coord.locator('#f-q2').selectOption('3'); // Term 3 has no results yet
  await coord.locator(`[data-action="pick-class"][data-class="${cls.id}"]`).click();
  await coord.locator('#f-items').fill('40');
  await coord.locator('#f-takers').fill('30');
  await coord.locator('#f-score').fill('33');
  await coord.locator('#resForm [type=submit]').click();
  await coord.getByText(/^Saved T/).waitFor();
  assert.equal((await db('select count(*)::int as n from results'))[0].n, before + 1);
  const [row] = await db('select class_id, quarter, mean::float8 as mean from results order by id desc limit 1');
  assert.deepEqual(row, { class_id: cls.id, quarter: row.quarter, mean: 33 });

  // records: add a teacher from the screen, then delete the result just saved
  await coord.locator('#nav a[data-view=records]').click();
  await coord.locator('[data-action=rec-tab][data-tab=teachers]').click();
  await coord.locator('[data-action=rec-add]').click();
  await coord.getByLabel('Full name').fill('Screen Test Teacher');
  await coord.locator('#recForm [type=submit]').click();
  await coord.getByText(/^Added teacher/).waitFor();
  assert.equal((await db("select school_id from teachers where name = 'Screen Test Teacher'"))[0].school_id, 'S01');

  // the EPS screen
  const eps = await open('eps@example.test', '#setup');
  await eps.getByText(/Signed in as Division Supervisor/).waitFor();
  const [download] = await Promise.all([eps.waitForEvent('download'), eps.locator('[data-action=export][data-table=results]').click()]);
  const csv = await readFile(await download.path(), 'utf8');
  assert.ok(csv.split('\n').some((l) => l.includes(cls.id) && l.includes(`T${row.quarter}`) && l.includes(',33,')), 'the EPS screen has the new result');
  await eps.locator('#nav a[data-view=dashboard]').click();
  await main(eps).getByText('MPS').first().waitFor();
  await eps.screenshot({ path: process.env.SCREENSHOT || '/tmp/scitrack-eps.png' });

  await coord.locator('#nav a[data-view=submit]').click();
  await coord.locator('#f-q2').selectOption('3');
  await coord.locator(`[data-action="pick-class"][data-class="${cls.id}"]`).click();
  await coord.locator('[data-action=form-del]').click();
  await coord.locator('[data-action=form-del-yes]').click();
  await coord.getByText('Result deleted.').waitFor();
  assert.equal((await db('select count(*)::int as n from results'))[0].n, before);

  assert.deepEqual(errors, []);
  console.log('Screens pass: sign-in gate, invite check, coordinator saves and deletes, adds a teacher, EPS sees the result.');
} finally {
  await browser.close();
  server.close();
  await client.end();
}
