/* AYO opening animation as a Remotion composition.
   Same geometry and keyframes as the app (src/02_core.js POSE, src/08_auth.js INTRO).
   The logo becomes a person in a wheelchair: A = legs, the A's dot = front caster, y = torso and arm, O = head.
   Lean forward, push up to standing, reach out for balance, settle back into the logo. */
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

type Pt = [number, number];
type Pose = { aTop: Pt; kL: Pt; fL: Pt; kR: Pt; fR: Pt; yT: Pt; yM: Pt; yB: Pt; s1: Pt; s2: Pt; hd: Pt; r: number; dt: Pt; dr: number; sw: number; notch: number; wheel: number; shadow: number };
const Z: Pt = [0, 0];
const BASE: Pose = { aTop: Z, kL: Z, fL: Z, kR: Z, fR: Z, yT: Z, yM: Z, yB: Z, s1: Z, s2: Z, hd: Z, r: 11, dt: Z, dr: 0, sw: 10, notch: 0, wheel: 0, shadow: 1 };
const P = (o: Partial<Pose>): Pose => ({ ...BASE, ...o });
const WC = { dt: [188, 189] as Pt, dr: 7.5, wheel: 1, sw: 13, r: 13 };
const LOGO = P({ aTop: [65, 41.25], kL: [49, 70.6], fL: [33, 100], kR: [82.25, 72.5], fR: [99.5, 103.75], yT: [121.25, 41.25], yM: [152.5, 103.75], yB: [141.25, 132.5], s1: [188, 41.25], s2: [176.25, 63.75], hd: [251.25, 73], r: 32.5, dt: [28.75, 108.75], dr: 10.75, sw: 21.25, notch: 1, shadow: 0 });
const W_SEAT = P({ aTop: [150, 140], kL: [184, 138], fL: [198, 192], kR: [190, 137], fR: [212, 192], yB: [150, 140], yM: [151, 117], yT: [154, 94], s1: [154, 96], s2: [170, 126], hd: [157.7, 65.2], ...WC });
const W_LEAN = P({ aTop: [154, 140], kL: [186, 138], fL: [198, 192], kR: [192, 137], fR: [212, 192], yB: [154, 140], yM: [166, 119], yT: [178, 99], s1: [178, 101], s2: [172, 127], hd: [192.9, 74.1], ...WC });
const W_MID = P({ aTop: [174, 118], kL: [190, 142], fL: [198, 192], kR: [198, 141], fR: [212, 192], yB: [174, 118], yM: [184, 98], yT: [194, 78], s1: [194, 80], s2: [188, 112], hd: [207, 52.1], ...WC });
const W_STAND = P({ aTop: [202, 100], kL: [199, 146], fL: [196, 192], kR: [207, 146], fR: [212, 192], yB: [202, 100], yM: [202, 77], yT: [202, 54], s1: [202, 56], s2: [206, 87], hd: [202, 25], ...WC });
const W_BALANCE = P({ ...W_STAND, s2: [233, 62] });

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const EASE: Record<string, (t: number) => number> = {
  io: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  back: (t) => { const c1 = 1.35, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
type Key = { at: number; pose: Pose; ease?: string };
const K = 0.9;
const INTRO: Key[] = [
  { at: 0, pose: LOGO }, { at: 420 * K, pose: LOGO },
  { at: 1100 * K, pose: W_SEAT, ease: 'io' }, { at: 1280 * K, pose: W_SEAT },
  { at: 1540 * K, pose: W_LEAN, ease: 'sine' }, { at: 1780 * K, pose: W_MID, ease: 'in' },
  { at: 2100 * K, pose: W_STAND, ease: 'back' }, { at: 2380 * K, pose: W_BALANCE, ease: 'io' },
  { at: 2540 * K, pose: W_BALANCE }, { at: 3080 * K, pose: LOGO, ease: 'io' },
];
const END = INTRO[INTRO.length - 1].at, SHEEN0 = END - 80, SHEEN1 = SHEEN0 + 520, HOLD = 800;
export const FPS = 30;
export const INTRO_FRAMES = Math.ceil(((SHEEN1 + HOLD) / 1000) * FPS);

const mix = (a: Pose, b: Pose, t: number, lag: Partial<Record<keyof Pose, number>> = {}): Pose => {
  const o: any = {};
  (Object.keys(BASE) as (keyof Pose)[]).forEach((k) => {
    const tk = lag[k] ?? t; const av = a[k] as any, bv = b[k] as any;
    o[k] = Array.isArray(av) ? [lerp(av[0], bv[0], tk), lerp(av[1], bv[1], tk)] : lerp(av, bv, tk);
  });
  return o as Pose;
};
/* Head and hand trail the body by `trail` ms: follow-through. */
const poseAt = (track: Key[], ms: number, trail = 55): Pose => {
  const val = (m: number) => {
    if (m <= track[0].at) return { i: 0, t: 0 };
    for (let i = 0; i < track.length - 1; i++) { const a = track[i], b = track[i + 1]; if (m <= b.at) return { i, t: EASE[b.ease || 'io'](clamp((m - a.at) / (b.at - a.at), 0, 1)) }; }
    return { i: track.length - 2, t: 1 };
  };
  const main = val(ms), late = val(ms - trail); const a = track[main.i].pose, b = track[main.i + 1].pose;
  return late.i !== main.i ? mix(a, b, main.t) : mix(a, b, main.t, { hd: late.t, s2: late.t });
};
const pts = (...p: Pt[]) => p.map((a) => a[0].toFixed(1) + ',' + a[1].toFixed(1)).join(' ');
const bend = (a: Pt, m: Pt, b: Pt, k = 0.45) => { const p1 = [lerp(m[0], a[0], k), lerp(m[1], a[1], k)], p2 = [lerp(m[0], b[0], k), lerp(m[1], b[1], k)]; return `M${a[0]} ${a[1]} L${p1[0]} ${p1[1]} Q${m[0]} ${m[1]} ${p2[0]} ${p2[1]} L${b[0]} ${b[1]}`; };
export const BRAND_GRADIENT = 'linear-gradient(180deg,#F6AAAF 0%,#EF7782 20%,#EA4E61 36%,#EB4B5A 50%,#EE464F 66%,#DC4053 82%,#C13758 100%)';

export const AyoIntro: React.FC<{ tagline: string }> = ({ tagline }) => {
  const frame = useCurrentFrame(); const { fps, width, height } = useVideoConfig();
  const ms = (frame / fps) * 1000; const p = poseAt(INTRO, ms);
  // letters arrive one by one: A, then y, then O
  const arrive = (i: number) => { const t = EASE.out(clamp((ms - i * 90) / 300, 0, 1)); return { opacity: t, transform: `translateY(${(1 - t) * 10}px)` }; };
  const sheenX = -80 + EASE.io(clamp((ms - SHEEN0) / (SHEEN1 - SHEEN0), 0, 1)) * 460;
  const tagT = EASE.out(clamp((ms - (END - 40)) / 450, 0, 1));
  const w = clamp(p.wheel, 0, 1); const dash = { pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - w };
  const size = Math.min(width, height) * 0.66;
  const body = (stroke: string) => (
    <g stroke={stroke} strokeWidth={p.sw} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <g style={arrive(0)} mask="url(#notch)"><polyline points={pts(p.aTop, p.kL, p.fL)} /><polyline points={pts(p.aTop, p.kR, p.fR)} /></g>
      <g style={arrive(1)}><path d={bend(p.yT, p.yM, p.yB)} /><line x1={p.s1[0]} y1={p.s1[1]} x2={p.s2[0]} y2={p.s2[1]} /></g>
      <g style={arrive(2)}><circle cx={p.hd[0]} cy={p.hd[1]} r={Math.max(2, p.r)} /></g>
    </g>
  );
  return (
    <AbsoluteFill style={{ background: BRAND_GRADIENT, alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <svg viewBox="0 0 320 210" width={size} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="s" gradientUnits="userSpaceOnUse" x1={sheenX} y1="0" x2={sheenX + 70} y2="0"><stop offset="0" stopColor="#F6AAAF" stopOpacity="0" /><stop offset=".5" stopColor="#F6AAAF" stopOpacity=".95" /><stop offset="1" stopColor="#F6AAAF" stopOpacity="0" /></linearGradient>
          <radialGradient id="sh"><stop offset="0" stopColor="#20242C" stopOpacity=".22" /><stop offset="1" stopColor="#20242C" stopOpacity="0" /></radialGradient>
          <mask id="notch" maskUnits="userSpaceOnUse" x="-40" y="-40" width="400" height="290"><rect x="-40" y="-40" width="400" height="290" fill="#fff" /><circle cx={p.dt[0]} cy={p.dt[1]} r={Math.max(0, p.notch) * (p.dr + 2.75)} fill="#000" /></mask>
        </defs>
        <ellipse cx={(p.fL[0] + p.fR[0]) / 2 - 22 * w} cy={Math.max(p.fL[1], p.fR[1]) + p.sw / 2} rx={36 + 26 * w} ry="5" fill="url(#sh)" opacity={p.shadow} />
        <g stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={Math.min(1, w * 3) * 0.62}>
          <circle cx="146" cy="166" r="26" transform="rotate(-90 146 166)" {...dash} />
          <path d="M118 98 L130 100 L136 147 L184 147" {...dash} />
          <path d="M138 128 H174 L178 147" {...dash} />
          <path d="M184 147 L187 181" {...dash} />
          <circle cx="146" cy="166" r="3" fill="#fff" stroke="none" />
        </g>
        {body('#fff')}
        <circle cx={p.dt[0]} cy={p.dt[1]} r={Math.max(0, p.dr)} fill="#fff" style={arrive(0)} />
        {ms > SHEEN0 ? body('url(#s)') : null}
      </svg>
      <div style={{ marginTop: size * 0.03, fontSize: size * 0.058, fontWeight: 500, color: '#fff', opacity: tagT * 0.96, transform: `translateY(${(1 - tagT) * 8}px)` }}>{tagline}</div>
    </AbsoluteFill>
  );
};
