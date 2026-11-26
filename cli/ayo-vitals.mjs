#!/usr/bin/env node
// ayo-vitals: pulls daily watch readings (heart rate, blood oxygen, steps) and writes an
// AYO vitals file (format "ayo-vitals/1") that the patient can import in the AYO app.
// No dependencies. Node 18 or newer.
//
//   ayo-vitals demo  [--days 7] [--out file]          labelled demo readings, no account needed
//   ayo-vitals login                                  sign in to Huawei and approve access
//   ayo-vitals pull  [--days 7] [--out file]          read the last N days from Huawei Health Kit
//   ayo-vitals check <file>                           validate a file and print a summary
//   ayo-vitals logout                                 delete the saved Huawei token
//
// Huawei settings come from environment variables (never from flags, so they stay out of shell history):
//   HUAWEI_CLIENT_ID, HUAWEI_CLIENT_SECRET    from your app in the Huawei developer console
//   HUAWEI_REDIRECT_URI                       default http://localhost:8765/callback (must match the console)
//   HUAWEI_SCOPES                             space-separated, overrides the default scopes below
//   HUAWEI_OAUTH_BASE, HUAWEI_HEALTH_API      override the service addresses (used by the tests)
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

export const FORMAT = 'ayo-vitals/1';
const OAUTH = process.env.HUAWEI_OAUTH_BASE || 'https://oauth-login.cloud.huawei.com/oauth2/v3';
const HEALTH = process.env.HUAWEI_HEALTH_API || 'https://health-api.cloud.huawei.com/healthkit/v2';
const REDIRECT = process.env.HUAWEI_REDIRECT_URI || 'http://localhost:8765/callback';
// Confirm these against the scopes and data types your app was approved for in the Huawei console.
// Heart rate and blood oxygen are restricted scopes that Huawei reviews by hand.
const SCOPES = (process.env.HUAWEI_SCOPES || [
  'openid',
  'https://www.huawei.com/healthkit/step.read',
  'https://www.huawei.com/healthkit/heartrate.read',
  'https://www.huawei.com/healthkit/oxygensaturation.read'
].join(' '));
const TYPES = {
  steps: 'com.huawei.continuous.steps.delta',
  hr: 'com.huawei.instantaneous.heart_rate',
  spo2: 'com.huawei.instantaneous.spo2'
};
const HOME = process.env.AYO_VITALS_HOME || path.join(os.homedir(), '.ayo-vitals');
const TOKEN_FILE = path.join(HOME, 'token.json');

/* ─── shared helpers ─── */
const dayOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const round = (v, n = 0) => v == null || !isFinite(v) ? null : Math.round(v * 10 ** n) / 10 ** n;
const pct = (arr, p) => { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
const LIMITS = { restingHr: [25, 220], avgHr: [25, 230], maxHr: [25, 250], spo2Avg: [50, 100], spo2Min: [50, 100], steps: [0, 100000] };

// Turns raw readings into one line per day. Resting heart rate is estimated as the 10th percentile
// of the day's readings: a rough indicator, not a clinical measurement.
export function summarise(points) {
  const days = {};
  for (const p of points) {
    const d = (days[dayOf(p.at)] ||= { hr: [], spo2: [], steps: 0, hasSteps: false });
    if (p.type === 'hr') d.hr.push(p.value);
    else if (p.type === 'spo2') d.spo2.push(p.value);
    else if (p.type === 'steps') { d.steps += p.value; d.hasSteps = true; }
  }
  return Object.keys(days).sort().map(day => {
    const d = days[day];
    return {
      day,
      restingHr: round(pct(d.hr, 0.1)), avgHr: round(avg(d.hr)), maxHr: d.hr.length ? Math.max(...d.hr) : null,
      spo2Avg: round(avg(d.spo2)), spo2Min: d.spo2.length ? Math.min(...d.spo2) : null,
      steps: d.hasSteps ? Math.round(d.steps) : null
    };
  });
}

export function validate(doc) {
  const errors = [];
  if (!doc || typeof doc !== 'object') return ['The file is not a JSON object.'];
  if (doc.format !== FORMAT) errors.push(`"format" must be "${FORMAT}".`);
  if (!Array.isArray(doc.days) || !doc.days.length) errors.push('"days" must be a list with at least one day.');
  else doc.days.forEach((d, i) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.day || '')) errors.push(`days[${i}].day must look like 2026-11-20.`);
    for (const [k, [lo, hi]] of Object.entries(LIMITS))
      if (d[k] != null && !(typeof d[k] === 'number' && d[k] >= lo && d[k] <= hi)) errors.push(`days[${i}].${k} = ${d[k]} is outside ${lo} to ${hi}.`);
  });
  if (doc.days && doc.days.length > 120) errors.push('Import at most 120 days at a time.');
  return errors;
}

function wrap(days, { source, device, demo }) {
  return { format: FORMAT, source, device, demo: !!demo, generatedAt: new Date().toISOString(),
    note: 'Readings from a consumer smartwatch. Not clinical measurements.', days };
}

/* ─── demo readings ─── */
export function demoDays(n = 7, seed = 7) {
  let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - i);
    const k = n - 1 - i; // steps rise slowly as rehab progresses
    const resting = Math.round(70 + rnd() * 6 - k * 0.3);
    out.push({ day: dayOf(d), restingHr: resting, avgHr: resting + 10 + Math.round(rnd() * 4), maxHr: resting + 38 + Math.round(rnd() * 12),
      spo2Avg: Math.round(96 + rnd() * 2), spo2Min: Math.round(93 + rnd() * 2), steps: Math.round(1400 + k * 160 + rnd() * 500) });
  }
  return out;
}

/* ─── Huawei sign-in ─── */
function readToken() { try { return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8')); } catch { return null; } }
function saveToken(t) {
  fs.mkdirSync(HOME, { recursive: true, mode: 0o700 });
  fs.writeFileSync(TOKEN_FILE, JSON.stringify({ ...t, savedAt: Date.now() }, null, 2), { mode: 0o600 });
}
function creds() {
  const id = process.env.HUAWEI_CLIENT_ID, secret = process.env.HUAWEI_CLIENT_SECRET;
  if (!id || !secret) throw new Error('Set HUAWEI_CLIENT_ID and HUAWEI_CLIENT_SECRET first (from your app in the Huawei developer console).');
  return { id, secret };
}
async function tokenRequest(form) {
  const res = await fetch(OAUTH + '/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) throw new Error(`Huawei sign-in failed (${res.status}): ${body.error_description || body.error || 'no token returned'}`);
  return { access_token: body.access_token, refresh_token: body.refresh_token || form.refresh_token, expires_at: Date.now() + (body.expires_in || 3600) * 1000, scope: body.scope };
}
async function login({ onUrl = url => console.log('\nOpen this link, sign in with the patient’s Huawei ID and approve access:\n\n' + url + '\n') } = {}) {
  const { id, secret } = creds();
  const state = randomBytes(12).toString('hex'), cb = new URL(REDIRECT);
  const url = `${OAUTH}/authorize?` + new URLSearchParams({ response_type: 'code', access_type: 'offline', client_id: id, redirect_uri: REDIRECT, scope: SCOPES, state });
  const code = await new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, REDIRECT);
      if (u.pathname !== cb.pathname) { res.writeHead(404).end(); return; }
      const ok = u.searchParams.get('state') === state && u.searchParams.get('code');
      res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/plain; charset=utf-8' }).end(ok ? 'AYO: access approved. You can close this tab.' : 'AYO: sign-in was not completed.');
      srv.close(); ok ? resolve(u.searchParams.get('code')) : reject(new Error('Sign-in was cancelled or the link did not match.'));
    });
    srv.on('error', reject);
    srv.listen(Number(cb.port || 80), cb.hostname, () => onUrl(url));
    setTimeout(() => { srv.close(); reject(new Error('Timed out after 5 minutes waiting for sign-in.')); }, 300000).unref();
  });
  saveToken(await tokenRequest({ grant_type: 'authorization_code', code, client_id: id, client_secret: secret, redirect_uri: REDIRECT }));
  console.log('Signed in. Token saved to ' + TOKEN_FILE + ' (readable only by you).');
}
async function accessToken() {
  const t = readToken();
  if (!t) throw new Error('Not signed in. Run: ayo-vitals login');
  if (t.expires_at - Date.now() > 60000) return t.access_token;
  if (!t.refresh_token) throw new Error('Sign-in expired. Run: ayo-vitals login');
  const { id, secret } = creds();
  const n = await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: id, client_secret: secret });
  saveToken(n); return n.access_token;
}

/* ─── Huawei Health Kit: read raw sample points ─── */
function fieldValue(v) { return v.floatValue ?? v.integerValue ?? v.longValue ?? v.value; }
export function parsePoints(body, type) {
  const pts = [];
  const groups = body.group || body.groups || [body];
  for (const g of groups) for (const set of g.sampleSet || g.sampleSets || []) for (const sp of set.samplePoints || []) {
    const ns = Number(sp.startTime ?? sp.endTime); if (!ns) continue;
    const at = ns > 1e15 ? ns / 1e6 : ns; // Huawei uses nanoseconds
    const vals = (sp.value || []).map(fieldValue).filter(v => typeof v === 'number');
    if (!vals.length) continue;
    pts.push({ type, at, value: vals[0] });
  }
  return pts;
}
async function pull({ days = 7 } = {}) {
  const token = await accessToken(), end = Date.now(), start = end - days * 864e5, pts = [];
  for (const [type, name] of Object.entries(TYPES)) {
    // Huawei limits how much one request may cover, so ask one day at a time.
    for (let t0 = start; t0 < end; t0 += 864e5) {
      const res = await fetch(HEALTH + '/sampleSet:polymerize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(process.env.HUAWEI_CLIENT_ID ? { 'x-client-id': process.env.HUAWEI_CLIENT_ID } : {}) },
        body: JSON.stringify({ polymerizeWith: [{ dataTypeName: name }], startTime: t0, endTime: Math.min(end, t0 + 864e5) })
      });
      if (res.status === 403) throw new Error(`Huawei refused ${type} data (403). Check that your app was approved for this scope and the patient allowed it.`);
      if (!res.ok) throw new Error(`Huawei returned ${res.status} for ${type}.`);
      pts.push(...parsePoints(await res.json(), type));
    }
  }
  return summarise(pts);
}

/* ─── command line ─── */
function args(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2); o[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; } else o._.push(a); }
  return o;
}
function write(doc, out) {
  const errs = validate(doc); if (errs.length) throw new Error('Refusing to write an invalid file:\n  ' + errs.join('\n  '));
  const txt = JSON.stringify(doc, null, 2);
  if (out) { fs.writeFileSync(out, txt); console.log(`Wrote ${doc.days.length} days to ${out}. Import it in AYO: Profile, Connected devices, Import readings.`); }
  else process.stdout.write(txt + '\n');
}
function table(doc) {
  const rows = [['Day', 'Resting HR', 'Avg HR', 'SpO2 avg/min', 'Steps']].concat(doc.days.map(d => [d.day, d.restingHr ?? '-', d.avgHr ?? '-', d.spo2Avg != null ? `${d.spo2Avg}/${d.spo2Min}%` : '-', d.steps ?? '-'].map(String)));
  const w = rows[0].map((_, c) => Math.max(...rows.map(r => r[c].length)));
  return rows.map(r => r.map((v, c) => v.padEnd(w[c])).join('  ')).join('\n');
}
const HELP = `ayo-vitals: watch readings for AYO

  ayo-vitals demo  [--days 7] [--out file]   labelled demo readings, no account needed
  ayo-vitals login                           sign in to Huawei and approve access
  ayo-vitals pull  [--days 7] [--out file]   read the last N days from Huawei Health Kit
  ayo-vitals check <file>                    validate a file and print a summary
  ayo-vitals logout                          delete the saved Huawei token

Huawei needs HUAWEI_CLIENT_ID and HUAWEI_CLIENT_SECRET in the environment.
Readings come from a consumer watch and are not clinical measurements.`;

export async function main(argv = process.argv.slice(2)) {
  const o = args(argv), cmd = o._[0], days = Math.max(1, Math.min(120, Number(o.days) || 7));
  if (!cmd || o.help || cmd === 'help') { console.log(HELP); return 0; }
  if (cmd === 'demo') { write(wrap(demoDays(days), { source: 'demo', device: 'Demo watch', demo: true }), o.out); return 0; }
  if (cmd === 'login') { await login(); return 0; }
  if (cmd === 'logout') { fs.rmSync(TOKEN_FILE, { force: true }); console.log('Signed out. Saved token deleted.'); return 0; }
  if (cmd === 'pull') {
    const d = await pull({ days });
    if (!d.length) { console.error('No readings in that period. Check that the watch has synced to the Huawei Health app.'); return 1; }
    write(wrap(d, { source: 'huawei', device: o.device || 'Huawei watch' }), o.out); return 0;
  }
  if (cmd === 'check') {
    const f = o._[1]; if (!f) { console.error('Usage: ayo-vitals check <file>'); return 2; }
    let doc; try { doc = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('Could not read JSON: ' + e.message); return 1; }
    const errs = validate(doc);
    if (errs.length) { console.error('Not a valid AYO vitals file:\n  ' + errs.join('\n  ')); return 1; }
    console.log(`${doc.device || 'Watch'} · ${doc.source}${doc.demo ? ' · DEMO DATA' : ''}\n\n` + table(doc)); return 0;
  }
  console.error(`Unknown command "${cmd}".\n\n` + HELP); return 2;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('ayo-vitals')) {
  main().then(c => process.exit(c), e => { console.error(e.message); process.exit(1); });
}
