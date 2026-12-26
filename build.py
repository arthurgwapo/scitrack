"""Bundle src/ into the SCI-TRACK builds.

- dist/sci-track.html  the claude.ai artifact (sample division, optional live data)
- dist/test.html       the same page as a standalone file, for local tests
- docs/index.html      the website for GitHub Pages: the demo, plus the pilot whose roster is
                       encrypted with the pilot code (needs private/baybay_pilot.json)
- private/SCI-TRACK_Baybay_Pilot.html  the pilot as one offline file (real names, never committed)

Real names live only in private/, which git ignores. The website carries them encrypted.
"""
import base64
import hashlib
import json
import os
import secrets
from pathlib import Path

ROOT = Path(__file__).parent
page = (ROOT / "src/page.html").read_text(encoding="utf-8")
app = (ROOT / "src/app.js").read_text(encoding="utf-8")
sample = (ROOT / "src/sample.js").read_text(encoding="utf-8")
reset = (":root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}"
         "body{margin:0;font:14px system-ui,-apple-system,sans-serif}img{max-width:100%}[hidden]{display:none!important}")


def bundle(js):
    assert "</script" not in js.lower(), "script text must not contain a closing script tag"
    return page.replace("<title>SCI-TRACK</title>", "").replace("/*__SCRIPTS__*/", js)


def standalone(body, title, extra_head=""):
    """A complete page that opens straight from a computer's files or a web server."""
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            f'<title>{title}</title>{extra_head}<style>{reset}</style></head><body>{body}</body></html>')


# 1. claude.ai artifact and its local test copy
out = page.replace("/*__SCRIPTS__*/", sample + "\n" + app)
(ROOT / "dist/sci-track.html").write_text(out, encoding="utf-8")
(ROOT / "dist/test.html").write_text(standalone(bundle(sample + "\n" + app), "SCI-TRACK"), encoding="utf-8")
print("built artifact", len(out), "bytes")

# 2. offline pilot file (real names, stays in private/)
pilot_js = ROOT / "private/baybay_pilot.js"
if pilot_js.exists():
    pout = bundle(pilot_js.read_text(encoding="utf-8") + "\n" + app)
    (ROOT / "private/SCI-TRACK_Baybay_Pilot.html").write_text(standalone(pout, "SCI-TRACK · Baybay Pilot"), encoding="utf-8")
    print("built offline pilot", len(pout), "bytes")

# 3. shared version for Cloudflare Pages: sign-in and one database, no data in the page
shared = (ROOT / "src/shared.js").read_text(encoding="utf-8")
(ROOT / "web").mkdir(exist_ok=True)
(ROOT / "web/index.html").write_text(
    standalone(bundle(shared + "\n" + sample + "\n" + app), "SCI-TRACK", '<meta name="robots" content="noindex">'), encoding="utf-8")
print("built shared version web/index.html")

# 4. website for GitHub Pages
ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # no 0, 1, I, L or O, which people misread
ITERATIONS = 600_000
demo = {"id": "demo", "name": "Demo", "tag": "Demo", "prefKey": "scitrack.ui.demo.v1",
        "footer": "SCI-TRACK demo · fictional division and scores · not an official DepEd system",
        "period": {"name": "Term", "lower": "term", "plural": "terms", "short": "T", "count": 3},
        "about": [
            "A fictional division with made-up schools, teachers and scores, for presenting SCI-TRACK.",
            "It uses three terms in both school years to keep the picture simple. DepEd used quarters until SY 2025–2026 and three terms from SY 2026–2027 (DO 009, s. 2026).",
            "Changes are not saved. The pilot saves on each device.",
            "\"Preview as\" shows what each role would see. It is not a login.",
            "MPS is pooled: total correct answers divided by total possible answers, across every learner who took the test. Descriptors follow DepEd's seven mastery levels (96–100 Mastered down to 0–4 Absolutely No Mastery).",
            "Competency names are examples, not an official list.",
            "This is a prototype. It is not an official DepEd system."]}
site = {"demo": demo}
pilot_json = ROOT / "private/baybay_pilot.json"
code_file = ROOT / "private/pilot_code.txt"
docs_index = ROOT / "docs/index.html"
if pilot_json.exists():
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    if not code_file.exists():
        raw = "".join(secrets.choice(ALPHABET) for _ in range(16))
        code_file.write_text("-".join(raw[i:i + 4] for i in range(0, 16, 4)) + "\n")
    code = "".join(ch for ch in code_file.read_text().strip().upper() if ch.isalnum())
    pj = json.loads(pilot_json.read_text(encoding="utf-8"))
    salt, iv = os.urandom(16), os.urandom(12)
    key = hashlib.pbkdf2_hmac("sha256", code.encode(), salt, ITERATIONS, 32)
    cipher = AESGCM(key).encrypt(iv, json.dumps(pj["data"], ensure_ascii=False).encode("utf-8"), None)
    b64 = lambda b: base64.b64encode(b).decode()
    site["pilot"] = {"edition": pj["edition"], "cipher": {"salt": b64(salt), "iv": b64(iv), "iter": ITERATIONS, "data": b64(cipher)}}
elif docs_index.exists():
    site = None
    print("skipped docs/: private/baybay_pilot.json is missing, so the pilot can't be built. The existing site is kept.")
if site is not None:
    site_js = "const SCI_SITE = " + json.dumps(site, ensure_ascii=False) + ";\n"
    head = ('<meta name="description" content="SCI-TRACK: science results for a schools division.">'
            '<meta name="robots" content="noindex">')
    (ROOT / "docs").mkdir(exist_ok=True)
    docs_index.write_text(standalone(bundle(sample + "\n" + site_js + app), "SCI-TRACK", head), encoding="utf-8")
    (ROOT / "docs/.nojekyll").write_text("")
    print("built website docs/index.html", "with the pilot" if "pilot" in site else "(demo only)")
