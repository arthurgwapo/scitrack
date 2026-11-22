"""Bundle src/ into dist/sci-track.html (the published artifact) and dist/test.html (local harness).

If private/baybay_pilot.js exists (made by tools/make_pilot_data.py), also build the Baybay pilot into
private/SCI-TRACK_Baybay_Pilot.html. It holds real names, so it stays in private/, which git ignores.
"""
from pathlib import Path

ROOT = Path(__file__).parent
page = (ROOT / "src/page.html").read_text()
app = (ROOT / "src/app.js").read_text()
js = (ROOT / "src/sample.js").read_text() + "\n" + app
assert "</script" not in js.lower(), "script text must not contain a closing script tag"
out = page.replace("/*__SCRIPTS__*/", js)
(ROOT / "dist/sci-track.html").write_text(out)

# Local harness: the same skeleton the Artifact tool wraps around the page at publish time.
reset = (":root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}"
         "body{margin:0;font:14px system-ui,-apple-system,sans-serif}img{max-width:100%}[hidden]{display:none!important}")


def standalone(body, title):
    """A complete page that opens straight from a computer's files."""
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
            f"<title>{title}</title><style>{reset}</style></head><body>{body}</body></html>")


(ROOT / "dist/test.html").write_text(standalone(out, "SCI-TRACK"))
print("built", len(out), "bytes")

pilot_data = ROOT / "private/baybay_pilot.js"
if pilot_data.exists():
    pjs = pilot_data.read_text(encoding="utf-8") + "\n" + app
    assert "</script" not in pjs.lower()
    pout = page.replace("<title>SCI-TRACK</title>", "").replace("/*__SCRIPTS__*/", pjs)
    (ROOT / "private/SCI-TRACK_Baybay_Pilot.html").write_text(standalone(pout, "SCI-TRACK · Baybay Pilot"), encoding="utf-8")
    print("built Baybay pilot", len(pout), "bytes")
