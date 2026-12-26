# SCI-TRACK

A beta for tracking science results each term across a school division: each section's mean percentage score (MPS) and least mastered competencies, with dashboards at division, school, grade and teacher level.

This is a prototype for planning and small pilots. It is not an official DepEd system.

## What's here

| Path | What it is |
|---|---|
| `src/page.html` | Page shell and styles |
| `src/app.js` | App logic: data layer, role preview, dashboards, forms, records, import/export |
| `src/sample.js` | Fictional sample division (deterministic), shared by the app and the Sheet template |
| `build.py` | Bundles `src/` into `dist/sci-track.html` (single file) and a local test harness |
| `dist/sci-track.html` | The built app |
| `sheet/build_sheet.py` | Builds the AppSheet-ready Google Sheet template from the sample data |
| `sheet/SCI-TRACK_Database_Sample.xlsx` | The built template: README, AppSheet_Setup, Users, Schools, Teachers, Classes, Results, LMC, Lookups |

## Build

```bash
python3 build.py
```

```bash
python3 sheet/build_sheet.py
```

`build_sheet.py` needs Node.js (it runs `src/sample.js`) and `openpyxl`.

## Data model

Results are stored per section, never per learner, so no learner personal data is collected.

- **Schools**: School_ID, School_Name, District, Level
- **Teachers**: Teacher_ID, Teacher_Name, School_ID, Position, Specialization
- **Classes**: Class_ID, School_Year, School_ID, Teacher_ID, Grade, Section, Learners
- **Results**: one row per class per reporting period (quarter, or term from SY 2026–2027): Items, Takers, Mean_Score, MPS, Descriptor
- **LMC**: least mastered competencies for each result: Competency, Percent_Correct

Group MPS is pooled: total correct answers divided by total possible answers across every learner who took the test. Descriptors follow DepEd's seven mastery levels (96–100 Mastered down to 0–4 Absolutely No Mastery).

## Website (GitHub Pages)

`docs/index.html` is the website, published with GitHub Pages from the `docs/` folder of `main`.

- **Demo:** a fictional division with a full year of results, for presenting. Nothing is saved.
- **Baybay Pilot:** the real SDO Baybay City roster, encrypted in the page (AES-GCM, key derived from the pilot code with PBKDF2, 600,000 rounds). It opens with the pilot code, or a link ending in `#pilot=CODE`; the code never reaches the server.
- There is no server. Each device saves its own copy. A school coordinator clicks **Save file to send** and sends the file to the division; the EPS clicks **Add results from schools**. A school's newest file replaces what the division has for that school.

Rebuild after changing the roster or the code:

```
python3 tools/make_pilot_data.py private/SCI-TRACK_Baybay_roster_clean.xlsx private/baybay_pilot.js
python3 build.py
```

The pilot code lives in `private/pilot_code.txt`, which git ignores. To change it, delete that file and rebuild; a new code is made and the old links stop working.

## Shared version (in progress)

One database for the division, with sign-in. Steps 1 to 3 (database, server code, access rules and screens) are written and tested with fictional data and a stand-in for Clerk. It is **not deployed**.

| Path | What it is |
|---|---|
| `db/schema.sql` | Neon (Postgres) tables and the `save_result` function |
| `db/seed.mjs` | Loads the fictional sample division into an empty database |
| `server/` | Sign-in check, validation and the API (`/api/me`, `/api/records`, `/api/results`, and saving or deleting schools, teachers and classes) |
| `src/shared.js`, `web/index.html` | Sign-in and server connection for the screens, and the built page (`python3 build.py`) |
| `functions/api/[[path]].js` | Cloudflare Pages Function that serves the API |

Test against a Postgres database the tests are allowed to wipe:

```
TEST_DATABASE_URL=postgres://... npm test
TEST_DATABASE_URL=postgres://... npm run test:screens   # also needs Playwright
```

To deploy:

1. In the Neon SQL Editor, run `db/schema.sql`, then `db/seed-fictional.sql` (or `DATABASE_URL=... npm run seed`).
2. In Clerk, add the session token claim `{"email": "{{user.primary_email_address}}"}`.
3. In Cloudflare Pages, set the build output folder to `web`, and set `DATABASE_URL` (secret), `CLERK_PUBLISHABLE_KEY`, `CLERK_ISSUER` and `APP_ORIGIN` (the site's address, no trailing slash).
4. Add each invited person to the `users` table. To remove access, set `active` to false.

## Division pilot builds

A pilot edition embeds a real roster and uses DepEd's three-term calendar (DO 009, s. 2026). It opens straight from a computer's files and saves results in that browser, with backup and restore in Setup.

```
python3 tools/make_pilot_data.py private/SCI-TRACK_Baybay_roster_clean.xlsx private/baybay_pilot.js
python3 build.py   # also writes private/SCI-TRACK_Baybay_Pilot.html
```

Rosters hold real personal data, so they and the built pilot stay in `private/`, which git ignores. Never commit them.

## Production path

The beta stores live data with the published page. The intended production stack is Google AppSheet (data entry) on Google Sheets (database) with Looker Studio (division dashboards), owned by a division Google account. The template's README and AppSheet_Setup tabs list every column type, formula, validation rule, security filter and update rule.

## Open assumptions

- What is tracked (MPS and least mastered competencies each reporting period) has not been confirmed with the Division Science Supervisor.
- The 75% MPS target is a configurable default, not a confirmed DepEd figure.
- Competency names in the sample are examples, not an official list.
