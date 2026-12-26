// The API. db(text, params) resolves to rows; authenticate(request) to {email} or null.
import { validateResult, validateRecord } from './validate.js';

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

// Which rows a user may see. $1 = whole division, $2 = school, $3 = teacher (null = any).
const scope = (u) => [u.role === 'division' || u.role === 'cid', u.school_id, u.role === 'teacher' ? u.teacher_id : null];
const CLASS_SCOPE = '($1::boolean or (c.school_id = $2 and ($3::text is null or c.teacher_id = $3)))';

async function records(db, user) {
  const s = scope(user);
  const [schools, teachers, classes, results] = await Promise.all([
    db('select id, name, district, level from schools where $1::boolean or id = $2 order by id', s.slice(0, 2)),
    db('select id, school_id, name, position, specialization from teachers t where $1::boolean or (t.school_id = $2 and ($3::text is null or t.id = $3)) order by id', s),
    db(`select id, sy, school_id, teacher_id, grade, section, learners from classes c where ${CLASS_SCOPE} order by id`, s),
    db(`select r.class_id, r.sy, r.quarter, r.items, r.takers, r.mean::float8 as mean, r.encoded_at, u.role as encoded_by,
          coalesce((select json_agg(json_build_object('competency', l.competency, 'pct', l.pct) order by l.position)
                    from lmc l where l.result_id = r.id), '[]') as lmc
        from results r join classes c on c.id = r.class_id join users u on u.id = r.encoded_by where ${CLASS_SCOPE} order by r.class_id, r.sy, r.quarter`, s),
  ]);
  return { schools, teachers, classes, results };
}

const noSubmit = () => json(403, { error: 'School heads review results; they do not submit them.' });

async function saveResult(db, user, request) {
  if (user.role === 'head') return noSubmit();
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Send JSON.' }); }
  const { value, errors } = validateResult(body);
  if (errors) return json(400, { errors });

  const [cls] = await db(`select sy, learners from classes c where ${CLASS_SCOPE} and c.id = $4`, [...scope(user), value.class_id]);
  // The same answer for "no such class" and "not yours", so ids cannot be probed.
  if (!cls) return json(403, { error: 'You cannot submit results for that class.' });
  if (cls.sy !== value.sy) return json(400, { errors: { sy: `That class is in SY ${cls.sy}.` } });
  if (cls.learners && value.takers > cls.learners) return json(400, { errors: { takers: `This can't be more than the ${cls.learners} enrolled learners.` } });

  await db('select save_result($1, $2, $3, $4, $5, $6, $7, $8::jsonb)',
    [user.id, value.class_id, value.sy, value.quarter, value.items, value.takers, value.mean, JSON.stringify(value.lmc)]);
  return json(200, { saved: value });
}

async function deleteResult(db, user, params) {
  if (user.role === 'head') return noSubmit();
  const quarter = Number(params.get('quarter'));
  if (!Number.isInteger(quarter)) return json(400, { error: 'Say which class_id, sy and quarter.' });
  const rows = await db(`with w as (
      delete from results r using classes c
      where r.class_id = c.id and ${CLASS_SCOPE} and c.id = $4 and r.sy = $5 and r.quarter = $6
      returning r.*
    ), l as (
      insert into change_log (user_id, action, record, data)
      select $7, 'delete_results', w.id::text,
        to_jsonb(w) || jsonb_build_object('lmc', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from lmc m where m.result_id = w.id))
      from w
    ) select id from w`,
    [...scope(user), params.get('class_id'), params.get('sy'), quarter, user.id]);
  return rows.length ? json(200, { deleted: true }) : json(403, { error: 'No such result that you can delete.' });
}

// Schools, teachers, classes. Columns are fixed here, never taken from the request.
const COLUMNS = {
  schools: ['id', 'name', 'district', 'level'],
  teachers: ['id', 'school_id', 'name', 'position', 'specialization'],
  classes: ['id', 'sy', 'school_id', 'teacher_id', 'grade', 'section', 'learners'],
};
const notYours = () => json(403, { error: 'You cannot change that record.' });

// Division staff manage everything; a coordinator only their own school's teachers and classes.
// Returns the school the change is limited to (null = any), or undefined if not allowed.
function manageLimit(user, table) {
  if (user.role === 'division' || user.role === 'cid') return null;
  if (user.role === 'coord' && table !== 'schools') return user.school_id;
  return undefined;
}

async function saveRecord(db, user, table, id, request) {
  const limit = manageLimit(user, table);
  if (limit === undefined) return notYours();
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Send JSON.' }); }
  const { value, errors } = validateRecord(table, id, body);
  if (errors) return json(400, { errors });
  if (limit !== null && value.school_id !== limit) return notYours();

  const cols = COLUMNS[table];
  const params = cols.map((c) => value[c]);
  const marks = cols.map((_, i) => `$${i + 1}`);
  params.push(user.id, JSON.stringify(value));
  // The "where" on update stops a coordinator taking over another school's record by reusing its id.
  let guard = '';
  if (limit !== null) { params.push(limit); guard = `where ${table}.school_id = $${params.length}`; }
  const rows = await db(`with w as (
      insert into ${table} (${cols}) values (${marks})
      on conflict (id) do update set ${cols.slice(1).map((c) => `${c} = excluded.${c}`)} ${guard}
      returning id
    ), l as (
      insert into change_log (user_id, action, record, data)
      select $${cols.length + 1}, 'save_${table}', id, $${cols.length + 2}::jsonb from w
    ) select id from w`, params);
  return rows.length ? json(200, { saved: value }) : notYours();
}

async function deleteRecord(db, user, table, id) {
  const limit = manageLimit(user, table);
  if (limit === undefined) return notYours();
  const params = [id, user.id];
  let guard = '';
  if (limit !== null) { params.push(limit); guard = 'and school_id = $3'; }
  const rows = await db(`with w as (
      delete from ${table} where id = $1 ${guard} returning *
    ), l as (
      insert into change_log (user_id, action, record, data)
      select $2, 'delete_${table}', id, to_jsonb(w) from w
    ) select id from w`, params);
  return rows.length ? json(200, { deleted: true }) : notYours();
}

export async function handle(request, { db, authenticate }) {
  const who = await authenticate(request);
  if (!who) return json(401, { error: 'Sign in first.' });
  const [user] = await db('select id, email, role, school_id, teacher_id from users where email = $1 and active', [who.email]);
  if (!user) return json(403, { error: 'This email has not been invited.' });

  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  if (route === 'GET /api/me') return json(200, { email: user.email, role: user.role, school_id: user.school_id, teacher_id: user.teacher_id });
  if (route === 'GET /api/records') return json(200, await records(db, user));
  try {
    if (route === 'PUT /api/results') return await saveResult(db, user, request);
    if (route === 'DELETE /api/results') return await deleteResult(db, user, url.searchParams);
    const record = /^\/api\/(schools|teachers|classes)\/([A-Za-z0-9_.-]{1,64})$/.exec(url.pathname);
    if (record && request.method === 'PUT') return await saveRecord(db, user, record[1], record[2], request);
    if (record && request.method === 'DELETE') return await deleteRecord(db, user, record[1], record[2]);
  } catch (error) {
    // Postgres foreign key violation: something else still depends on this record, or it points at nothing.
    if (error.code === '23503') return json(409, { error: 'Other records depend on this one, or it refers to one that does not exist.' });
    throw error;
  }
  return json(404, { error: 'Not found.' });
}
