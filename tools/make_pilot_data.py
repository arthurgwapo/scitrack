"""Turn a cleaned division roster workbook into the data file for a SCI-TRACK pilot build.

Usage: python3 tools/make_pilot_data.py private/SCI-TRACK_Baybay_roster_clean.xlsx private/baybay_pilot.js

The workbook holds real personal data, so its input and output both live in private/, which git ignores.
This script holds no personal data and can be committed.
"""
import json
import sys

import openpyxl

SRC, OUT = sys.argv[1], sys.argv[2]
SY = '2026-2027'
PLACEHOLDER = 'All sections'

SPECS = ['Biology', 'Biology-Chemistry', 'Chemistry', 'Physical Science', 'Physics', 'Earth Science', 'General Science', 'Other or not stated']
SPEC_MAP = {s: s for s in SPECS}
SPEC_MAP.update({'Science (field not stated)': 'Other or not stated', 'Other science-related': 'Other or not stated', 'Not stated': 'Other or not stated'})

wb = openpyxl.load_workbook(SRC, data_only=True)


def rows(sheet):
    ws = wb[sheet]
    head = [c.value for c in ws[1]]
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[0] is not None:
            yield dict(zip(head, r))


schools = [{'id': r['School_ID'], 'name': r['School_Name'], 'district': r['District'], 'level': r['Level']} for r in rows('Schools')]
teachers = []
for r in rows('Teachers'):
    pos = r['Position'] if r['Position'] and r['Position'] != 'Not stated' else ''
    teachers.append({'id': r['Teacher_ID'], 'name': r['Teacher_Name'], 'school_id': r['School_ID'], 'position': pos,
                     'specialization': SPEC_MAP.get(r['Specialization'], 'Other or not stated')})

classes = []
for r in rows('Profile'):
    grades = [g for g, col in ((7, 'Science G7'), (8, 'Science G8'), (9, 'Science G9'), (10, 'Science G10')) if r[col] == 'Y']
    elem = [int(x) for x in str(r['Elementary science grades'] or '').replace(' ', '').split(',') if x]
    for g in sorted(set(elem + grades)):
        classes.append({'id': f"C-{r['Teacher_ID']}-G{g}", 'sy': SY, 'school_id': r['School_ID'], 'teacher_id': r['Teacher_ID'],
                        'grade': g, 'section': PLACEHOLDER})

n_scope = len({c['teacher_id'] for c in classes})
edition = {
    'id': 'baybay-pilot', 'name': 'Baybay Pilot', 'tag': 'Pilot', 'division': 'SDO Baybay City',
    'storageKey': 'scitrack.baybay.v1', 'prefKey': 'scitrack.ui.baybay.v1', 'filePrefix': 'SCI-TRACK_Baybay_',
    'learnedCompetencies': True, 'placeholderSection': PLACEHOLDER,
    'period': {'name': 'Term', 'lower': 'term', 'plural': 'terms', 'short': 'T', 'count': 3},
    'specializations': SPECS, 'specClass': {s: ('c0' if s == 'Other or not stated' else f'c{i + 1}') for i, s in enumerate(SPECS)},
    'footer': 'SCI-TRACK Baybay Pilot · a prototype for SDO Baybay City · not an official DepEd system',
    'about': [
        f'Built for SDO Baybay City from the division\'s JHS science teacher roster: {len(teachers)} teachers in {len(schools)} schools. Correct names, positions and schools in Records.',
        f'Each of the {n_scope} teachers who handle Grade 3–10 Science starts with one class per grade, named "{PLACEHOLDER}". Rename or split them in Records when schools send their section lists. The other {len(teachers) - n_scope} teachers handle senior high or other subjects only, so they have no classes.',
        'Reporting periods are terms. DepEd\'s calendar for SY 2026–2027 has three (DO 009, s. 2026).',
        'Results are saved on each device. Each school saves a results file and sends it to the division, which adds the files in Submissions. Download a backup after each session.',
        '"Preview as" shows what each role would see. It is not a login.',
        'Least mastered competencies are typed in. Suggestions come only from what has already been entered for the same grade. Load the division\'s official competency list before collecting real results.',
        'The 75% target is a placeholder. Set the division\'s target in Setup.',
        'MPS is pooled: total correct answers divided by total possible answers, across every learner who took the test. Descriptors follow DepEd\'s seven mastery levels (96–100 Mastered down to 0–4 Absolutely No Mastery).',
        'This is a prototype for the pilot. It is not an official DepEd system.',
    ],
}
data = {'schools': schools, 'teachers': teachers, 'classes': classes, 'results': [], 'settings': {'target': 75, 'sy': SY, 'q': 2}}
js = f'const SCI_EDITION = {json.dumps(edition, ensure_ascii=False)};\nconst SCI_PILOT_DATA = {json.dumps(data, ensure_ascii=False)};\n'
assert '</script' not in js.lower()
open(OUT, 'w', encoding='utf-8').write(js)
# The website build encrypts this copy with the pilot code.
json.dump({'edition': edition, 'data': data}, open(OUT.rsplit('.', 1)[0] + '.json', 'w', encoding='utf-8'), ensure_ascii=False)
print(f'{len(schools)} schools, {len(teachers)} teachers, {len(classes)} classes ({n_scope} teachers with classes) -> {OUT}')
