/* SCI-TRACK sample division: fictional schools, teachers and scores.
   Deterministic, so the app and the Google Sheet template show the same records. */

var SCI_COMPETENCIES = {
  7: {
    1: ['Scientific investigation skills', 'Distinguishing mixtures from substances', 'Describing solutions and their components', 'Expressing concentration of solutions', 'Classifying elements and compounds', 'Properties of acids and bases'],
    2: ['Parts and functions of the compound microscope', 'Plant and animal cell structures', 'Levels of biological organization', 'Asexual and sexual reproduction', 'Interactions in an ecosystem'],
    3: ['Describing motion: distance, displacement and speed', 'Interpreting motion graphs', 'Characteristics of waves', 'Properties of sound', 'Properties of light and color', 'Heat transfer', 'Electric charges and charging'],
    4: ['Locating the Philippines on a coordinate system', 'Conserving natural resources', 'Layers of the atmosphere', 'Land and sea breezes and monsoons', 'Seasons and the tilt of the Earth', 'Solar and lunar eclipses']
  },
  8: {
    1: ["Newton's laws of motion", 'Work, power and energy calculations', 'Potential and kinetic energy', 'Sound propagation in different media', 'Refraction and dispersion of light', 'Heat and temperature', 'Current, voltage and resistance'],
    2: ['Faults and how earthquakes are generated', 'Earthquake intensity and magnitude', 'Formation and movement of tropical cyclones', 'Comets, asteroids and meteors'],
    3: ['Particle nature of matter', 'Phase changes and the particle model', 'Protons, neutrons and electrons', 'Organization of the periodic table', 'Ions and atomic mass'],
    4: ['Digestive system processes', 'Mitosis and meiosis', 'Mendelian genetics: monohybrid crosses', 'Biodiversity and classification', 'Energy flow in food chains', 'Cycling of materials in ecosystems']
  },
  9: {
    1: ['Respiratory and circulatory systems', 'Non-Mendelian inheritance', 'Causes of species extinction', 'Photosynthesis', 'Cellular respiration'],
    2: ['Quantum mechanical model of the atom', 'Ionic and covalent bonding', 'Properties of carbon compounds', 'The mole concept', 'Percentage composition'],
    3: ['Types of volcanoes and eruptions', 'Factors that affect climate', 'Constellations and their apparent motion'],
    4: ['Uniformly accelerated motion', 'Projectile motion', 'Impulse and momentum', 'Conservation of mechanical energy', 'Heat, work and efficiency', 'Generation and transmission of electricity']
  },
  10: {
    1: ['Plate boundaries and their features', 'Evidence of plate movement', 'Internal structure of the Earth'],
    2: ['Regions of the electromagnetic spectrum', 'Images formed by mirrors', 'Images formed by lenses', 'Motors and generators'],
    3: ['Nervous system coordination', 'Endocrine system and hormones', 'Feedback mechanisms in reproduction', 'DNA replication and protein synthesis', 'Mutations', 'Evidence of evolution'],
    4: ['Gas laws', 'Structure and function of biomolecules', 'Balancing chemical equations', 'Factors that affect reaction rates']
  }
};

/* Competencies that come out low across many sections in the sample, so the
   division-wide "least mastered" list shows a pattern worth acting on. */
var SCI_HARD = {
  '7-1': 'Expressing concentration of solutions',
  '7-2': 'Levels of biological organization',
  '7-3': 'Interpreting motion graphs',
  '7-4': 'Seasons and the tilt of the Earth',
  '8-1': 'Work, power and energy calculations',
  '8-2': 'Earthquake intensity and magnitude',
  '8-3': 'Ions and atomic mass',
  '8-4': 'Mendelian genetics: monohybrid crosses',
  '9-1': 'Non-Mendelian inheritance',
  '9-2': 'The mole concept',
  '9-3': 'Factors that affect climate',
  '9-4': 'Projectile motion',
  '10-1': 'Evidence of plate movement',
  '10-2': 'Images formed by lenses',
  '10-3': 'DNA replication and protein synthesis',
  '10-4': 'Gas laws'
};

function generateSample(opts) {
  var terms = !!(opts && opts.terms);
  var seed = 20261118;
  function rnd() {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
  function between(a, b) { return a + rnd() * (b - a); }
  function ri(a, b) { return Math.floor(between(a, b + 1)); }
  function gauss() { var s = 0; for (var i = 0; i < 4; i++) s += rnd(); return (s - 2) / 0.577; }
  function pad(n) { return String(n).padStart(2, '0'); }

  var FIRST = ['Ana', 'Mark', 'Joy', 'Paolo', 'Kristine', 'Rommel', 'Liza', 'Jerome', 'Mae', 'Carlo', 'Grace', 'Arnel', 'Rhea', 'Dennis', 'Lovely', 'Jayson', 'Cherry', 'Noel', 'Irene', 'Ramil', 'Sheila', 'Edwin', 'Marites', 'Jun', 'Hazel', 'Ronald', 'Katrina', 'Bryan', 'Diane', 'Allan', 'Eden', 'Vince', 'Nora', 'Gilbert', 'Faith', 'Lito', 'Rosalie', 'Marvin', 'Aileen', 'Ferdie'];
  var LAST = ['Reyes', 'Santos', 'Dela Cruz', 'Garcia', 'Mendoza', 'Bautista', 'Villanueva', 'Ramos', 'Aquino', 'Castillo', 'Rivera', 'Navarro', 'Torres', 'Flores', 'Gonzales', 'Lopez', 'Morales', 'Domingo', 'Pascual', 'Salazar', 'Manalo', 'Soriano', 'Cruz', 'Valdez', 'Panganiban', 'Lim', 'Tan', 'Ocampo', 'Dizon', 'Bernardo'];
  var SECTIONS = {
    7: ['Hydrogen', 'Helium', 'Lithium', 'Beryllium', 'Boron', 'Carbon', 'Nitrogen', 'Oxygen', 'Fluorine', 'Neon'],
    8: ['Newton', 'Curie', 'Darwin', 'Mendel', 'Pasteur', 'Faraday', 'Galileo', 'Kepler', 'Franklin', 'Bohr'],
    9: ['Quartz', 'Feldspar', 'Mica', 'Calcite', 'Garnet', 'Jade', 'Topaz', 'Pyrite', 'Gypsum', 'Talc'],
    10: ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Neptune', 'Polaris', 'Sirius', 'Vega', 'Rigel']
  };

  var schools = [
    { id: 'S01', name: 'Hillcrest National High School', district: 'North District', level: 'Secondary' },
    { id: 'S02', name: 'Riverside Integrated School', district: 'North District', level: 'Integrated' },
    { id: 'S03', name: 'Lakeside National High School', district: 'Central District', level: 'Secondary' },
    { id: 'S04', name: 'Seaview National High School', district: 'Central District', level: 'Secondary' },
    { id: 'S05', name: 'Eastbay Integrated School', district: 'South District', level: 'Integrated' },
    { id: 'S06', name: 'Pinegrove National High School', district: 'South District', level: 'Secondary' }
  ];
  var schoolBase = { S01: 76.5, S02: 66, S03: 73.5, S04: 61, S05: 69, S06: 64 };
  var gradeEff = { 7: 4, 8: 0.5, 9: -2.5, 10: -4.5 };

  var teachers = [], used = {}, teff = {}, tgrades = {}, count = 0;
  schools.forEach(function (s) {
    var n = ri(5, 7);
    for (var i = 0; i < n; i++) {
      var name;
      do { name = pick(FIRST) + ' ' + pick(LAST); } while (used[name]);
      used[name] = true;
      count++;
      var id = 'T' + String(count).padStart(3, '0');
      var spec = rnd() < 0.18 ? 'Non-science major' : pick(['Biology', 'Biology', 'Chemistry', 'Physics', 'General Science', 'General Science', 'Earth Science']);
      var pos = pick(['Teacher I', 'Teacher I', 'Teacher II', 'Teacher III', 'Teacher III', 'Master Teacher I', 'Master Teacher II']);
      teachers.push({ id: id, name: name, school_id: s.id, position: pos, specialization: spec });
      teff[id] = gauss() * 3.2 + (spec === 'Non-science major' ? -3 : 0);
      var g = [7, 8, 9, 10][i % 4];
      tgrades[id] = rnd() < 0.3 ? [g, [7, 8, 9, 10][(i + 1) % 4]] : [g];
    }
  });

  var SYS = ['2025-2026', '2026-2027'];
  var classes = [];
  SYS.forEach(function (sy) {
    var tag = sy.slice(2, 4) + sy.slice(7, 9);
    schools.forEach(function (s) {
      var cursor = { 7: 0, 8: 0, 9: 0, 10: 0 };
      teachers.filter(function (t) { return t.school_id === s.id; }).forEach(function (t) {
        var nSec = ri(3, 4), gs = tgrades[t.id];
        for (var k = 0; k < nSec; k++) {
          var g = gs[k % gs.length];
          var section = SECTIONS[g][cursor[g] % SECTIONS[g].length];
          cursor[g]++;
          classes.push({
            id: 'C-' + tag + '-' + s.id + '-' + g + pad(cursor[g]),
            sy: sy, school_id: s.id, teacher_id: t.id, grade: g, section: section, learners: ri(36, 48)
          });
        }
      });
    });
  });

  function dateFor(sy, q) {
    var y = parseInt(sy.slice(0, 4), 10);
    var m = terms
      ? { 1: [y, 9, 16, 30], 2: [y, 12, 3, 9], 3: [y + 1, 3, 24, 31] }[q]
      : { 1: [y, 8, 10, 28], 2: [y, 11, 3, 17], 3: [y + 1, 2, 2, 20], 4: [y + 1, 4, 6, 24] }[q];
    return m[0] + '-' + pad(m[1]) + '-' + pad(ri(m[2], m[3])) + 'T0' + ri(1, 8) + ':' + pad(ri(0, 59)) + ':00.000Z';
  }

  var periods = terms
    ? [['2025-2026', 1], ['2025-2026', 2], ['2025-2026', 3], ['2026-2027', 1], ['2026-2027', 2]]
    : [['2025-2026', 1], ['2025-2026', 2], ['2025-2026', 3], ['2025-2026', 4], ['2026-2027', 1], ['2026-2027', 2]];
  /* Competency lists are written per quarter; with terms, term 2 draws from quarters 2 and 3. */
  var TERM_Q = { 1: [1], 2: [2, 3], 3: [4] };
  var lateSchools = { S04: 0.45, S06: 0.35 };
  var results = [];
  periods.forEach(function (p, ti) {
    var sy = p[0], q = p[1], latest = ti === periods.length - 1;
    classes.filter(function (c) { return c.sy === sy; }).forEach(function (c) {
      if (latest) {
        var miss = lateSchools[c.school_id] != null ? lateSchools[c.school_id] : 0.06;
        if (rnd() < miss) return;
      }
      var m = schoolBase[c.school_id] + gradeEff[c.grade] + teff[c.teacher_id] + ti * 0.9 + gauss() * 3;
      m = Math.max(22, Math.min(94, m));
      var items = pick([40, 40, 50, 50, 60]);
      var takers = c.learners - ri(0, 4);
      var mean = Math.round(m / 100 * items * 100) / 100;
      var realM = mean / items * 100;
      var qs = terms ? TERM_Q[q] : [q];
      var comps = [];
      qs.forEach(function (qq) { comps = comps.concat((SCI_COMPETENCIES[c.grade] || {})[qq] || []); });
      var hard = SCI_HARD[c.grade + '-' + qs[0]];
      var chosen = [];
      if (hard && rnd() < 0.62) chosen.push(hard);
      var others = comps.filter(function (x) { return x !== hard; });
      var guard = 0;
      while (chosen.length < Math.min(3, comps.length) && others.length && guard++ < 50) {
        var cand = pick(others);
        if (chosen.indexOf(cand) < 0) chosen.push(cand);
        else if (chosen.length >= others.length) break;
      }
      var lmc = chosen.map(function (comp) {
        var drop = comp === hard ? between(22, 34) : between(10, 24);
        return { competency: comp, pct: Math.max(8, Math.round(realM - drop)) };
      }).sort(function (a, b) { return a.pct - b.pct; });
      results.push({
        id: 'R_' + c.id + '_' + sy + '_' + (terms ? 'T' : 'Q') + q,
        class_id: c.id, sy: sy, quarter: q, items: items, takers: takers, mean: mean, lmc: lmc,
        encoded_by: rnd() < 0.5 ? 'Teacher' : 'Science Coordinator',
        encoded_at: dateFor(sy, q)
      });
    });
  });

  return {
    schools: schools,
    teachers: teachers,
    classes: classes,
    results: results,
    settings: { target: 75, sy: '2026-2027', q: 2 }
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { generateSample: generateSample, SCI_COMPETENCIES: SCI_COMPETENCIES, SCI_HARD: SCI_HARD };
}
