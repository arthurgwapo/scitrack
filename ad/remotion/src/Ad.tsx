import React from 'react';
import {
  AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig,
  interpolate, spring, Easing, random, delayRender, continueRender,
} from 'remotion';
import timeline from './timeline.json';

const SANS = 'PlexSans, system-ui, sans-serif';
const COND = 'PlexCond, PlexSans, system-ui, sans-serif';
if (typeof document !== 'undefined' && !(window as any).__plexLoaded) {
  (window as any).__plexLoaded = true;
  const handle = delayRender('Loading local IBM Plex fonts');
  const faces = [
    new FontFace('PlexSans', `url(${staticFile('fonts/IBMPlexSans-400.woff2')}) format('woff2')`, { weight: '100 700' }),
    new FontFace('PlexCond', `url(${staticFile('fonts/IBMPlexSansCondensed-600.woff2')}) format('woff2')`, { weight: '600' }),
    new FontFace('PlexCond', `url(${staticFile('fonts/IBMPlexSansCondensed-700.woff2')}) format('woff2')`, { weight: '700' }),
  ];
  Promise.all(faces.map((ff) => ff.load().then((x) => (document as any).fonts.add(x)))).then(() => continueRender(handle)).catch((e) => { console.error(e); continueRender(handle); });
}

const FPS = 30;
const C = {
  bg: '#0a0f1e', bg2: '#101a36', ink: '#131722', blue: '#2a78d6', blueHi: '#5aa2ff', deep: '#1f48c2',
  orange: '#eb6834', yellow: '#ffd166', white: '#ffffff', mute: '#9aa6bf', green: '#3cc07a', red: '#ff6b6b',
};
type Word = { w: string; d: string; s: number; e: number };
type Scene = {
  id: string; start: number; end: number; voAt: number; voFile: string; voDur: number; words: Word[]; text: string;
  clip?: string; clipFrom?: number; rate?: number; clipDur?: number; log?: any[];
};
const T = timeline as unknown as { scenes: Scene[] };
const S = Object.fromEntries(T.scenes.map((s) => [s.id, s])) as Record<string, Scene>;
const f = (sec: number) => Math.round(sec * FPS);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = Easing.bezier(0.22, 1, 0.36, 1);
/** Seconds into the scene at which word i of the scene's voice line starts. */
const wordAt = (sc: Scene, i: number) => sc.voAt - sc.start + (sc.words[Math.min(i, sc.words.length - 1)]?.s ?? 0);

/* ---------------- Background ---------------- */
const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const glowX = 50 + 18 * Math.sin(t * 0.35);
  const glowY = 40 + 12 * Math.cos(t * 0.27);
  const drop = interpolate(frame, [f(14), f(14.6)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at ${glowX}% ${glowY}%, rgba(42,120,214,${0.18 + 0.22 * drop}), transparent 60%), radial-gradient(900px 700px at ${100 - glowX}% ${100 - glowY}%, rgba(235,104,52,${0.06 + 0.06 * drop}), transparent 60%), linear-gradient(160deg, ${C.bg} 0%, ${C.bg2} 100%)` }}>
      <AbsoluteFill style={{
        backgroundImage: 'linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)',
        backgroundSize: '64px 64px', backgroundPosition: `${(t * 6) % 64}px ${(t * 10) % 64}px`,
        maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)', WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 80%)',
      }} />
      <Particles />
    </AbsoluteFill>
  );
};
const Particles: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      {new Array(36).fill(0).map((_, i) => {
        const x = random('px' + i) * 1920, y0 = random('py' + i) * 1080, sp = 8 + random('ps' + i) * 22;
        const y = (y0 - (frame / FPS) * sp + 1080 * 4) % 1080;
        const r = 1.5 + random('pr' + i) * 2.5;
        return <div key={i} style={{ position: 'absolute', left: x, top: y, width: r * 2, height: r * 2, borderRadius: r, background: i % 5 === 0 ? C.orange : C.blueHi, opacity: 0.18 + random('po' + i) * 0.3 }} />;
      })}
    </AbsoluteFill>
  );
};
const Flash: React.FC<{ at: number }> = ({ at }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(at), f(at) + 2, f(at) + 10], [0, 0.85, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ background: '#fff', opacity: o, pointerEvents: 'none' }} />;
};

/* ---------------- Logo ---------------- */
const Flask: React.FC<{ size: number; progress: number }> = ({ size, progress }) => (
  <svg width={size} height={size} viewBox="0 0 26 26">
    <path d="M9.5 3h7M11 3v7.4L5.3 20.3A2.1 2.1 0 0 0 7.1 23.5h11.8a2.1 2.1 0 0 0 1.8-3.2L15 10.4V3" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={60} strokeDashoffset={60 * (1 - progress)} />
    <path d="M8 19.2l3.1-2.7 2.6 1.7 4.4-3.9" fill="none" stroke={C.blueHi} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={16} strokeDashoffset={16 * (1 - clamp01(progress * 1.6 - 0.6))} />
  </svg>
);
const Wordmark: React.FC<{ size: number; local: number }> = ({ size, local }) => {
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: 'flex', fontFamily: COND, fontWeight: 700, fontSize: size, letterSpacing: size * 0.06, color: C.white, lineHeight: 1 }}>
      {'SCI-TRACK'.split('').map((ch, i) => {
        const p = spring({ frame: local - i * 1.5, fps, config: { damping: 14, stiffness: 160 } });
        return <span key={i} style={{ display: 'inline-block', transform: `translateY(${(1 - p) * size * 0.6}px)`, opacity: p, color: ch === '-' ? C.blueHi : C.white }}>{ch}</span>;
      })}
    </div>
  );
};

/* ---------------- Kinetic type ---------------- */
const KWord: React.FC<{ text: string; at: number; size: number; color?: string; weight?: number }> = ({ text, at, size, color, weight }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - f(at), fps, config: { damping: 13, stiffness: 190, mass: 0.7 } });
  return (
    <span style={{ display: 'inline-block', marginRight: size * 0.28, fontFamily: COND, fontWeight: weight || 700, fontSize: size, lineHeight: 1.05, color: color || C.white,
      transform: `translateY(${(1 - p) * 40}px) scale(${1 + (1 - p) * 0.25})`, opacity: clamp01(p * 1.4), filter: `blur(${(1 - clamp01(p)) * 6}px)` }}>{text}</span>
  );
};

const ReportCard: React.FC<{ i: number; local: number; title: string; sub: string; icon: string; x: number; y: number; rot: number; at: number; tone?: string }> = ({ i, local, title, sub, icon, x, y, rot, at, tone }) => {
  const { fps } = useVideoConfig();
  const p = spring({ frame: local - f(at), fps, config: { damping: 12, stiffness: 120 } });
  const drift = Math.sin((local / FPS) * 1.4 + i) * 6;
  return (
    <div style={{ position: 'absolute', left: x, top: y + drift, width: 360, padding: '18px 20px', borderRadius: 16, background: 'rgba(255,255,255,.96)', boxShadow: '0 24px 60px rgba(0,0,0,.35)',
      transform: `translateY(${(1 - p) * 120}px) rotate(${rot * p}deg) scale(${0.8 + 0.2 * p})`, opacity: clamp01(p * 1.5), display: 'flex', gap: 14, alignItems: 'center', fontFamily: SANS }}>
      <div style={{ width: 46, height: 46, borderRadius: 12, background: tone || C.blue, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 18, flex: '0 0 auto' }}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 19, color: C.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
        <div style={{ fontSize: 15, color: '#626b7d', marginTop: 2 }}>{sub}</div>
      </div>
    </div>
  );
};

const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const sc = S.hook;
  const cards = [
    ['Hillcrest NHS', 'Q2 science · 19 sections', 'XLS', 140, 140, -6, 0.3],
    ['Seaview NHS', 'Q2 science · 20 sections', 'XLS', 1420, 170, 5, 0.6],
    ['Riverside IS', 'Q2 science · 17 sections', 'XLS', 200, 760, 4, 0.9],
    ['Lakeside NHS', 'Q2 science · 22 sections', 'XLS', 1380, 780, -5, 1.2],
    ['Pinegrove NHS', 'Q2 science · 19 sections', 'XLS', 820, 860, 2, 1.5],
    ['Eastbay IS', 'Q2 science · 24 sections', 'XLS', 790, 60, -3, 1.8],
  ] as const;
  const words = sc.words.map((w) => w.d);
  return (
    <AbsoluteFill>
      {cards.map((c, i) => <ReportCard key={i} i={i} local={frame} title={c[0]} sub={c[1]} icon={c[2]} x={c[3]} y={c[4]} rot={c[5]} at={c[6]} />)}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 1300, textAlign: 'center' }}>
          {words.map((w, i) => <KWord key={i} text={w} at={wordAt(sc, i)} size={118} color={i >= 6 ? C.blueHi : C.white} />)}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const PainScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = S.pain;
  const tSheets = wordAt(sc, 0), tEmail = wordAt(sc, 1), tFollow = wordAt(sc, 2), tAnd = wordAt(sc, 3), tQuarter = wordAt(sc, 11);
  const collapse = spring({ frame: frame - f(tAnd + 0.2), fps, config: { damping: 18, stiffness: 90 } });
  const piles = [
    ['Q2_Science_MPS_FINAL_v3.xlsx', 'Edited by 4 people', 'XLS', C.green, tSheets],
    ['MPS_Hillcrest (1).xlsx', 'Downloaded twice', 'XLS', C.green, tSheets + 0.25],
    ['Re: Re: Fwd: Q2 results', '23 messages', '@', C.blue, tEmail],
    ['Missing attachment?', 'From: Seaview NHS', '@', C.blue, tEmail + 0.25],
    ['Reminder: 16 classes missing', 'Sent 3 times', '!', C.orange, tFollow],
    ['Deadline was Friday', 'Coordinator group chat', '!', C.orange, tFollow + 0.25],
  ] as const;
  const big = [['Spreadsheets.', tSheets], ['Emails.', tEmail], ['Follow-ups.', tFollow]] as const;
  const activeBig = frame < f(tEmail) ? 0 : frame < f(tFollow) ? 1 : 2;
  const qp = spring({ frame: frame - f(tQuarter - 0.15), fps, config: { damping: 12, stiffness: 140 } });
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - collapse }}>
        {piles.map((c, i) => <ReportCard key={i} i={i} local={frame} title={c[0]} sub={c[1]} icon={c[2]} tone={c[3]} at={c[4]} x={1040 + (i % 2) * 70 + Math.sin(i * 2) * 30} y={170 + i * 112} rot={(i % 2 ? 1 : -1) * (3 + i)} />)}
        <div style={{ position: 'absolute', left: 150, top: 380, width: 820 }}>
          {big.map(([w, at], i) => {
            const p = spring({ frame: frame - f(at), fps, config: { damping: 14, stiffness: 200 } });
            return <div key={i} style={{ fontFamily: COND, fontWeight: 700, fontSize: 104, lineHeight: 1.08, color: i === activeBig ? C.white : 'rgba(255,255,255,.28)', transform: `translateX(${(1 - p) * -80}px)`, opacity: clamp01(p * 1.5) }}>{w}</div>;
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: collapse }}>
        <div style={{ textAlign: 'center', width: 1500 }}>
          {sc.words.slice(3).map((w, i) => <KWord key={i} text={w.d} at={wordAt(sc, i + 3)} size={88} color={i >= 8 ? C.orange : C.white} />)}
        </div>
        <div style={{ marginTop: 40, display: 'flex', gap: 22, alignItems: 'center', fontFamily: COND, fontWeight: 700, fontSize: 64, color: C.white, opacity: qp, transform: `scale(${0.7 + 0.3 * qp})` }}>
          <span style={{ padding: '10px 26px', borderRadius: 16, background: 'rgba(255,255,255,.1)', textDecoration: 'line-through', textDecorationColor: C.orange, textDecorationThickness: 6 }}>Q2</span>
          <span style={{ color: C.mute }}>→</span>
          <span style={{ padding: '10px 26px', borderRadius: 16, background: C.orange }}>Q3</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const MeetScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 11, stiffness: 120 } });
  const draw = interpolate(frame, [0, 22], [0, 1], { extrapolateRight: 'clamp', easing: ease });
  const tag = spring({ frame: frame - 26, fps, config: { damping: 16 } });
  const out = interpolate(frame, [f(3.6), f(4)], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: out }}>
      <div style={{ position: 'absolute', width: 900, height: 900, borderRadius: 450, background: 'radial-gradient(circle, rgba(42,120,214,.45), transparent 65%)', transform: `scale(${0.6 + pop * 0.6})` }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 34, transform: `scale(${0.85 + 0.15 * pop})` }}>
        <Flask size={150} progress={draw} />
        <Wordmark size={170} local={frame - 4} />
      </div>
      <div style={{ marginTop: 34, fontFamily: SANS, fontSize: 38, color: '#cfd8ea', opacity: tag, transform: `translateY(${(1 - tag) * 20}px)` }}>
        Quarterly science results, from every class to the whole division.
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Screen scenes ---------------- */
type Cam = { z: number; x: number; y: number };
function camAt(log: any[], tau: number): Cam {
  const cams = log.filter((e) => e.type === 'cam');
  let prev: Cam = { z: 1, x: 640, y: 360 }, cur = prev, tStart = 0;
  for (const e of cams) {
    if (e.t > tau) break;
    prev = cur; cur = { z: e.zoom, x: e.x, y: e.y }; tStart = e.t;
  }
  const p = ease(clamp01((tau - tStart) / 0.7));
  return { z: prev.z + (cur.z - prev.z) * p, x: prev.x + (cur.x - prev.x) * p, y: prev.y + (cur.y - prev.y) * p };
}
const CARD_W = 1600, CARD_H = 900, CHROME = 40;
const ScreenCard: React.FC<{ sc: Scene; title: string; index: string }> = ({ sc, title, index }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dur = f(sc.end - sc.start);
  const tau = (sc.clipFrom || 0) + (frame / FPS) * (sc.rate || 1);
  const cam = camAt(sc.log || [], tau);
  const s0 = CARD_W / 1280;
  const k = s0 * cam.z;
  const tx = Math.min(0, Math.max(CARD_W - 1280 * k, CARD_W / 2 - cam.x * k));
  const ty = Math.min(0, Math.max(CARD_H - 720 * k, CARD_H / 2 - cam.y * k));
  const enter = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const exit = interpolate(frame, [dur - 6, dur], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const chip = spring({ frame: frame - 4, fps, config: { damping: 15, stiffness: 170 } });
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: (1920 - CARD_W) / 2, top: 96, width: CARD_W, height: CARD_H + CHROME, borderRadius: 22, overflow: 'hidden', background: '#fff',
        boxShadow: '0 40px 120px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.08)',
        transform: `perspective(2400px) translateY(${(1 - enter) * 90 - exit * 30}px) rotateX(${(1 - enter) * 10}deg) scale(${0.94 + 0.06 * enter + exit * 0.03})`, opacity: clamp01(enter * 1.6) * (1 - exit) }}>
        <div style={{ height: CHROME, background: '#eef1f6', display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', borderBottom: '1px solid #dfe3ea' }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c) => <div key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />)}
          <div style={{ marginLeft: 18, flex: 1, maxWidth: 520, height: 24, borderRadius: 8, background: '#fff', fontFamily: SANS, fontSize: 13, color: '#626b7d', display: 'flex', alignItems: 'center', padding: '0 12px' }}>sci-track · beta</div>
        </div>
        <div style={{ position: 'relative', width: CARD_W, height: CARD_H, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: 1280, height: 720, transformOrigin: '0 0', transform: `translate(${tx}px, ${ty}px) scale(${k})` }}>
            <OffthreadVideo src={staticFile(sc.clip!)} trimBefore={Math.round((sc.clipFrom || 0) * FPS)} playbackRate={sc.rate || 1} muted style={{ width: 1280, height: 720 }} />
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: (1920 - CARD_W) / 2, top: 30, display: 'flex', alignItems: 'center', gap: 14, fontFamily: SANS, transform: `translateX(${(1 - chip) * -40}px)`, opacity: chip * (1 - exit) }}>
        <span style={{ fontFamily: COND, fontWeight: 700, fontSize: 22, color: C.bg, background: C.blueHi, borderRadius: 8, padding: '4px 10px' }}>{index}</span>
        <span style={{ fontFamily: COND, fontWeight: 700, fontSize: 36, color: C.white, letterSpacing: 0.5 }}>{title}</span>
      </div>
    </AbsoluteFill>
  );
};

const PhoneScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = S.phone;
  const rate = sc.rate || 1, from = sc.clipFrom || 0;
  const tau = from + (frame / FPS) * rate;
  const log = sc.log || [];
  const clicks = log.filter((e) => e.type === 'click');
  const types = log.filter((e) => e.type === 'type');
  const tStep2 = clicks[0]?.t ?? 1;
  const tStep3 = clicks.find((c) => types.length >= 3 && c.t > types[2].t)?.t ?? 6;
  const tSaved = clicks[clicks.length - 1]?.t ?? 9;
  const step = tau < tStep2 ? 0 : tau < tStep3 ? 1 : tau < tSaved + 0.2 ? 2 : 3;
  const enter = spring({ frame, fps, config: { damping: 15, stiffness: 120 } });
  const float = Math.sin(frame / 22) * 8;
  const steps = ['Choose a class', 'Enter the scores', 'Add competencies'];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', left: 150, top: 250, width: 820, fontFamily: SANS }}>
        <div style={{ fontFamily: COND, fontWeight: 700, fontSize: 96, color: C.white, lineHeight: 1, opacity: enter, transform: `translateY(${(1 - enter) * 30}px)` }}>On a phone?</div>
        <div style={{ fontFamily: COND, fontWeight: 700, fontSize: 56, color: C.blueHi, marginTop: 12, opacity: enter }}>Three quick steps.</div>
        <div style={{ marginTop: 50, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {steps.map((s, i) => {
            const on = step === i, done = step > i;
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 40, fontWeight: 600, color: on ? C.white : done ? '#cfd8ea' : 'rgba(255,255,255,.35)', transform: `scale(${on ? 1.04 : 1})`, transformOrigin: 'left center' }}>
                <span style={{ width: 58, height: 58, borderRadius: 29, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: COND, fontSize: 32, background: done ? C.green : on ? C.blue : 'rgba(255,255,255,.1)', color: '#fff' }}>{done ? '✓' : i + 1}</span>
                {s}
              </div>
            );
          })}
          <div style={{ marginTop: 14, fontSize: 34, fontWeight: 600, color: C.green, opacity: step === 3 ? 1 : 0 }}>Saved. Next class ready.</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 1180, top: 70 + float, width: 446, height: 940, borderRadius: 64, background: '#05070d', padding: 28, boxShadow: '0 50px 120px rgba(0,0,0,.6), inset 0 0 0 2px #2b3244',
        transform: `translateY(${(1 - enter) * 160}px) rotate(${(1 - enter) * 6}deg)` }}>
        <div style={{ width: 390, height: 844, borderRadius: 40, overflow: 'hidden', position: 'relative', background: '#fff', marginTop: 20 }}>
          <OffthreadVideo src={staticFile(sc.clip!)} trimBefore={Math.round(from * FPS)} playbackRate={rate} muted style={{ width: 390, height: 844 }} />
        </div>
        <div style={{ position: 'absolute', top: 18, left: '50%', marginLeft: -60, width: 120, height: 26, borderRadius: 13, background: '#05070d' }} />
      </div>
    </AbsoluteFill>
  );
};

const RolesScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = S.roles;
  const roles = [
    ['role_division.png', 'Division Supervisor', 'The whole division', 0],
    ['role_head.png', 'School Head', 'Their own school', 1],
    ['role_coord.png', 'Science Coordinator', 'Submissions to follow up', 3],
    ['role_teacher.png', 'Teacher', 'Their own classes', 5],
  ] as const;
  const tEveryone = wordAt(sc, 6);
  const together = spring({ frame: frame - f(tEveryone), fps, config: { damping: 18, stiffness: 100 } });
  const W = 760, H = 428;
  return (
    <AbsoluteFill>
      {roles.map(([img, name, sub, wi], i) => {
        const p = spring({ frame: frame - f(wordAt(sc, wi) - 0.1), fps, config: { damping: 14, stiffness: 150 } });
        const col = i % 2, row = Math.floor(i / 2);
        const x = (1920 - (2 * W + 48)) / 2 + col * (W + 48), y = 64 + row * (H + 92);
        return (
          <div key={i} style={{ position: 'absolute', left: x, top: y, width: W, transform: `translateY(${(1 - p) * 80}px) scale(${(0.9 + 0.1 * p) * (1 - together * 0.02)})`, opacity: clamp01(p * 1.4) }}>
            <div style={{ width: W, height: H, borderRadius: 18, overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,.5)', outline: `3px solid ${together > 0.5 ? C.blueHi : 'transparent'}` }}>
              <Img src={staticFile('clips/' + img)} style={{ width: W, height: H, objectFit: 'cover', objectPosition: 'top left' }} />
            </div>
            <div style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', gap: 14, fontFamily: SANS }}>
              <span style={{ fontFamily: COND, fontWeight: 700, fontSize: 34, color: C.white }}>{name}</span>
              <span style={{ fontSize: 24, color: '#cfd8ea' }}>{sub}</span>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = S.cta;
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 110 } });
  const btn = spring({ frame: frame - f(wordAt(sc, sc.words.length - 1) + 0.6), fps, config: { damping: 13 } });
  const fine = interpolate(frame, [f(6), f(7)], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const out = interpolate(frame, [f(11.2), f(12)], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: out }}>
      <div style={{ position: 'absolute', width: 1100, height: 1100, borderRadius: 550, background: 'radial-gradient(circle, rgba(42,120,214,.4), transparent 62%)', transform: `scale(${0.7 + 0.4 * pop})` }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 30, transform: `scale(${0.8 + 0.2 * pop})`, marginTop: -60 }}>
        <Flask size={120} progress={clamp01(frame / 18)} />
        <Wordmark size={140} local={frame - 2} />
      </div>
      <div style={{ marginTop: 40, width: 1500, textAlign: 'center' }}>
        {sc.words.slice(1).map((w, i) => <KWord key={i} text={w.d} at={wordAt(sc, i + 1)} size={64} weight={600} color={i >= 6 ? C.blueHi : C.white} />)}
      </div>
      <div style={{ marginTop: 50, padding: '22px 44px', borderRadius: 999, background: C.white, color: C.deep, fontFamily: COND, fontWeight: 700, fontSize: 40, opacity: btn, transform: `scale(${0.8 + 0.2 * btn})`, boxShadow: '0 20px 60px rgba(42,120,214,.5)' }}>
        Pilot it in your division
      </div>
      <div style={{ position: 'absolute', bottom: 46, fontFamily: SANS, fontSize: 20, color: C.mute, opacity: fine, textAlign: 'center' }}>
        Beta prototype · All schools, teachers and scores shown are fictional sample data · Not an official DepEd system · Voice: ElevenLabs
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- Captions and tags ---------------- */
type Chunk = { words: { d: string; s: number; e: number }[]; s: number; e: number };
const CAPTION_SCENES = ['dash', 'drill', 'lmc', 'track', 'submit', 'next'];
const CHUNKS: Chunk[] = (() => {
  const out: Chunk[] = [];
  for (const sc of T.scenes.filter((x) => CAPTION_SCENES.includes(x.id))) {
    let cur: Chunk | null = null;
    sc.words.forEach((w, i) => {
      const ws = { d: w.d, s: sc.voAt + w.s, e: sc.voAt + w.e };
      if (!cur) cur = { words: [], s: ws.s, e: ws.e };
      cur.words.push(ws); cur.e = ws.e;
      if (cur.words.length >= 4 || /[.,?!]$/.test(w.d) || i === sc.words.length - 1) { out.push(cur); cur = null; }
    });
  }
  return out;
})();
const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const idx = CHUNKS.findIndex((c, i) => t >= c.s - 0.08 && t < Math.min(c.e + 0.35, CHUNKS[i + 1] ? CHUNKS[i + 1].s - 0.08 : c.e + 0.35));
  if (idx < 0) return null;
  const c = CHUNKS[idx];
  const p = clamp01((t - (c.s - 0.08)) / 0.12);
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 54, pointerEvents: 'none' }}>
      <div style={{ padding: '14px 26px', borderRadius: 16, background: 'rgba(10,15,30,.86)', boxShadow: '0 12px 40px rgba(0,0,0,.35)', fontFamily: COND, fontWeight: 700, fontSize: 50, color: C.white, transform: `scale(${0.92 + 0.08 * p})`, opacity: p }}>
        {c.words.map((w, i) => <span key={i} style={{ color: t >= w.s - 0.03 ? (t < w.e + 0.05 ? C.yellow : C.white) : 'rgba(255,255,255,.45)', marginRight: i < c.words.length - 1 ? 14 : 0 }}>{w.d}</span>)}
      </div>
    </AbsoluteFill>
  );
};
const DemoTag: React.FC = () => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [f(18), f(18.5), f(77.5), f(78)], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={frame >= f(68)
      ? { position: 'absolute', left: '50%', transform: 'translateX(-50%)', top: 14, padding: '6px 14px', borderRadius: 999, background: 'rgba(255,255,255,.1)', color: '#cfd8ea', fontFamily: SANS, fontSize: 18, opacity: o }
      : { position: 'absolute', right: 160, top: 36, padding: '6px 14px', borderRadius: 999, background: 'rgba(255,255,255,.1)', color: '#cfd8ea', fontFamily: SANS, fontSize: 18, opacity: o }}>
      Demo · fictional sample data
    </div>
  );
};

/* ---------------- Audio ---------------- */
const VO_WINDOWS = T.scenes.map((s) => [s.voAt, s.voAt + s.voDur] as const);
const musicVolume = (fr: number) => {
  const t = fr / FPS;
  let duck = 0;
  for (const [a, b] of VO_WINDOWS) {
    const d = t < a ? clamp01(1 - (a - t) / 0.25) : t > b ? clamp01(1 - (t - b) / 0.4) : 1;
    duck = Math.max(duck, d);
  }
  const intro = interpolate(t, [0, 0.4], [0, 1], { extrapolateRight: 'clamp' });
  return intro * (0.85 - 0.5 * duck);
};
const CLICK_EVENTS: number[] = (() => {
  const out: number[] = [];
  for (const sc of T.scenes) {
    if (!sc.log) continue;
    for (const e of sc.log) {
      if (e.type !== 'click') continue;
      const at = sc.start + (e.t - (sc.clipFrom || 0)) / (sc.rate || 1);
      if (at >= sc.start && at < sc.end) out.push(at);
    }
  }
  return out;
})();
const WHOOSH_AT = [6, 18, 28, 36, 44, 48, 56, 60, 68];

/* ---------------- Composition ---------------- */
const SCREEN_TITLES: Record<string, [string, string]> = {
  dash: ['01', 'One dashboard for the whole division'],
  drill: ['02', 'Drill down: school, then teacher'],
  lmc: ['03', 'Least mastered competencies'],
  track: ['04', 'Know who hasn\'t submitted'],
  submit: ['05', 'Submit in seconds'],
  next: ['05', 'Save, and the next class is ready'],
};
export const Ad: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: C.bg, fontFamily: SANS }}>
      <Backdrop />
      {T.scenes.map((sc) => {
        let body: React.ReactNode = null;
        if (sc.id === 'hook') body = <HookScene />;
        else if (sc.id === 'pain') body = <PainScene />;
        else if (sc.id === 'meet') body = <MeetScene />;
        else if (sc.id === 'phone') body = <PhoneScene />;
        else if (sc.id === 'roles') body = <RolesScene />;
        else if (sc.id === 'cta') body = <CtaScene />;
        else if (sc.clip) body = <ScreenCard sc={sc} index={SCREEN_TITLES[sc.id][0]} title={SCREEN_TITLES[sc.id][1]} />;
        return <Sequence key={sc.id} name={sc.id} from={f(sc.start)} durationInFrames={f(sc.end - sc.start)}>{body}</Sequence>;
      })}
      <Captions />
      <DemoTag />
      <Flash at={14} />
      <Flash at={78} />
      <Audio src={staticFile('music.wav')} volume={musicVolume} />
      {T.scenes.map((sc) => (
        <Sequence key={'vo-' + sc.id} from={f(sc.voAt)} durationInFrames={f(sc.voDur + 0.5)}>
          <Audio src={staticFile(sc.voFile)} volume={1} />
        </Sequence>
      ))}
      {CLICK_EVENTS.map((at, i) => (
        <Sequence key={'click-' + i} from={f(at)} durationInFrames={10}><Audio src={staticFile('sfx/click.wav')} volume={0.35} /></Sequence>
      ))}
      {WHOOSH_AT.map((at, i) => (
        <Sequence key={'wh-' + i} from={Math.max(0, f(at) - 8)} durationInFrames={20}><Audio src={staticFile('sfx/whoosh.wav')} volume={0.4} /></Sequence>
      ))}
      {S.hook.words.map((w, i) => (
        <Sequence key={'pop-' + i} from={f(S.hook.voAt + w.s)} durationInFrames={8}><Audio src={staticFile('sfx/pop.wav')} volume={0.18} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};
