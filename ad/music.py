"""Original 90 s music bed for the SCI-TRACK ad (120 BPM, Am-F-C-G), plus UI sound effects."""
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt
from pathlib import Path

SR = 44100
BPM = 120
BEAT = 60 / BPM
BAR = BEAT * 4
DUR = 90.0
N = int(SR * (DUR + 1.5))
rng = np.random.default_rng(7)
OUT = Path(__file__).parent / "remotion" / "public"
(OUT / "sfx").mkdir(parents=True, exist_ok=True)

def t_arr(n): return np.arange(n) / SR
def lp(x, f, order=2): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)
def add(buf, x, start):
    i = int(start * SR)
    if i >= len(buf): return
    j = min(len(buf), i + len(x))
    buf[i:j] += x[:j - i]
def saw(f, n, ph=0.0): return 2 * ((t_arr(n) * f + ph) % 1.0) - 1
def note_hz(n): return 440.0 * 2 ** ((n - 69) / 12)

# --- instruments ---
def kick(v=1.0):
    n = int(0.45 * SR); t = t_arr(n)
    f = 45 + 110 * np.exp(-t * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7.5)
    click = hp(rng.standard_normal(n), 3000) * np.exp(-t * 300) * 0.25
    return (body + click) * v
def clap(v=1.0):
    n = int(0.3 * SR); t = t_arr(n)
    noise = bp(rng.standard_normal(n), 900, 5000)
    env = np.exp(-t * 22) + 0.6 * np.exp(-np.maximum(t - 0.012, 0) * 30) * (t > 0.012) + 0.4 * np.exp(-np.maximum(t - 0.024, 0) * 28) * (t > 0.024)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 35) * 0.35
    return (noise * env * 0.55 + tone) * v
def hat(v=1.0, open_=False):
    n = int((0.22 if open_ else 0.05) * SR); t = t_arr(n)
    x = hp(rng.standard_normal(n), 7000, 3)
    return x * np.exp(-t * (14 if open_ else 70)) * 0.24 * v
def bass(f, length, v=1.0):
    n = int(length * SR); t = t_arr(n)
    x = 0.6 * saw(f, n) + 0.5 * np.sin(2 * np.pi * f * t)
    x = lp(x, 420)
    env = np.minimum(1, t / 0.005) * np.exp(-t * 2.2)
    return np.tanh(1.6 * x * env) * v
def supersaw(freqs, length, bright=1.0, v=1.0):
    n = int(length * SR); t = t_arr(n)
    x = np.zeros(n)
    for f in freqs:
        for d in (-0.012, -0.006, -0.002, 0.0, 0.003, 0.007, 0.011):
            x += saw(f * (1 + d), n, rng.random())
    x /= (7 * len(freqs))
    x = lp(x, 900 + 4200 * bright)
    env = np.minimum(1, t / 0.04) * np.minimum(1, (length - t) / 0.08).clip(0, 1)
    return x * env * v
def pluck(f, v=1.0):
    n = int(0.35 * SR); t = t_arr(n)
    x = np.sign(np.sin(2 * np.pi * f * t)) * 0.5 + np.sin(2 * np.pi * 2 * f * t) * 0.3
    x = lp(x, 2600)
    return x * np.exp(-t * 11) * v
def riser(length, v=1.0):
    n = int(length * SR); t = t_arr(n)
    noise = rng.standard_normal(n)
    out = np.zeros(n)
    seg = int(0.05 * SR)
    for i in range(0, n, seg):
        p = i / n
        lo = 300 + 6000 * p ** 2
        chunk = noise[i:i + seg]
        out[i:i + len(chunk)] = bp(chunk, lo, min(lo * 2.5, 18000))
    sweep = np.sin(2 * np.pi * np.cumsum(200 + 1400 * (t / length) ** 2) / SR) * 0.15
    env = (t / length) ** 2
    return (out * 0.5 + sweep) * env * v
def impact(v=1.0):
    n = int(2.4 * SR); t = t_arr(n)
    boom = np.sin(2 * np.pi * (38 + 40 * np.exp(-t * 6)) * t) * np.exp(-t * 2.2)
    crash = hp(rng.standard_normal(n), 2500) * np.exp(-t * 2.5) * 0.35
    return (boom * 0.9 + crash) * v
def reverse_swell(length, v=1.0):
    n = int(length * SR); t = t_arr(n)
    x = hp(rng.standard_normal(n), 1500) * (t / length) ** 3
    return x * 0.5 * v

# --- arrangement ---
L = np.zeros(N); R = np.zeros(N)
drums = np.zeros(N); bassb = np.zeros(N); pad = np.zeros(N); arp = np.zeros(N); fx = np.zeros(N)
CHORDS = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]   # Am F C G
ROOTS = [33, 29, 36, 31]                                             # A1 F1 C2 G1
kick_times = []

def bar_t(b): return b * BAR
for b in range(45):
    t0 = bar_t(b)
    ch = CHORDS[b % 4]; root = ROOTS[b % 4]
    sec = ('intro' if b < 3 else 'build' if b < 7 else 'phone' if 30 <= b < 34 else 'outro' if b >= 39 else 'main')
    bright = {'intro': 0.15, 'build': 0.15 + 0.6 * (b - 3) / 4, 'main': 1.0, 'phone': 0.6, 'outro': 0.8}[sec]
    # pad
    padv = {'intro': 0.5, 'build': 0.6, 'main': 0.55, 'phone': 0.5, 'outro': 0.6}[sec]
    if b < 43:
        add(pad, supersaw([note_hz(n) for n in ch] + [note_hz(ch[0] + 12)], BAR + 0.05, bright, padv), t0)
    # drums
    for beat in range(4):
        tb = t0 + beat * BEAT
        if sec == 'intro':
            if beat == 0: add(drums, kick(0.55), tb); kick_times.append(tb)
            add(drums, hat(0.5), tb + BEAT / 2)
        elif sec == 'build':
            if b >= 4: add(drums, kick(0.8), tb); kick_times.append(tb)
            add(drums, hat(0.6), tb + BEAT / 2)
            if b == 6:
                k = 4 if beat < 2 else 8
                for s in range(k): add(drums, clap(0.25 + 0.15 * beat), tb + s * BEAT / k)
        elif sec in ('main', 'outro'):
            if sec == 'outro' and b >= 41: continue
            add(drums, kick(1.0), tb); kick_times.append(tb)
            if beat in (1, 3): add(drums, clap(0.8), tb)
            for s in range(4):
                add(drums, hat(0.35 if s % 2 == 0 else 0.6, open_=(s == 2)), tb + s * BEAT / 4)
        elif sec == 'phone':
            if b >= 32: add(drums, kick(0.8), tb); kick_times.append(tb)
            if beat in (1, 3): add(drums, clap(0.5), tb)
            add(drums, hat(0.45), tb + BEAT / 2)
    # bass: offbeat 8ths in main, sustained in build
    if sec in ('main', 'outro') and not (sec == 'outro' and b >= 41):
        for e in range(8):
            if e % 2 == 1: add(bassb, bass(note_hz(root + 12), BEAT / 2 * 0.95, 0.75), t0 + e * BEAT / 2)
            elif e == 0: add(bassb, bass(note_hz(root), BEAT / 2 * 0.9, 0.85), t0)
    elif sec == 'build' and b >= 5:
        add(bassb, bass(note_hz(root), BAR, 0.6), t0)
    elif sec == 'phone':
        for e in (0, 3, 6): add(bassb, bass(note_hz(root + 12), BEAT * 0.7, 0.55), t0 + e * BEAT / 2)
    # arp in second half of main and phone section
    if (sec == 'main' and b >= 15) or sec == 'phone':
        seq = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[1] + 12, ch[0] + 24, ch[2] + 12, ch[1] + 12, ch[2] + 12]
        for s in range(16):
            add(arp, pluck(note_hz(seq[s % 8]), 0.28 if sec == 'main' else 0.35), t0 + s * BEAT / 4)

# fx: riser into the drop (14 s), into roles (68 s) and into CTA (78 s); impacts
add(fx, riser(4.0, 0.8), 10.0)
add(fx, reverse_swell(1.2, 0.8), 12.8)
add(fx, impact(1.0), 14.0)
add(fx, riser(2.0, 0.5), 66.0)
add(fx, impact(0.6), 68.0)
add(fx, riser(4.0, 0.8), 74.0)
add(fx, impact(1.0), 78.0)
add(fx, impact(0.5), 86.0)

# sidechain on pad and bass
side = np.ones(N)
for kt in kick_times:
    i = int(kt * SR); n = int(0.3 * SR); t = t_arr(n)
    j = min(N, i + n)
    side[i:j] = np.minimum(side[i:j], 1 - 0.55 * np.exp(-t[:j - i] / 0.09))
pad *= side; bassb *= (0.5 + 0.5 * side)

# stereo: pad and arp wide, drums/bass centered
d = int(0.012 * SR)
padR = np.concatenate([np.zeros(d), pad[:-d]])
arpL = np.concatenate([np.zeros(int(0.18 * SR)), arp[:-int(0.18 * SR)]]) * 0.5 + arp
arpR = arp + np.concatenate([np.zeros(int(0.27 * SR)), arp[:-int(0.27 * SR)]]) * 0.5
L = drums * 0.9 + bassb * 0.8 + pad * 0.5 + arpL * 0.45 + fx * 0.7
R = drums * 0.9 + bassb * 0.8 + padR * 0.5 + arpR * 0.45 + fx * 0.7

# outro fade (88-91 s)
t = t_arr(N)
fade = np.clip((91.0 - t) / 3.0, 0, 1)
L *= fade; R *= fade
mix = np.stack([L, R], axis=1)
mix = np.tanh(mix / (np.max(np.abs(mix)) + 1e-9) * 1.4) * 0.89
mix = mix[: int(SR * DUR)]
wavfile.write(OUT / "music.wav", SR, (mix * 32767).astype(np.int16))

# --- sound effects ---
def save(name, x):
    x = x / (np.max(np.abs(x)) + 1e-9) * 0.9
    wavfile.write(OUT / "sfx" / name, SR, (x * 32767).astype(np.int16))
n = int(0.06 * SR); tt = t_arr(n)
save("click.wav", (np.sin(2 * np.pi * 2400 * tt) * 0.6 + hp(rng.standard_normal(n), 4000) * 0.4) * np.exp(-tt * 90))
n = int(0.55 * SR); tt = t_arr(n)
wh = np.zeros(n); seg = int(0.02 * SR); noise = rng.standard_normal(n)
for i in range(0, n, seg):
    p = i / n; c = 400 + 5000 * np.sin(np.pi * p)
    wh[i:i + seg] = bp(noise[i:i + seg], c, min(c * 2, 18000))
save("whoosh.wav", wh * np.sin(np.pi * tt / 0.55) ** 2)
n = int(0.25 * SR); tt = t_arr(n)
save("pop.wav", np.sin(2 * np.pi * (500 + 900 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 18))
print("music.wav and sfx written")
