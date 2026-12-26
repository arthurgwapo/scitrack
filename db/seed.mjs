// Loads the fictional sample division into an empty database. Never loads real data.
import { createRequire } from 'node:module';

const { generateSample } = createRequire(import.meta.url)('../src/sample.js');

export async function seed(db) {
  const s = generateSample({ terms: true });
  const insert = (table, cols, rows) => db(
    `insert into ${table} (${cols}) select ${cols} from jsonb_populate_recordset(null::${table}, $1::jsonb)`,
    [JSON.stringify(rows)]);
  await insert('schools', 'id, name, district, level', s.schools);
  await insert('teachers', 'id, school_id, name, position, specialization', s.teachers);
  await insert('classes', 'id, sy, school_id, teacher_id, grade, section, learners', s.classes);
  return s;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL first.');
  const { default: pg } = await import('pg');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await seed(async (text, params) => (await client.query(text, params)).rows);
  await client.end();
  console.log('Loaded the fictional sample division.');
}
