-- SCI-TRACK shared version. Per section only: no learner records.
create table schools (
  id text primary key,
  name text not null,
  district text not null default '',
  level text not null default ''
);

create table teachers (
  id text primary key,
  school_id text not null references schools(id),
  name text not null,
  position text not null default '',
  specialization text not null default '',
  unique (id, school_id)
);

create table classes (
  id text primary key,
  sy text not null check (sy ~ '^\d{4}-\d{4}$'),
  school_id text not null references schools(id),
  teacher_id text not null,
  grade int not null check (grade between 1 and 12),
  section text not null,
  learners int check (learners > 0),
  -- a class's teacher must belong to the class's school
  foreign key (teacher_id, school_id) references teachers (id, school_id)
);

-- Only people listed here (by verified email) can use the system.
create table users (
  id serial primary key,
  email text not null unique check (email = lower(email)),
  role text not null check (role in ('division','cid','head','coord','teacher')),
  school_id text references schools(id),
  teacher_id text,
  -- set false to remove access; rows stay so the change log still names them
  active boolean not null default true,
  foreign key (teacher_id, school_id) references teachers (id, school_id),
  check (case
    when role in ('division','cid') then school_id is null and teacher_id is null
    when role in ('head','coord')   then school_id is not null and teacher_id is null
    else school_id is not null and teacher_id is not null
  end)
);

create table results (
  id serial primary key,
  class_id text not null references classes(id),
  sy text not null,
  quarter int not null check (quarter between 1 and 4),
  items int not null check (items between 1 and 300),
  takers int not null check (takers >= 1),
  mean numeric(10,4) not null check (mean >= 0 and mean <= items),
  encoded_by int not null references users(id),
  encoded_at timestamptz not null default now(),
  unique (class_id, sy, quarter)
);

create table lmc (
  result_id int not null references results(id) on delete cascade,
  position int not null,
  competency text not null check (length(competency) between 1 and 160),
  pct numeric(4,1) not null check (pct between 0 and 100),
  primary key (result_id, position)
);

create table change_log (
  id serial primary key,
  at timestamptz not null default now(),
  user_id int not null references users(id),
  action text not null,
  record text not null,
  data jsonb not null
);

-- Saves a result, its competencies and the log entry together, or nothing.
create function save_result(
  p_user int, p_class text, p_sy text, p_quarter int,
  p_items int, p_takers int, p_mean numeric, p_lmc jsonb
) returns int language plpgsql as $$
declare
  rid int;
begin
  insert into results (class_id, sy, quarter, items, takers, mean, encoded_by)
  values (p_class, p_sy, p_quarter, p_items, p_takers, p_mean, p_user)
  on conflict (class_id, sy, quarter) do update
    set items = excluded.items, takers = excluded.takers, mean = excluded.mean,
        encoded_by = excluded.encoded_by, encoded_at = now()
  returning id into rid;

  delete from lmc where result_id = rid;
  insert into lmc (result_id, position, competency, pct)
  select rid, t.n, t.x->>'competency', (t.x->>'pct')::numeric
  from jsonb_array_elements(p_lmc) with ordinality as t(x, n);

  insert into change_log (user_id, action, record, data)
  values (p_user, 'save_results', rid::text, jsonb_build_object(
    'class_id', p_class, 'sy', p_sy, 'quarter', p_quarter,
    'items', p_items, 'takers', p_takers, 'mean', p_mean, 'lmc', p_lmc));
  return rid;
end $$;

-- Results belong to a class's year, grade and school, so those are fixed once it has results.
create function keep_class_history() returns trigger language plpgsql as $$
begin
  if exists (select 1 from results where class_id = old.id) then
    raise exception 'class has results' using errcode = 'foreign_key_violation';
  end if;
  return new;
end $$;

create trigger keep_class_history before update on classes for each row
  when ((old.sy, old.grade, old.school_id) is distinct from (new.sy, new.grade, new.school_id))
  execute function keep_class_history();
