// The same rules as the app's result form (validateForm in src/app.js).
export function validateResult(body) {
  const errors = {};
  const b = body && typeof body === 'object' ? body : {};
  const { class_id, sy, quarter, items, takers, mean } = b;
  if (typeof class_id !== 'string' || !class_id) errors.class_id = 'Choose a class.';
  if (typeof sy !== 'string' || !/^\d{4}-\d{4}$/.test(sy)) errors.sy = 'Use a school year like 2026-2027.';
  // Three terms from SY 2026-2027, four quarters before (DO 009, s. 2026).
  const periods = typeof sy === 'string' && sy >= '2026' ? 3 : 4;
  if (!(Number.isInteger(quarter) && quarter >= 1 && quarter <= periods)) errors.quarter = `Use 1 to ${periods}.`;
  if (!(Number.isInteger(items) && items >= 1 && items <= 300)) errors.items = 'Enter a whole number from 1 to 300.';
  if (!(Number.isInteger(takers) && takers >= 1 && takers <= 10000)) errors.takers = 'Enter a whole number, 1 or more.';
  if (!(Number.isFinite(mean) && mean >= 0 && mean <= items)) errors.mean = 'The mean score must be from 0 to the number of items.';

  const lmc = [];
  const list = b.lmc === undefined ? [] : b.lmc;
  if (!Array.isArray(list) || list.length > 20) errors.lmc = 'Send up to 20 competencies.';
  else for (const l of list) {
    const competency = String((l && l.competency) || '').trim().slice(0, 160);
    const pct = l && l.pct;
    if (!competency || !(Number.isFinite(pct) && pct >= 0 && pct <= 100)) { errors.lmc = 'Each competency needs a name and a percent from 0 to 100.'; break; }
    lmc.push({ competency, pct: Math.round(pct * 10) / 10 });
  }
  if (Object.keys(errors).length) return { errors };
  return { value: { class_id, sy, quarter, items, takers, mean: Math.round(mean * 10000) / 10000, lmc } };
}

// The same fields as the app's record forms (TABLES in src/app.js). The id comes from the URL.
export function validateRecord(table, id, body) {
  const b = body && typeof body === 'object' ? body : {};
  const errors = {}, value = { id };
  const text = (k, required) => {
    const v = b[k] === undefined || b[k] === null ? '' : b[k];
    if (typeof v !== 'string' || v.includes('\0') || v.length > 160 || (required && !v.trim())) errors[k] = required ? 'Required, up to 160 characters.' : 'Up to 160 characters.';
    else value[k] = v.trim();
  };
  const whole = (k, min, max, required) => {
    const v = b[k] === undefined ? null : b[k];
    if (v === null && !required) value[k] = null;
    else if (Number.isInteger(v) && v >= min && v <= max) value[k] = v;
    else errors[k] = `Enter a whole number from ${min} to ${max}.`;
  };
  if (table === 'schools') { text('name', true); text('district'); text('level'); }
  if (table === 'teachers') { text('school_id', true); text('name', true); text('position'); text('specialization'); }
  if (table === 'classes') {
    text('sy', true); text('school_id', true); text('teacher_id', true); text('section', true);
    if (value.sy && !/^\d{4}-\d{4}$/.test(value.sy)) errors.sy = 'Use a school year like 2026-2027.';
    whole('grade', 3, 10, true); whole('learners', 1, 100, false);
  }
  return Object.keys(errors).length ? { errors } : { value };
}
