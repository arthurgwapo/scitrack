"""Generate the SCI-TRACK ad voice-over with ElevenLabs, one file per line, with word timings."""
import base64
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

OUT = Path(__file__).parent / "vo"
OUT.mkdir(exist_ok=True)
VOICE = "TX3LPaxmHKxFdv7VOQHJ"  # Liam: energetic, social media creator
MODEL = "eleven_multilingual_v2"

LINES = [
    ("hook", "Every quarter, every school sends in its science results."),
    ("pain", "Spreadsheets. Emails. Follow-ups. And by the time it all comes together, the quarter is over."),
    ("meet", "Meet Sci-Track."),
    ("dash", "One dashboard for your whole division. Pooled MPS, DepEd mastery levels, and what needs attention, right at the top."),
    ("drill", "Click any school. Then any teacher. Every number, all the way down to the section."),
    ("lmc", "See the competencies learners struggle with most, ranked across the division and ready for your next L-A-C session."),
    ("track", "Know exactly who hasn't submitted. No more chasing."),
    ("submit", "Submitting takes seconds. Enter the scores, and the MPS and mastery level update as you type."),
    ("next", "Hit save, and the next class is already waiting."),
    ("phone", "On a phone? Three quick steps."),
    ("roles", "Supervisors, school heads, coordinators and teachers. Everyone sees exactly what they need."),
    ("cta", "Sci-Track. Know where science learning stands, every quarter."),
]

only = set(sys.argv[1:])
meta = {}
for i, (key, text) in enumerate(LINES):
    mp3 = OUT / f"{i:02d}_{key}.mp3"
    js = OUT / f"{i:02d}_{key}.json"
    if (only and key not in only) or (not only and mp3.exists()):
        if js.exists():
            meta[key] = json.loads(js.read_text())
        continue
    body = {
        "text": text,
        "model_id": MODEL,
        "voice_settings": {"stability": 0.38, "similarity_boost": 0.8, "style": 0.45, "use_speaker_boost": True, "speed": 1.05},
        "previous_text": LINES[i - 1][1] if i else None,
        "next_text": LINES[i + 1][1] if i + 1 < len(LINES) else None,
    }
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_128",
        data=json.dumps(body).encode(), method="POST",
        headers={"Content-Type": "application/json", "xi-api-key": "proxy-injected"},
    )
    with urllib.request.urlopen(req, timeout=120) as r:
        d = json.loads(r.read())
    mp3.write_bytes(base64.b64decode(d["audio_base64"]))
    al = d.get("alignment") or d.get("normalized_alignment") or {}
    # words from character alignment
    words, cur, start = [], "", None
    for ch, s, e in zip(al.get("characters", []), al.get("character_start_times_seconds", []), al.get("character_end_times_seconds", [])):
        if ch.strip() == "":
            if cur:
                words.append({"w": cur, "s": start, "e": prev_e})
                cur, start = "", None
            continue
        if start is None:
            start = s
        cur += ch
        prev_e = e
    if cur:
        words.append({"w": cur, "s": start, "e": prev_e})
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp3)],
                               capture_output=True, text=True).stdout.strip())
    m = {"key": key, "text": text, "file": mp3.name, "duration": dur, "words": words}
    js.write_text(json.dumps(m, indent=1))
    meta[key] = m
    print(f"{key:7s} {dur:5.2f}s  {text}")

(OUT / "lines.json").write_text(json.dumps([meta[k] for k, _ in LINES if k in meta], indent=1))
print("total speech:", round(sum(m["duration"] for m in meta.values()), 2), "s")
