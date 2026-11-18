"""Bundle src/ into dist/sci-track.html (the published artifact) and dist/test.html (local harness)."""
from pathlib import Path

ROOT = Path(__file__).parent
page = (ROOT / "src/page.html").read_text()
js = (ROOT / "src/sample.js").read_text() + "\n" + (ROOT / "src/app.js").read_text()
assert "</script" not in js.lower(), "script text must not contain a closing script tag"
out = page.replace("/*__SCRIPTS__*/", js)
(ROOT / "dist/sci-track.html").write_text(out)

# Local harness: the same skeleton the Artifact tool wraps around the page at publish time.
reset = (":root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}"
         "body{margin:0;font:14px system-ui,-apple-system,sans-serif}img{max-width:100%}[hidden]{display:none!important}")
harness = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
           f"<style>{reset}</style></head><body>{out}</body></html>")
(ROOT / "dist/test.html").write_text(harness)
print("built", len(out), "bytes")
