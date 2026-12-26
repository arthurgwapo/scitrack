// Shared set-up. Needs a Postgres it may wipe: TEST_DATABASE_URL=postgres://... npm test
import { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from 'jose';
import { handle } from '../server/api.js';
import { clerkAuth } from '../server/auth.js';
import { seed } from '../db/seed.mjs';

const issuer = 'https://clerk.example.test', origin = 'https://app.example.test';
export let db, data, mine, other, privateKey;
let client, authenticate;

export const token = (email, over = {}, key = privateKey) => new SignJWT({ email, azp: origin, ...over })
  .setProtectedHeader({ alg: 'RS256', kid: 'k1' }).setSubject('u1').setIssuer(over.iss || issuer)
  .setExpirationTime(over.exp || '5m').sign(key);

export async function call(method, path, { email, body, jwt } = {}) {
  const headers = email || jwt ? { authorization: `Bearer ${jwt || await token(email)}` } : {};
  const res = await handle(new Request(origin + path, { method, headers, body: body && JSON.stringify(body) }), { db, authenticate });
  return { status: res.status, body: await res.json() };
}
export const result = (cls, over = {}) => ({ class_id: cls.id, sy: cls.sy, quarter: 2, items: 40, takers: 30, mean: 29.5,
  lmc: [{ competency: 'Gas laws', pct: 41.5 }], ...over });
export const find = async (email, cls, quarter = 2) => (await call('GET', '/api/records', { email })).body.results
  .find((r) => r.class_id === cls.id && r.quarter === quarter);

// Each test file runs this in its own before() hook.
export async function setup() {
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
}
after(() => client?.end());

