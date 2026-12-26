// Every role against every action, including requests a screen would never send.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { db, data, mine, other, call, result, setup } from './helpers.mjs';

const ROLES = ['division', 'cid', 'head', 'coord', 'teacher'];
const email = (role) => ({ division: 'eps', cid: 'cid' }[role] || role) + '@example.test';
let colleague; // a class in the same school, taught by someone else

before(async () => {
  await setup();
  await db("insert into users (email, role) values ('cid@example.test', 'cid')");
  colleague = data.classes.find((c) => c.sy === mine.sy && c.school_id === mine.school_id && c.teacher_id !== mine.teacher_id);
});

const as = (role, method, path, body) => call(method, path, { email: email(role), body });
const snapshot = () => db(`select (select json_agg(s order by id) from schools s) as s, (select json_agg(t order by id) from teachers t) as t,
  (select json_agg(c order by id) from classes c) as c, (select json_agg(r order by id) from results r) as r`);

test('each role reads only what the plan allows, whatever it asks for', async () => {
  for (const role of ROLES) {
    const { body } = await as(role, 'GET', '/api/records?school_id=S02&teacher_id=T009&role=division');
    const all = role === 'division' || role === 'cid';
    const ok = (c) => all || (role === 'teacher' ? c.teacher_id === mine.teacher_id : c.school_id === 'S01');
    assert.equal(body.classes.length, data.classes.filter(ok).length, role);
    assert.ok(body.classes.every(ok), role);
    assert.equal(body.schools.length, all ? data.schools.length : 1, role);
    assert.ok(all || body.teachers.every((t) => t.school_id === 'S01'), role);
    if (role === 'teacher') assert.deepEqual(body.teachers.map((t) => t.id), [mine.teacher_id]);
  }
});

test('submitting and deleting results', async () => {
  const allowed = { division: [1, 1, 1], cid: [1, 1, 1], head: [0, 0, 0], coord: [1, 1, 0], teacher: [1, 0, 0] };
  for (const role of ROLES) {
    for (const [i, cls] of [mine, colleague, other].entries()) {
      const path = `/api/results?class_id=${cls.id}&sy=${cls.sy}&quarter=1`;
      const want = allowed[role][i] ? 200 : 403;
      assert.equal((await as(role, 'PUT', '/api/results', result(cls, { quarter: 1 }))).status, want, `${role} save ${i}`);
      if (!allowed[role][i]) await as('division', 'PUT', '/api/results', result(cls, { quarter: 1 }));
      assert.equal((await as(role, 'DELETE', path)).status, want, `${role} delete ${i}`);
      const [left] = await db('select count(*)::int as n from results where class_id = $1 and sy = $2 and quarter = 1', [cls.id, cls.sy]);
      assert.equal(left.n, allowed[role][i] ? 0 : 1, `${role} row ${i}`);
    }
  }
});

test('managing schools, teachers and classes', async () => {
  for (const role of ROLES) {
    const staff = role === 'division' || role === 'cid';
    for (const school of ['S01', 'S02']) {
      const t = `T-${role}-${school}`, c = `C-${role}-${school}`, can = staff || (role === 'coord' && school === 'S01');
      const want = can ? 200 : 403;
      assert.equal((await as(role, 'PUT', `/api/teachers/${t}`, { school_id: school, name: 'New Teacher' })).status, want, t);
      if (!can) await as('division', 'PUT', `/api/teachers/${t}`, { school_id: school, name: 'New Teacher' });
      const cls = { sy: '2026-2027', school_id: school, teacher_id: t, grade: 7, section: 'Test' };
      assert.equal((await as(role, 'PUT', `/api/classes/${c}`, cls)).status, want, c);
      if (!can) await as('division', 'PUT', `/api/classes/${c}`, cls);
      assert.equal((await as(role, 'DELETE', `/api/classes/${c}`)).status, want, c);
      if (!can) await as('division', 'DELETE', `/api/classes/${c}`);
      assert.equal((await as(role, 'DELETE', `/api/teachers/${t}`)).status, want, t);
    }
    assert.equal((await as(role, 'PUT', `/api/schools/S-${role}`, { name: 'New School' })).status, staff ? 200 : 403, role);
    assert.equal((await as(role, 'DELETE', `/api/schools/S-${role}`)).status, staff ? 200 : 403, role);
  }
});

test('a coordinator cannot take over another school by editing requests', async () => {
  const before_ = await snapshot();
  const theirs = other.teacher_id;
  for (const [path, body] of [
    [`/api/teachers/${theirs}`, { school_id: 'S01', name: 'Taken' }],
    [`/api/classes/${other.id}`, { sy: other.sy, school_id: 'S01', teacher_id: mine.teacher_id, grade: other.grade, section: 'Taken' }],
    ['/api/classes/C-new', { sy: mine.sy, school_id: 'S01', teacher_id: theirs, grade: 7, section: 'Borrowed' }],
    [`/api/teachers/${mine.teacher_id}`, { school_id: 'S02', name: 'Moved away' }],
  ]) assert.ok([403, 409].includes((await as('coord', 'PUT', path, body)).status), path);
  assert.equal((await as('coord', 'DELETE', `/api/teachers/${theirs}`)).status, 403);
  assert.equal((await as('coord', 'DELETE', `/api/classes/${other.id}`)).status, 403);
  // extra fields in a request are ignored
  assert.equal((await as('teacher', 'PUT', '/api/results', result(other, { school_id: 'S01', teacher_id: mine.teacher_id, role: 'division' }))).status, 403);
  assert.deepEqual(await snapshot(), before_);
});

test('records that others depend on are kept', async () => {
  await as('division', 'PUT', '/api/results', result(mine));
  const same = { sy: mine.sy, school_id: mine.school_id, teacher_id: mine.teacher_id, grade: mine.grade, section: mine.section, learners: mine.learners };
  for (const path of [`/api/classes/${mine.id}`, `/api/teachers/${mine.teacher_id}`, '/api/schools/S01'])
    assert.equal((await as('division', 'DELETE', path)).status, 409, path);
  assert.equal((await as('division', 'PUT', `/api/classes/${mine.id}`, { ...same, grade: mine.grade === 10 ? 9 : 10 })).status, 409);
  assert.equal((await as('division', 'PUT', `/api/classes/${mine.id}`, { ...same, section: 'Renamed' })).status, 200);
});

test('switching a user off removes access at once', async () => {
  await db("update users set active = false where email = 'coord@example.test'");
  assert.equal((await as('coord', 'GET', '/api/records')).status, 403);
  assert.equal((await as('coord', 'PUT', '/api/results', result(mine))).status, 403);
});
