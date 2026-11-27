"use strict";
/* ═══════════ Utilities ═══════════ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, cls = '') => `<i data-lucide="${n}"${cls ? ` class="${cls}"` : ''} aria-hidden="true"></i>`;
const uid = p => p + Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const NOW = new Date();
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ═══════════ Device detection ═══════════
   The layout follows the device, not only the window width: a phone in landscape stays a phone layout,
   a touch tablet gets the tablet layout, and a narrow desktop window falls back by width. */
function detectDevice() {
  const w = window.innerWidth, ua = navigator.userAgent || '', touch = (navigator.maxTouchPoints || 0) > 0;
  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const uad = navigator.userAgentData;
  const phone = uad && typeof uad.mobile === 'boolean' && uad.mobile ? Math.min(screen.width, screen.height) < 600 : /iPhone|iPod|Windows Phone|Android.+Mobile/i.test(ua);
  const tablet = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (/Macintosh/i.test(ua) && touch) || (uad && uad.mobile && !phone);
  /* A touch screen whose physical width is phone-sized is a phone, even when the browser asks for the desktop site */
  const sw = Math.min(screen.width || 9999, screen.height || 9999), sh = Math.max(screen.width || 0, screen.height || 0);
  const phoneScreen = (coarse || touch) && (sw < 600 || (sw < 1300 && sh / sw >= 1.85));
  const device = phone || phoneScreen || w < 640 ? 'mobile' : tablet || (coarse && w < 1280) || w < 1024 ? 'tablet' : 'desktop';
  return { device, input: coarse || (touch && device !== 'desktop') ? 'touch' : 'mouse' };
}
let DEVICE = 'desktop';
/* Phone showing the desktop site (Chrome's "Desktop site" setting also applies to installed apps):
   the page is laid out about 980px wide and shrunk to fit, so everything looks tiny. Scale the page back
   up to the phone's real width and switch width-based CSS rules to what that real width would select. */
let FIT = 1;
function phoneCssWidth() { const sw = Math.min(screen.width || 9999, screen.height || 9999); return sw < 600 ? sw : 412; }
function fitPhone(isPhone) {
  const root = document.documentElement, target = phoneCssWidth(), w = window.innerWidth;
  const z = isPhone && w > target * 1.35 ? w / Math.min(target, 430) : 1;
  if (Math.abs(z - FIT) < .01) return false;
  FIT = z;
  if (z > 1) { root.style.zoom = z.toFixed(3); root.dataset.fit = '1'; root.style.setProperty('--fit', z.toFixed(3)); }
  else { root.style.zoom = ''; delete root.dataset.fit; root.style.removeProperty('--fit'); }
  retargetMedia(z > 1 ? w / z : null);
  return true;
}
/* Re-evaluate every width-based @media rule against the effective width (null restores the originals). */
function retargetMedia(width) {
  for (const sheet of document.styleSheets) {
    let rules; try { rules = sheet.cssRules; } catch (e) { continue; }
    for (const r of rules) {
      if (!(r instanceof CSSMediaRule)) continue;
      if (r._orig == null) r._orig = r.media.mediaText;
      const q = r._orig; if (!/width/.test(q)) continue;
      if (width == null) { r.media.mediaText = q; continue; }
      let ok = true;
      q.replace(/\(\s*(min|max)-width\s*:\s*(\d+)px\s*\)/g, (m, k, v) => { v = Number(v); if (k === 'min' ? width < v : width > v) ok = false; return m; });
      const rest = q.replace(/\(\s*(min|max)-width\s*:\s*\d+px\s*\)/g, '').replace(/\band\b/g, '').trim();
      r.media.mediaText = ok ? (rest || 'all') : 'not all';
    }
  }
}
function applyDevice() {
  const d = detectDevice(), root = document.documentElement, changed = root.dataset.device !== d.device || root.dataset.input !== d.input;
  const fitChanged = fitPhone(d.device === 'mobile');
  DEVICE = d.device; root.dataset.device = d.device; root.dataset.input = d.input;
  if (fitChanged) return true;
  return changed;
}
/* On phones, tables become stacked cards; each cell carries its column name. */
function labelTables(scope = document) {
  $$('table.tbl', scope).forEach(t => { const heads = $$('thead th', t).map(th => th.textContent.trim()); $$('tbody tr', t).forEach(tr => $$('td', tr).forEach((td, i) => { if (i > 0 && heads[i]) td.dataset.label = heads[i]; })); });
}
function dAt(days, h = 9, m = 0) { const d = new Date(NOW); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); }
function dayKey(iso) { const d = new Date(iso); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function sameDay(a, b) { return dayKey(a) === dayKey(b); }
function daysFromToday(iso) { const a = new Date(iso); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((a - b) / 864e5); }
function fmtDate(iso, opt = { month: 'short', day: 'numeric', year: 'numeric' }) { return new Date(iso).toLocaleDateString(LOCALE(), opt); }
function fmtTime(iso) { return new Date(iso).toLocaleTimeString(LOCALE(), { hour: 'numeric', minute: '2-digit' }); }
function fmtDay(iso) {
  const n = daysFromToday(iso);
  if (n === 0) return t('Today'); if (n === 1) return t('Tomorrow'); if (n === -1) return t('Yesterday');
  return fmtDate(iso, { weekday: 'short', month: 'short', day: 'numeric' });
}
function fmtStamp(iso) { return fmtDay(iso) + ', ' + fmtTime(iso); }
function ago(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return t('Just now'); if (s < 3600) return t('{n} min ago', { n: Math.floor(s / 60) });
  if (s < 86400) return t('{n} h ago', { n: Math.floor(s / 3600) });
  const d = Math.floor(s / 86400); if (d < 7) return t(d === 1 ? '1 day ago' : '{n} days ago', { n: d });
  return fmtDate(iso, { month: 'short', day: 'numeric' });
}
function age(dob) { const d = new Date(dob); const n = new Date(); let a = n.getFullYear() - d.getFullYear(); if (n < new Date(n.getFullYear(), d.getMonth(), d.getDate())) a--; return a; }
function initials(name) { return String(name).replace(/^Dr\.\s*/, '').split(/[\s,]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase(); }
function firstName(name) { return String(name).replace(/^Dr\.\s*/, '').split(' ')[0]; }
function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

/* ═══════════ The AYO figure: one geometry for the logo, the opening animation and exercise demos ═══════════
   Drawn in the logo's letterforms (thick round strokes). A = legs (apex = hips). The dot under the A = the
   wheelchair's front caster. y = torso (long stroke) and arm (short stroke). O = head.
   Poses are point sets; every frame is computed from time, like a Remotion composition. */
const BASE = { aTop:[0,0],kL:[0,0],fL:[0,0],kR:[0,0],fR:[0,0],yT:[0,0],yM:[0,0],yB:[0,0],s1:[0,0],s2:[0,0],s3:[0,0],a2:0,hd:[0,0],r:11,dt:[0,0],dr:0,sw:10,notch:0,chair:0,wheel:0,shadow:1 };
const P = o => Object.assign({}, BASE, o);
/* Earlier poses were authored front-on with two arms (yJ = shoulders, hL/hR = hands); convert them. */
function fromOld(o) {
  const d = [o.hd[0] - o.yJ[0], o.hd[1] - o.yJ[1]], len = Math.hypot(d[0], d[1]) || 1, k = Math.max(len, 24) / len;
  return P({ aTop:o.aTop,kL:o.kL,fL:o.fL,kR:o.kR,fR:o.fR,yT:o.yJ,yM:[(o.yJ[0] + o.yB[0]) / 2, (o.yJ[1] + o.yB[1]) / 2],yB:o.yB,s1:o.yJ,s2:o.hR,s3:o.hL,a2:1,hd:[o.yJ[0] + d[0] * k, o.yJ[1] + d[1] * k],dt:o.fR,dr:0,chair:o.chair || 0 });
}
const OLD = {
  SEAT:   { aTop:[134,142],kL:[162,141],fL:[158,172],kR:[170,143],fR:[174,172],yB:[134,142],yJ:[138,92],hL:[158,120],hR:[164,124],hd:[141,68],chair:1 },
  LEAN:   { aTop:[136,142],kL:[163,141],fL:[158,172],kR:[171,143],fR:[174,172],yB:[136,142],yJ:[168,106],hL:[190,128],hR:[194,132],hd:[179,85],chair:1 },
  MID:    { aTop:[150,124],kL:[161,148],fL:[158,172],kR:[173,149],fR:[174,172],yB:[150,124],yJ:[170,79],hL:[192,96],hR:[196,101],hd:[177,57],chair:.6 },
  SQUAT:  { aTop:[154,130],kL:[166,150],fL:[158,172],kR:[178,151],fR:[174,172],yB:[154,130],yJ:[170,86],hL:[200,90],hR:[204,95],hd:[178,64] },
  MARCH:  { aTop:[166,112],kL:[161,142],fL:[158,172],kR:[194,118],fR:[191,148],yB:[166,112],yJ:[166,62],hL:[140,86],hR:[194,86],hd:[166,38] },
  REACH:  { aTop:[166,112],kL:[161,142],fL:[158,172],kR:[171,142],fR:[174,172],yB:[166,112],yJ:[166,62],hL:[144,26],hR:[188,26],hd:[166,38] },
  LIE:    { aTop:[180,164],kL:[207,165],fL:[234,166],kR:[208,165],fR:[236,166],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_HEEL:{ aTop:[180,164],kL:[207,165],fL:[234,166],kR:[202,136],fR:[214,166],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_SLR0:{ aTop:[180,164],kL:[202,137],fL:[213,166],kR:[208,165],fR:[236,166],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_SLR1:{ aTop:[180,164],kL:[202,137],fL:[213,166],kR:[205,150],fR:[229,135],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_BR0: { aTop:[180,164],kL:[203,138],fL:[214,166],kR:[207,139],fR:[219,166],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_BR1: { aTop:[181,146],kL:[205,136],fL:[214,166],kR:[209,137],fR:[219,166],yB:[181,146],yJ:[128,161],hL:[152,168],hR:[158,168],hd:[108,158] },
  STAND_C:{ aTop:[166,112],kL:[161,142],fL:[158,172],kR:[171,142],fR:[174,172],yB:[166,112],yJ:[166,62],hL:[147,96],hR:[185,96],hd:[166,38] },
  /* Lying: quad set (thigh tightens, heel lifts a little), pelvic tilt, ankle pumps */
  LIE_QUAD:{ aTop:[180,164],kL:[207,165],fL:[234,166],kR:[208,168],fR:[236,160],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_PT1: { aTop:[178,168],kL:[202,138],fL:[214,166],kR:[206,139],fR:[219,166],yB:[178,168],yJ:[128,161],hL:[152,168],hR:[158,168],hd:[108,157] },
  LIE_ANK0:{ aTop:[180,164],kL:[207,165],fL:[236,170],kR:[208,165],fR:[238,169],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  LIE_ANK1:{ aTop:[180,164],kL:[207,165],fL:[231,155],kR:[208,165],fR:[233,154],yB:[180,164],yJ:[128,163],hL:[152,168],hR:[158,168],hd:[108,158] },
  /* Standing: tandem stance (heel to toe, arms out for balance) with a small sway */
  TANDEM:  { aTop:[166,112],kL:[158,142],fL:[152,172],kR:[173,142],fR:[177,172],yB:[166,112],yJ:[166,62],hL:[136,88],hR:[196,88],hd:[166,38] },
  TANDEM_L:{ aTop:[165,112],kL:[158,142],fL:[152,172],kR:[172,142],fR:[177,172],yB:[165,112],yJ:[162,62],hL:[132,92],hR:[192,85],hd:[161,38] },
  TANDEM_R:{ aTop:[167,112],kL:[159,142],fL:[152,172],kR:[174,142],fR:[177,172],yB:[167,112],yJ:[170,62],hL:[140,85],hR:[200,92],hd:[171,38] },
  /* Pendulum: lean on a table with one hand, the other arm hangs and swings */
  PEND_A:  { aTop:[160,112],kL:[152,142],fL:[148,172],kR:[166,142],fR:[168,172],yB:[160,112],yJ:[192,84],hL:[232,114],hR:[184,128],hd:[212,70] },
  PEND_B:  { aTop:[160,112],kL:[152,142],fL:[148,172],kR:[166,142],fR:[168,172],yB:[160,112],yJ:[192,84],hL:[232,114],hR:[206,127],hd:[212,70] },
  /* Seated: knee extension and marching */
  KEXT:    { aTop:[134,142],kL:[162,141],fL:[158,172],kR:[170,143],fR:[199,143],yB:[134,142],yJ:[138,92],hL:[158,120],hR:[164,124],hd:[141,68],chair:1 },
  SMARCH:  { aTop:[134,142],kL:[162,141],fL:[158,172],kR:[166,124],fR:[171,153],yB:[134,142],yJ:[138,92],hL:[158,120],hR:[164,118],hd:[141,68],chair:1 },
  /* Heel raises holding a counter */
  HOLD:    { aTop:[166,112],kL:[161,142],fL:[158,172],kR:[171,142],fR:[174,172],yB:[166,112],yJ:[166,62],hL:[190,96],hR:[196,94],hd:[166,38] },
  RISE:    { aTop:[166,105],kL:[161,135],fL:[158,168],kR:[171,135],fR:[174,168],yB:[166,105],yJ:[166,55],hL:[190,91],hR:[196,89],hd:[166,31] },
  /* Wall push-up: hands on the wall, body leans in and pushes back */
  WPU0:    { aTop:[156,112],kL:[152,142],fL:[148,172],kR:[160,142],fR:[158,172],yB:[156,112],yJ:[180,66],hL:[214,70],hR:[216,74],hd:[190,44] },
  WPU1:    { aTop:[162,113],kL:[156,143],fL:[148,172],kR:[164,143],fR:[158,172],yB:[162,113],yJ:[194,74],hL:[214,70],hR:[216,74],hd:[208,55] }
};
const POSE = Object.fromEntries(Object.entries(OLD).map(([k, o]) => [k, fromOld(o)]));
/* The official logo, traced from the brand file: this is the resting pose. */
const CASTER = [188, 189];
POSE.LOGO = P({ aTop:[65,41.25],kL:[49,70.6],fL:[33,100],kR:[82.25,72.5],fR:[99.5,103.75],yT:[121.25,41.25],yM:[152.5,103.75],yB:[141.25,132.5],s1:[188,41.25],s2:[176.25,63.75],s3:[188,41.25],hd:[251.25,73],r:32.5,dt:[28.75,108.75],dr:10.75,sw:21.25,notch:1,shadow:0 });
POSE.WORD = POSE.LOGO;
/* Side view, facing right: sitting in a wheelchair, leaning forward, pushing up, standing, reaching out for balance. */
const WC = { dt: CASTER, dr: 7.5, wheel: 1, sw: 13, r: 13 };
POSE.W_SEAT = P(Object.assign({ aTop:[150,140],kL:[184,138],fL:[198,192],kR:[190,137],fR:[212,192],yB:[150,140],yM:[151,117],yT:[154,94],s1:[154,96],s2:[170,126],s3:[154,96],hd:[157.7,65.2] }, WC));
POSE.W_LEAN = P(Object.assign({ aTop:[154,140],kL:[186,138],fL:[198,192],kR:[192,137],fR:[212,192],yB:[154,140],yM:[166,119],yT:[178,99],s1:[178,101],s2:[172,127],s3:[178,101],hd:[192.9,74.1] }, WC));
POSE.W_MID = P(Object.assign({ aTop:[174,118],kL:[190,142],fL:[198,192],kR:[198,141],fR:[212,192],yB:[174,118],yM:[184,98],yT:[194,78],s1:[194,80],s2:[188,112],s3:[194,80],hd:[207,52.1] }, WC));
POSE.W_STAND = P(Object.assign({ aTop:[202,100],kL:[199,146],fL:[196,192],kR:[207,146],fR:[212,192],yB:[202,100],yM:[202,77],yT:[202,54],s1:[202,56],s2:[206,87],s3:[202,56],hd:[202,25] }, WC));
POSE.W_BALANCE = P(Object.assign({}, POSE.W_STAND, { s2:[233,62] }));
const EASE = {
  lin: t => t,
  io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  out: t => 1 - Math.pow(1 - t, 3),
  in: t => t * t * t,
  sine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  back: t => { const c1 = 1.35, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};
const lerp = (a, b, t) => a + (b - a) * t;
/* A three-point stroke with a rounded bend, like the logo's y. */
function bendPath(a, m, b, k = .45) { const f = v => v.toFixed(1), p1 = [lerp(m[0], a[0], k), lerp(m[1], a[1], k)], p2 = [lerp(m[0], b[0], k), lerp(m[1], b[1], k)]; return `M${f(a[0])} ${f(a[1])} L${f(p1[0])} ${f(p1[1])} Q${f(m[0])} ${f(m[1])} ${f(p2[0])} ${f(p2[1])} L${f(b[0])} ${f(b[1])}`; }
function mixPose(a, b, t, lag = {}) {
  const o = {};
  for (const k in BASE) {
    const tk = lag[k] != null ? lag[k] : t;
    o[k] = Array.isArray(a[k]) ? [lerp(a[k][0], b[k][0], tk), lerp(a[k][1], b[k][1], tk)] : lerp(a[k], b[k], tk);
  }
  return o;
}
/* Interpolate along a keyframe track: [{at:ms, pose, ease}]. Head and hands trail by `trail` ms (follow-through). */
function poseAt(track, ms, trail = 45) {
  const val = (m) => {
    if (m <= track[0].at) return { i: 0, t: 0 };
    for (let i = 0; i < track.length - 1; i++) {
      const a = track[i], b = track[i + 1];
      if (m <= b.at) return { i, t: (EASE[b.ease || 'io'])(clamp((m - a.at) / (b.at - a.at), 0, 1)) };
    }
    return { i: track.length - 2, t: 1 };
  };
  const main = val(ms), late = val(ms - trail);
  const a = track[main.i].pose, b = track[main.i + 1].pose;
  if (late.i !== main.i) return mixPose(a, b, main.t);
  return mixPose(a, b, main.t, { hd: late.t, s2: late.t, s3: late.t });
}
const BRAND_GRADIENT = 'linear-gradient(180deg,#F6AAAF 0%,#EF7782 20%,#EA4E61 36%,#EB4B5A 50%,#EE464F 66%,#DC4053 82%,#C13758 100%)';
/* tone 'red' = red figure on a light surface (exercise demos); tone 'white' = white figure on the brand gradient (opening). */
function figureMarkup(id, { chair = true, wall = false, table = false, wheelchair = false, shadow = true, sheen = false, label = 'AYO', tone = 'red', vb = '0 0 320 210' } = {}) {
  const ink = tone === 'white' ? '#fff' : `url(#${id}-g)`, prop = tone === 'white' ? '#fff' : 'var(--border-strong)';
  return `<svg viewBox="${vb}" class="figure" id="${id}" role="img" aria-label="${esc(label)}">
  <defs>
    <linearGradient id="${id}-g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="320" y2="210"><stop offset="0" stop-color="#EA4E61"/><stop offset=".6" stop-color="#E8434F"/><stop offset="1" stop-color="#C13758"/></linearGradient>
    <linearGradient id="${id}-s" gradientUnits="userSpaceOnUse" x1="-80" y1="0" x2="-20" y2="0"><stop offset="0" stop-color="#F6AAAF" stop-opacity="0"/><stop offset=".5" stop-color="#F6AAAF" stop-opacity=".95"/><stop offset="1" stop-color="#F6AAAF" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}-sh"><stop offset="0" stop-color="#20242C" stop-opacity=".22"/><stop offset="1" stop-color="#20242C" stop-opacity="0"/></radialGradient>
    <mask id="${id}-m" maskUnits="userSpaceOnUse" x="-40" y="-40" width="400" height="290"><rect x="-40" y="-40" width="400" height="290" fill="#fff"/><circle class="f-notch" r="0" fill="#000"/></mask>
  </defs>
  ${shadow ? `<ellipse class="f-shadow" cx="166" cy="176" rx="36" ry="5" fill="url(#${id}-sh)" opacity="0"/>` : ''}
  ${chair ? `<g class="f-chair" stroke="${prop}" stroke-width="7" stroke-linecap="round" fill="none" opacity="0"><path d="M106 149 H146"/><path d="M114 149 V174"/><path d="M140 149 V174"/><path d="M108 149 V112"/></g>` : ''}
  ${wall ? `<g stroke="${prop}" stroke-width="7" stroke-linecap="round" fill="none"><path d="M224 28 V176"/></g>` : ''}
  ${table ? `<g stroke="${prop}" stroke-width="7" stroke-linecap="round" fill="none"><path d="M226 120 H276"/><path d="M234 120 V176"/><path d="M268 120 V176"/></g>` : ''}
  ${wheelchair ? `<g class="f-wc" stroke="${prop}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0"><circle cx="146" cy="166" r="26" pathLength="1" stroke-dasharray="1 1" transform="rotate(-90 146 166)"/><path d="M118 98 L130 100 L136 147 L184 147" pathLength="1" stroke-dasharray="1 1"/><path d="M138 128 H174 L178 147" pathLength="1" stroke-dasharray="1 1"/><path d="M184 147 L187 181" pathLength="1" stroke-dasharray="1 1"/><circle cx="146" cy="166" r="3" fill="${prop}" stroke="none"/></g>` : ''}
  <g stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <g id="${id}-body">
      <g class="f-A" mask="url(#${id}-m)"><polyline class="f-legL"/><polyline class="f-legR"/></g>
      <g class="f-Y"><path class="f-torso"/><line class="f-arm"/><line class="f-arm2"/></g>
      <circle class="f-head"/>
    </g>
  </g>
  <circle class="f-dot" fill="${ink}" r="0"/>
  ${sheen ? `<use href="#${id}-body" stroke="url(#${id}-s)" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
</svg>`;
}
function setPose(svg, p) {
  if (!svg) return;
  const q = c => svg.querySelector(c);
  const pt = a => a[0].toFixed(1) + ',' + a[1].toFixed(1);
  const sw = p.sw.toFixed(2);
  const pl = (c, pts) => { const e = q(c); e.setAttribute('points', pts.map(pt).join(' ')); e.setAttribute('stroke-width', sw); };
  const ln = (c, a, b) => { const e = q(c); e.setAttribute('x1', a[0].toFixed(1)); e.setAttribute('y1', a[1].toFixed(1)); e.setAttribute('x2', b[0].toFixed(1)); e.setAttribute('y2', b[1].toFixed(1)); e.setAttribute('stroke-width', sw); return e; };
  pl('.f-legL', [p.aTop, p.kL, p.fL]); pl('.f-legR', [p.aTop, p.kR, p.fR]); { const t = q('.f-torso'); t.setAttribute('d', bendPath(p.yT, p.yM, p.yB)); t.setAttribute('stroke-width', sw); }
  ln('.f-arm', p.s1, p.s2); ln('.f-arm2', p.s1, p.s3).setAttribute('opacity', p.a2.toFixed(3));
  const h = q('.f-head'); h.setAttribute('cx', p.hd[0].toFixed(1)); h.setAttribute('cy', p.hd[1].toFixed(1)); h.setAttribute('r', Math.max(2, p.r).toFixed(2)); h.setAttribute('stroke-width', sw);
  const d = q('.f-dot'); d.setAttribute('cx', p.dt[0].toFixed(1)); d.setAttribute('cy', p.dt[1].toFixed(1)); d.setAttribute('r', Math.max(0, p.dr).toFixed(2));
  const n = q('.f-notch'); n.setAttribute('cx', p.dt[0].toFixed(1)); n.setAttribute('cy', p.dt[1].toFixed(1)); n.setAttribute('r', (Math.max(0, p.notch) * (p.dr + 2.75)).toFixed(2));
  const ch = q('.f-chair'); if (ch) ch.setAttribute('opacity', p.chair.toFixed(3));
  const wc = q('.f-wc'); if (wc) { const w = clamp(p.wheel, 0, 1); wc.setAttribute('opacity', (Math.min(1, w * 3) * .62).toFixed(3)); wc.querySelectorAll('[pathLength]').forEach(e => e.setAttribute('stroke-dashoffset', (1 - w).toFixed(3))); }
  const sh = q('.f-shadow'); if (sh) { sh.setAttribute('opacity', p.shadow.toFixed(3)); sh.setAttribute('cx', ((p.fL[0] + p.fR[0]) / 2 - 22 * clamp(p.wheel, 0, 1)).toFixed(1)); sh.setAttribute('cy', (Math.max(p.fL[1], p.fR[1]) + p.sw / 2).toFixed(1)); sh.setAttribute('rx', (36 + 26 * clamp(p.wheel, 0, 1)).toFixed(1)); }
}
/* The official logo as vector, from the same LOGO pose. color: any CSS colour. */
function wordmark(h = 26, color = 'var(--red)') {
  const L = POSE.LOGO, pt = a => a[0] + ',' + a[1], w = Math.round(h * 282 / 119), mid = 'wm' + Math.random().toString(36).slice(2, 8);
  return `<svg viewBox="15 27 282 119" width="${w}" height="${h}" role="img" aria-label="AYO" style="display:block;flex:none">
   <defs><mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="170"><rect width="320" height="170" fill="#fff"/><circle cx="${L.dt[0]}" cy="${L.dt[1]}" r="${L.dr + 2.75}" fill="#000"/></mask></defs>
   <g stroke="${color}" stroke-width="${L.sw}" stroke-linecap="round" stroke-linejoin="round" fill="none">
   <g mask="url(#${mid})"><polyline points="${pt(L.fL)} ${pt(L.aTop)} ${pt(L.fR)}"/></g>
   <path d="${bendPath(L.yT, L.yM, L.yB)}"/><line x1="${L.s1[0]}" y1="${L.s1[1]}" x2="${L.s2[0]}" y2="${L.s2[1]}"/><circle cx="${L.hd[0]}" cy="${L.hd[1]}" r="${L.r}"/></g>
   <circle cx="${L.dt[0]}" cy="${L.dt[1]}" r="${L.dr}" fill="${color}"/></svg>`;
}
/* App-icon tile: white logo on the brand gradient. */
function brandTile(size = 56) {
  return `<span class="brand-tile" style="width:${size}px;height:${size}px;border-radius:${Math.round(size * .26)}px" aria-hidden="true">${wordmark(Math.round(size * .3), '#fff')}</span>`;
}

/* ═══════════ Charts ═══════════ */
const CHART_COLORS = ['var(--red)', 'var(--info)', 'var(--success)'];
function lineChart({ labels, series, unit = '', target = null, better = 'down', height = 190, min = null, max = null, title = '', fmt = null, limits = [], every = 1 }) {
  const W = 560, H = height, L = 40, R = 16, T = 18, B = 28;
  const all = series.flatMap(s => s.values.filter(v => v != null)).concat(target != null ? [target] : [], limits.map(l => l.v));
  if (!all.length) return '';
  let lo = min ?? Math.min(...all), hi = max ?? Math.max(...all);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * .15; if (min == null) lo = Math.max(0, lo - pad); if (max == null) hi = hi + pad;
  /* round, readable axis steps: 1, 2, 2.5 or 5 times a power of ten */
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
  if (min == null) lo = Math.floor(lo / step) * step; if (max == null) hi = Math.ceil(hi / step) * step;
  const ticks = Math.max(1, Math.round((hi - lo) / step));
  const n = labels.length;
  const x = i => n === 1 ? (L + W - R) / 2 : L + i * (W - L - R) / (n - 1);
  const y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let grid = '';
  for (let i = 0; i <= ticks; i++) {
    const v = lo + (hi - lo) * i / ticks, yy = y(v);
    grid += `<line class="grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="axis" x="${L - 8}" y="${yy + 4}" text-anchor="end">${fmt ? fmt(v) : Math.round(v * 10) / 10}</text>`;
  }
  let xl = labels.map((l, i) => (i % every && i !== n - 1) ? '' : `<text class="axis" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(l)}</text>`).join('');
  const lim = limits.map((l, i) => `<line class="limit ${l.tone || 'amber'}" x1="${L}" x2="${W - R}" y1="${y(l.v)}" y2="${y(l.v)}"/><text class="axis limit-tx ${l.tone || 'amber'}" x="${i % 2 ? L + 6 : W - R - 2}" y="${y(l.v) - 5}" text-anchor="${i % 2 ? 'start' : 'end'}">${esc(l.label)}</text>`).join('');
  let goal = target != null ? `<line class="goal" x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}"/><text class="axis" x="${L + 6}" y="${y(target) - 6}" text-anchor="start" style="fill:var(--success-text)">${esc(t('Goal'))} ${target}${unit}</text>` : '';
  const lines = series.map((s, si) => {
    const pts = s.values.map((v, i) => v == null ? null : [x(i), y(v), v, i]).filter(Boolean);
    if (!pts.length) return '';
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const col = s.color || CHART_COLORS[si];
    const area = si === 0 && pts.length > 1 ? `<path class="area" d="${d} L${pts[pts.length - 1][0]} ${H - B} L${pts[0][0]} ${H - B} Z" fill="url(#ag)"/>` : '';
    const dots = pts.map(p => {
      const txt = `${p[2]}${unit}`; const tw = txt.length * 6.6 + 14; const tx = clamp(p[0] - tw / 2, 2, W - tw - 2);
      return `<g class="pt" tabindex="0" aria-label="${esc(labels[p[3]])}: ${esc(txt)}"><circle cx="${p[0]}" cy="${p[1]}" r="4" stroke="${col}"/><g class="tip"><rect class="tipbg" x="${tx}" y="${p[1] - 32}" width="${tw}" height="22" rx="6"/><text class="tiptx" x="${tx + tw / 2}" y="${p[1] - 17}" text-anchor="middle">${esc(txt)}</text></g></g>`;
    }).join('');
    return area + `<path class="line" pathLength="1" d="${d}" stroke="${col}"/>` + dots;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}"><defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D92D3E" stop-opacity=".14"/><stop offset="1" stop-color="#D92D3E" stop-opacity="0"/></linearGradient></defs>${grid}${lim}${goal}${lines}${xl}</svg>`;
}
function ring(pct, size = 72, stroke = 7, label = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 1));
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${esc(label)}"><g class="ring" style="transform-origin:center"><circle class="bg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></g></svg>`;
}
function bars(rows) {
  const mx = Math.max(1, ...rows.map(r => r.value));
  return `<div class="bars">${rows.map((r, i) => `<div class="bar-row"><span class="muted">${esc(r.label)}</span><div class="bar-track"><div class="bar-fill" style="width:${(r.value / mx) * 100}%;background:${r.color || 'var(--red)'};animation-delay:${i * 50}ms"></div></div><b class="num" style="text-align:right">${r.value}</b></div>`).join('')}</div>`;
}

/* ═══════════ UI atoms ═══════════ */
const REF_STATUSES = ['New', 'Under Review', 'Awaiting Information', 'Verified', 'Assigned', 'In Progress', 'Completed', 'Declined'];
const STATUS_TONE = { 'New': 'b-red', 'Under Review': 'b-blue', 'Awaiting Information': 'b-amber', 'Verified': 'b-green', 'Assigned': 'b-blue', 'In Progress': 'b-green', 'Completed': 'b-grey', 'Declined': 'b-grey' };
const STATUS_LABEL = { 'Under Review': 'Under review', 'Awaiting Information': 'Awaiting information', 'In Progress': 'In progress' };
const badge = (s, tone) => `<span class="badge ${tone || STATUS_TONE[s] || 'b-grey'}">${esc(STATUS_LABEL[s] || s)}</span>`;
const avatar = (name, cls = '') => `<span class="avatar ${cls}" aria-hidden="true">${esc(initials(name))}</span>`;
const empty = (icon, title, body = '', action = '') => `<div class="empty"><div class="ic">${ic(icon)}</div><b>${esc(title)}</b>${body ? `<p class="small">${esc(body)}</p>` : ''}${action}</div>`;
function field({ name, label, type = 'text', value = '', required = false, hint = '', err = t('This field is required.'), placeholder = '', options = null, rows = 3, attrs = '' }) {
  const id = 'f-' + name + '-' + Math.random().toString(36).slice(2, 6);
  let ctl;
  if (options) ctl = `<select class="input" id="${id}" name="${name}" ${required ? 'required' : ''} ${attrs}><option value="">Select…</option>${options.map(o => { const v = typeof o === 'string' ? o : o.v, l = typeof o === 'string' ? o : o.l; return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
  else if (type === 'textarea') ctl = `<textarea class="input" id="${id}" name="${name}" rows="${rows}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''} ${attrs}>${esc(value)}</textarea>`;
  else ctl = `<input class="input" id="${id}" name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${required ? 'required' : ''} ${attrs}>`;
  return `<div class="field"><label for="${id}">${esc(label)}${required ? '' : ` <span class="muted">(${t('optional')})</span>`}</label>${ctl}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}<span class="err" role="alert">${esc(err)}</span></div>`;
}
/* Validate required fields and custom checks; returns FormData or null. */
function validate(form, checks = {}) {
  let first = null;
  $$('.field', form).forEach(f => f.classList.remove('invalid'));
  $$('[required]', form).forEach(el => {
    const ok = el.type === 'checkbox' ? el.checked : String(el.value).trim() !== '';
    if (!ok) { const f = el.closest('.field') || el.closest('.check-wrap'); if (f) f.classList.add('invalid'); first = first || el; }
  });
  for (const name in checks) {
    const el = form.elements[name]; if (!el || !String(el.value).trim()) continue;
    const msg = checks[name](String(el.value).trim(), form);
    if (msg) { const f = el.closest('.field'); if (f) { f.classList.add('invalid'); f.querySelector('.err').textContent = msg; } first = first || el; }
  }
  if (first) { first.focus(); toast(t('Check the highlighted fields.'), 'err'); return null; }
  return new FormData(form);
}
const isPHMobile = v => /^(\+?63|0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}$/.test(v.replace(/\s+/g, ' ')) ? '' : t('Enter a Philippine mobile number, like 0917 123 4567.');
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : t('Enter a valid email address.');

function toast(msg, kind = 'ok') {
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.innerHTML = ic(kind === 'ok' ? 'circle-check' : kind === 'err' ? 'circle-alert' : 'info') + `<span>${esc(msg)}</span>`;
  const box = $('#toasts'); while (box.children.length >= 2) box.firstElementChild.remove();
  box.appendChild(el); if (window.lucide) lucide.createIcons();
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 320); }, 2800);
}

/* ═══════════ Sliding active indicator ═══════════
   Tabs, segmented controls, the sidebar and the bottom navigation share one moving marker.
   Renders replace the DOM, so the last position of each group is remembered and the marker slides from there. */
const IND_SEL = '.seg-ctl, .tabs, .nav, .bottomnav, .lang-pick';
const IND_LAST = {};
function indKey(g) { return (g.classList.contains('nav') || g.classList.contains('bottomnav') ? 'nav' : S.view + '|' + (g.getAttribute('aria-label') || g.getAttribute('aria-labelledby') || '')) + '|' + g.className; }
function activeIn(g) { return g.querySelector(':scope > [aria-current="page"], :scope > [aria-pressed="true"], :scope > [aria-selected="true"], :scope > [aria-checked="true"]'); }
function slideIndicator(g, animate = true) {
  const a = activeIn(g); let ind = g.querySelector(':scope > .ind');
  if (!a) { if (ind) ind.style.opacity = 0; return; }
  if (!ind) { ind = document.createElement('span'); ind.className = 'ind'; ind.setAttribute('aria-hidden', 'true'); g.prepend(ind); }
  g.classList.add('has-ind');
  const box = { x: a.offsetLeft, y: a.offsetTop, w: a.offsetWidth, h: a.offsetHeight }, key = indKey(g), last = IND_LAST[key];
  const place = b => { ind.style.transform = `translate(${b.x}px,${b.y}px)`; ind.style.width = b.w + 'px'; ind.style.height = b.h + 'px'; };
  if (animate && last && !REDUCED && document.documentElement.dataset.saver !== 'on') { ind.style.transition = 'none'; place(last); ind.offsetWidth; ind.style.transition = ''; requestAnimationFrame(() => place(box)); }
  else place(box);
  ind.style.opacity = 1; IND_LAST[key] = box;
}
function animateIndicators(scope = document) { $$(IND_SEL, scope).forEach(g => { if (g.offsetParent !== null || g.classList.contains('bottomnav')) slideIndicator(g); }); scrollCues(scope); }
/* A soft fade on the right edge tells people a row of tabs or a table scrolls sideways. */
function scrollCues(scope = document) { $$('.tabs, .table-wrap, .seg-ctl', scope).forEach(el => { const upd = () => { const more = el.scrollWidth > el.clientWidth + 2; el.classList.toggle('can-scroll', more); el.classList.toggle('at-end', more && el.scrollLeft + el.clientWidth >= el.scrollWidth - 2); }; upd(); if (!el._cue) { el._cue = 1; el.addEventListener('scroll', upd, { passive: true }); } }); }
function clearToasts() { const b = $('#toasts'); if (b) b.innerHTML = ''; }
