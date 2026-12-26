import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPair } from 'jose';
import { db, mine, other, token, call, result, find, setup } from './helpers.mjs';

before(setup);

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
