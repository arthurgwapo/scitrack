// Needs a Postgres it may wipe: TEST_DATABASE_URL=postgres://... npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from 'jose';
import { handle } from '../server/api.js';
import { clerkAuth } from '../server/auth.js';
import { seed } from '../db/seed.mjs';

const issuer = 'https://clerk.example.test', origin = 'https://app.example.test';
let client, db, authenticate, privateKey, data, mine, other;

const token = (email, over = {}, key = privateKey) => new SignJWT({ email, azp: origin, ...over })
  .setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setSubject('u1').setIssuer(over.iss || issuer)
  .setExpirationTime(over.exp || '5m').sign(key);

async function call(method, path, { email, body, jwt } = {}) {
  const headers = email || jwt ? { authorization: `Bearer ${jwt || await token(email)}` } : {};
  const res = await handle(new Request(origin + path, { method, headers, body: body && JSON.stringify(body) }), { db, authenticate });
  return { status: res.status, body: await res.json() };
}
const result = (cls, over = {}) => ({ class_id: cls.id, sy: cls.sy, quarter: 2, items: 40, takers: 30, mean: 29.5,
  lmc: [{ competency: 'Gas laws', pct: 41.5 }], ...over });
const find = async (email, cls, quarter = 2) => (await call('GET', '/api/records', { email })).body.results
  .find((r) => r.class_id === cls.id && r.quarter === quarter);

before(async () => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL');
  client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await client.connect();
  db = async (text, params) => (await client.query(text, params)).rows;
  await client.query('drop schema public cascade; create schema public');
  await client.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  data = await seed(db);
  mine = data.classes.find((c) => c.sy === '2026-2027' && c.school_id === 'S01');
  other = data.classes.find((c) => c.sy === '2026-2027' && c.school_id === 'S02');
  await client.query(`insert into users (email, role, school_id, teacher_id) values
    ('eps@example.test','division',null,null), ('head@example.test','head','S01',null),
    ('coord@example.test','coord','S01',null), ('teacher@example.test','teacher','S01',$$${mine.teacher_id}$$)`);
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  const keys = createLocalJWKSet({ keys: [{ ...await exportJWK(pair.publicKey), kid: 'k1' }] });
  authenticate = clerkAuth({ issuer, origin, keys });
});
after(() => client?.end());

test('a result saves and reloads, and the EPS sees it', async () => {
  assert.equal((await call('PUT', '/api/results', { email: 'coord@example.test', body: result(mine) })).status, 200);
  const saved = await find('eps@example.test', mine);
  assert.equal(saved.mean, 29.5);
  assert.deepEqual(saved.lmc, [{ competency: 'Gas laws', pct: 41.5 }]);
});

test('saving again replaces the result and logs both saves', async () => {
  await call('PUT', '/api/results', { email: 'teacher@example.test', body: result(mine, { mean: 31, lmc: [] }) });
  const saved = await find('eps@example.test', mine);
  assert.equal(saved.mean, 31);
  assert.deepEqual(saved.lmc, []);
  assert.equal((await db('select count(*)::int as n from change_log'))[0].n, 2);
});

test('no token, forged, expired or wrong-site tokens are refused', async () => {
  const forged = await generateKeyPair('RS256');
  assert.equal((await call('GET', '/api/records')).status, 401);
  for (const jwt of [
    await token('eps@example.test', {}, forged.privateKey),
    await token('eps@example.test', { exp: Math.floor(Date.now() / 1000) - 60 }),
    await token('eps@example.test', { azp: 'https://evil.example' }),
    await token('eps@example.test', { iss: 'https://other.example' }),
  ]) assert.equal((await call('GET', '/api/records', { jwt })).status, 401);
});

test('an email that was not invited gets nothing', async () => {
  assert.equal((await call('GET', '/api/records', { email: 'stranger@example.test' })).status, 403);
});

test('people only reach their own school or classes', async () => {
  const coord = (await call('GET', '/api/records', { email: 'coord@example.test' })).body;
  assert.deepEqual(coord.schools.map((s) => s.id), ['S01']);
  assert.ok(coord.classes.every((c) => c.school_id === 'S01'));
  const teacher = (await call('GET', '/api/records', { email: 'teacher@example.test' })).body;
  assert.ok(teacher.classes.length && teacher.classes.every((c) => c.teacher_id === mine.teacher_id));
  assert.equal((await call('PUT', '/api/results', { email: 'teacher@example.test', body: result(other) })).status, 403);
  assert.equal((await call('PUT', '/api/results', { email: 'head@example.test', body: result(mine) })).status, 403);
});

test('bad numbers are rejected and nothing is saved', async () => {
  for (const over of [{ items: 0 }, { mean: 41 }, { takers: mine.learners + 1 }, { quarter: 4 }, { lmc: [{ competency: '', pct: 5 }] }, { sy: '2025-2026' }]) {
    const res = await call('PUT', '/api/results', { email: 'eps@example.test', body: result(mine, { quarter: 3, ...over }) });
    assert.equal(res.status, 400, JSON.stringify(over));
  }
  assert.equal(await find('eps@example.test', mine, 3), undefined);
});
