// The API. db(text, params) resolves to rows; authenticate(request) to {email} or null.
import { validateResult } from './validate.js';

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
    db(`select r.class_id, r.sy, r.quarter, r.items, r.takers, r.mean::float8 as mean, r.encoded_at,
          coalesce((select json_agg(json_build_object('competency', l.competency, 'pct', l.pct) order by l.position)
                    from lmc l where l.result_id = r.id), '[]') as lmc
        from results r join classes c on c.id = r.class_id where ${CLASS_SCOPE} order by r.class_id, r.sy, r.quarter`, s),
  ]);
  return { schools, teachers, classes, results };
}

async function saveResult(db, user, request) {
  if (user.role === 'head') return json(403, { error: 'School heads review results; they do not submit them.' });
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

export async function handle(request, { db, authenticate }) {
  const who = await authenticate(request);
  if (!who) return json(401, { error: 'Sign in first.' });
  const [user] = await db('select id, email, role, school_id, teacher_id from users where email = $1', [who.email]);
  if (!user) return json(403, { error: 'This email has not been invited.' });

  const route = `${request.method} ${new URL(request.url).pathname}`;
  if (route === 'GET /api/me') return json(200, { email: user.email, role: user.role, school_id: user.school_id, teacher_id: user.teacher_id });
  if (route === 'GET /api/records') return json(200, await records(db, user));
  if (route === 'PUT /api/results') return saveResult(db, user, request);
  return json(404, { error: 'Not found.' });
}
