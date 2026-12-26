(() => {
'use strict';

/* ================= Edition ================= */
/* The sample beta by default. A build can embed SCI_EDITION, for example a division pilot with real records. */
/* The website build embeds SCI_SITE instead: the demo plus a pilot whose roster stays encrypted until a pilot code opens it. */
const SITE = typeof SCI_SITE !== 'undefined' ? SCI_SITE : null;
const SITE_KEY = 'scitrack.site.v1';
/* The shared build embeds SCI_SHARED (src/shared.js): people sign in and data lives on the server. */
const SHARED = typeof SCI_SHARED !== 'undefined' ? SCI_SHARED : null;
function siteRead() { try { return JSON.parse(localStorage.getItem(SITE_KEY) || '{}') || {}; } catch (e) { return {}; } }
function siteWrite(o) { try { localStorage.setItem(SITE_KEY, JSON.stringify(Object.assign(siteRead(), o))); } catch (e) { /* storage unavailable */ } }
function hashPilot() { try { const m = location.hash.match(/[#&]pilot=([^&]+)/); return m ? decodeURIComponent(m[1]) : ''; } catch (e) { return ''; } }
const HASH_PILOT = SITE && SITE.pilot ? hashPilot() : '';
const SITE_MODE = SITE ? (HASH_PILOT ? 'pilot' : (siteRead().mode === 'pilot' && !SITE.pilot ? '' : (siteRead().mode || ''))) : '';
const ED = Object.assign({ id: 'sample', name: 'Sample division', prefKey: 'scitrack.ui.v1', storageKey: '', learnedCompetencies: false },
  SHARED ? SHARED.edition : SITE ? (SITE_MODE === 'pilot' ? SITE.pilot.edition : (SITE.demo || {})) : (typeof SCI_EDITION !== 'undefined' ? SCI_EDITION : {}));
const IS_PILOT = !!ED.storageKey;
const IS_DEMO = !!SITE && !IS_PILOT;
/* Reporting period: DepEd used four quarters until SY 2025-2026 and three terms from SY 2026-2027 (DO 009, s. 2026). */
const PERIOD = Object.assign({ name: 'Quarter', lower: 'quarter', plural: 'quarters', short: 'Q', count: 4 }, ED.period || {});
const PERIOD_NUMS = Array.from({ length: PERIOD.count }, (_, i) => i + 1);
const pShort = (q) => `${PERIOD.short}${q}`;
const pName = (q) => `${PERIOD.name} ${q}`;

/* ================= Constants ================= */
const GRADES = [3, 4, 5, 6, 7, 8, 9, 10];
const GRADE_SLOT = { 7: 1, 8: 2, 9: 3, 10: 4, 3: 5, 4: 6, 5: 7, 6: 8 };
const POSITIONS = ED.positions || ['Teacher I', 'Teacher II', 'Teacher III', 'Teacher IV', 'Teacher V', 'Teacher VI', 'Teacher VII', 'Master Teacher I', 'Master Teacher II', 'Master Teacher III', 'Master Teacher IV', 'Master Teacher V', 'Special Science Teacher I'];
const SPECIALIZATIONS = ED.specializations || ['Biology', 'Chemistry', 'Physics', 'Earth Science', 'General Science', 'Non-science major'];
const SPEC_CLASS = ED.specClass || { 'Biology': 'c1', 'Chemistry': 'c2', 'Physics': 'c3', 'Earth Science': 'c4', 'General Science': 'c5', 'Non-science major': 'c6' };
const LEVELS = ['Secondary', 'Integrated', 'Elementary'];
const ROLE_LABEL = { division: 'Division Science Supervisor', cid: 'CID', head: 'School Head', coord: 'Science Coordinator', teacher: 'Teacher' };
const LEVEL_LABEL = { division: 'Division', school: 'School', grade: 'Grade level', teacher: 'Teacher' };
const VIEWS = ['dashboard', 'submit', 'tracker', 'records', 'setup'];
const BANDS = [
  { min: 96, max: 100, name: 'Mastered', short: 'Mastered', level: 7 },
  { min: 86, max: 95, name: 'Closely Approximating Mastery', short: 'Closely approximating', level: 6 },
  { min: 66, max: 85, name: 'Moving Towards Mastery', short: 'Moving towards', level: 5 },
  { min: 35, max: 65, name: 'Average Mastery', short: 'Average', level: 4 },
  { min: 15, max: 34, name: 'Low Mastery', short: 'Low', level: 3 },
  { min: 5, max: 14, name: 'Very Low Mastery', short: 'Very low', level: 2 },
  { min: 0, max: 4, name: 'Absolutely No Mastery', short: 'No mastery', level: 1 }
];
const COLLECTIONS = ['schools', 'teachers', 'classes', 'results'];
const ID_RE = /^[A-Za-z0-9_.\-]{1,60}$/;
const SY_RE = /^\d{4}-\d{4}$/;

function guessPeriod(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  const sy = m >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
  if (PERIOD.count === 3) {
    /* DO 009, s. 2026: Term 1 to mid-September, Term 2 to mid-December, Term 3 from January. */
    return { sy, q: (m >= 6 && (m < 9 || (m === 9 && day <= 15))) ? 1 : m >= 9 ? 2 : 3 };
  }
  const q = (m >= 6 && m <= 8) ? 1 : (m >= 9 && m <= 11) ? 2 : (m === 12 || m <= 2) ? 3 : 4;
  return { sy, q };
}
const DEFAULT_PERIOD = guessPeriod(new Date());

/* ================= Utilities ================= */
const $ = (s, el) => (el || document).querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => { if (typeof v === 'number') return v; const s = String(v == null ? '' : v).replace(/,/g, '').trim(); if (s === '') return NaN; const n = Number(s); return Number.isFinite(n) ? n : NaN; };
const fmt1 = (n) => Number.isFinite(n) ? (Math.round(n * 10) / 10).toFixed(1) : '—';
const fmt0 = (n) => Number.isFinite(n) ? String(Math.round(n * 10) / 10) : '—';
const pctS = (n) => Number.isFinite(n) ? fmt1(n) + '%' : '—';
const intS = (n) => Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '—';
const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
const syStart = (sy) => parseInt(String(sy).slice(0, 4), 10);
const syShort = (sy) => `${String(sy).slice(0, 4)}–${String(sy).slice(7, 9)}`;
const syLabel = (sy) => `SY ${syShort(sy)}`;
const prevSY = (sy) => `${syStart(sy) - 1}-${syStart(sy)}`;
const nextSY = (sy) => `${syStart(sy) + 1}-${syStart(sy) + 2}`;
const pkey = (sy, q) => syStart(sy) * 10 + q;
const prevPeriod = (sy, q) => (q > 1 ? [sy, q - 1] : [prevSY(sy), PERIOD.count]);
const periodLabel = (sy, q) => `${syLabel(sy)} · ${pShort(q)}`;
const genId = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''));
const tipAttr = (lines) => esc((lines || []).filter((l) => l != null && l !== '').map((l) => String(l).replace(/\|/g, '/')).join('|'));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const classLabel = (c) => c ? `Grade ${c.grade} · ${c.section}` : 'Unknown class';
const shortName = (name) => String(name || '').replace(/National High School/i, 'NHS').replace(/Integrated School/i, 'IS').replace(/Elementary School/i, 'ES');

function bandOf(m) {
  if (!Number.isFinite(m)) return null;
  for (const b of BANDS) if (m >= b.min) return b;
  return BANDS[BANDS.length - 1];
}
/* Pooled MPS: total correct answers over total possible answers, across every learner who took the test. */
function pool(rs) {
  let n = 0, d = 0, t = 0, c = 0;
  for (const r of rs) {
    const items = num(r.items), takers = num(r.takers), mean = num(r.mean);
    if (!(items > 0 && takers > 0 && mean >= 0)) continue;
    n += mean * takers; d += items * takers; t += takers; c++;
  }
  return d > 0 ? { mps: n / d * 100, takers: t, count: c } : null;
}

/* ================= UI state ================= */
const PREF_KEY = ED.prefKey;
function loadPrefs() { try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}') || {}; } catch (e) { return {}; } }
const UI = Object.assign({
  view: 'dashboard', level: 'division', school: null, grade: null, teacher: null,
  role: 'division', roleSchool: null, roleTeacher: null,
  recTab: 'schools', recSY: null, trackSchool: 'all', modePref: null, tables: {}
}, loadPrefs());
UI.sy = null; UI.q = null;
if (!ROLE_LABEL[UI.role]) UI.role = 'division';
if (!VIEWS.includes(UI.view)) UI.view = 'dashboard';
if (!UI.tables || typeof UI.tables !== 'object') UI.tables = {};
function savePrefs() {
  try {
    const { view, level, school, grade, teacher, role, roleSchool, roleTeacher, recTab, recSY, trackSchool, modePref, tables } = UI;
    localStorage.setItem(PREF_KEY, JSON.stringify({ view, level, school, grade, teacher, role, roleSchool, roleTeacher, recTab, recSY, trackSchool, modePref, tables }));
  } catch (e) { /* storage unavailable */ }
}
const T = { delResult: null, formDelAsk: false, trackOpen: new Set(), trackShow: 'all', exportBox: null };
let FORM = null;
let REC = freshRec();
function freshRec() { return { editing: null, values: null, errors: {}, confirm: null, blocker: null, importOpen: false, importText: '', importMsg: '', importBusy: false, search: '' }; }
let SETDRAFT = null;

/* ================= Data store ================= */
const S = {
  mode: 'sample',
  sample: null,
  live: { db: null, status: 'connecting', data: { schools: [], teachers: [], classes: [], results: [] }, settings: null, loaded: {}, canWrite: null, unsubs: [], timer: null, autoChecked: false, errorShown: false }
};
let VERSION = 0, IDX = null, IDX_V = -1;
const data = () => (S.mode === 'live' ? S.live.data : S.sample);
function settings() {
  const base = (S.mode === 'live' ? S.live.settings : S.sample.settings) || {};
  const target = num(base.target);
  return {
    target: Number.isFinite(target) && target > 0 && target <= 100 ? target : 75,
    sy: SY_RE.test(base.sy || '') ? base.sy : DEFAULT_PERIOD.sy,
    q: PERIOD_NUMS.includes(+base.q) ? +base.q : DEFAULT_PERIOD.q
  };
}
function idx() {
  if (IDX && IDX_V === VERSION) return IDX;
  const d = data();
  const schools = d.schools.filter((s) => s && s.id).slice().sort(byName);
  const teachers = d.teachers.filter((t) => t && t.id).slice().sort(byName);
  const classes = d.classes.filter((c) => c && c.id).map((c) => Object.assign({}, c, { grade: num(c.grade), learners: num(c.learners) }));
  classes.sort((a, b) => (a.grade - b.grade) || String(a.section).localeCompare(String(b.section)));
  const schoolById = new Map(schools.map((s) => [s.id, s]));
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const classById = new Map(classes.map((c) => [c.id, c]));
  const results = [];
  for (const r of d.results) {
    if (!r) continue;
    const c = classById.get(r.class_id);
    if (!c) continue;
    const items = num(r.items), takers = num(r.takers), mean = num(r.mean), quarter = num(r.quarter);
    results.push(Object.assign({}, r, {
      items, takers, mean, quarter, sy: r.sy,
      school_id: c.school_id, teacher_id: c.teacher_id, grade: c.grade, section: c.section, learners: c.learners,
      mps: items > 0 ? mean / items * 100 : NaN,
      lmc: Array.isArray(r.lmc) ? r.lmc : []
    }));
  }
  const resultByKey = new Map(results.map((r) => [`${r.class_id}|${r.sy}|${r.quarter}`, r]));
  const sys = [...new Set(classes.map((c) => c.sy).concat([settings().sy]).filter((s) => SY_RE.test(s || '')))].sort().reverse();
  const periods = [...new Set(results.map((r) => pkey(r.sy, r.quarter)))].sort((a, b) => a - b)
    .map((k) => { const y = Math.floor(k / 10); return [`${y}-${y + 1}`, k % 10]; });
  IDX = { schools, teachers, classes, results, schoolById, teacherById, classById, resultByKey, sys, periods };
  IDX_V = VERSION;
  return IDX;
}
const R = (sy, q, pred) => idx().results.filter((r) => r.sy === sy && r.quarter === q && pred(r));
const C = (sy, pred) => idx().classes.filter((c) => c.sy === sy && pred(c));
function periodsUpTo(sy, q, n) {
  const k = pkey(sy, q);
  return idx().periods.filter(([s, qq]) => pkey(s, qq) <= k).slice(-(n || 8));
}
const trendValues = (pred, periods) => periods.map(([s, qq]) => { const p = pool(R(s, qq, pred)); return p ? p.mps : null; });

/* ================= Roles ================= */
function ctx() {
  const I = idx(), role = UI.role;
  const c = { role, all: role === 'division' || role === 'cid', school: null, teacher: null };
  if (role === 'head' || role === 'coord') c.school = I.schoolById.get(UI.roleSchool) || I.schools[0] || null;
  else if (role === 'teacher') {
    c.teacher = I.teacherById.get(UI.roleTeacher) || I.teachers[0] || null;
    c.school = c.teacher ? (I.schoolById.get(c.teacher.school_id) || null) : null;
  }
  return c;
}
function inScope(item, c) {
  if (!item) return false;
  if (c.all) return true;
  if (c.role === 'teacher') return !!c.teacher && item.teacher_id === c.teacher.id;
  return !!c.school && item.school_id === c.school.id;
}
const writable = () => S.mode === 'sample' || (!!S.live.db && S.live.canWrite !== false);
const canSubmit = (c) => c.role !== 'head' && writable();
const canManage = (c, table) => writable() && (c.all || (c.role === 'coord' && table !== 'schools'));
const canSettings = (c) => c.all && writable() && !SHARED;
function encodedBy(c) {
  const bits = [ROLE_LABEL[c.role]];
  if (c.teacher) bits.push(c.teacher.name); else if (c.school) bits.push(c.school.name);
  return bits.join(' · ') + (SHARED || (S.mode === 'sample' && !IS_PILOT) ? '' : ' (preview role)');
}

/* ================= Small renderers ================= */
function chip(mps, compact) {
  const b = bandOf(mps);
  if (!b) return '<span class="muted">—</span>';
  const segs = BANDS.slice().reverse().map((x) => `<i class="${x.level <= b.level ? 'on' : ''}"></i>`).join('');
  return `<span class="mchip" title="${esc(b.name)} (${b.min}–${b.max}%)"><span class="meter" aria-hidden="true">${segs}</span><span>${esc(compact ? b.short : b.name)}</span></span>`;
}
function deltaHtml(cur, prev, label) {
  if (!cur || !prev) return `<span class="muted">No ${esc(label)} result to compare</span>`;
  const d = cur.mps - prev.mps;
  if (Math.abs(d) < 0.05) return `<span class="delta flat">No change</span> <span class="muted">vs ${esc(label)}</span>`;
  return `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲ +' : '▼ '}${fmt1(d)} pts</span> <span class="muted">vs ${esc(label)}</span>`;
}
function targetHtml(mps, target) {
  if (!Number.isFinite(mps)) return '';
  const d = mps - target;
  return d >= 0
    ? `<span class="flag good"><span aria-hidden="true">✓</span> At or above the ${fmt0(target)}% target</span>`
    : `<span class="flag crit"><span aria-hidden="true">▼</span> ${fmt1(-d)} pts below the ${fmt0(target)}% target</span>`;
}
function statusPill(done) {
  return done ? '<span class="pill good"><span aria-hidden="true">✓</span> Submitted</span>' : '<span class="pill warn"><span aria-hidden="true">●</span> Not yet</span>';
}
function barMini(n, d) {
  const p = d > 0 ? Math.max(0, Math.min(100, n / d * 100)) : 0;
  return `<span class="bar-mini" role="img" aria-label="${Math.round(p)}%"><i style="width:${p.toFixed(1)}%"></i></span>`;
}
function tile(o) {
  return `<div class="tile${o.hero ? ' hero' : ''}"><div class="tile-l">${esc(o.label)}</div>${o.hero ? `<div class="hero-row"><div class="tile-v">${o.value}</div>${o.spark || ''}</div>` : `<div class="tile-v">${o.value}</div>`}${o.sub ? `<div class="tile-s">${o.sub}</div>` : ''}${o.sub2 ? `<div class="tile-s">${o.sub2}</div>` : ''}</div>`;
}
function spark(values) {
  const v = (values || []).map((x) => (Number.isFinite(x) ? x : null));
  const f = v.filter((x) => x != null);
  if (f.length < 2) return '';
  const W = 132, H = 36, p = 5, lo = Math.min(...f), hi = Math.max(...f), n = v.length;
  const X = (i) => p + i * (W - 2 * p) / (n - 1);
  const Y = (val) => (hi === lo ? H / 2 : p + (hi - val) / (hi - lo) * (H - 2 * p));
  let d = '', pen = false, last = -1;
  v.forEach((val, i) => { if (val == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(val).toFixed(1)}`; pen = true; last = i; });
  return `<svg class="spark" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trend over the last ${f.length} ${PERIOD.plural}"><path d="${d}"/><circle cx="${X(last).toFixed(1)}" cy="${Y(v[last]).toFixed(1)}" r="4"/></svg>`;
}
function panel(id, title, sub, chartHtml, tableHtml, opts) {
  opts = opts || {};
  const showTable = !!(tableHtml && UI.tables[id]);
  const toggle = tableHtml ? `<button type="button" class="link-btn small" data-action="table-toggle" data-panel="${id}" aria-pressed="${showTable}">${showTable ? 'Chart' : 'Table'}</button>` : '';
  return `<section class="panel${opts.wide ? ' wide' : ''}" aria-labelledby="${id}-h"><div class="panel-hd"><div><h2 id="${id}-h">${esc(title)}</h2>${sub ? `<p class="panel-sub">${sub}</p>` : ''}</div>${toggle}</div>${showTable ? tableHtml : chartHtml}${opts.foot ? `<p class="panel-ft">${opts.foot}</p>` : ''}</section>`;
}
function table(cols, rows, opts) {
  opts = opts || {};
  const head = cols.map((c) => `<th scope="col" class="${c.num ? 'n' : ''}">${esc(c.h)}</th>`).join('');
  const body = rows.length
    ? rows.map((r) => (r && r.__raw) ? r.__raw : `<tr>${r.map((v, i) => `<td class="${cols[i] && cols[i].num ? 'n' : ''}${cols[i] && cols[i].act ? ' act' : ''}">${v}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${cols.length}" class="muted">${esc(opts.empty || 'Nothing to show yet.')}</td></tr>`;
  return `<div class="tbl-wrap"><table class="tbl">${opts.caption ? `<caption class="sr-only">${esc(opts.caption)}</caption>` : ''}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
const emptyChart = (msg) => `<div class="empty-chart">${esc(msg)}</div>`;
function selectHtml(id, key, options, selected, label, hideLabel) {
  const opts = options.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  return `<label class="fld-inline" for="${id}"><span class="${hideLabel ? 'sr-only' : 'lbl'}">${esc(label)}</span><select id="${id}" data-filter="${key}">${opts}</select></label>`;
}
function teacherOptions(I, schoolId, selected) {
  return I.schools.filter((s) => !schoolId || s.id === schoolId).map((s) => {
    const ts = I.teachers.filter((t) => t.school_id === s.id);
    if (!ts.length) return '';
    const o = ts.map((t) => `<option value="${esc(t.id)}"${t.id === selected ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
    return schoolId ? o : `<optgroup label="${esc(s.name)}">${o}</optgroup>`;
  }).join('');
}
function pageHead(title, sub, eyebrow, right) {
  return `<div class="page-h"><div>${eyebrow ? `<p class="eyebrow">${esc(eyebrow)}</p>` : ''}<h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${right || ''}</div>`;
}

/* ================= Charts ================= */
const CHARTS = new Map();
function hbar(rows, opt) {
  opt = opt || {};
  const max = opt.max || 100, target = opt.target, fmt = opt.fmt || pctS;
  if (!rows.length) return emptyChart(opt.empty || 'No results yet for this selection.');
  const f = (v) => Math.max(0, Math.min(1, v / max));
  const at = (fr) => `calc(var(--lw) + 8px + (100% - var(--lw) - 8px - var(--vw)) * ${fr.toFixed(4)})`;
  const ticks = opt.ticks || (max === 100 ? [0, 25, 50, 75, 100] : niceTicks(max));
  const grid = ticks.map((t) => `<i class="${t === 0 ? 'base' : ''}" style="left:${at(f(t))}"></i>`).join('');
  const axis = ticks.map((t) => `<span style="left:${at(f(t))}">${t}</span>`).join('');
  const tl = Number.isFinite(target) ? `<div class="hb-tl" style="left:${at(f(target))}"><span>Target ${fmt0(target)}%</span></div>` : '';
  const rowsH = rows.map((r) => {
    const has = Number.isFinite(r.value);
    const tag = r.nav ? 'button' : 'div';
    const attrs = r.nav ? ` type="button" data-action="nav" data-nav="${esc(r.nav)}"` : ' tabindex="0"';
    const w = has ? (f(r.value) * 100).toFixed(2) : 0;
    const inner = has ? `<span class="hb-f" style="width:${w}%"></span><span class="hb-v" style="left:${w}%">${fmt(r.value)}</span>` : '<span class="hb-none">No results yet</span>';
    return `<${tag} class="hb-row${r.nav ? ' is-link' : ''}"${attrs} data-tip="${tipAttr(r.tip)}" aria-label="${esc(r.label + ': ' + (has ? fmt(r.value) : 'no results'))}"><span class="hb-l">${esc(r.label)}</span><span class="hb-t">${inner}</span></${tag}>`;
  }).join('');
  return `<div class="hb" style="--lw:${opt.lw || '38%'};--vw:${opt.vw || '56px'}"><div class="hb-rows"><div class="hb-grid" aria-hidden="true">${grid}</div>${rowsH}${tl}</div><div class="hb-axis" aria-hidden="true">${axis}</div></div>`;
}
function niceTicks(max) {
  const step = max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : 20;
  const out = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(v);
  return out;
}
function columns(cols, opt) {
  opt = opt || {};
  const max = 100, target = opt.target;
  if (!cols.length) return emptyChart(opt.empty || 'No results yet for this selection.');
  const yl = [0, 25, 50, 75, 100].map((t) => `<div class="cc-g${t === 0 ? ' base' : ''}" style="bottom:${t}%"><span>${t}</span></div>`).join('');
  const tl = Number.isFinite(target) ? `<div class="cc-tl" style="bottom:${target / max * 100}%"></div>` : '';
  const cs = cols.map((c) => {
    const has = Number.isFinite(c.value);
    const h = has ? Math.max(0, Math.min(100, c.value / max * 100)) : 0;
    const tag = c.nav ? 'button' : 'div';
    const attrs = c.nav ? ` type="button" data-action="nav" data-nav="${esc(c.nav)}"` : ' tabindex="0"';
    const cmp = Number.isFinite(c.compare) ? `<span class="cc-cmp" style="bottom:${(c.compare / max * 100).toFixed(2)}%"></span>` : '';
    const bar = has ? `<span class="cc-bar" style="height:${h.toFixed(2)}%"><span class="cc-val">${fmt1(c.value)}</span></span>` : '<span class="cc-none">—</span>';
    return `<${tag} class="cc-col${c.nav ? ' is-link' : ''}"${attrs} data-tip="${tipAttr(c.tip)}" aria-label="${esc(c.label + ': ' + (has ? pctS(c.value) : 'no results'))}">${bar}${cmp}</${tag}>`;
  }).join('');
  const xs = cols.map((c) => `<span title="${esc(c.label)}">${esc(c.label)}</span>`).join('');
  return `${legend(opt.legend || [], target)}<div class="cc" style="--h:${opt.height || 190}px"><div class="cc-plot">${yl}${tl}<div class="cc-cols">${cs}</div></div><div class="cc-x" aria-hidden="true">${xs}</div></div>`;
}
function legend(items, target) {
  const list = (items || []).slice();
  const hasTarget = Number.isFinite(target);
  if (hasTarget) list.push({ name: `Target ${fmt0(target)}%`, c: 'tgt' });
  if (!list.length || (!hasTarget && list.length < 2)) return '';
  return `<ul class="legend">${list.map((s) => `<li><span class="key ${s.key || ''} ${s.c}"></span>${esc(s.name)}</li>`).join('')}</ul>`;
}
function lineChart(id, spec) {
  if (!spec.series.some((x) => x.values.some(Number.isFinite))) return emptyChart(`No results yet for these ${PERIOD.plural}.`);
  CHARTS.set(id, spec);
  const leg = legend(spec.series.map((s) => ({ name: s.name, c: s.cls === 'cmp' ? 'ccmp' : 'c' + s.cls.slice(1) })), spec.target);
  return `${leg}<div class="lc" data-chart="${id}" style="height:${spec.height || 230}px" role="img" aria-label="${esc(spec.aria || 'Trend chart')}"></div>`;
}
function drawCharts() {
  document.querySelectorAll('.lc[data-chart]').forEach((el) => {
    const spec = CHARTS.get(el.dataset.chart);
    if (spec) el.innerHTML = lineSVG(spec, Math.max(260, el.clientWidth || 600));
  });
}
function lineSVG(spec, W) {
  const H = spec.height || 230, m = { l: 34, r: 12, t: 16, b: 38 };
  const P = spec.periods, n = P.length;
  const vals = spec.series.flatMap((s) => s.values).filter(Number.isFinite);
  if (!n || !vals.length) return emptyChart(`No results yet for these ${PERIOD.plural}.`);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (Number.isFinite(spec.target)) { lo = Math.min(lo, spec.target); hi = Math.max(hi, spec.target); }
  lo = Math.max(0, Math.floor((lo - 4) / 10) * 10);
  hi = Math.min(100, Math.ceil((hi + 4) / 10) * 10);
  if (hi - lo < 20) { if (hi + 10 <= 100) hi += 10; else lo -= 10; }
  const step = hi - lo > 50 ? 20 : 10;
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const x = (i) => m.l + (n === 1 ? iw / 2 : i * iw / (n - 1));
  const y = (v) => m.t + (hi - v) / (hi - lo) * ih;
  let g = '';
  for (let v = lo; v <= hi + 0.001; v += step) {
    g += `<line class="gl" x1="${m.l}" x2="${W - m.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="ax" x="${m.l - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text>`;
  }
  let xl = '';
  P.forEach(([sy, q], i) => {
    xl += `<text class="ax" x="${x(i).toFixed(1)}" y="${H - m.b + 16}" text-anchor="middle">${pShort(q)}</text>`;
    if (i === 0 || P[i - 1][0] !== sy) xl += `<text class="ax ax2" x="${x(i).toFixed(1)}" y="${H - m.b + 31}" text-anchor="middle">${syShort(sy)}</text>`;
  });
  let tg = '';
  if (Number.isFinite(spec.target)) {
    tg = `<line class="tl" x1="${m.l}" x2="${W - m.r}" y1="${y(spec.target).toFixed(1)}" y2="${y(spec.target).toFixed(1)}"/>`;
  }
  let ss = '';
  spec.series.forEach((s) => {
    let d = '', pen = false;
    s.values.forEach((v, i) => { if (Number.isFinite(v)) { d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; } else pen = false; });
    if (d) ss += `<path class="ln ${s.cls}" d="${d}"/>`;
  });
  spec.series.forEach((s) => {
    s.values.forEach((v, i) => { if (Number.isFinite(v)) ss += `<circle class="mk ${s.cls}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4"/>`; });
  });
  const focus = spec.series.find((s) => s.label);
  if (focus) {
    let li = -1; focus.values.forEach((v, i) => { if (Number.isFinite(v)) li = i; });
    if (li >= 0) {
      const lx = x(li), ly = y(focus.values[li]);
      const anchor = lx > W - 60 ? 'end' : 'start';
      ss += `<text class="lbl" x="${(anchor === 'end' ? lx - 8 : lx + 8).toFixed(1)}" y="${(ly - 9).toFixed(1)}" text-anchor="${anchor}">${pctS(focus.values[li])}</text>`;
    }
  }
  let hb = '';
  P.forEach(([sy, q], i) => {
    const x0 = i === 0 ? m.l - 8 : (x(i - 1) + x(i)) / 2;
    const x1 = i === n - 1 ? W - m.r + 8 : (x(i) + x(i + 1)) / 2;
    const lines = [periodLabel(sy, q)].concat(spec.series.map((s) => `${s.name}: ${pctS(s.values[i])}`));
    hb += `<rect class="hb" x="${x0.toFixed(1)}" y="${m.t}" width="${Math.max(1, x1 - x0).toFixed(1)}" height="${ih}" tabindex="0" data-tip="${tipAttr(lines)}" aria-label="${esc(lines.join(', '))}"/><line class="guide" x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${m.t}" y2="${m.t + ih}"/>`;
  });
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}${tg}${xl}${ss}${hb}</svg>`;
}
function trendTable(periods, series) {
  return table([{ h: PERIOD.name }].concat(series.map((s) => ({ h: s.name, num: true }))),
    periods.map(([sy, q], i) => [esc(periodLabel(sy, q))].concat(series.map((s) => pctS(s.values[i])))));
}
function segbar(parts, unit) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  if (!total) return emptyChart('No teachers yet.');
  const vis = parts.filter((p) => p.value > 0);
  const bar = vis.map((p) => {
    const share = p.value / total * 100;
    return `<span class="seg-p ${p.cls}" style="flex:${p.value} 1 0" tabindex="0" data-tip="${tipAttr([p.label, `${plural(p.value, unit)} · ${Math.round(share)}%`])}">${share >= 12 ? Math.round(share) + '%' : ''}</span>`;
  }).join('');
  return `<div class="seg" role="img" aria-label="${esc(vis.map((p) => `${p.label}: ${p.value}`).join(', '))}">${bar}</div><ul class="legend">${vis.map((p) => `<li><span class="key sq ${p.cls}"></span>${esc(p.label)} <span class="muted">${p.value}</span></li>`).join('')}</ul>`;
}
function lmcTop(rs, limit) {
  const m = new Map();
  for (const r of rs) {
    for (const l of (r.lmc || [])) {
      const name = String((l && l.competency) || '').trim();
      if (!name) continue;
      const key = r.grade + '|' + name.toLowerCase();
      let e = m.get(key);
      if (!e) { e = { name, grade: r.grade, n: 0, sum: 0, classes: new Set() }; m.set(key, e); }
      const p = num(l.pct);
      if (Number.isFinite(p)) { e.n++; e.sum += p; }
      e.classes.add(r.class_id);
    }
  }
  return [...m.values()].map((e) => Object.assign(e, { avg: e.n ? e.sum / e.n : NaN, count: e.classes.size }))
    .sort((a, b) => (b.count - a.count) || (a.avg - b.avg)).slice(0, limit || 8);
}
function lmcBlock(rs, limit) {
  const top = lmcTop(rs, limit);
  if (!top.length) return emptyChart('No least mastered competencies reported for this selection yet.');
  const perGrade = {};
  rs.forEach((r) => { perGrade[r.grade] = (perGrade[r.grade] || 0) + 1; });
  return `<ol class="lmc">${top.map((e) => {
    const of = perGrade[e.grade] || e.count;
    return `<li tabindex="0" data-tip="${tipAttr([e.name, `Grade ${e.grade}`, `Reported by ${e.count} of ${of} sections`, `Average ${fmt1(e.avg)}% correct`])}"><div class="lmc-t"><span class="lmc-n">${esc(e.name)}</span><span class="lmc-g">G${e.grade}</span></div><div class="lmc-m"><span class="lmc-bar" aria-hidden="true"><i style="width:${Math.max(0, Math.min(100, e.avg || 0)).toFixed(1)}%"></i></span><span>${fmt1(e.avg)}% correct</span><span class="muted">${e.count} of ${of} ${of === 1 ? 'section' : 'sections'}</span></div></li>`;
  }).join('')}</ol>`;
}

/* ================= Dashboard ================= */
function viewDashboard() {
  const I = idx(), c = ctx(), st = settings();
  if (!I.schools.length) return emptyStart(c);
  const levels = c.all ? ['division', 'school', 'grade', 'teacher'] : c.role === 'teacher' ? ['teacher'] : ['school', 'grade', 'teacher'];
  if (!levels.includes(UI.level)) UI.level = levels[0];
  const { sy, q } = curPeriod();
  const scopeClasses = I.classes.filter((x) => inScope(x, c));
  let scopeHtml = '';
  if (UI.level === 'school') {
    if (c.all) {
      if (!I.schoolById.has(UI.school)) UI.school = I.schools[0].id;
      scopeHtml = selectHtml('f-school', 'school', I.schools.map((s) => [s.id, s.name]), UI.school, 'School', true);
    } else {
      UI.school = c.school ? c.school.id : null;
      scopeHtml = `<span class="scope-fixed">${esc(c.school ? c.school.name : 'No school')}</span>`;
    }
  } else if (UI.level === 'grade') {
    let gl = [...new Set(scopeClasses.filter((x) => x.sy === sy).map((x) => x.grade))].sort((a, b) => a - b);
    if (!gl.length) gl = [...new Set(scopeClasses.map((x) => x.grade))].sort((a, b) => a - b);
    if (!gl.includes(+UI.grade)) UI.grade = gl.length ? gl[0] : null;
    scopeHtml = gl.length ? selectHtml('f-grade', 'grade', gl.map((g) => [g, 'Grade ' + g]), UI.grade, 'Grade level', true) : '';
  } else if (UI.level === 'teacher') {
    if (c.role === 'teacher') {
      UI.teacher = c.teacher ? c.teacher.id : null;
      scopeHtml = `<span class="scope-fixed">${esc(c.teacher ? c.teacher.name : 'No teacher')}</span>`;
    } else {
      const tl = I.teachers.filter((t) => c.all || (c.school && t.school_id === c.school.id));
      if (!tl.some((t) => t.id === UI.teacher)) UI.teacher = tl.length ? tl[0].id : null;
      scopeHtml = `<label class="fld-inline" for="f-teacher"><span class="sr-only">Teacher</span><select id="f-teacher" data-filter="teacher">${c.all ? teacherOptions(I, null, UI.teacher) : teacherOptions(I, c.school && c.school.id, UI.teacher)}</select></label>`;
    }
  }
  const levelTabs = levels.length > 1 ? `<div class="seg-ctl" role="group" aria-label="Dashboard level">${levels.map((l) => `<button type="button" class="${UI.level === l ? 'on' : ''}" aria-pressed="${UI.level === l}" data-action="level" data-level="${l}">${LEVEL_LABEL[l]}</button>`).join('')}</div>` : '';
  const period = selectHtml('f-sy', 'sy', I.sys.map((s) => [s, syLabel(s)]), sy, 'School year', true) + selectHtml('f-q', 'q', PERIOD_NUMS.map((n) => [n, pName(n)]), q, PERIOD.name, true);
  const filters = `<div class="filters">${levelTabs}<div class="filters-r">${scopeHtml}${period}</div></div>`;
  let body = '', title = '', eyebrow = '';
  if (UI.level === 'division') { title = 'Division overview'; eyebrow = 'All schools'; body = dashDivision(sy, q); }
  else if (UI.level === 'school') { const s = I.schoolById.get(UI.school); title = s ? s.name : 'School'; eyebrow = s ? `School ID ${s.id}${s.district ? ' · ' + s.district : ''}` : ''; body = dashSchool(sy, q, c, s); }
  else if (UI.level === 'grade') { title = UI.grade ? `Grade ${UI.grade}` : 'Grade level'; eyebrow = c.all ? 'All schools' : (c.school ? c.school.name : ''); body = UI.grade ? dashGrade(sy, q, c, +UI.grade) : emptyChart('No classes yet.'); }
  else { const t = I.teacherById.get(UI.teacher); title = t ? t.name : 'Teacher'; eyebrow = t ? `${t.position || 'Teacher'} · ${(I.schoolById.get(t.school_id) || {}).name || ''}` : ''; body = t ? dashTeacher(sy, q, c, t) : emptyChart('No teacher selected.'); }
  return pageHead(title, `${esc(periodLabel(sy, q))} · Target MPS ${fmt0(st.target)}%`, eyebrow) + setupChecklist() + filters + body;
}
function curPeriod() {
  const st = settings(), I = idx();
  const sy = UI.sy && I.sys.includes(UI.sy) ? UI.sy : st.sy;
  const q = PERIOD_NUMS.includes(+UI.q) ? +UI.q : st.q;
  return { sy, q };
}
function prevLabel(sy, q) { const [ps, pq] = prevPeriod(sy, q); return ps === sy ? pShort(pq) : `${pShort(pq)} ${syShort(ps)}`; }

function startPanel(division) {
  const c = ctx();
  const acts = [];
  if (IS_PILOT && division && c.all) acts.push('<button type="button" class="btn" data-action="pkg-add">Add results from schools</button>');
  if (canSubmit(c)) acts.push(`<a class="${acts.length ? 'btn-ghost' : 'btn'}" href="#submit">Enter a result</a>`);
  return `<section class="panel wide start-panel"><div class="panel-hd"><div><h2>No scores yet</h2><p class="panel-sub">Charts by ${division ? 'school, ' : ''}grade level, teacher and competency appear here once the first results come in.</p></div></div>${acts.length ? `<div class="row">${acts.join('')}</div>` : ''}</section>`;
}
function attention(items) {
  const list = items.filter(Boolean);
  if (!list.length) return '';
  const icon = { crit: '▼', warn: '●', good: '✓', info: '•' };
  return `<section class="card attn" aria-labelledby="attn-h"><h2 id="attn-h">Needs attention</h2><ul>${list.map((it) => `<li class="attn-i ${it.tone}"><span class="attn-ic" aria-hidden="true">${icon[it.tone] || '•'}</span><div class="attn-t"><p>${it.html}</p>${it.action || ''}</div></li>`).join('')}</ul></section>`;
}
function heroCard(label, cur, prev, prevLbl, target, sparkVals, foot) {
  const body = cur
    ? `<div class="hero-s">${chip(cur.mps)}</div><div class="hero-s">${deltaHtml(cur, prev, prevLbl)}</div><div class="hero-s">${targetHtml(cur.mps, target)}</div>`
    : `<p class="muted" style="margin:0">No results submitted for this ${PERIOD.lower} yet.</p>`;
  return `<section class="card hero-card" aria-label="${esc(label)}"><div class="hero-top"><div><p class="lbl">${esc(label)}</p><p class="hero-v">${cur ? pctS(cur.mps) : '—'}</p></div>${spark(sparkVals)}</div>${body}${foot ? `<p class="hero-f">${foot}</p>` : ''}</section>`;
}
const summary = (hero, items) => `<div class="summary">${hero}${attention(items)}</div>`;
function lmcAttn(rs) {
  const top = lmcTop(rs, 1)[0];
  if (!top) return null;
  const of = rs.filter((r) => r.grade === top.grade).length;
  return { tone: 'info', html: `Most reported weak competency: <b>${esc(top.name)}</b> (Grade ${top.grade}, ${top.count} of ${of} sections, ${fmt1(top.avg)}% correct).` };
}
function missingAttn(missingN, totalN, q, action, where) {
  if (!totalN) return null;
  if (!missingN) return { tone: 'good', html: `Every class has submitted its ${pShort(q)} result.` };
  return { tone: 'warn', html: `<b>${plural(missingN, 'class', 'classes')}</b> ${missingN === 1 ? "hasn't" : "haven't"} submitted ${pShort(q)}${where ? `, most at ${esc(where)}` : ''}.`, action };
}
const followBtn = (school, label) => `<button type="button" class="link-btn" data-action="follow-up" data-school="${esc(school)}">${esc(label || 'See missing classes')}</button>`;
const belowAttn = (n, of, unit, target, names) => (of ? (n
  ? { tone: 'crit', html: `<b>${n} of ${plural(of, unit)}</b> ${n === 1 ? 'is' : 'are'} below the ${fmt0(target)}% target${names ? ': ' + names : ''}.` }
  : { tone: 'good', html: `All ${plural(of, unit)} are at or above the ${fmt0(target)}% target.` }) : null);

function dashDivision(sy, q) {
  const I = idx(), st = settings(), all = () => true;
  const rs = R(sy, q, all), cur = pool(rs);
  const [ps, pq] = prevPeriod(sy, q), prev = pool(R(ps, pq, all));
  const cls = C(sy, all), done = new Set(rs.map((r) => r.class_id));
  const sRows = I.schools.map((s) => {
    const sc = cls.filter((x) => x.school_id === s.id);
    return { s, p: pool(rs.filter((r) => r.school_id === s.id)), exp: sc.length, sub: sc.filter((x) => done.has(x.id)).length };
  });
  const scored = sRows.filter((x) => x.p);
  const below = scored.filter((x) => x.p.mps < st.target).sort((a, b) => a.p.mps - b.p.mps);
  const periods = periodsUpTo(sy, q, 8);
  const worst = sRows.slice().sort((a, b) => (b.exp - b.sub) - (a.exp - a.sub))[0];
  const tTotal = I.teachers.length, outN = I.teachers.filter((t) => t.specialization === 'Non-science major').length;
  const items = [
    belowAttn(below.length, scored.length, 'school', st.target, below.slice(0, 3).map((x) => esc(shortName(x.s.name))).join(', ') + (below.length > 3 ? ' and others' : '')),
    missingAttn(cls.length - done.size, cls.length, q, followBtn('all'), worst && worst.exp > worst.sub ? `${shortName(worst.s.name)} (${worst.exp - worst.sub})` : ''),
    lmcAttn(rs),
    tTotal && outN ? { tone: 'info', html: `<b>${outN} of ${tTotal} teachers</b> teach science without a science specialization.` } : null
  ];
  const hero = heroCard('Division MPS', cur, prev, prevLabel(sy, q), st.target, trendValues(all, periods), cur ? `${intS(cur.takers)} learners in ${plural(rs.length, 'section')} · ${done.size} of ${cls.length} classes submitted` : '');

  const sorted = sRows.slice().sort((a, b) => (b.p ? b.p.mps : -1) - (a.p ? a.p.mps : -1));
  const schoolChart = hbar(sorted.map((x) => ({
    label: shortName(x.s.name), value: x.p ? x.p.mps : NaN, nav: `school:${x.s.id}`,
    tip: [x.s.name, x.p ? `MPS ${pctS(x.p.mps)} · ${bandOf(x.p.mps).name}` : 'No results yet', `${x.sub} of ${x.exp} classes submitted`]
  })), { target: st.target });
  const schoolTable = table([{ h: 'School' }, { h: 'MPS', num: true }, { h: 'Descriptor' }, { h: 'Submitted', num: true }],
    sorted.map((x) => [esc(x.s.name), x.p ? pctS(x.p.mps) : '—', x.p ? chip(x.p.mps, true) : '—', `${x.sub} / ${x.exp}`]));
  const grades = [...new Set(cls.map((x) => x.grade))].sort((a, b) => a - b);
  const gData = grades.map((g) => ({ g, p: pool(rs.filter((r) => r.grade === g)) }));
  const gradeChart = columns(gData.map(({ g, p }) => ({
    label: `Grade ${g}`, value: p ? p.mps : NaN, nav: `grade:${g}`,
    tip: [`Grade ${g}`, p ? `MPS ${pctS(p.mps)} · ${bandOf(p.mps).name}` : 'No results yet', p ? `${plural(p.count, 'section')} · ${intS(p.takers)} learners` : '']
  })), { target: st.target });
  const gradeTable = table([{ h: 'Grade' }, { h: 'MPS', num: true }, { h: 'Descriptor' }, { h: 'Sections', num: true }, { h: 'Learners', num: true }],
    gData.map(({ g, p }) => [`Grade ${g}`, p ? pctS(p.mps) : '—', p ? chip(p.mps, true) : '—', p ? p.count : 0, p ? intS(p.takers) : 0]));
  const series = grades.map((g) => ({ name: `Grade ${g}`, cls: 's' + (GRADE_SLOT[g] || 1), values: trendValues((r) => r.grade === g, periods) }));
  const counts = SPECIALIZATIONS.map((sp) => ({ label: sp, value: I.teachers.filter((t) => t.specialization === sp).length, cls: SPEC_CLASS[sp] }));
  const specTable = table([{ h: 'Specialization' }, { h: 'Teachers', num: true }, { h: 'Share', num: true }],
    counts.map((x) => [esc(x.label), x.value, tTotal ? Math.round(x.value / tTotal * 100) + '%' : '—']));
  const specPanel = panel('d-spec', 'Science teachers by specialization', `${plural(tTotal, 'teacher')} on record.`, segbar(counts, 'teacher'), specTable, { wide: true, foot: tTotal && counts.some((x) => !x.value) ? `None on record: ${esc(counts.filter((x) => !x.value).map((x) => x.label).join(', '))}.` : '' });
  if (!I.results.length) return summary(hero, items) + `<div class="panels">${startPanel(true)}${specPanel}</div>`;
  return summary(hero, items) + `<div class="panels">
    ${panel('d-school', 'MPS by school', 'Select a school to open it.', schoolChart, schoolTable)}
    ${panel('d-grade', 'MPS by grade level', 'Select a grade to compare schools.', gradeChart, gradeTable)}
    ${panel('d-trend', 'Trend by grade level', `Pooled MPS each ${PERIOD.lower}.`, lineChart('d-trend', { periods, series, target: st.target, aria: `MPS by grade level over recent ${PERIOD.plural}` }), trendTable(periods, series))}
    ${panel('d-lmc', 'Least mastered competencies', 'Ranked by how many sections reported each one.', lmcBlock(rs, 6), null)}
    ${specPanel}
  </div>`;
}

function dashSchool(sy, q, c, s) {
  if (!s) return emptyChart('No school selected.');
  const I = idx(), st = settings(), inS = (x) => x.school_id === s.id;
  const rs = R(sy, q, inS), cur = pool(rs);
  const [ps, pq] = prevPeriod(sy, q), prev = pool(R(ps, pq, inS));
  const divRs = R(sy, q, () => true), div = pool(divRs);
  const cls = C(sy, inS), done = new Map(rs.map((r) => [r.class_id, r]));
  const periods = periodsUpTo(sy, q, 8);
  const grades = [...new Set(cls.map((x) => x.grade))].sort((a, b) => a - b);
  const gData = grades.map((g) => ({ g, p: pool(rs.filter((r) => r.grade === g)), d: pool(divRs.filter((r) => r.grade === g)) }));
  const gaps = gData.filter((x) => x.p && x.d).map((x) => ({ g: x.g, diff: x.p.mps - x.d.mps })).sort((a, b) => a.diff - b.diff);
  const worstGap = gaps[0];
  const belowSecs = rs.filter((r) => r.mps < st.target);
  const missing = cls.filter((x) => !done.has(x.id));
  const items = [
    belowAttn(belowSecs.length, rs.length, 'section', st.target, ''),
    missingAttn(missing.length, cls.length, q, followBtn(s.id), ''),
    worstGap ? (worstGap.diff < -0.05
      ? { tone: 'warn', html: `<b>Grade ${worstGap.g}</b> is ${fmt1(-worstGap.diff)} pts below the division average for the grade.` }
      : { tone: 'good', html: 'Every grade is at or above the division average.' }) : null,
    lmcAttn(rs)
  ];
  const hero = heroCard('School MPS', cur, prev, prevLabel(sy, q), st.target, trendValues(inS, periods), `Division MPS ${div ? pctS(div.mps) : '—'} · ${done.size} of ${cls.length} classes submitted`);
  const gradeChart = columns(gData.map(({ g, p, d }) => ({
    label: `Grade ${g}`, value: p ? p.mps : NaN, compare: d ? d.mps : NaN, nav: `grade:${g}`,
    tip: [`Grade ${g}`, `This school: ${p ? pctS(p.mps) : 'no results'}`, `Division: ${d ? pctS(d.mps) : '—'}`]
  })), { target: st.target, legend: [{ name: 'This school', c: 'c1', key: 'sq' }, { name: 'Division average', c: 'ccmp' }] });
  const gradeTable = table([{ h: 'Grade' }, { h: 'School MPS', num: true }, { h: 'Division MPS', num: true }, { h: 'Difference', num: true }],
    gData.map(({ g, p, d }) => [`Grade ${g}`, p ? pctS(p.mps) : '—', d ? pctS(d.mps) : '—', p && d ? `${p.mps - d.mps >= 0 ? '+' : '−'}${fmt1(Math.abs(p.mps - d.mps))}` : '—']));
  const tRows = I.teachers.filter((t) => t.school_id === s.id).map((t) => ({ t, p: pool(rs.filter((r) => r.teacher_id === t.id)), n: cls.filter((x) => x.teacher_id === t.id).length }))
    .filter((x) => x.n > 0).sort((a, b) => (b.p ? b.p.mps : -1) - (a.p ? a.p.mps : -1));
  const tChart = hbar(tRows.map((x) => ({
    label: x.t.name, value: x.p ? x.p.mps : NaN, nav: c.role === 'teacher' ? null : `teacher:${x.t.id}`,
    tip: [x.t.name, x.p ? `MPS ${pctS(x.p.mps)} · ${bandOf(x.p.mps).name}` : 'No results yet', `${x.p ? x.p.count : 0} of ${x.n} sections submitted`, x.t.specialization || '']
  })), { target: st.target, empty: 'No teachers with classes this school year.' });
  const tTable = table([{ h: 'Teacher' }, { h: 'MPS', num: true }, { h: 'Sections', num: true }, { h: 'Specialization' }],
    tRows.map((x) => [esc(x.t.name), x.p ? pctS(x.p.mps) : '—', `${x.p ? x.p.count : 0} / ${x.n}`, esc(x.t.specialization || '—')]));
  const series = [
    { name: 'This school', cls: 's1', values: trendValues(inS, periods), label: true },
    { name: 'Division', cls: 'cmp', values: trendValues(() => true, periods) }
  ];
  const secRows = cls.slice().sort((a, b) => ((done.has(a.id) ? 1 : 0) - (done.has(b.id) ? 1 : 0)) || (a.grade - b.grade)).map((x) => {
    const r = done.get(x.id), t = I.teacherById.get(x.teacher_id);
    return [esc(classLabel(x)), esc(t ? t.name : '—'), r ? pctS(r.mps) : '—', r ? chip(r.mps, true) : statusPill(false)];
  });
  if (!I.results.some(inS)) return summary(hero, items) + `<div class="panels">${startPanel(false)}
    ${panel('s-sec', 'Sections', `${plural(cls.length, 'class', 'classes')} in ${syLabel(sy)}.`, table([{ h: 'Class' }, { h: 'Teacher' }, { h: 'MPS', num: true }, { h: 'Descriptor' }], secRows, { empty: 'No classes for this school year.' }), null, { wide: true })}</div>`;
  return summary(hero, items) + `<div class="panels">
    ${panel('s-grade', 'MPS by grade level', 'Bars are this school. Ticks are the division average.', gradeChart, gradeTable)}
    ${panel('s-teacher', 'MPS by teacher', 'Pooled across each teacher\'s sections.', tChart, tTable)}
    ${panel('s-trend', 'Trend', 'This school against the division.', lineChart('s-trend', { periods, series, target: st.target, aria: `School MPS compared with the division over recent ${PERIOD.plural}` }), trendTable(periods, series))}
    ${panel('s-lmc', 'Least mastered competencies', 'Ranked by how many sections reported each one.', lmcBlock(rs, 6), null)}
    ${panel('s-sec', 'Sections', `${plural(cls.length, 'class', 'classes')} in ${syLabel(sy)}. Missing results first.`, table([{ h: 'Class' }, { h: 'Teacher' }, { h: 'MPS', num: true }, { h: 'Descriptor' }], secRows, { empty: 'No classes for this school year.' }), null, { wide: true })}
  </div>`;
}

function dashGrade(sy, q, c, g) {
  const I = idx(), st = settings();
  const pred = (x) => x.grade === g && inScope(x, c);
  const rs = R(sy, q, pred), cur = pool(rs);
  const [ps, pq] = prevPeriod(sy, q), prev = pool(R(ps, pq, pred));
  const cls = C(sy, pred), done = new Set(rs.map((r) => r.class_id));
  const periods = periodsUpTo(sy, q, 8);
  const belowSecs = rs.filter((r) => r.mps < st.target);
  let rows, byTitle, bySub, byChart, byTable, lowest;
  if (c.all) {
    rows = I.schools.map((s) => ({ key: s.id, name: s.name, p: pool(rs.filter((r) => r.school_id === s.id)), n: cls.filter((x) => x.school_id === s.id).length }))
      .filter((x) => x.n > 0).sort((a, b) => (b.p ? b.p.mps : -1) - (a.p ? a.p.mps : -1));
    byTitle = 'MPS by school'; bySub = `Grade ${g} in each school.`;
    byChart = hbar(rows.map((x) => ({ label: shortName(x.name), value: x.p ? x.p.mps : NaN, nav: `school:${x.key}`, tip: [x.name, x.p ? `MPS ${pctS(x.p.mps)}` : 'No results yet', `${x.p ? x.p.count : 0} of ${x.n} sections submitted`] })), { target: st.target });
  } else {
    rows = I.teachers.filter((t) => cls.some((x) => x.teacher_id === t.id)).map((t) => ({ key: t.id, name: t.name, p: pool(rs.filter((r) => r.teacher_id === t.id)), n: cls.filter((x) => x.teacher_id === t.id).length }))
      .sort((a, b) => (b.p ? b.p.mps : -1) - (a.p ? a.p.mps : -1));
    byTitle = 'MPS by teacher'; bySub = `Grade ${g} at ${esc(c.school ? shortName(c.school.name) : 'this school')}.`;
    byChart = hbar(rows.map((x) => ({ label: x.name, value: x.p ? x.p.mps : NaN, nav: c.role === 'teacher' ? null : `teacher:${x.key}`, tip: [x.name, x.p ? `MPS ${pctS(x.p.mps)}` : 'No results yet', `${x.p ? x.p.count : 0} of ${x.n} sections submitted`] })), { target: st.target });
  }
  byTable = table([{ h: c.all ? 'School' : 'Teacher' }, { h: 'MPS', num: true }, { h: 'Sections', num: true }], rows.map((x) => [esc(x.name), x.p ? pctS(x.p.mps) : '—', `${x.p ? x.p.count : 0} / ${x.n}`]));
  const scoredRows = rows.filter((x) => x.p);
  lowest = scoredRows.length > 1 ? scoredRows[scoredRows.length - 1] : null;
  const dv = pool(R(sy, q, (r) => r.grade === g));
  const items = [
    belowAttn(belowSecs.length, rs.length, 'section', st.target, ''),
    missingAttn(cls.length - done.size, cls.length, q, followBtn(c.all ? 'all' : (c.school ? c.school.id : 'all')), ''),
    lowest ? { tone: lowest.p.mps < st.target ? 'warn' : 'info', html: `Lowest ${c.all ? 'school' : 'teacher'} for Grade ${g}: <b>${esc(c.all ? shortName(lowest.name) : lowest.name)}</b> at ${pctS(lowest.p.mps)}.` } : null,
    lmcAttn(rs)
  ];
  const hero = heroCard(`Grade ${g} MPS`, cur, prev, prevLabel(sy, q), st.target, trendValues(pred, periods), c.all ? `${intS(cur ? cur.takers : 0)} learners · ${done.size} of ${cls.length} sections submitted` : `Division Grade ${g}: ${dv ? pctS(dv.mps) : '—'} · ${done.size} of ${cls.length} sections submitted`);
  const bandCounts = BANDS.map((b) => ({ b, n: rs.filter((r) => bandOf(r.mps) === b).length }));
  const maxN = Math.max(1, ...bandCounts.map((x) => x.n));
  const bStep = maxN <= 5 ? 1 : maxN <= 10 ? 2 : maxN <= 25 ? 5 : maxN <= 50 ? 10 : 20;
  const niceMax = Math.ceil(maxN / bStep) * bStep;
  const bandChart = hbar(bandCounts.map((x) => ({ label: x.b.name, value: x.n, tip: [x.b.name, `${x.b.min}–${x.b.max}% MPS`, plural(x.n, 'section')] })), { max: niceMax, fmt: (v) => String(v), lw: '52%', vw: '32px', ticks: niceTicks(niceMax) });
  const bandTable = table([{ h: 'Descriptor' }, { h: 'MPS range', num: true }, { h: 'Sections', num: true }], bandCounts.map((x) => [esc(x.b.name), `${x.b.min}–${x.b.max}%`, x.n]));
  const series = [{ name: `Grade ${g}`, cls: 's' + (GRADE_SLOT[g] || 1), values: trendValues(pred, periods), label: true }];
  if (!c.all) series.push({ name: `Division Grade ${g}`, cls: 'cmp', values: trendValues((r) => r.grade === g, periods) });
  return summary(hero, items) + `<div class="panels">
    ${panel('g-by', byTitle, bySub, byChart, byTable)}
    ${panel('g-bands', 'Sections by mastery level', 'DepEd mastery descriptor of each section\'s MPS.', rs.length ? bandChart : emptyChart(`No results yet for this ${PERIOD.lower}.`), bandTable)}
    ${panel('g-trend', 'Trend', `Grade ${g} MPS each ${PERIOD.lower}.`, lineChart('g-trend', { periods, series, target: st.target, aria: `Grade ${g} MPS over recent ${PERIOD.plural}` }), trendTable(periods, series))}
    ${panel('g-lmc', 'Least mastered competencies', `Grade ${g}, ranked by how many sections reported each one.`, lmcBlock(rs, 6), null)}
  </div>`;
}

function dashTeacher(sy, q, c, t) {
  const I = idx(), st = settings();
  const pred = (x) => x.teacher_id === t.id;
  const rs = R(sy, q, pred), cur = pool(rs);
  const [ps, pq] = prevPeriod(sy, q), prev = pool(R(ps, pq, pred));
  const cls = C(sy, pred), done = new Map(rs.map((r) => [r.class_id, r]));
  const gset = new Set(cls.map((x) => x.grade));
  const sameDiv = (r) => gset.has(r.grade);
  const div = pool(R(sy, q, sameDiv));
  const sch = pool(R(sy, q, (r) => r.school_id === t.school_id && gset.has(r.grade)));
  const periods = periodsUpTo(sy, q, 8);
  const gl = [...gset].sort((a, b) => a - b).map((g) => 'G' + g).join(', ') || 'no grades';
  const canSub = canSubmit(c) && inScope({ teacher_id: t.id, school_id: t.school_id }, c);
  const missing = cls.filter((x) => !done.has(x.id));
  const lowestR = rs.slice().sort((a, b) => a.mps - b.mps)[0];
  const d2 = cur && div ? cur.mps - div.mps : NaN;
  const items = [
    missingAttn(missing.length, cls.length, q, missing.length ? (canSub ? `<button type="button" class="link-btn" data-action="submit-class" data-class="${esc(missing[0].id)}">Submit ${esc(classLabel(missing[0]))}</button>` : followBtn(t.school_id)) : '', ''),
    lowestR && rs.length > 1 ? { tone: lowestR.mps < st.target ? 'warn' : 'info', html: `Lowest section: <b>${esc(classLabel(lowestR))}</b> at ${pctS(lowestR.mps)} (${esc(bandOf(lowestR.mps).name)}).` } : null,
    Number.isFinite(d2) ? { tone: d2 >= 0 ? 'good' : 'warn', html: `${d2 >= 0 ? `<b>${fmt1(d2)} pts above</b>` : `<b>${fmt1(-d2)} pts below</b>`} the division average for ${gl} (${pctS(div.mps)}).` } : null,
    lmcAttn(rs)
  ];
  const hero = heroCard('Teacher MPS', cur, prev, prevLabel(sy, q), st.target, trendValues(pred, periods), `School ${gl}: ${sch ? pctS(sch.mps) : '—'} · ${done.size} of ${cls.length} sections submitted`);
  const divGrade = {};
  gset.forEach((g) => { const p = pool(R(sy, q, (r) => r.grade === g)); divGrade[g] = p ? p.mps : NaN; });
  const secChart = columns(cls.map((x) => {
    const r = done.get(x.id);
    return { label: `${x.grade}-${x.section}`, value: r ? r.mps : NaN, compare: divGrade[x.grade], tip: [classLabel(x), r ? `MPS ${pctS(r.mps)} · ${bandOf(r.mps).name}` : 'Not submitted yet', r ? `${r.takers} of ${x.learners} learners took the test` : '', `Division Grade ${x.grade}: ${pctS(divGrade[x.grade])}`] };
  }), { target: st.target, empty: 'No classes this school year.', legend: [{ name: 'Section MPS', c: 'c1', key: 'sq' }, { name: 'Division average for the grade', c: 'ccmp' }] });
  const secTable = table([{ h: 'Class' }, { h: 'MPS', num: true }, { h: 'Descriptor' }, { h: 'Division grade MPS', num: true }],
    cls.map((x) => { const r = done.get(x.id); return [esc(classLabel(x)), r ? pctS(r.mps) : '—', r ? chip(r.mps, true) : '—', pctS(divGrade[x.grade])]; }));
  const series = [
    { name: 'This teacher', cls: 's1', values: trendValues(pred, periods), label: true },
    { name: `Division ${gl}`, cls: 'cmp', values: trendValues(sameDiv, periods) }
  ];
  const classRows = cls.map((x) => {
    const r = done.get(x.id);
    return [esc(classLabel(x)), intS(x.learners), statusPill(!!r), canSub ? `<button type="button" class="link-btn" data-action="submit-class" data-class="${esc(x.id)}">${r ? 'Update' : 'Submit'}</button>` : ''];
  });
  const school = I.schoolById.get(t.school_id);
  const profile = `<dl class="dl"><dt>School</dt><dd>${esc(school ? school.name : '—')}</dd><dt>Position</dt><dd>${esc(t.position || '—')}</dd><dt>Specialization</dt><dd>${esc(t.specialization || '—')}${t.specialization === 'Non-science major' ? ' <span class="pill warn">Out of field</span>' : ''}</dd></dl>`
    + table([{ h: 'Class' }, { h: 'Learners', num: true }, { h: pShort(q) }, { h: '', act: true }], classRows, { empty: 'No classes this school year.' });
  return summary(hero, items) + `<div class="panels">
    ${panel('t-sec', 'MPS by section', `${syLabel(sy)}, ${pName(q)}.`, secChart, secTable)}
    ${panel('t-trend', 'Trend', 'Against the division for the same grade levels.', lineChart('t-trend', { periods, series, target: st.target, aria: `Teacher MPS compared with the division over recent ${PERIOD.plural}` }), trendTable(periods, series))}
    ${panel('t-lmc', 'Least mastered competencies', `From this teacher's item analysis this ${PERIOD.lower}.`, lmcBlock(rs, 6), null)}
    ${panel('t-prof', 'Profile and classes', `${plural(cls.length, 'class', 'classes')} in ${syLabel(sy)}.`, profile, null)}
  </div>`;
}

function pilotChecklist() {
  const I = idx(), st = settings();
  if (I.results.length) return '';
  const cls = I.classes.filter((x) => x.sy === st.sy);
  const ph = cls.filter((x) => x.section === ED.placeholderSection).length;
  const step = (done, text, action) => `<li class="${done ? 'done' : ''}"><span class="ck" aria-hidden="true">${done ? '✓' : ''}</span><span class="ck-t">${text}</span>${!done && action ? action : ''}</li>`;
  return `<section class="card checklist" aria-labelledby="ck-h"><h2 id="ck-h">Getting started</h2><p class="help">The roster is loaded. Dashboards fill in after the first result.</p><ol>
    ${step(true, `Roster loaded <span class="muted">(${plural(I.schools.length, 'school')}, ${plural(I.teachers.length, 'teacher')})</span>`)}
    ${step(!ph, ph ? `Name the sections: ${plural(ph, 'class is', 'classes are')} still "${esc(ED.placeholderSection)}"` : 'Sections named', '<button type="button" class="link-btn" data-action="rec-goto" data-tab="classes">Open classes</button>')}
    ${step(false, `Confirm the reporting period <span class="muted">(now ${esc(pName(st.q))}, ${esc(syLabel(st.sy))})</span>`, '<a class="link-btn" href="#setup">Open Setup</a>')}
    ${step(false, 'Submit the first result', '<a class="link-btn" href="#submit">Submit results</a>')}
  </ol></section>`;
}
function setupChecklist() {
  if (IS_PILOT) return pilotChecklist();
  if (S.mode !== 'live') return '';
  const I = idx(), st = settings();
  const nS = I.schools.length, nT = I.teachers.length, nC = I.classes.filter((x) => x.sy === st.sy).length, nR = I.results.length;
  if (nR > 0) return '';
  const step = (done, text, action) => `<li class="${done ? 'done' : ''}"><span class="ck" aria-hidden="true">${done ? '✓' : ''}</span><span class="ck-t">${text}</span>${!done && action ? action : ''}</li>`;
  return `<section class="card checklist" aria-labelledby="ck-h"><h2 id="ck-h">Getting started</h2><p class="help">Live data is set up in four steps. Dashboards fill in after the first result.</p><ol>
    ${step(nS > 0, `Add schools <span class="muted">${nS ? '(' + nS + ')' : ''}</span>`, '<button type="button" class="link-btn" data-action="rec-goto" data-tab="schools">Add schools</button>')}
    ${step(nT > 0, `Add science teachers <span class="muted">${nT ? '(' + nT + ')' : ''}</span>`, '<button type="button" class="link-btn" data-action="rec-goto" data-tab="teachers">Add teachers</button>')}
    ${step(nC > 0, `Add classes for ${esc(syLabel(st.sy))} <span class="muted">${nC ? '(' + nC + ')' : ''}</span>`, '<button type="button" class="link-btn" data-action="rec-goto" data-tab="classes">Add classes</button>')}
    ${step(false, 'Submit the first result', '<a class="link-btn" href="#submit">Submit results</a>')}
  </ol></section>`;
}

function emptyStart(c) {
  const canSetup = canManage(c, 'schools');
  return `<div class="start card"><p class="eyebrow">Live data</p><h1>Set up your division</h1>
    <p>There are no schools in live data yet. ${canSetup ? 'Add schools, teachers and classes in Records, or import them from a spreadsheet. Then teachers and coordinators submit results each ' + PERIOD.lower + '.' : 'Ask the Division Science Supervisor to add schools, teachers and classes first.'}</p>
    <div class="row">${canSetup ? '<a class="btn" href="#records">Open Records</a>' : ''}<button type="button" class="btn-ghost" data-action="mode" data-mode="sample">View the sample division</button></div>
    <ol class="steps"><li>Add schools: School ID, name, district.</li><li>Add the science teachers in each school.</li><li>Add classes: each teacher's sections for the school year.</li><li>Teachers or coordinators submit each ${PERIOD.lower}'s MPS and least mastered competencies.</li></ol></div>`;
}

/* ================= Submit results ================= */
function formFor(classId, sy, q) {
  const I = idx();
  const ex = classId ? I.resultByKey.get(`${classId}|${sy}|${q}`) : null;
  T.formDelAsk = false;
  if (ex) {
    const lmc = ex.lmc.map((l) => ({ competency: String(l.competency || ''), pct: l.pct != null ? String(l.pct) : '' }));
    while (lmc.length < 3) lmc.push({ competency: '', pct: '' });
    return { class_id: classId, sy, q, items: String(ex.items), takers: String(ex.takers), mode: 'mean', score: String(ex.mean), lmc, editing: ex.id, editedAt: ex.encoded_at, errors: {}, step: 2 };
  }
  return { class_id: classId || '', sy, q, items: FORM && FORM.items ? FORM.items : '40', takers: '', mode: 'mean', score: '', lmc: [{ competency: '', pct: '' }, { competency: '', pct: '' }, { competency: '', pct: '' }], editing: null, errors: {}, step: classId ? 2 : 1 };
}
function formMPS() {
  const items = num(FORM.items), s = num(FORM.score);
  if (!(items > 0) || !Number.isFinite(s)) return NaN;
  return FORM.mode === 'mean' ? s / items * 100 : s;
}
function previewHtml() {
  const m = formMPS(), st = settings();
  if (!Number.isFinite(m) || m < 0 || m > 100) return '<span class="muted">Enter the number of items and the score to see the MPS and descriptor.</span>';
  return `<span class="pv-n">${pctS(m)}</span><span>${chip(m)}</span>${targetHtml(m, st.target)}`;
}
function viewSubmit() {
  const I = idx(), c = ctx();
  if (!I.schools.length) return emptyStart(c);
  const head = pageHead('Submit results', `One result per section each ${PERIOD.lower}, with its least mastered competencies.`);
  if (c.role === 'head') return head + '<div class="card"><div class="empty"><h2>School heads review results</h2><p>Science coordinators and teachers submit results. Use Dashboard and Submissions to follow your school.</p></div></div>';
  if (!writable()) return head + '<div class="card"><div class="empty"><h2>View only</h2><p>You can see live data, but not change it. Ask the page owner for edit access.</p></div></div>';
  const { sy: dsy, q: dq } = curPeriod();
  if (!FORM) FORM = formFor('', dsy, dq);
  const cls = I.classes.filter((x) => x.sy === FORM.sy && inScope(x, c));
  if (FORM.class_id && !cls.some((x) => x.id === FORM.class_id)) FORM = formFor('', FORM.sy, FORM.q);
  const cl = I.classById.get(FORM.class_id);
  if (!cl) FORM.step = 1;
  const step = FORM.step || 1;
  const e = FORM.errors || {};

  const schoolsInList = I.schools.filter((s) => cls.some((x) => x.school_id === s.id));
  const groups = schoolsInList.map((s) => {
    const items = cls.filter((x) => x.school_id === s.id);
    return (c.all ? `<li class="cl-group">${esc(shortName(s.name))}</li>` : '') + items.map((x) => {
      const r = I.resultByKey.get(`${x.id}|${FORM.sy}|${FORM.q}`), t = I.teacherById.get(x.teacher_id);
      return `<li><button type="button" class="${x.id === FORM.class_id ? 'on' : ''}" aria-pressed="${x.id === FORM.class_id}" data-action="pick-class" data-class="${esc(x.id)}"><span class="cl-name"><b>${esc(classLabel(x))}</b><span>${esc(t ? t.name : '')}</span></span>${statusPill(!!r)}</button></li>`;
    }).join('');
  }).join('');
  const doneN = cls.filter((x) => I.resultByKey.has(`${x.id}|${FORM.sy}|${FORM.q}`)).length;
  const syOpts = [...new Set(I.sys.concat([FORM.sy]))].sort().reverse().map((s) => `<option value="${esc(s)}"${s === FORM.sy ? ' selected' : ''}>${esc(syLabel(s))}</option>`).join('');
  const qOpts = PERIOD_NUMS.map((n) => `<option value="${n}"${n === +FORM.q ? ' selected' : ''}>${pShort(n)}</option>`).join('');
  const list = `<aside class="card step-1" aria-labelledby="cl-h">
    <div class="cl-head"><h2 id="cl-h">Classes</h2><div class="row"><label class="sr-only" for="f-sy2">School year</label><select id="f-sy2" data-f="sy">${syOpts}</select><label class="sr-only" for="f-q2">${PERIOD.name}</label><select id="f-q2" data-f="q">${qOpts}</select></div></div>
    <p class="help">${doneN} of ${cls.length} submitted. Choose a class to enter or update its result.</p>${barMini(doneN, cls.length)}
    <ul class="class-list">${groups || '<li class="muted" style="padding:10px">No classes for this school year. Add them in Records.</li>'}</ul></aside>`;

  const fe = (k) => e[k] ? `<span class="err" id="err-${k}">${esc(e[k])}</span>` : '';
  const fc = (k) => e[k] ? 'fld has-err' : 'fld';
  const t = cl ? I.teacherById.get(cl.teacher_id) : null;
  const stepper = (n, label) => `<div class="stepper"><button type="button" class="link-btn" data-action="step-back">← Back</button><span>Step ${n} of 3 · ${label}</span></div>`;
  const lmcRows = FORM.lmc.map((l, i) => `<div><div class="lmc-row">
      <label class="sr-only" for="lmc-c-${i}">Competency ${i + 1}</label><input id="lmc-c-${i}" list="compList" maxlength="160" placeholder="Competency" data-lmc="${i}" data-k="competency" value="${esc(l.competency)}" autocomplete="off">
      <label class="sr-only" for="lmc-p-${i}">Percent correct for competency ${i + 1}</label><input id="lmc-p-${i}" type="number" inputmode="decimal" min="0" max="100" step="0.1" placeholder="% correct" data-lmc="${i}" data-k="pct" value="${esc(l.pct)}">
      <button type="button" class="icon-btn" data-action="lmc-del" data-i="${i}" aria-label="Remove competency ${i + 1}">×</button>
    </div>${e['lmc' + i] ? `<span class="err">${esc(e['lmc' + i])}</span>` : ''}</div>`).join('');
  const errCount = Object.keys(e).length;
  const formHead = cl
    ? `<p class="lbl">${esc(periodLabel(FORM.sy, FORM.q))}</p><h2>${esc(classLabel(cl))}</h2><p class="muted">${esc(t ? t.name : '')}${Number.isFinite(cl.learners) ? ` · ${cl.learners} enrolled` : ''}</p>`
    : '<h2>Choose a class</h2><p class="muted">Pick a class from the list to enter its result.</p>';
  const delCtl = FORM.editing ? (T.formDelAsk
    ? '<span class="row"><span>Delete this result?</span><button type="button" class="btn-ghost btn-sm danger" data-action="form-del-yes">Delete</button><button type="button" class="btn-ghost btn-sm" data-action="form-del-no">Keep</button></span>'
    : '<button type="button" class="link-btn danger" data-action="form-del">Delete result</button>') : '';
  const form = `<form class="card form" id="resForm" data-keep novalidate>
    <div class="form-head">${formHead}${FORM.editing ? `<p class="note">Already submitted${FORM.editedAt ? ' on ' + esc(String(FORM.editedAt).slice(0, 10)) : ''}. Saving replaces it.</p>` : ''}</div>
    ${errCount ? `<p class="err-sum" role="alert">Fix ${plural(errCount, 'field')} before saving.</p>` : ''}${e.class_id ? `<p class="err">${esc(e.class_id)}</p>` : ''}
    <fieldset class="fs step-2"${cl ? '' : ' disabled'}><legend>Scores</legend>${stepper(2, 'Scores')}
      <div class="grid-3">
        <label class="${fc('items')}" for="f-items"><span>Number of items</span><input id="f-items" type="number" inputmode="numeric" min="1" max="300" step="1" data-f="items" value="${esc(FORM.items)}">${fe('items')}</label>
        <label class="${fc('takers')}" for="f-takers"><span>Learners who took the test</span><input id="f-takers" type="number" inputmode="numeric" min="1" step="1" data-f="takers" value="${esc(FORM.takers)}">${cl && Number.isFinite(cl.learners) ? `<small>Of ${cl.learners} enrolled</small>` : ''}${fe('takers')}</label>
        <div class="${fc('score')}"><span id="score-lbl">Score</span>
          <div class="seg-ctl" role="group" aria-label="Enter score as"><button type="button" class="${FORM.mode === 'mean' ? 'on' : ''}" aria-pressed="${FORM.mode === 'mean'}" data-action="score-mode" data-mode="mean">Mean score</button><button type="button" class="${FORM.mode === 'mps' ? 'on' : ''}" aria-pressed="${FORM.mode === 'mps'}" data-action="score-mode" data-mode="mps">MPS %</button></div>
          <input id="f-score" type="number" inputmode="decimal" min="0" step="0.01" data-f="score" aria-labelledby="score-lbl" placeholder="${FORM.mode === 'mean' ? 'e.g. 29.5' : 'e.g. 73.8'}" value="${esc(FORM.score)}">${fe('score')}</div>
      </div>
      <div class="pv" id="pv" aria-live="polite">${previewHtml()}</div>
      <div class="form-ft mobile-only"><button type="button" class="btn" data-action="step-next">Next: competencies</button></div>
    </fieldset>
    <fieldset class="fs step-3"${cl ? '' : ' disabled'}><legend>Least mastered competencies</legend>${stepper(3, 'Competencies')}
      <p class="help">From your item analysis, list up to five competencies with the lowest percentage of correct answers.</p>
      <div class="lmc-rows">${lmcRows}</div>
      ${FORM.lmc.length < 5 ? '<div><button type="button" class="link-btn" data-action="lmc-add">+ Add competency</button></div>' : ''}
    </fieldset>
    <div class="form-ft step-3"><button type="submit" class="btn"${cl ? '' : ' disabled'}>Save result</button><button type="button" class="btn-ghost" data-action="form-clear">Clear</button>${delCtl}</div>
  </form>`;
  updateCompList(cl, FORM.q);
  return head + `<div class="submit-grid" data-step="${step}">${list}${form}</div>`;
}

function updateCompList(cl, q) {
  const dl = $('#compList');
  if (!dl) return;
  const names = new Set();
  if (cl && !ED.learnedCompetencies && typeof SCI_COMPETENCIES !== 'undefined' && SCI_COMPETENCIES[cl.grade] && SCI_COMPETENCIES[cl.grade][q]) SCI_COMPETENCIES[cl.grade][q].forEach((n) => names.add(n));
  if (cl) idx().results.forEach((r) => { if (r.grade === cl.grade && (ED.learnedCompetencies || r.quarter === +q)) r.lmc.forEach((l) => { if (l && l.competency) names.add(String(l.competency)); }); });
  dl.innerHTML = [...names].slice(0, 80).map((n) => `<option value="${esc(n)}"></option>`).join('');
}
function validateForm(scoresOnly) {
  const I = idx(), e = {};
  const cl = I.classById.get(FORM.class_id);
  if (!cl) e.class_id = 'Choose a class from the list.';
  const items = num(FORM.items);
  if (!(Number.isInteger(items) && items >= 1 && items <= 300)) e.items = 'Enter a whole number from 1 to 300.';
  const takers = num(FORM.takers);
  if (!(Number.isInteger(takers) && takers >= 1)) e.takers = 'Enter a whole number, 1 or more.';
  else if (cl && Number.isFinite(cl.learners) && cl.learners > 0 && takers > cl.learners) e.takers = `This can't be more than the ${cl.learners} enrolled learners.`;
  const s = num(FORM.score);
  let mean = NaN;
  if (!Number.isFinite(s)) e.score = FORM.mode === 'mean' ? 'Enter the mean score.' : 'Enter the MPS.';
  else if (FORM.mode === 'mean') { if (s < 0 || (items > 0 && s > items)) e.score = `The mean score must be from 0 to ${items > 0 ? items : 'the number of items'}.`; else mean = s; }
  else { if (s < 0 || s > 100) e.score = 'The MPS must be from 0 to 100.'; else if (items > 0) mean = s * items / 100; }
  const lmc = [];
  if (!scoresOnly) {
    FORM.lmc.forEach((l, i) => {
      const name = String(l.competency || '').trim();
      const p = String(l.pct == null ? '' : l.pct).trim() === '' ? NaN : num(l.pct);
      if (!name && !Number.isFinite(p)) return;
      if (!name) e['lmc' + i] = 'Add the competency name.';
      else if (!Number.isFinite(p) || p < 0 || p > 100) e['lmc' + i] = 'Enter the percent correct, from 0 to 100.';
      else lmc.push({ competency: name.slice(0, 160), pct: Math.round(p * 10) / 10 });
    });
  }
  return { e, cl, items, takers, mean, lmc };
}
function focusFirstError() {
  const first = document.querySelector('#resForm .has-err input, #resForm .has-err select, #resForm .err-sum');
  if (first && first.focus) { if (first.classList.contains('err-sum')) first.setAttribute('tabindex', '-1'); first.focus(); }
}
async function saveForm() {
  const I = idx(), c = ctx();
  const { e, cl, items, takers, mean, lmc } = validateForm(false);
  FORM.errors = e;
  if (Object.keys(e).length) {
    FORM.step = Object.keys(e).some((k) => !k.startsWith('lmc')) ? (cl ? 2 : 1) : 3;
    render();
    focusFirstError();
    return;
  }
  if (!canSubmit(c) || !inScope(cl, c)) { toast('This role cannot submit results for that class.', 'error'); return; }
  const id = `R_${cl.id}_${FORM.sy}_${PERIOD.short}${FORM.q}`;
  const doc = { id, class_id: cl.id, sy: FORM.sy, quarter: +FORM.q, items, takers, mean: Math.round(mean * 10000) / 10000, lmc, encoded_by: encodedBy(c), encoded_at: new Date().toISOString() };
  const ok = await put('results', id, doc);
  if (!ok) return;
  const savedLabel = classLabel(cl);
  const remaining = I.classes.filter((x) => x.sy === FORM.sy && inScope(x, c) && x.id !== cl.id && !I.resultByKey.has(`${x.id}|${FORM.sy}|${FORM.q}`));
  const next = remaining.find((x) => x.teacher_id === cl.teacher_id) || remaining.find((x) => x.school_id === cl.school_id) || remaining[0];
  const keepItems = FORM.items;
  FORM = formFor(next ? next.id : '', FORM.sy, FORM.q);
  if (!FORM.editing) FORM.items = keepItems;
  toast(`Saved ${pShort(doc.quarter)} result for ${savedLabel}.${next ? ' Next: ' + classLabel(next) + '.' : ' Every class in this list is submitted.'}`);
  render();
  if (next) { const f = $('#f-takers'); if (f && !isNarrow()) f.focus(); }
  if (isNarrow()) window.scrollTo(0, 0);
}
function isNarrow() { try { return window.matchMedia('(max-width: 900px)').matches; } catch (err) { return false; } }


/* ================= Submissions tracker ================= */
function viewTracker() {
  const I = idx(), c = ctx();
  if (!I.schools.length) return emptyStart(c);
  const { sy, q } = curPeriod();
  let sf = c.all ? (UI.trackSchool || 'all') : (c.school ? c.school.id : 'none');
  if (c.all && sf !== 'all' && !I.schoolById.has(sf)) sf = 'all';
  const pred = (x) => inScope(x, c) && (sf === 'all' || x.school_id === sf);
  const cls = C(sy, pred), rs = R(sy, q, pred);
  const done = new Map(rs.map((r) => [r.class_id, r]));
  const missing = cls.filter((x) => !done.has(x.id));
  const schools = I.schools.filter((s) => cls.some((x) => x.school_id === s.id));
  const complete = schools.filter((s) => cls.filter((x) => x.school_id === s.id).every((x) => done.has(x.id))).length;
  const filters = `<div class="filters"><span class="eyebrow" style="margin:0">Submission window</span><div class="filters-r">
    ${c.all ? selectHtml('f-tsch', 'track-school', [['all', 'All schools']].concat(I.schools.map((s) => [s.id, s.name])), sf, 'School', true) : ''}
    ${selectHtml('f-sy', 'sy', I.sys.map((s) => [s, syLabel(s)]), sy, 'School year', true)}${selectHtml('f-q', 'q', PERIOD_NUMS.map((n) => [n, pName(n)]), q, PERIOD.name, true)}</div></div>`;
  const tiles = `<div class="tiles t3">
    ${tile({ label: 'Submitted', value: `${done.size} <small>of ${cls.length} classes</small>`, sub: barMini(done.size, cls.length), sub2: `<span class="muted">${cls.length ? Math.round(done.size / cls.length * 100) : 0}% for ${pName(q)}</span>` })}
    ${tile({ label: 'Still missing', value: String(missing.length), sub: missing.length ? '<span class="pill warn"><span aria-hidden="true">●</span> Follow up</span>' : '<span class="pill good"><span aria-hidden="true">✓</span> Nothing missing</span>' })}
    ${tile({ label: c.role === 'teacher' ? 'Your classes' : 'Schools complete', value: c.role === 'teacher' ? String(cls.length) : `${complete} <small>of ${schools.length}</small>`, sub: `<span class="muted">${esc(syLabel(sy))}</span>` })}
  </div>`;
  let bySchool = '';
  if (c.role !== 'teacher') {
    const rows = [];
    schools.map((s) => {
      const sc = cls.filter((x) => x.school_id === s.id), sub = sc.filter((x) => done.has(x.id)).length, miss = sc.filter((x) => !done.has(x.id));
      return { s, sc, sub, miss };
    }).sort((a, b) => (a.sub / a.sc.length) - (b.sub / b.sc.length)).forEach(({ s, sc, sub, miss }) => {
      const open = T.trackOpen.has(s.id);
      rows.push([esc(s.name), `<span style="display:block;min-width:100px">${barMini(sub, sc.length)}</span>`, `${sub} / ${sc.length}`,
        miss.length ? `<button type="button" class="link-btn" data-action="track-open" data-school="${esc(s.id)}" aria-expanded="${open}">${open ? 'Hide' : 'Show'} ${miss.length} missing</button>` : '<span class="pill good"><span aria-hidden="true">✓</span> Complete</span>']);
      if (open && miss.length) {
        rows.push({ __raw: `<tr class="sub"><td colspan="4"><ul class="missing-list">${miss.map((x) => { const t = I.teacherById.get(x.teacher_id); return `<li>${esc(classLabel(x))} — ${esc(t ? t.name : '')}</li>`; }).join('')}</ul></td></tr>` });
      }
    });
    bySchool = panel('tr-sch', 'By school', 'Lowest completion first.', table([{ h: 'School' }, { h: 'Progress' }, { h: 'Submitted', num: true }, { h: '', act: true }], rows, { empty: 'No classes for this school year.' }), null, { wide: true });
  }
  const can = canSubmit(c);
  const showSchool = c.all && sf === 'all';
  const show = ['all', 'missing', 'done'].includes(T.trackShow) ? T.trackShow : 'all';
  const sName = (x) => { const s = I.schoolById.get(x.school_id); return s ? s.name : ''; };
  const listed = cls.filter((x) => show === 'all' || (show === 'missing' ? !done.has(x.id) : done.has(x.id)))
    .sort((a, b) => ((done.has(a.id) ? 1 : 0) - (done.has(b.id) ? 1 : 0)) || sName(a).localeCompare(sName(b)) || (a.grade - b.grade) || String(a.section).localeCompare(String(b.section)));
  const showCtl = `<div class="seg-ctl" role="group" aria-label="Show classes">${[['all', `All ${cls.length}`], ['missing', `Missing ${missing.length}`], ['done', `Submitted ${done.size}`]].map(([k, l]) => `<button type="button" class="${show === k ? 'on' : ''}" aria-pressed="${show === k}" data-action="track-show" data-show="${k}">${l}</button>`).join('')}</div>`;
  const resRows = listed.map((x) => {
    const r = done.get(x.id), t = I.teacherById.get(x.teacher_id), s = I.schoolById.get(x.school_id);
    let act = '';
    if (can && inScope(x, c)) {
      if (r && T.delResult === r.id) act = `<span class="confirm"><span>Delete?</span><button type="button" class="btn-ghost btn-sm danger" data-action="del-result-yes" data-id="${esc(r.id)}">Delete</button><button type="button" class="btn-ghost btn-sm" data-action="del-result-no">Keep</button></span>`;
      else if (r) act = `<button type="button" class="link-btn" data-action="edit-result" data-id="${esc(r.id)}">Edit</button><button type="button" class="link-btn danger" data-action="del-result" data-id="${esc(r.id)}">Delete</button>`;
      else act = `<button type="button" class="link-btn" data-action="submit-class" data-class="${esc(x.id)}">Submit</button>`;
    }
    const cells = [esc(classLabel(x))];
    if (showSchool) cells.push(esc(shortName(s ? s.name : '')));
    cells.push(esc(t ? t.name : '—'), r ? intS(r.items) : '—', r ? intS(r.takers) : '—', r ? pctS(r.mps) : '—', r ? chip(r.mps, true) : statusPill(false), r ? `<span class="muted">${esc(String(r.encoded_at || '').slice(0, 10))}</span>` : '—', act);
    return cells;
  });
  const cols = [{ h: 'Class' }].concat(showSchool ? [{ h: 'School' }] : [], [{ h: 'Teacher' }, { h: 'Items', num: true }, { h: 'Takers', num: true }, { h: 'MPS', num: true }, { h: 'Descriptor' }, { h: 'Saved' }, { h: '', act: true }]);
  const resPanel = panel('tr-res', 'Classes and results', `${esc(periodLabel(sy, q))}. Missing classes are listed first.`, showCtl + table(cols, resRows, { empty: show === 'missing' ? 'Every class has submitted.' : show === 'done' ? 'No results submitted yet.' : 'No classes for this school year.' }), null, { wide: true });
  return pageHead('Submissions', `Who has submitted this ${PERIOD.lower}, and what is still missing.`, c.all ? 'Division' : (c.school ? c.school.name : '')) + pkgCard(c) + filters + tiles + `<div class="panels">${bySchool}${resPanel}</div>`;
}

/* ================= Records ================= */
const TABLES = {
  schools: { title: 'Schools', singular: 'school', file: 'Schools', fields: [
    { k: 'id', h: 'School_ID', label: 'School ID', req: true, idField: true, hint: 'The DepEd School ID. It cannot be changed later.' },
    { k: 'name', h: 'School_Name', label: 'School name', req: true },
    { k: 'district', h: 'District', label: 'District' },
    { k: 'level', h: 'Level', label: 'Level', type: 'select', options: LEVELS }
  ] },
  teachers: { title: 'Teachers', singular: 'teacher', file: 'Teachers', fields: [
    { k: 'id', h: 'Teacher_ID', label: 'Teacher ID', auto: 'T' },
    { k: 'name', h: 'Teacher_Name', label: 'Full name', req: true },
    { k: 'school_id', h: 'School_ID', label: 'School', type: 'school', req: true },
    { k: 'position', h: 'Position', label: 'Position', type: 'select', options: POSITIONS },
    { k: 'specialization', h: 'Specialization', label: 'Specialization', type: 'select', options: SPECIALIZATIONS }
  ] },
  classes: { title: 'Classes', singular: 'class', file: 'Classes', fields: [
    { k: 'id', h: 'Class_ID', label: 'Class ID', auto: 'C' },
    { k: 'sy', h: 'School_Year', label: 'School year', type: 'sy', req: true },
    { k: 'school_id', h: 'School_ID', label: 'School', type: 'school', req: true },
    { k: 'teacher_id', h: 'Teacher_ID', label: 'Teacher', type: 'teacher', req: true },
    { k: 'grade', h: 'Grade', label: 'Grade', type: 'grade', req: true, num: true, min: 3, max: 10 },
    { k: 'section', h: 'Section', label: 'Section', req: true },
    { k: 'learners', h: 'Learners', label: 'Enrolled learners', type: 'number', num: true, min: 1, max: 100 }
  ] }
};
function recScope(table, c) {
  const I = idx();
  if (table === 'schools') return I.schools.filter((s) => c.all || (c.school && s.id === c.school.id));
  if (table === 'teachers') return I.teachers.filter((t) => c.all || (c.role === 'teacher' ? (c.teacher && t.id === c.teacher.id) : (c.school && t.school_id === c.school.id)));
  return I.classes.filter((x) => inScope(x, c));
}
function viewRecords() {
  const I = idx(), c = ctx();
  if (!TABLES[UI.recTab]) UI.recTab = 'schools';
  const tab = UI.recTab, def = TABLES[tab], can = canManage(c, tab);
  const tabs = `<div class="seg-ctl" role="group" aria-label="Record type">${Object.keys(TABLES).map((k) => `<button type="button" class="${k === tab ? 'on' : ''}" aria-pressed="${k === tab}" data-action="rec-tab" data-tab="${k}">${TABLES[k].title}</button>`).join('')}</div>`;
  let rows = recScope(tab, c);
  const st = settings();
  let syFilter = '';
  if (tab === 'classes') {
    const sys = I.sys;
    if (!sys.includes(UI.recSY)) UI.recSY = sys.includes(st.sy) ? st.sy : (sys[0] || st.sy);
    rows = rows.filter((x) => x.sy === UI.recSY);
    syFilter = selectHtml('f-rsy', 'rec-sy', sys.map((s) => [s, syLabel(s)]), UI.recSY, 'School year', true);
  }
  const qy = REC.search.trim().toLowerCase();
  if (qy) {
    rows = rows.filter((r) => {
      const s = I.schoolById.get(r.school_id), t = I.teacherById.get(r.teacher_id);
      return [r.id, r.name, r.district, r.section, 'grade ' + r.grade, s && s.name, t && t.name, r.specialization].some((v) => v != null && String(v).toLowerCase().includes(qy));
    });
  }
  const toolbar = `<div class="toolbar">${tabs}<div class="row">
      <label class="sr-only" for="recSearch">Search ${def.title.toLowerCase()}</label><input id="recSearch" type="search" placeholder="Search ${def.title.toLowerCase()}" value="${esc(REC.search)}" data-f="rec-search" style="width:200px">
      ${syFilter}
      ${can ? `<button type="button" class="btn" data-action="rec-add">Add ${def.singular}</button><button type="button" class="btn-ghost" data-action="rec-import" aria-expanded="${REC.importOpen}">Import</button>` : ''}
      <button type="button" class="btn-ghost" data-action="export" data-table="${tab}">Export CSV</button>
    </div></div>`;
  const editor = REC.editing ? recEditor(tab, c) : '';
  const importer = REC.importOpen && can ? recImporter(tab) : '';
  const actions = (r) => {
    if (!can) return '';
    if (REC.confirm === r.id) {
      return REC.blocker
        ? `<span class="confirm"><span class="err">${esc(REC.blocker)}</span><button type="button" class="btn-ghost btn-sm" data-action="rec-del-no">OK</button></span>`
        : `<span class="confirm"><span>Delete?</span><button type="button" class="btn-ghost btn-sm danger" data-action="rec-del-yes" data-id="${esc(r.id)}">Delete</button><button type="button" class="btn-ghost btn-sm" data-action="rec-del-no">Keep</button></span>`;
    }
    return `<button type="button" class="link-btn" data-action="rec-edit" data-id="${esc(r.id)}">Edit</button><button type="button" class="link-btn danger" data-action="rec-del" data-id="${esc(r.id)}">Delete</button>`;
  };
  let tbl = '';
  if (tab === 'schools') {
    tbl = table([{ h: 'School ID' }, { h: 'School name' }, { h: 'District' }, { h: 'Level' }, { h: 'Teachers', num: true }, { h: '', act: true }],
      rows.map((s) => [`<span class="mono">${esc(s.id)}</span>`, esc(s.name), esc(s.district || '—'), esc(s.level || '—'), I.teachers.filter((t) => t.school_id === s.id).length, actions(s)]), { empty: qy ? 'No schools match your search.' : 'No schools yet.' });
  } else if (tab === 'teachers') {
    tbl = table([{ h: 'Name' }, { h: 'School' }, { h: 'Position' }, { h: 'Specialization' }, { h: `Classes ${syShort(st.sy)}`, num: true }, { h: '', act: true }],
      rows.map((t) => { const s = I.schoolById.get(t.school_id); return [esc(t.name), esc(s ? shortName(s.name) : '—'), esc(t.position || '—'), esc(t.specialization || '—'), I.classes.filter((x) => x.teacher_id === t.id && x.sy === st.sy).length, actions(t)]; }), { empty: qy ? 'No teachers match your search.' : 'No teachers yet.' });
  } else {
    tbl = table([{ h: 'Class' }, { h: 'School' }, { h: 'Teacher' }, { h: 'Learners', num: true }, { h: 'Results', num: true }, { h: '', act: true }],
      rows.map((x) => { const s = I.schoolById.get(x.school_id), t = I.teacherById.get(x.teacher_id); return [esc(classLabel(x)), esc(s ? shortName(s.name) : '—'), esc(t ? t.name : '—'), intS(x.learners), I.results.filter((r) => r.class_id === x.id).length, actions(x)]; }), { empty: qy ? 'No classes match your search.' : 'No classes for this school year yet.' });
  }
  const sub = { schools: 'Schools in the division. Results attach to schools through classes.', teachers: 'Science teachers and their specialization.', classes: 'Teaching loads: each section a teacher handles in a school year.' }[tab];
  return pageHead('Records', esc(sub), can ? 'You can edit' : 'View only') + toolbar + editor + importer + `<p class="help" style="margin:0 0 8px">${plural(rows.length, def.singular, tab === 'classes' ? 'classes' : def.title.toLowerCase())}</p>` + tbl;
}
function recEditor(tab, c) {
  const I = idx(), def = TABLES[tab], v = REC.values || {}, e = REC.errors || {}, st = settings();
  const isNew = REC.editing === 'new';
  const fields = def.fields.map((f) => {
    if (f.auto) return isNew ? '' : `<label class="fld"><span>${esc(f.label)}</span><input value="${esc(v[f.k])}" disabled></label>`;
    const id = `rf-${f.k}`;
    const val = v[f.k] == null ? '' : v[f.k];
    let input = '';
    if (f.idField) input = `<input id="${id}" data-rf="${f.k}" value="${esc(val)}" maxlength="60" ${isNew ? '' : 'disabled'} autocomplete="off">`;
    else if (f.type === 'select') input = `<select id="${id}" data-rf="${f.k}"><option value="">—</option>${f.options.map((o) => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else if (f.type === 'school') {
      const opts = I.schools.filter((s) => c.all || (c.school && s.id === c.school.id));
      input = `<select id="${id}" data-rf="${f.k}"><option value="">Choose a school</option>${opts.map((s) => `<option value="${esc(s.id)}"${s.id === val ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
    } else if (f.type === 'teacher') {
      const opts = I.teachers.filter((t) => t.school_id === v.school_id);
      input = `<select id="${id}" data-rf="${f.k}"><option value="">${v.school_id ? 'Choose a teacher' : 'Choose a school first'}</option>${opts.map((t) => `<option value="${esc(t.id)}"${t.id === val ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`;
    } else if (f.type === 'sy') {
      const opts = [...new Set([prevSY(st.sy), st.sy, nextSY(st.sy)].concat(I.sys).concat(val ? [val] : []))].filter((s) => SY_RE.test(s)).sort().reverse();
      input = `<select id="${id}" data-rf="${f.k}">${opts.map((s) => `<option value="${esc(s)}"${s === val ? ' selected' : ''}>${esc(syLabel(s))}</option>`).join('')}</select>`;
    } else if (f.type === 'grade') {
      input = `<select id="${id}" data-rf="${f.k}"><option value="">—</option>${GRADES.map((g) => `<option value="${g}"${String(g) === String(val) ? ' selected' : ''}>Grade ${g}</option>`).join('')}</select>`;
    } else if (f.type === 'number') input = `<input id="${id}" type="number" inputmode="numeric" min="${f.min}" max="${f.max}" step="1" data-rf="${f.k}" value="${esc(val)}">`;
    else input = `<input id="${id}" data-rf="${f.k}" value="${esc(val)}" maxlength="120" autocomplete="off">`;
    return `<label class="fld${e[f.k] ? ' has-err' : ''}" for="${id}"><span>${esc(f.label)}${f.req ? '' : ' <span class="muted">(optional)</span>'}</span>${input}${f.hint && isNew ? `<small>${esc(f.hint)}</small>` : ''}${e[f.k] ? `<span class="err">${esc(e[f.k])}</span>` : ''}</label>`;
  }).join('');
  return `<form class="card form" id="recForm" data-keep novalidate style="margin-bottom:16px"><h2>${isNew ? 'Add' : 'Edit'} ${def.singular}</h2><div class="grid-3">${fields}</div>
    <div class="form-ft"><button type="submit" class="btn">${isNew ? 'Add ' + def.singular : 'Save changes'}</button><button type="button" class="btn-ghost" data-action="rec-cancel">Cancel</button></div></form>`;
}
function recImporter(tab) {
  const def = TABLES[tab];
  const cols = def.fields.map((f) => f.h + (f.req ? '' : '*')).join(', ');
  return `<form class="card form" id="impForm" data-keep style="margin-bottom:16px"><div><h2>Import ${def.title.toLowerCase()}</h2>
    <p class="help">Paste rows copied from Excel or Google Sheets (with the header row), or choose a CSV file. Columns: <span class="mono">${esc(cols)}</span>. Columns marked * are optional. Rows with an existing ID are updated.</p></div>
    <label class="sr-only" for="impText">Rows to import</label><textarea id="impText" data-f="imp-text" spellcheck="false" placeholder="${esc(def.fields.map((f) => f.h).join('\t'))}">${esc(REC.importText)}</textarea>
    <div class="form-ft"><label class="btn-ghost" for="impFile" style="cursor:pointer">Choose CSV file</label><input id="impFile" type="file" accept=".csv,.tsv,.txt,text/csv" class="sr-only" data-f="imp-file">
    <button type="submit" class="btn"${REC.importBusy ? ' disabled' : ''}>Import rows</button><button type="button" class="btn-ghost" data-action="rec-import">Close</button></div>
    ${REC.importMsg ? `<p class="help" role="status" style="white-space:pre-line">${esc(REC.importMsg)}</p>` : ''}</form>`;
}
function recDefaults(tab, c) {
  const st = settings();
  if (tab === 'schools') return { id: '', name: '', district: '', level: 'Secondary' };
  if (tab === 'teachers') return { id: '', name: '', school_id: c.school ? c.school.id : '', position: 'Teacher I', specialization: '' };
  return { id: '', sy: st.sy, school_id: c.school ? c.school.id : '', teacher_id: c.teacher ? c.teacher.id : '', grade: '', section: '', learners: '' };
}
function validateRecord(tab, v, isNew, c) {
  const I = idx(), def = TABLES[tab], e = {}, out = {};
  def.fields.forEach((f) => {
    let val = v[f.k];
    if (typeof val === 'string') val = val.trim();
    if (f.num) val = (val === '' || val == null) ? null : num(val);
    out[f.k] = val == null ? '' : val;
    if (f.num && out[f.k] === '') out[f.k] = null;
    if (f.auto) return;
    const empty = val == null || val === '' || (f.num && !Number.isFinite(val));
    if (f.req && empty) e[f.k] = `${f.label} is required.`;
    else if (f.num && !empty && ((f.min != null && val < f.min) || (f.max != null && val > f.max) || !Number.isInteger(val))) e[f.k] = `${f.label} must be a whole number from ${f.min} to ${f.max}.`;
    if (f.type === 'select' && !empty && !f.options.includes(val)) e[f.k] = `Choose one of the listed ${f.label.toLowerCase()} options.`;
  });
  if (tab === 'schools') {
    if (!e.id && !ID_RE.test(out.id)) e.id = 'Use letters, numbers, dashes or underscores only.';
    else if (!e.id && isNew && I.schoolById.has(out.id)) e.id = 'A school with this ID already exists.';
  } else {
    if (isNew) out.id = v.id && ID_RE.test(String(v.id)) ? String(v.id) : genId(tab === 'teachers' ? 'T' : 'C');
    if (out.school_id && !I.schoolById.has(out.school_id)) e.school_id = 'Choose a school from the list.';
  }
  if (tab === 'classes') {
    if (out.sy && !SY_RE.test(out.sy)) e.sy = 'Use the format 2026-2027.';
    const t = I.teacherById.get(out.teacher_id);
    if (out.teacher_id && !t) e.teacher_id = 'Choose a teacher from the list.';
    else if (t && t.school_id !== out.school_id) e.teacher_id = 'This teacher belongs to another school.';
  }
  if (!c.all && out.school_id && c.school && out.school_id !== c.school.id) e.school_id = 'You can only add records for your own school.';
  return { e, out };
}
async function saveRecord() {
  const c = ctx(), tab = UI.recTab, isNew = REC.editing === 'new';
  if (!canManage(c, tab)) { toast('This role cannot change these records.', 'error'); return; }
  const { e, out } = validateRecord(tab, REC.values || {}, isNew, c);
  if (!isNew) out.id = REC.editing;
  REC.errors = e;
  if (Object.keys(e).length) { render(); const f = document.querySelector('#recForm .has-err input, #recForm .has-err select'); if (f) f.focus(); return; }
  const ok = await put(tab, out.id, out);
  if (!ok) return;
  toast(`${isNew ? 'Added' : 'Saved'} ${TABLES[tab].singular}: ${out.name || (out.grade ? classLabel(out) : out.id)}.`);
  const keep = REC.importOpen;
  REC = freshRec();
  REC.importOpen = keep;
  render();
}
function blockerFor(tab, id) {
  const d = data();
  if (tab === 'schools') {
    const t = d.teachers.filter((x) => x.school_id === id).length, cl = d.classes.filter((x) => x.school_id === id).length;
    if (t || cl) return `This school still has ${plural(t, 'teacher')} and ${plural(cl, 'class', 'classes')}. Remove or move them first.`;
  } else if (tab === 'teachers') {
    const cl = d.classes.filter((x) => x.teacher_id === id).length;
    if (cl) return `This teacher still has ${plural(cl, 'class', 'classes')}. Reassign or remove them first.`;
  } else if (tab === 'classes') {
    const r = d.results.filter((x) => x.class_id === id).length;
    if (r) return `This class has ${plural(r, 'submitted result')}. Delete those results first.`;
  }
  return null;
}
function normHeader(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function parseDelimited(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] || '';
  const delim = firstLine.includes('\t') ? '\t' : (firstLine.split(';').length > firstLine.split(',').length ? ';' : ',');
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += ch;
    } else if (ch === '"' && field === '') inQ = true;
    else if (ch === delim) { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => String(v).trim() !== ''));
}
function matchOption(val, options) {
  const n = normHeader(val);
  if (!n) return '';
  return options.find((o) => normHeader(o) === n) || '';
}
async function runImport() {
  const c = ctx(), tab = UI.recTab, def = TABLES[tab];
  if (!canManage(c, tab)) { toast('This role cannot import these records.', 'error'); return; }
  const rows = parseDelimited(REC.importText);
  if (rows.length < 2) { REC.importMsg = 'Paste a header row and at least one data row.'; render(); return; }
  const head = rows[0].map(normHeader);
  const colIdx = def.fields.map((f) => head.findIndex((h) => h === normHeader(f.h) || h === normHeader(f.label) || h === normHeader(f.k)));
  const missing = def.fields.filter((f, i) => f.req && colIdx[i] < 0).map((f) => f.h);
  if (missing.length) { REC.importMsg = `Missing ${missing.length === 1 ? 'column' : 'columns'}: ${missing.join(', ')}. Check the header row.`; render(); return; }
  const I = idx(), good = [], skipped = [];
  const knownSchools = new Set(I.schools.map((s) => s.id)), knownTeachers = new Map(I.teachers.map((t) => [t.id, t]));
  rows.slice(1).forEach((r, ri) => {
    const v = {};
    def.fields.forEach((f, i) => { v[f.k] = colIdx[i] >= 0 ? String(r[colIdx[i]] == null ? '' : r[colIdx[i]]).trim() : ''; });
    def.fields.forEach((f) => { if (f.type === 'select' && v[f.k]) v[f.k] = matchOption(v[f.k], f.options); });
    if (tab === 'classes' && v.grade) v.grade = String(v.grade).replace(/[^0-9]/g, '');
    const existing = v.id && data()[tab].some((x) => x.id === v.id);
    const isNew = !existing;
    const { e, out } = validateRecord(tab, v, isNew && tab === 'schools', c);
    if (tab === 'schools' && existing) delete e.id;
    if (tab !== 'schools' && v.id && !ID_RE.test(v.id)) e.id = 'Invalid ID.';
    if (tab !== 'schools') out.id = v.id && ID_RE.test(v.id) ? v.id : genId(tab === 'teachers' ? 'T' : 'C');
    if (tab === 'teachers' && out.school_id && !knownSchools.has(out.school_id)) e.school_id = `Unknown School_ID ${out.school_id}.`;
    if (tab === 'classes') {
      const t = knownTeachers.get(out.teacher_id);
      if (out.teacher_id && !t) e.teacher_id = `Unknown Teacher_ID ${out.teacher_id}.`;
    }
    const keys = Object.keys(e);
    if (keys.length) skipped.push(`Row ${ri + 2}: ${e[keys[0]]}`);
    else { good.push(out); if (tab === 'schools') knownSchools.add(out.id); if (tab === 'teachers') knownTeachers.set(out.id, out); }
  });
  if (!good.length) { REC.importMsg = `Nothing imported. ${skipped.slice(0, 6).join('\n')}`; render(); return; }
  REC.importBusy = true;
  let done = 0, failed = 0;
  if (S.mode === 'sample') {
    good.forEach((o) => { const arr = S.sample[tab]; const i = arr.findIndex((x) => x.id === o.id); if (i >= 0) arr[i] = o; else arr.push(o); });
    done = good.length; VERSION++; pilotSave();
  } else {
    REC.importMsg = `Importing ${good.length} rows…`; render();
    const queue = good.slice();
    const worker = async () => { while (queue.length) { const o = queue.shift(); const ok = await put(tab, o.id, o, true); if (ok) done++; else failed++; } };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  REC.importBusy = false;
  REC.importMsg = `Imported ${plural(done, 'row')}.${failed ? ` ${failed} failed to save.` : ''}${skipped.length ? ` Skipped ${skipped.length}:\n${skipped.slice(0, 6).join('\n')}${skipped.length > 6 ? `\n…and ${skipped.length - 6} more.` : ''}` : ''}`;
  if (!skipped.length && !failed) REC.importText = '';
  toast(`Imported ${plural(done, def.singular, tab === 'classes' ? 'classes' : def.title.toLowerCase())}.`);
  render();
}

/* ================= Setup ================= */
function viewSetup() {
  const c = ctx(), st = settings(), I = idx(), live = S.live;
  const liveStatus = live.status === 'unavailable' ? 'Not available here. Live data works when this page is opened on claude.ai.'
    : live.status === 'connecting' ? 'Connecting…'
    : live.status === 'slow' ? 'Still connecting. The data store has not answered yet.'
    : live.status === 'error' ? 'Live data stopped updating. Reload the page to reconnect.'
    : `${plural(live.data.schools.length, 'school')}, ${plural(live.data.teachers.length, 'teacher')}, ${plural(live.data.classes.length, 'class', 'classes')}, ${plural(live.data.results.length, 'result')}.${live.canWrite === false ? ' You have view-only access.' : ''}`;
  const choice = `<div class="choice">
    <button type="button" class="${S.mode === 'sample' ? 'on' : ''}" aria-pressed="${S.mode === 'sample'}" data-action="mode" data-mode="sample"><b>Sample division</b><span>Fictional schools, teachers and scores for trying the app and showing it to others. Changes are not saved.</span></button>
    <button type="button" class="${S.mode === 'live' ? 'on' : ''}" aria-pressed="${S.mode === 'live'}" data-action="mode" data-mode="live"${live.db ? '' : ' disabled'}><b>Live data</b><span>Saved on this page and shared with everyone you give access to. ${esc(liveStatus)}</span></button>
  </div>`;
  if (!SETDRAFT) SETDRAFT = { sy: st.sy, q: String(st.q), target: String(st.target) };
  const sysOpts = [...new Set([prevSY(st.sy), st.sy, nextSY(st.sy)].concat(I.sys))].sort().reverse();
  const periodForm = canSettings(c) ? `<form class="form" id="setForm" data-keep novalidate><div class="grid-3">
      <label class="fld" for="s-sy"><span>Current school year</span><select id="s-sy" data-s="sy">${sysOpts.map((s) => `<option value="${esc(s)}"${s === SETDRAFT.sy ? ' selected' : ''}>${esc(syLabel(s))}</option>`).join('')}</select></label>
      <label class="fld" for="s-q"><span>Current ${PERIOD.lower}</span><select id="s-q" data-s="q">${PERIOD_NUMS.map((n) => `<option value="${n}"${String(n) === SETDRAFT.q ? ' selected' : ''}>${pName(n)}</option>`).join('')}</select></label>
      <label class="fld" for="s-t"><span>Target MPS (%)</span><input id="s-t" type="number" min="1" max="100" step="0.5" data-s="target" value="${esc(SETDRAFT.target)}"><small>Used for "below target" flags. Set it to your division's target.</small></label>
    </div><div class="form-ft"><button type="submit" class="btn">Save settings</button></div></form>`
    : `<p class="help">Current period: ${esc(periodLabel(st.sy, st.q))}. Target MPS: ${fmt0(st.target)}%. ${SHARED ? 'The period follows today\'s date.' : 'Only division staff can change these.'}</p>`;
  const ex = T.exportBox ? `<div class="card form" style="margin-top:12px"><h2>${esc(T.exportBox.filename)}</h2><p class="help">Downloads are not available here. Copy this text and paste it into a spreadsheet or a .csv file.</p><textarea id="exportText" readonly>${esc(T.exportBox.csv)}</textarea><div class="form-ft"><button type="button" class="btn" data-action="copy-export">Copy</button><button type="button" class="btn-ghost" data-action="close-export">Close</button></div></div>` : '';
  const exportBtns = [['schools', 'Schools'], ['teachers', 'Teachers'], ['classes', 'Classes'], ['results', 'Results'], ['lmc', 'Least mastered']].map(([k, l]) => `<button type="button" class="btn-ghost" data-action="export" data-table="${k}">${l} CSV</button>`).join('');
  const d0 = S.sample || {};
  const pilotData = IS_PILOT ? `<section class="panel"><div class="panel-hd"><div><h2>Data on this computer</h2><p class="panel-sub">${plural((d0.schools || []).length, 'school')}, ${plural((d0.teachers || []).length, 'teacher')}, ${plural((d0.classes || []).length, 'class', 'classes')}, ${plural((d0.results || []).length, 'result')}.${STORAGE_OK ? (PILOT_SAVED_AT ? ' Last saved ' + esc(new Date(PILOT_SAVED_AT).toLocaleString()) + '.' : ' Nothing entered yet.') : ' <b>Not saved: this browser blocks storage.</b>'}</p></div></div>
      <p class="help">Everything is saved in this browser only. Another computer or browser won't see it. Download a backup after each session; to continue on another computer, open this file there and restore the backup.</p>
      <div class="row"><button type="button" class="btn" data-action="pilot-backup">Download backup</button><button type="button" class="btn-ghost" data-action="pilot-restore">Restore a backup</button><input type="file" id="restoreFile" accept=".json,application/json" hidden>
      ${SITE ? (PILOT_REMOVE_ASK ? '<span class="row"><span>Remove the pilot and its results from this device?</span><button type="button" class="btn-ghost btn-sm danger" data-action="pilot-remove-yes">Remove</button><button type="button" class="btn-ghost btn-sm" data-action="pilot-remove-no">Cancel</button></span>' : '<button type="button" class="link-btn danger" data-action="pilot-remove">Remove from this device</button>') : ''}
      ${PILOT_RESET_ASK ? '<span class="row"><span>Delete every result and record change on this computer?</span><button type="button" class="btn-ghost btn-sm danger" data-action="pilot-reset-yes">Start over</button><button type="button" class="btn-ghost btn-sm" data-action="pilot-reset-no">Cancel</button></span>' : '<button type="button" class="link-btn danger" data-action="pilot-reset">Start over</button>'}</div></section>` : '';
  const about = (IS_PILOT || ED.about) ? (ED.about || []) : [
      'This is a prototype for planning and small pilots. It is not an official DepEd system.',
      '"Preview as" shows what each role would see. It is not a login: anyone you share this page with can switch roles. Real access control comes with the AppSheet version (sign-in and security filters).',
      'Live data is stored with this page, not in your division\'s Google account. Don\'t enter learner names or other personal information.',
      'Only people with edit access to this page can save live data. Others can view it.',
      'MPS is pooled: total correct answers divided by total possible answers, across every learner who took the test. Descriptors follow DepEd\'s seven mastery levels (96–100 Mastered down to 0–4 Absolutely No Mastery).',
      'The sample covers Grades 7–10 from SY 2025–26 Q1 to SY 2026–27 Q2, with Q2 still being submitted. Its competency names are examples.'];
  return pageHead('Setup', IS_PILOT ? 'Backup, reporting period and exports.' : 'Data source, reporting period and exports.', ROLE_LABEL[c.role]) + `<div class="stack">
    ${IS_DEMO ? `<section class="panel"><div class="panel-hd"><div><h2>Demo</h2><p class="panel-sub">A fictional division with made-up scores, for presenting and trying SCI-TRACK.</p></div></div><div class="row">${SITE.pilot ? '<button type="button" class="btn" data-action="site-mode" data-mode="pilot">Open the pilot</button>' : ''}<button type="button" class="btn-ghost" data-action="site-mode" data-mode="">Back to the start page</button></div></section>` : ''}
    ${IS_PILOT ? pilotData : IS_DEMO || SHARED ? '' : `<section class="panel"><div class="panel-hd"><div><h2>Data</h2><p class="panel-sub">Showing: ${S.mode === 'live' ? 'live data' : 'the sample division'}.</p></div></div>${choice}</section>`}
    <section class="panel"><div class="panel-hd"><div><h2>Reporting period and target</h2><p class="panel-sub">Dashboards and forms open on the current period.</p></div></div>${periodForm}</section>
    <section class="panel"><div class="panel-hd"><div><h2>Export</h2><p class="panel-sub">CSV files with the same columns as the SCI-TRACK Google Sheet, so data can move into AppSheet and Looker Studio. Exports include only what the current role can see.</p></div></div><div class="row">${exportBtns}</div>${ex}</section>
    <section class="panel"><div class="panel-hd"><div><h2>${IS_PILOT ? 'About this pilot' : 'About this beta'}</h2></div></div><ul class="bullets">${about.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
  </div>`;
}
async function saveSettings() {
  const c = ctx();
  if (!canSettings(c)) return;
  const t = num(SETDRAFT.target);
  if (!(t > 0 && t <= 100)) { toast('Enter a target from 1 to 100.', 'error'); return; }
  const next = { sy: SETDRAFT.sy, q: +SETDRAFT.q, target: t };
  if (S.mode === 'sample') { S.sample.settings = next; VERSION++; pilotSave(); }
  else {
    try { await S.live.db.doc('config/settings').set(next); }
    catch (err) { dbError(err); return; }
  }
  UI.sy = null; UI.q = null; FORM = null; SETDRAFT = null;
  toast('Settings saved.');
  render();
}

/* ================= Export ================= */
function csvCell(v) { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
function toCSV(headers, rows) { return [headers.map(csvCell).join(',')].concat(rows.map((r) => r.map(csvCell).join(','))).join('\r\n'); }
function buildExport(name) {
  const I = idx(), c = ctx();
  const stamp = new Date().toISOString().slice(0, 10);
  const pre = IS_PILOT ? (ED.filePrefix || 'SCI-TRACK_PILOT_') : S.mode === 'sample' ? 'SCI-TRACK_SAMPLE_' : 'SCI-TRACK_';
  if (name === 'schools') return { filename: `${pre}Schools_${stamp}.csv`, csv: toCSV(['School_ID', 'School_Name', 'District', 'Level'], recScope('schools', c).map((s) => [s.id, s.name, s.district, s.level])) };
  if (name === 'teachers') return { filename: `${pre}Teachers_${stamp}.csv`, csv: toCSV(['Teacher_ID', 'Teacher_Name', 'School_ID', 'Position', 'Specialization'], recScope('teachers', c).map((t) => [t.id, t.name, t.school_id, t.position, t.specialization])) };
  if (name === 'classes') return { filename: `${pre}Classes_${stamp}.csv`, csv: toCSV(['Class_ID', 'School_Year', 'School_ID', 'Teacher_ID', 'Grade', 'Section', 'Learners'], recScope('classes', c).map((x) => [x.id, x.sy, x.school_id, x.teacher_id, x.grade, x.section, Number.isFinite(x.learners) ? x.learners : ''])) };
  const rs = I.results.filter((r) => inScope(r, c)).sort((a, b) => pkey(a.sy, a.quarter) - pkey(b.sy, b.quarter) || String(a.school_id).localeCompare(String(b.school_id)) || a.grade - b.grade);
  if (name === 'results') {
    return { filename: `${pre}Results_${stamp}.csv`, csv: toCSV(['Result_ID', 'School_Year', PERIOD.name, 'Class_ID', 'School_ID', 'Teacher_ID', 'Grade', 'Section', 'Items', 'Takers', 'Mean_Score', 'MPS', 'Descriptor', 'Encoded_By', 'Encoded_At'],
      rs.map((r) => { const b = bandOf(r.mps); return [r.id, r.sy, pShort(r.quarter), r.class_id, r.school_id, r.teacher_id, r.grade, r.section, r.items, r.takers, r.mean, Number.isFinite(r.mps) ? Math.round(r.mps * 100) / 100 : '', b ? b.name : '', r.encoded_by || '', r.encoded_at || '']; })) };
  }
  const rows = [];
  rs.forEach((r) => r.lmc.forEach((l, i) => rows.push([`${r.id}_L${i + 1}`, r.id, r.sy, pShort(r.quarter), r.school_id, r.teacher_id, r.grade, l.competency, l.pct])));
  return { filename: `${pre}LMC_${stamp}.csv`, csv: toCSV(['LMC_ID', 'Result_ID', 'School_Year', PERIOD.name, 'School_ID', 'Teacher_ID', 'Grade', 'Competency', 'Percent_Correct'], rows) };
}
let DL_PROMISE = null;
function getDownloads() {
  if (!DL_PROMISE) {
    DL_PROMISE = (window.claude && typeof window.claude.use === 'function') ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  }
  return DL_PROMISE;
}
function blobDownload(filename, text, mime) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime || 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  } catch (e) { return false; }
}
async function exportTable(name) {
  const out = buildExport(name);
  const dl = await getDownloads();
  /* Byte order mark so Excel reads names with ñ correctly. */
  if (!dl && !window.claude && blobDownload(out.filename, '\ufeff' + out.csv)) { toast(`Downloaded ${out.filename}.`); return; }
  if (dl) {
    try { await dl.save({ filename: out.filename, data: out.csv }); toast(`Saved ${out.filename}.`); return; }
    catch (err) {
      const code = err && err.code;
      if (code === 'declined') return;
      if (code === 'rate_limited') { toast('A download prompt is already open.', 'error'); return; }
    }
  }
  T.exportBox = out;
  if (UI.view !== 'setup') { UI.view = 'setup'; setHash('setup'); }
  render();
  const ta = $('#exportText');
  if (ta) { ta.focus(); ta.select(); }
}

/* ================= Pilot: browser storage, backup, restore ================= */
let STORAGE_OK = true, PILOT_SAVED_AT = null, PILOT_RESET_ASK = false, PILOT_REMOVE_ASK = false;
function pilotFresh() {
  if (typeof SCI_PILOT_DATA !== 'undefined') return JSON.parse(JSON.stringify(SCI_PILOT_DATA));
  try { const b = JSON.parse(localStorage.getItem(ED.storageKey + '.base') || 'null'); if (validPilot(b)) return b; } catch (e) { /* storage unavailable */ }
  return { schools: [], teachers: [], classes: [], results: [], settings: {} };
}
function pilotHasData() {
  if (typeof SCI_PILOT_DATA !== 'undefined') return true;
  try { return validPilot(JSON.parse(localStorage.getItem(ED.storageKey) || 'null')) || validPilot(JSON.parse(localStorage.getItem(ED.storageKey + '.base') || 'null')); } catch (e) { return false; }
}
function validPilot(d) { return !!d && ['schools', 'teachers', 'classes', 'results'].every((k) => Array.isArray(d[k])); }
function pilotLoad() {
  try {
    localStorage.setItem(ED.storageKey + '.probe', '1'); localStorage.removeItem(ED.storageKey + '.probe');
    const saved = JSON.parse(localStorage.getItem(ED.storageKey) || 'null');
    if (validPilot(saved)) { PILOT_SAVED_AT = saved.saved_at || null; return saved; }
  } catch (e) { STORAGE_OK = false; }
  return pilotFresh();
}
function pilotState() {
  const d = S.sample;
  return { app: 'SCI-TRACK', edition: ED.id, v: 1, saved_at: new Date().toISOString(), schools: d.schools, teachers: d.teachers, classes: d.classes, results: d.results, settings: d.settings };
}
function pilotSave() {
  if (!IS_PILOT) return;
  const st = pilotState();
  try { localStorage.setItem(ED.storageKey, JSON.stringify(st)); PILOT_SAVED_AT = st.saved_at; STORAGE_OK = true; }
  catch (e) { if (STORAGE_OK) toast('This browser did not save the change. Download a backup from Setup now.', 'error'); STORAGE_OK = false; renderBanner(); }
}
function pilotBackup() {
  const name = `${ED.filePrefix || 'SCI-TRACK_PILOT_'}backup_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.json`;
  if (blobDownload(name, JSON.stringify(pilotState(), null, 1), 'application/json')) toast(`Downloaded ${name}. Keep it somewhere safe.`);
  else toast('This browser blocked the download.', 'error');
}
function pilotRestore(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let d = null;
    try { d = JSON.parse(String(reader.result || '')); } catch (e) { d = null; }
    if (!validPilot(d) || (d.edition && d.edition !== ED.id)) { toast('That file is not a backup from this pilot.', 'error'); return; }
    S.sample = { schools: d.schools, teachers: d.teachers, classes: d.classes, results: d.results, settings: d.settings || pilotFresh().settings };
    VERSION++; FORM = null; REC = freshRec(); SETDRAFT = null; UI.sy = null; UI.q = null;
    pilotSave();
    render();
    toast(`Restored the backup from ${String(d.saved_at || '').slice(0, 10) || 'an earlier session'}: ${plural(d.results.length, 'result')}.`);
  };
  reader.onerror = () => toast('Could not read that file.', 'error');
  reader.readAsText(file);
}
function pilotReset() {
  S.sample = pilotFresh();
  VERSION++; FORM = null; REC = freshRec(); SETDRAFT = null; UI.sy = null; UI.q = null; PILOT_RESET_ASK = false;
  pilotSave();
  render();
  toast('Started over with the original roster.');
}

/* ================= Website gate: demo or pilot ================= */
let GATE = null, GATE_DATA = null;
function renderGate(kind, msg) {
  GATE = kind;
  document.body.setAttribute('data-gate', kind);
  const tag = document.querySelector('.brand .beta');
  if (tag) tag.textContent = kind === 'entry' ? 'Beta' : (ED.tag || 'Pilot');
  let h = '';
  if (kind === 'entry') {
    document.title = 'SCI-TRACK';
    const p = SITE.pilot && SITE.pilot.edition;
    h = `<div class="gate"><p class="eyebrow">SCI-TRACK</p><h1>Science results for the whole division, in one place</h1>
      <p class="gate-sub">Schools submit each section's MPS and least mastered competencies. Supervisors see who has submitted, how each school is doing, and where learners struggle.</p>
      <div class="gate-cards">
        <button type="button" class="gate-card" data-action="site-mode" data-mode="demo"><span class="gate-k">Demo</span><b>Explore the demo</b><span>A fictional division with a full year of results. Good for presenting. Nothing is saved.</span></button>
        ${p ? `<button type="button" class="gate-card" data-action="site-mode" data-mode="pilot"><span class="gate-k">Pilot</span><b>Open the ${esc(p.name)}</b><span>The real ${esc(p.division || '')} roster. You need the pilot code or link from the division.</span></button>` : ''}
      </div><p class="gate-foot">A prototype for planning and pilots. Not an official DepEd system.</p></div>`;
  } else if (kind === 'unlock') {
    document.title = `SCI-TRACK · ${ED.name}`;
    h = `<form class="gate gate-narrow card form" id="unlockForm" novalidate><p class="eyebrow">${esc(ED.name)}</p><h1>Enter the pilot code</h1>
      <p class="gate-sub">The division gives this code, or a pilot link, to pilot schools. The roster stays encrypted until you enter it.</p>
      <label class="fld${msg ? ' has-err' : ''}" for="u-code"><span>Pilot code</span><input id="u-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX">${msg ? `<span class="err" role="alert">${esc(msg)}</span>` : ''}</label>
      <div class="form-ft"><button type="submit" class="btn">Open the pilot</button><button type="button" class="btn-ghost" data-action="site-mode" data-mode="">Back</button></div></form>`;
  } else if (kind === 'who') {
    const d = GATE_DATA || { schools: [], teachers: [] };
    const schools = d.schools.slice().sort(byName), teachers = d.teachers.slice().sort(byName);
    const sOpts = schools.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
    const tOpts = schools.map((x) => { const ts = teachers.filter((t) => t.school_id === x.id); return ts.length ? `<optgroup label="${esc(x.name)}">${ts.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</optgroup>` : ''; }).join('');
    h = `<form class="gate gate-narrow card form" id="whoForm" novalidate><p class="eyebrow">${esc(ED.name)} · unlocked</p><h1>Who is using this device?</h1>
      <p class="gate-sub">This sets what you see first. You can change it later with "Viewing as".</p>
      <label class="fld" for="w-role"><span>I am the</span><select id="w-role">${Object.keys(ROLE_LABEL).map((r) => `<option value="${r}">${esc(ROLE_LABEL[r])}</option>`).join('')}</select></label>
      <label class="fld" for="w-school" id="w-school-f" hidden><span>School</span><select id="w-school">${sOpts}</select></label>
      <label class="fld" for="w-teacher" id="w-teacher-f" hidden><span>Teacher</span><select id="w-teacher">${tOpts}</select></label>
      <div class="form-ft"><button type="submit" class="btn">Continue</button></div></form>`;
  }
  $('#main').innerHTML = h;
  const f = $('#u-code');
  if (f) f.focus();
}
function setSiteMode(mode) {
  siteWrite({ mode });
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* keep the address */ }
  location.reload();
}
function stripPilotHash() {
  if (/[#&]pilot=/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search + '#' + (UI.view || 'dashboard')); } catch (e) { location.hash = 'dashboard'; } }
}
async function decryptPilot(code) {
  const c = SITE.pilot.cipher;
  const bytes = (b) => Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0));
  const norm = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: bytes(c.salt), iterations: c.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(c.iv) }, key, bytes(c.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function tryUnlock(code) {
  stripPilotHash();
  if (!window.crypto || !crypto.subtle) { renderGate('unlock', 'This browser cannot open the pilot from here. Use the https:// pilot link in Chrome, Edge or Safari.'); return; }
  const btn = document.querySelector('#unlockForm button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
  let d = null;
  try { d = await decryptPilot(code); } catch (e) { d = null; }
  if (!validPilot(d)) { renderGate('unlock', 'That code did not open the pilot. Check it and try again.'); return; }
  GATE_DATA = d;
  renderGate('who');
}
function finishWho() {
  const role = ($('#w-role') || {}).value || 'division';
  const school = ($('#w-school') || {}).value || null, teacher = ($('#w-teacher') || {}).value || null;
  try { localStorage.setItem(ED.storageKey + '.base', JSON.stringify(GATE_DATA)); } catch (e) { STORAGE_OK = false; }
  S.sample = JSON.parse(JSON.stringify(GATE_DATA));
  Object.assign(UI, { role, roleSchool: school, roleTeacher: teacher });
  UI.level = role === 'head' || role === 'coord' ? 'school' : role === 'teacher' ? 'teacher' : 'division';
  if (UI.level === 'school') UI.school = school;
  if (UI.level === 'teacher') UI.teacher = teacher;
  UI.view = role === 'coord' || role === 'teacher' ? 'submit' : 'dashboard';
  GATE = null; GATE_DATA = null;
  document.body.removeAttribute('data-gate');
  pilotSave();
  setHash(UI.view);
  startApp();
}
function whoToggle() {
  const r = ($('#w-role') || {}).value;
  const sf = $('#w-school-f'), tf = $('#w-teacher-f');
  if (sf) sf.hidden = !(r === 'head' || r === 'coord');
  if (tf) tf.hidden = r !== 'teacher';
}
function pilotRemove() {
  ['', '.base', '.sent'].forEach((k) => { try { localStorage.removeItem(ED.storageKey + k); } catch (e) { /* storage unavailable */ } });
  try { localStorage.removeItem(ED.prefKey); } catch (e) { /* storage unavailable */ }
  setSiteMode('');
}

/* ================= School results files (pilot without a server) ================= */
/* Each school saves a file and sends it to the division, which adds the files to its own copy. */
const PKG_MAX = 5 * 1024 * 1024;
function pickFiles(accept, multiple, cb) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = accept; i.multiple = !!multiple; i.style.display = 'none';
  i.addEventListener('change', () => { cb([...(i.files || [])]); i.remove(); });
  document.body.appendChild(i);
  i.click();
}
function pkgSentAt() { try { return localStorage.getItem(ED.storageKey + '.sent') || ''; } catch (e) { return ''; } }
function pkgScope(c) {
  const I = idx();
  if (c.all) return I.schools.map((x) => x.id);
  if (c.role === 'teacher') return c.teacher ? [c.teacher.school_id] : [];
  return c.school ? [c.school.id] : [];
}
function pkgBuild(c) {
  const d = S.sample, ids = pkgScope(c), only = c.role === 'teacher' && c.teacher ? c.teacher.id : null;
  const inS = (x) => ids.includes(x.school_id);
  const classes = d.classes.filter((x) => inS(x) && (!only || x.teacher_id === only));
  const cids = new Set(classes.map((x) => x.id));
  return {
    app: 'SCI-TRACK', kind: 'results', edition: ED.id, v: 1, created_at: new Date().toISOString(),
    from: { role: c.role, label: encodedBy(c), school_id: c.school ? c.school.id : null, teacher_id: c.teacher ? c.teacher.id : null },
    authoritative: c.all || c.role === 'coord', school_ids: ids,
    teachers: d.teachers.filter((t) => inS(t) && (!only || t.id === only)), classes, results: d.results.filter((r) => cids.has(r.class_id))
  };
}
function pkgSend() {
  const c = ctx();
  if (c.role === 'head') { toast('School heads review results. The science coordinator sends the school file.', 'error'); return; }
  const p = pkgBuild(c);
  if (!p.school_ids.length) { toast('Choose your school in "Viewing as" first.', 'error'); return; }
  const who = c.all ? 'Division' : c.role === 'teacher' && c.teacher ? c.teacher.name.split(',')[0] : (c.school ? shortName(c.school.name) : 'School');
  const name = `${ED.filePrefix || 'SCI-TRACK_'}${who.replace(/[^A-Za-z0-9ñÑ]+/g, '-')}_${pShort(settings().q)}_${new Date().toISOString().slice(0, 10)}.json`;
  if (!blobDownload(name, JSON.stringify(p), 'application/json')) { toast('This browser blocked the download.', 'error'); return; }
  try { localStorage.setItem(ED.storageKey + '.sent', p.created_at); } catch (e) { /* storage unavailable */ }
  toast(`Saved ${name} with ${plural(p.results.length, 'result')}. Send it to the division by email or Messenger.`);
  render();
}
function pkgMerge(p, c) {
  const d = S.sample, ids = new Set(p.school_ids || []);
  const isArr = (k) => Array.isArray(p[k]);
  if (!isArr('teachers') || !isArr('classes') || !isArr('results') || !ids.size) return 'is incomplete';
  if (!c.all && !(c.role === 'coord' && c.school && [...ids].every((x) => x === c.school.id))) return c.role === 'coord' ? 'is for another school' : 'needs division staff or the school coordinator to add it';
  const okId = (x) => x && typeof x.id === 'string' && ID_RE.test(x.id);
  const teachers = p.teachers.filter((t) => okId(t) && ids.has(t.school_id));
  const classes = p.classes.filter((x) => okId(x) && ids.has(x.school_id));
  const cids = new Set(classes.map((x) => x.id));
  const results = p.results.filter((r) => okId(r) && cids.has(r.class_id));
  if (p.authoritative && (c.all || (p.from || {}).role === 'coord')) {
    const drop = new Set(d.classes.filter((x) => ids.has(x.school_id)).map((x) => x.id));
    d.teachers = d.teachers.filter((t) => !ids.has(t.school_id)).concat(teachers);
    d.classes = d.classes.filter((x) => !ids.has(x.school_id)).concat(classes);
    d.results = d.results.filter((r) => !drop.has(r.class_id)).concat(results);
  } else {
    const up = (arr, o) => { const i = arr.findIndex((x) => x.id === o.id); if (i >= 0) arr[i] = o; else arr.push(o); };
    teachers.forEach((t) => up(d.teachers, t));
    classes.forEach((x) => up(d.classes, x));
    results.forEach((r) => { const i = d.results.findIndex((x) => x.id === r.id); if (i < 0) d.results.push(r); else if (String(r.encoded_at || '') >= String(d.results[i].encoded_at || '')) d.results[i] = r; });
  }
  return null;
}
function pkgAdd(files) {
  const c = ctx();
  if (!files.length) return;
  Promise.all(files.map((f) => new Promise((res) => {
    if (f.size > PKG_MAX) { res({ f, err: 'is too large' }); return; }
    const r = new FileReader();
    r.onload = () => { try { res({ f, p: JSON.parse(String(r.result || '')) }); } catch (e) { res({ f, err: 'is not a SCI-TRACK file' }); } };
    r.onerror = () => res({ f, err: 'could not be read' });
    r.readAsText(f);
  }))).then((items) => {
    const ok = [], bad = [];
    items.filter((x) => x.p).sort((a, b) => String(a.p.created_at || '').localeCompare(String(b.p.created_at || ''))).forEach((x) => {
      const p = x.p;
      if (!p || p.app !== 'SCI-TRACK' || p.kind !== 'results') { bad.push(`${x.f.name} is not a SCI-TRACK results file`); return; }
      if (p.edition !== ED.id) { bad.push(`${x.f.name} is from a different pilot`); return; }
      const err = pkgMerge(p, c);
      if (err) bad.push(`${x.f.name} ${err}`); else ok.push(`${(p.from && p.from.label) || x.f.name} (${plural(p.results.length, 'result')})`);
    });
    items.filter((x) => x.err).forEach((x) => bad.push(`${x.f.name} ${x.err}`));
    if (ok.length) { VERSION++; pilotSave(); }
    render();
    if (ok.length) toast(`Added ${plural(ok.length, 'file')}: ${ok.join('; ')}.${bad.length ? ` Skipped: ${bad.join('; ')}.` : ''}`);
    else toast(`Nothing added. ${bad.join('; ')}.`, 'error');
  });
}
function pkgCard(c) {
  if (!IS_PILOT || c.role === 'head') return '';
  if (c.all) return `<section class="card pkg"><div><h2>Add results from schools</h2><p class="help">Choose the files schools sent you. A school's newest file replaces what you have for that school.</p></div><div class="row"><button type="button" class="btn" data-action="pkg-add">Add files</button></div></section>`;
  const sentAt = pkgSentAt();
  const since = idx().results.filter((r) => inScope(r, c) && (!sentAt || String(r.encoded_at || '') > sentAt)).length;
  const who = c.role === 'teacher' ? 'your classes\'' : (c.school ? shortName(c.school.name) + '\'s' : 'your school\'s');
  const status = sentAt ? ` Last saved ${esc(new Date(sentAt).toLocaleString())}.${since ? ` <b>${plural(since, 'result')} entered since then.</b>` : ' Nothing new since then.'}` : (since ? ` <b>${plural(since, 'result')} not sent yet.</b>` : '');
  return `<section class="card pkg"><div><h2>Send results to the division</h2><p class="help">Saves a file with ${esc(who)} results. Send it to the division by email or Messenger, and again whenever you add or change results.${status}</p></div><div class="row"><button type="button" class="btn" data-action="pkg-send">Save file to send</button>${c.role === 'coord' ? '<button type="button" class="btn-ghost" data-action="pkg-add">Add files from teachers</button>' : ''}</div></section>`;
}

/* ================= Data writes ================= */
async function put(coll, id, doc, quiet) {
  if (S.mode === 'sample') {
    const arr = S.sample[coll];
    const i = arr.findIndex((x) => x.id === id);
    if (i >= 0) arr[i] = doc; else arr.push(doc);
    VERSION++;
    pilotSave();
    return true;
  }
  if (!S.live.db) { toast('Live data is not connected.', 'error'); return false; }
  const write = () => S.live.db.collection(coll).doc(id).set(JSON.parse(JSON.stringify(doc)));
  try { await write(); return true; }
  catch (err) {
    if (err && err.code === 'unavailable') { await sleep(400 + Math.random() * 600); try { await write(); return true; } catch (e2) { if (!quiet) dbError(e2); return false; } }
    if (!quiet) dbError(err);
    return false;
  }
}
async function remove(coll, id) {
  if (S.mode === 'sample') { S.sample[coll] = S.sample[coll].filter((x) => x.id !== id); VERSION++; pilotSave(); return true; }
  if (!S.live.db) { toast('Live data is not connected.', 'error'); return false; }
  try { await S.live.db.collection(coll).doc(id).delete(); return true; }
  catch (err) { dbError(err); return false; }
}
function dbError(err) {
  if (SHARED) { toast((err && err.message) || 'Could not save. Check your connection and try again.', 'error'); return; }
  const code = err && err.code;
  if (code === 'invalid_argument') { S.live.canWrite = false; toast('This change was refused. You may have view-only access to live data.', 'error'); render(); }
  else if (code === 'quota_exceeded') toast('The live data store is full. Delete old records, or move to the Google Sheet version.', 'error');
  else if (code === 'resource_exhausted') toast('Too many changes at once. Wait a moment and try again.', 'error');
  else if (code === 'revoked' || code === 'not_granted') toast('Access to live data ended for this page.', 'error');
  else toast('Could not save. Check your connection and try again.', 'error');
}

/* ================= Live data connection ================= */
async function connectShared() {
  const { db, me } = await SHARED.start(ROLE_LABEL);
  /* The server says who this is; the screens follow it. */
  Object.assign(UI, { role: me.role, roleSchool: me.school_id, roleTeacher: me.teacher_id });
  UI.level = me.role === 'teacher' ? 'teacher' : me.school_id ? 'school' : 'division';
  UI.school = me.school_id || UI.school;
  S.live.db = db;
  S.live.autoChecked = true;
  $('#main').innerHTML = '<div class="empty"><h2>Loading SCI-TRACK…</h2></div>';
  subscribeLive(db);
}
async function connectLive() {
  const C0 = window.claude;
  if (!C0 || typeof C0.use !== 'function') { S.live.status = 'unavailable'; afterLiveChange(); return; }
  let db = null;
  try { db = await C0.use('db'); } catch (e) { db = null; }
  if (!db) { S.live.status = 'unavailable'; afterLiveChange(); return; }
  S.live.db = db;
  try {
    const u = await C0.use('user');
    if (u) { const w = await u.can('data.write'); S.live.canWrite = (w === null || w === undefined) ? null : !!w; }
  } catch (e) { /* unknown write level: let refused writes decide */ }
  subscribeLive(db);
}
function subscribeLive(db) {
  S.live.timer = setTimeout(() => { if (S.live.status === 'connecting') { S.live.status = 'slow'; afterLiveChange(); } }, 10000);
  COLLECTIONS.forEach((name) => {
    try {
      S.live.unsubs.push(db.collection(name).onSnapshot((snap) => {
        S.live.data[name] = snap.docs.map((d) => Object.assign({}, d.data(), { id: d.id }));
        S.live.loaded[name] = true;
        onLiveData();
      }, (err) => onLiveError(err)));
    } catch (err) { onLiveError(err); }
  });
  try {
    S.live.unsubs.push(db.doc('config/settings').onSnapshot((snap) => {
      S.live.settings = snap.exists ? Object.assign({}, snap.data()) : null;
      S.live.loaded.settings = true;
      onLiveData();
    }, (err) => onLiveError(err)));
  } catch (err) { onLiveError(err); }
}
function onLiveData() {
  const ready = COLLECTIONS.every((n) => S.live.loaded[n]) && S.live.loaded.settings;
  if (ready && (S.live.status === 'connecting' || S.live.status === 'slow')) {
    S.live.status = 'ready';
    clearTimeout(S.live.timer);
    if (!S.live.autoChecked) {
      S.live.autoChecked = true;
      const hasData = S.live.data.schools.length > 0;
      if (UI.modePref === 'live' || (UI.modePref !== 'sample' && hasData)) { switchMode('live', true); return; }
    }
  }
  if (S.mode === 'live') VERSION++;
  afterLiveChange();
}
function onLiveError(err) {
  const code = err && err.code;
  S.live.status = code === 'revoked' ? 'error' : (S.live.status === 'ready' ? 'error' : 'error');
  clearTimeout(S.live.timer);
  if (!S.live.errorShown && S.mode === 'live') { S.live.errorShown = true; toast('Live data stopped updating. Reload the page to reconnect.', 'error'); }
  afterLiveChange();
}
function afterLiveChange() {
  if (S.mode === 'live' || UI.view === 'setup') requestRender();
  else renderBanner();
}
function switchMode(m, auto) {
  if (m === 'live' && !S.live.db) { toast('Live data is not available here. Open this page on claude.ai.', 'error'); return; }
  if (m === S.mode && !auto) { render(); return; }
  S.mode = m;
  VERSION++;
  FORM = null; REC = freshRec(); SETDRAFT = null; T.delResult = null; T.exportBox = null;
  UI.sy = null; UI.q = null;
  if (!auto) UI.modePref = m;
  render();
  toast(m === 'live' ? (auto ? 'Showing live data for this page.' : 'Showing live data.') : 'Showing the sample division.');
}

/* ================= Rendering ================= */
let pendingRender = false;
function requestRender() {
  const a = document.activeElement;
  if (a && a.closest && a.closest('form[data-keep]') && a.matches('input, textarea, select')) { pendingRender = true; return; }
  render();
}
function renderHeader() {
  document.querySelectorAll('#nav a').forEach((a) => {
    const on = a.dataset.view === UI.view;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const I = idx(), rs = $('#roleSel'), sc = $('#roleScope');
  if (rs.value !== UI.role) rs.value = UI.role;
  const c = ctx();
  if (UI.role === 'head' || UI.role === 'coord') {
    sc.hidden = false; sc.setAttribute('aria-label', 'School');
    sc.innerHTML = I.schools.map((s) => `<option value="${esc(s.id)}"${c.school && s.id === c.school.id ? ' selected' : ''}>${esc(s.name)}</option>`).join('') || '<option value="">No schools yet</option>';
  } else if (UI.role === 'teacher') {
    sc.hidden = false; sc.setAttribute('aria-label', 'Teacher');
    sc.innerHTML = teacherOptions(I, null, c.teacher ? c.teacher.id : null) || '<option value="">No teachers yet</option>';
  } else { sc.hidden = true; sc.innerHTML = ''; }
  const short = { division: 'Division Supervisor', cid: 'CID', head: 'School Head', coord: 'Coordinator', teacher: 'Teacher' }[UI.role];
  const who = c.teacher ? c.teacher.name : (c.school && !c.all ? shortName(c.school.name) : '');
  $('#preview').hidden = !!SHARED; /* no "Preview as": the sign-in decides the role */
  $('#previewLabel').textContent = short + (who ? ' · ' + who : '');
}
function renderBanner() {
  const b = $('#banner');
  if (!b) return;
  let h = '';
  const wrapB = (cls, msg, extra) => `<div class="banner ${cls}"><div class="wrap banner-in"><p>${msg}</p>${extra || ''}</div></div>`;
  if (SHARED) {
    const out = '<button type="button" class="link-btn" data-action="sign-out">Sign out</button>';
    h = S.live.status === 'slow' || S.live.status === 'error'
      ? wrapB('warn', 'Can\'t reach the server. What you see may be out of date.', out)
      : wrapB('info', `Signed in as <strong>${esc($('#previewLabel').textContent)}</strong>.`, out);
  } else if (IS_PILOT) {
    const c = ctx();
    const act = c.all ? '<button type="button" class="link-btn" data-action="pkg-add">Add results</button>' : c.role === 'head' ? '' : '<button type="button" class="link-btn" data-action="pkg-send">Send results</button>';
    h = STORAGE_OK
      ? wrapB('sample', `<strong>${esc(ED.name)}.</strong> Real roster. Saved on this device only.`, `<span class="row">${act}<a class="link-btn" href="#setup">Back up</a></span>`)
      : wrapB('warn', '<strong>Not saved.</strong> This browser is blocking storage, so changes will be lost when the page closes. Download a backup from Setup.', '<a class="link-btn" href="#setup">Back up</a>');
  } else if (IS_DEMO) {
    h = wrapB('sample', '<strong>Demo.</strong> A fictional division for presenting. Nothing you change is saved.', SITE.pilot ? '<button type="button" class="link-btn" data-action="site-mode" data-mode="pilot">Open the pilot</button>' : '');
  } else if (S.mode === 'sample') {
    const extra = S.live.db ? '<button type="button" class="link-btn" data-action="mode" data-mode="live">Use live data</button>' : '';
    h = wrapB('sample', '<strong>Sample data.</strong> A fictional division for trying SCI-TRACK. Nothing you change is saved.', extra);
  } else if (S.live.status === 'slow') h = wrapB('warn', 'Can\'t reach live data yet. What you see may be incomplete.');
  else if (S.live.status === 'error') h = wrapB('warn', 'Live data stopped updating. Reload the page to reconnect.');
  else if (S.live.canWrite === false) h = wrapB('info', 'View only. Ask the page owner for edit access to submit results or change records.');
  b.innerHTML = h;
}
function focusSig() {
  const a = document.activeElement;
  if (!a || a === document.body) return null;
  if (a.id) return { id: a.id };
  if (a.dataset && a.dataset.action) return { action: a.dataset.action, key: a.dataset.panel || a.dataset.level || a.dataset.tab || a.dataset.mode || a.dataset.school || a.dataset.i || '' };
  return null;
}
function restoreFocus(sig) {
  if (!sig) return;
  let el = null;
  if (sig.id) el = document.getElementById(sig.id);
  else {
    const all = document.querySelectorAll(`[data-action="${sig.action}"]`);
    el = [...all].find((x) => (x.dataset.panel || x.dataset.level || x.dataset.tab || x.dataset.mode || x.dataset.school || x.dataset.i || '') === sig.key) || null;
  }
  if (el && el.focus && document.body.contains(el)) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
}
function render() {
  pendingRender = false;
  const sig = focusSig();
  hideTip();
  savePrefs();
  renderHeader();
  renderBanner();
  CHARTS.clear();
  let html = '';
  try {
    if (UI.view === 'submit') html = viewSubmit();
    else if (UI.view === 'tracker') html = viewTracker();
    else if (UI.view === 'records') html = viewRecords();
    else if (UI.view === 'setup') html = viewSetup();
    else { UI.view = 'dashboard'; html = viewDashboard(); }
  } catch (err) {
    console.error(err);
    html = `<div class="card"><div class="empty"><h2>This page could not be shown</h2><p>${esc(err && err.message)}</p></div></div>`;
  }
  $('#main').innerHTML = html;
  drawCharts();
  restoreFocus(sig);
}
function setHash(v) { if (location.hash !== '#' + v) { try { history.replaceState(null, '', '#' + v); } catch (e) { location.hash = v; } } }
function go(view) {
  UI.view = view;
  setHash(view);
  render();
  window.scrollTo(0, 0);
}

/* ================= Tooltip and toast ================= */
const tipEl = () => $('#tip');
let tipFor = null;
function showTip(el, x, y) {
  const raw = el.getAttribute('data-tip');
  if (!raw) return;
  const t = tipEl();
  t.replaceChildren(...raw.split('|').filter(Boolean).map((line, i) => { const d = document.createElement('div'); d.textContent = line; if (i === 0) d.className = 'tip-h'; return d; }));
  t.hidden = false;
  tipFor = el;
  placeTip(x, y);
}
function placeTip(x, y) {
  const t = tipEl();
  if (!tipFor || t.hidden) return;
  const r = t.getBoundingClientRect();
  let px, py;
  if (x == null) {
    const b = tipFor.getBoundingClientRect();
    px = b.left + b.width / 2 - r.width / 2; py = b.top - r.height - 8;
    if (py < 8) py = b.bottom + 8;
  } else {
    px = x + 14; py = y + 16;
    if (px + r.width > innerWidth - 8) px = x - r.width - 14;
    if (py + r.height > innerHeight - 8) py = y - r.height - 12;
  }
  px = Math.max(8, Math.min(px, innerWidth - r.width - 8));
  py = Math.max(8, py);
  t.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
}
function hideTip() { const t = tipEl(); if (t) t.hidden = true; tipFor = null; }
function toast(msg, kind) {
  const box = $('#toast');
  const d = document.createElement('div');
  d.className = 'toast-i ' + (kind || '');
  d.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  d.textContent = msg;
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 300); }, kind === 'error' ? 6000 : 4000);
}

/* ================= Events ================= */
function onClick(e) {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const a = el.dataset.action;
  if (GATE || !S.sample) { if (a === 'site-mode') setSiteMode(el.dataset.mode || ''); return; }
  const I = idx();
  switch (a) {
    case 'level': UI.level = el.dataset.level; render(); break;
    case 'nav': {
      const [k, v] = String(el.dataset.nav).split(':');
      if (k === 'school') { UI.level = 'school'; UI.school = v; }
      else if (k === 'teacher') { UI.level = 'teacher'; UI.teacher = v; }
      else if (k === 'grade') { UI.level = 'grade'; UI.grade = +v; }
      go('dashboard');
      break;
    }
    case 'table-toggle': UI.tables[el.dataset.panel] = !UI.tables[el.dataset.panel]; render(); break;
    case 'mode': switchMode(el.dataset.mode); break;
    case 'goto-tracker': UI.trackSchool = el.dataset.school; T.trackOpen.add(el.dataset.school); go('tracker'); break;
    case 'track-open': { const s = el.dataset.school; if (T.trackOpen.has(s)) T.trackOpen.delete(s); else T.trackOpen.add(s); render(); break; }
    case 'track-show': T.trackShow = el.dataset.show; T.delResult = null; render(); break;
    case 'edit-result': { const r = I.results.find((x) => x.id === el.dataset.id); if (r) { FORM = formFor(r.class_id, r.sy, r.quarter); go('submit'); } break; }
    case 'submit-class': { const x = I.classById.get(el.dataset.class); if (x) { const { q } = curPeriod(); FORM = formFor(x.id, x.sy, q); FORM.step = 2; go('submit'); } break; }
    case 'del-result': T.delResult = el.dataset.id; render(); break;
    case 'del-result-no': T.delResult = null; render(); break;
    case 'del-result-yes': {
      const id = el.dataset.id; T.delResult = null;
      remove('results', id).then((ok) => { if (ok) toast('Result deleted.'); render(); });
      break;
    }
    case 'pick-class': {
      FORM = formFor(el.dataset.class, FORM.sy, FORM.q);
      render();
      if (isNarrow()) window.scrollTo(0, 0);
      else { const f = $('#f-takers'); if (f && !FORM.editing) f.focus(); }
      break;
    }
    case 'step-next': {
      const { e } = validateForm(true);
      FORM.errors = e;
      if (Object.keys(e).length) { render(); focusFirstError(); break; }
      FORM.step = 3; render(); window.scrollTo(0, 0);
      break;
    }
    case 'step-back': FORM.step = Math.max(1, (FORM.step || 2) - 1); FORM.errors = {}; render(); window.scrollTo(0, 0); break;
    case 'sign-out': SHARED.signOut(); break;
    case 'preview-toggle': { const p = $('#preview'); const open = !p.classList.contains('open'); p.classList.toggle('open', open); el.setAttribute('aria-expanded', String(open)); if (open) { const r = $('#roleSel'); if (r) r.focus(); } break; }
    case 'follow-up': UI.trackSchool = el.dataset.school || 'all'; T.trackShow = 'missing'; go('tracker'); break;
    case 'rec-goto': UI.recTab = el.dataset.tab; REC = freshRec(); go('records'); break;
    case 'form-clear': FORM = formFor('', FORM.sy, FORM.q); FORM.items = '40'; render(); break;
    case 'form-del': T.formDelAsk = true; render(); break;
    case 'form-del-no': T.formDelAsk = false; render(); break;
    case 'form-del-yes': {
      const id = FORM.editing, sy = FORM.sy, q = FORM.q;
      remove('results', id).then((ok) => { if (ok) { toast('Result deleted.'); FORM = formFor('', sy, q); } render(); });
      break;
    }
    case 'lmc-add': if (FORM.lmc.length < 5) { FORM.lmc.push({ competency: '', pct: '' }); render(); const f = $(`#lmc-c-${FORM.lmc.length - 1}`); if (f) f.focus(); } break;
    case 'lmc-del': {
      const i = +el.dataset.i;
      FORM.lmc.splice(i, 1);
      if (!FORM.lmc.length) FORM.lmc.push({ competency: '', pct: '' });
      const ne = {}; Object.keys(FORM.errors || {}).forEach((k) => { if (!k.startsWith('lmc')) ne[k] = FORM.errors[k]; });
      FORM.errors = ne;
      render();
      break;
    }
    case 'score-mode': {
      const m = el.dataset.mode;
      if (m !== FORM.mode) {
        const items = num(FORM.items), s = num(FORM.score);
        if (items > 0 && Number.isFinite(s)) FORM.score = m === 'mps' ? String(Math.round(s / items * 10000) / 100) : String(Math.round(s * items) / 100);
        FORM.mode = m;
        render();
        const f = $('#f-score'); if (f) f.focus();
      }
      break;
    }
    case 'rec-tab': UI.recTab = el.dataset.tab; REC = freshRec(); render(); break;
    case 'rec-add': REC.editing = 'new'; REC.values = recDefaults(UI.recTab, ctx()); REC.errors = {}; REC.confirm = null; render(); { const f = document.querySelector('#recForm input:not([disabled]), #recForm select'); if (f) f.focus(); } break;
    case 'rec-edit': {
      const r = data()[UI.recTab].find((x) => x.id === el.dataset.id);
      if (r) { REC.editing = r.id; REC.values = Object.assign({}, r); REC.errors = {}; REC.confirm = null; render(); const f = document.querySelector('#recForm input:not([disabled]), #recForm select'); if (f) f.focus(); window.scrollTo({ top: 0 }); }
      break;
    }
    case 'rec-cancel': REC.editing = null; REC.values = null; REC.errors = {}; render(); break;
    case 'rec-del': REC.confirm = el.dataset.id; REC.blocker = blockerFor(UI.recTab, el.dataset.id); render(); break;
    case 'rec-del-no': REC.confirm = null; REC.blocker = null; render(); break;
    case 'rec-del-yes': {
      const id = el.dataset.id, tab = UI.recTab;
      const blk = blockerFor(tab, id);
      if (blk) { REC.blocker = blk; render(); break; }
      REC.confirm = null;
      remove(tab, id).then((ok) => { if (ok) toast(`Deleted ${TABLES[tab].singular}.`); render(); });
      break;
    }
    case 'rec-import': REC.importOpen = !REC.importOpen; REC.importMsg = ''; render(); if (REC.importOpen) { const f = $('#impText'); if (f) f.focus(); } break;
    case 'export': exportTable(el.dataset.table); break;
    case 'pilot-backup': pilotBackup(); break;
    case 'site-mode': setSiteMode(el.dataset.mode || ''); break;
    case 'pilot-remove': PILOT_REMOVE_ASK = true; render(); break;
    case 'pilot-remove-no': PILOT_REMOVE_ASK = false; render(); break;
    case 'pilot-remove-yes': pilotRemove(); break;
    case 'pkg-send': pkgSend(); break;
    case 'pkg-add': pickFiles('.json,application/json', true, pkgAdd); break;
    case 'pilot-restore': { const f = $('#restoreFile'); if (f) { f.value = ''; f.click(); } break; }
    case 'pilot-reset': PILOT_RESET_ASK = true; render(); break;
    case 'pilot-reset-no': PILOT_RESET_ASK = false; render(); break;
    case 'pilot-reset-yes': pilotReset(); break;
    case 'copy-export': {
      const ta = $('#exportText');
      if (!ta) break;
      const text = ta.value;
      try {
        navigator.clipboard.writeText(text).then(() => toast('Copied.'), () => { ta.focus(); ta.select(); toast('Press Ctrl+C or Cmd+C to copy the selected text.'); });
      } catch (err) { ta.focus(); ta.select(); toast('Press Ctrl+C or Cmd+C to copy the selected text.'); }
      break;
    }
    case 'close-export': T.exportBox = null; render(); break;
    default: break;
  }
}
function onChange(e) {
  const el = e.target;
  if (el.id === 'roleSel') {
    UI.role = el.value;
    const I = idx();
    if ((UI.role === 'head' || UI.role === 'coord') && !I.schoolById.has(UI.roleSchool)) UI.roleSchool = I.schools[0] ? I.schools[0].id : null;
    if (UI.role === 'teacher' && !I.teacherById.has(UI.roleTeacher)) UI.roleTeacher = I.teachers[0] ? I.teachers[0].id : null;
    UI.level = UI.role === 'teacher' ? 'teacher' : (UI.role === 'head' || UI.role === 'coord') ? 'school' : 'division';
    FORM = null; REC = freshRec(); T.delResult = null; SETDRAFT = null;
    render();
    toast(`Previewing as ${ROLE_LABEL[UI.role]}.`);
    $('#preview').classList.remove('open'); $('#previewBtn').setAttribute('aria-expanded', 'false');
    return;
  }
  if (el.id === 'roleScope') {
    if (UI.role === 'teacher') UI.roleTeacher = el.value; else UI.roleSchool = el.value;
    FORM = null; REC = freshRec(); T.delResult = null;
    render();
    return;
  }
  const fk = el.dataset.filter;
  if (fk) {
    if (fk === 'sy') UI.sy = el.value;
    else if (fk === 'q') UI.q = +el.value;
    else if (fk === 'school') UI.school = el.value;
    else if (fk === 'grade') UI.grade = +el.value;
    else if (fk === 'teacher') UI.teacher = el.value;
    else if (fk === 'track-school') UI.trackSchool = el.value;
    else if (fk === 'rec-sy') UI.recSY = el.value;
    T.delResult = null;
    render();
    return;
  }
  const f = el.dataset.f;
  if (f === 'sy' || f === 'q' || f === 'class_id') {
    const sy = f === 'sy' ? el.value : FORM.sy, q = f === 'q' ? +el.value : FORM.q, cid = f === 'class_id' ? el.value : FORM.class_id;
    const keep = FORM.items;
    FORM = formFor(f === 'sy' ? '' : cid, sy, q);
    if (!FORM.editing && keep) FORM.items = keep;
    render();
    return;
  }
  if (f === 'imp-file') {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { REC.importText = String(reader.result || ''); REC.importMsg = `Loaded ${file.name}. Check the rows, then select Import rows.`; render(); };
    reader.onerror = () => { REC.importMsg = 'That file could not be read.'; render(); };
    reader.readAsText(file);
    return;
  }
  const rf = el.dataset.rf;
  if (rf && REC.values) {
    REC.values[rf] = el.value;
    if (REC.errors) delete REC.errors[rf];
    if (rf === 'school_id' && UI.recTab === 'classes') {
      const t = idx().teacherById.get(REC.values.teacher_id);
      if (!t || t.school_id !== el.value) REC.values.teacher_id = '';
      render();
    }
    return;
  }
  const sk = el.dataset.s;
  if (sk && SETDRAFT) { SETDRAFT[sk] = el.value; }
}
function onInput(e) {
  const el = e.target;
  const f = el.dataset.f;
  if (FORM && (f === 'items' || f === 'takers' || f === 'score')) {
    FORM[f] = el.value;
    if (FORM.errors && FORM.errors[f]) { delete FORM.errors[f]; const lab = el.closest('.fld'); if (lab) { lab.classList.remove('has-err'); const er = lab.querySelector('.err'); if (er) er.remove(); } syncErrSum(); }
    const pv = $('#pv'); if (pv) pv.innerHTML = previewHtml();
    return;
  }
  if (FORM && el.dataset.lmc != null) {
    const i = +el.dataset.lmc;
    if (FORM.lmc[i]) FORM.lmc[i][el.dataset.k] = el.value;
    if (FORM.errors && FORM.errors['lmc' + i]) { delete FORM.errors['lmc' + i]; const wrap = el.closest('.lmc-row') && el.closest('.lmc-row').parentElement; const er = wrap && wrap.querySelector(':scope > .err'); if (er) er.remove(); syncErrSum(); }
    return;
  }
  if (f === 'rec-search') {
    REC.search = el.value;
    const pos = el.selectionStart;
    render();
    const s = $('#recSearch'); if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } }
    return;
  }
  if (f === 'imp-text') { REC.importText = el.value; return; }
  const rf = el.dataset.rf;
  if (rf && REC.values) { REC.values[rf] = el.value; return; }
  const sk = el.dataset.s;
  if (sk && SETDRAFT) SETDRAFT[sk] = el.value;
}
function syncErrSum() {
  const sum = $('#resForm .err-sum');
  if (!sum) return;
  const n = Object.keys(FORM.errors || {}).length;
  if (n) sum.textContent = `Fix ${plural(n, 'field')} before saving.`; else sum.remove();
}
function onSubmit(e) {
  const form = e.target;
  e.preventDefault();
  if (form.id === 'unlockForm') tryUnlock(($('#u-code') || {}).value || '');
  else if (form.id === 'whoForm') finishWho();
  else if (form.id === 'resForm') saveForm();
  else if (form.id === 'recForm') saveRecord();
  else if (form.id === 'impForm') runImport();
  else if (form.id === 'setForm') saveSettings();
}
function bindEvents() {
  document.addEventListener('click', onClick);
  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'restoreFile') pilotRestore(e.target.files && e.target.files[0]);
    if (e.target && e.target.id === 'w-role') whoToggle();
  });
  document.addEventListener('change', (e) => { if (!GATE) onChange(e); });
  document.addEventListener('input', (e) => { if (!GATE) onInput(e); });
  document.addEventListener('submit', onSubmit);
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!pendingRender) return;
      const a = document.activeElement;
      if (!(a && a.closest && a.closest('form[data-keep]') && a.matches('input, textarea, select'))) render();
    }, 0);
  });
  window.addEventListener('hashchange', () => {
    if (SITE && SITE.pilot && /[#&]pilot=/.test(location.hash) && !GATE) { if (IS_PILOT && pilotHasData()) stripPilotHash(); else { siteWrite({ mode: 'pilot' }); location.reload(); } return; }
    if (GATE) return;
    const v = location.hash.slice(1);
    if (VIEWS.includes(v) && v !== UI.view) { UI.view = v; render(); window.scrollTo(0, 0); }
  });
  window.addEventListener('resize', debounce(drawCharts, 150));
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (el && el !== tipFor) showTip(el, e.clientX, e.clientY);
    else if (!el && tipFor) hideTip();
  });
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (tipFor) { placeTip(e.clientX, e.clientY); return; }
    const el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (el) showTip(el, e.clientX, e.clientY);
  });
  document.addEventListener('pointerleave', hideTip);
  document.addEventListener('focusin', (e) => {
    const el = e.target && e.target.closest ? e.target.closest('[data-tip]') : null;
    if (el) showTip(el); else if (tipFor) hideTip();
  });
  window.addEventListener('scroll', () => { if (tipFor) hideTip(); }, { passive: true });
}

/* ================= Boot ================= */
function boot() {
  bindEvents();
  if (SHARED) {
    S.mode = 'live';
    S.sample = { schools: [], teachers: [], classes: [], results: [] };
    $('#preview').hidden = true;
    const tag = $('.brand .beta'); if (tag) tag.textContent = ED.tag;
    const foot = $('.foot .wrap'); if (foot) foot.textContent = ED.footer;
    const h = location.hash.slice(1); if (VIEWS.includes(h)) UI.view = h;
    getDownloads();
    connectShared();
    return;
  }
  if (SITE && !SITE_MODE) { renderGate('entry'); return; }
  if (IS_PILOT && !pilotHasData()) { siteWrite({ mode: 'pilot' }); renderGate('unlock'); if (HASH_PILOT) tryUnlock(HASH_PILOT); return; }
  if (HASH_PILOT) { siteWrite({ mode: 'pilot' }); stripPilotHash(); }
  S.sample = IS_PILOT ? pilotLoad() : generateSample({ terms: PERIOD.count === 3 });
  startApp();
}
function startApp() {
  if (IS_PILOT || IS_DEMO) {
    document.title = `SCI-TRACK · ${ED.name}`;
    const tag = document.querySelector('.brand .beta');
    if (tag) tag.textContent = ED.tag || (IS_PILOT ? 'Pilot' : 'Demo');
    const foot = document.querySelector('.foot .wrap');
    if (foot && ED.footer) foot.textContent = ED.footer;
  }
  const h = location.hash.slice(1);
  if (VIEWS.includes(h)) UI.view = h;
  render();
  getDownloads();
  if (!IS_PILOT && !SITE) connectLive();
}
boot();
})();
