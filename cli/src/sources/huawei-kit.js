// Huawei Health Kit cloud API: sign-in with the patient's HUAWEI ID, then read their readings.
// Endpoints, fields and scopes: docs/huawei-health-kit.md.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { TYPES, SCOPES, pointsOf, pointToSample, statToDayFields } from '../huawei-map.js';
import { summarize, toReadings, dayOf } from '../summarize.js';

const VERSION = '1.0.0';
const DAY_MS = 864e5;

export function config(env = process.env) {
  return {
    clientId: env.HUAWEI_CLIENT_ID || '',
    clientSecret: env.HUAWEI_CLIENT_SECRET || '',
    oauthBase: (env.HUAWEI_OAUTH_BASE || 'https://oauth-login.cloud.huawei.com').replace(/\/$/, ''),
    apiBase: (env.HUAWEI_HEALTH_BASE || 'https://health-api.cloud.huawei.com/healthkit/v2').replace(/\/$/, ''),
    port: Number(env.AYO_VITALS_PORT || 8765),
    dir: env.AYO_VITALS_CONFIG_DIR || path.join(os.homedir(), '.config', 'ayo-vitals')
  };
}

export class HuaweiError extends Error {}

function needCreds(c) {
  if (!c.clientId || !c.clientSecret) throw new HuaweiError('Set HUAWEI_CLIENT_ID and HUAWEI_CLIENT_SECRET to AYO\'s Huawei app ID and secret (from the HUAWEI Developers console).');
}
const tokenFile = c => path.join(c.dir, 'huawei-token.json');

export function loadToken(c) { try { return JSON.parse(fs.readFileSync(tokenFile(c), 'utf8')); } catch { return null; } }
function saveToken(c, t) {
  fs.mkdirSync(c.dir, { recursive: true, mode: 0o700 });
  const tok = { access_token: t.access_token, refresh_token: t.refresh_token, scope: t.scope, expires_at: Date.now() + (Number(t.expires_in) || 3600) * 1000 };
  fs.writeFileSync(tokenFile(c), JSON.stringify(tok, null, 2), { mode: 0o600 });
  return tok;
}
export function logout(c) { try { fs.rmSync(tokenFile(c)); return true; } catch { return false; } }

async function tokenRequest(c, form) {
  const res = await fetch(`${c.oauthBase}/oauth2/v3/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, ...form }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) throw new HuaweiError(`Huawei sign-in failed (${res.status}${body.error ? ': ' + body.error : ''}${body.error_description ? ', ' + body.error_description : ''}).`);
  return body;
}

export function authorizeUrl(c, state) {
  const q = new URLSearchParams({ response_type: 'code', access_type: 'offline', client_id: c.clientId, redirect_uri: `http://127.0.0.1:${c.port}/callback`, scope: SCOPES.join(' '), state });
  return `${c.oauthBase}/oauth2/v3/authorize?${q}`;
}

/** Opens a one-time local page that receives Huawei's sign-in redirect. onUrl gets the sign-in link to show the patient. */
export async function login(c, { onUrl = () => {}, timeoutMs = 5 * 60e3 } = {}) {
  needCreds(c);
  const state = crypto.randomBytes(16).toString('hex'), redirect = `http://127.0.0.1:${c.port}/callback`;
  const code = await new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, redirect);
      if (u.pathname !== '/callback') { res.writeHead(404).end(); return; }
      const ok = u.searchParams.get('state') === state && u.searchParams.get('code');
      res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/html; charset=utf-8' }).end(ok ? '<p>Signed in. You can close this tab and go back to the AYO vitals tool.</p>' : '<p>Sign-in did not complete. Go back to the AYO vitals tool and try again.</p>');
      if (u.searchParams.get('error')) { clearTimeout(to); srv.close(); reject(new HuaweiError(`Huawei sign-in was cancelled (${u.searchParams.get('error')}).`)); }
      else if (ok) { clearTimeout(to); srv.close(); resolve(u.searchParams.get('code')); }
    });
    const to = setTimeout(() => { srv.close(); reject(new HuaweiError('Sign-in timed out after 5 minutes.')); }, timeoutMs);
    srv.on('error', e => { clearTimeout(to); reject(new HuaweiError(`Couldn't open port ${c.port} for the sign-in page (${e.code}). Set AYO_VITALS_PORT to another port registered in the Huawei console.`)); });
    srv.listen(c.port, '127.0.0.1', () => onUrl(authorizeUrl(c, state)));
  });
  return saveToken(c, await tokenRequest(c, { grant_type: 'authorization_code', code, redirect_uri: redirect }));
}

async function accessToken(c, { force = false } = {}) {
  const t = loadToken(c);
  if (!t) throw new HuaweiError('Not signed in to Huawei. Run: ayo-vitals huawei login');
  if (!force && t.expires_at > Date.now() + 60e3) return t.access_token;
  if (!t.refresh_token) throw new HuaweiError('The Huawei sign-in has expired. Run: ayo-vitals huawei login');
  needCreds(c);
  const nt = await tokenRequest(c, { grant_type: 'refresh_token', refresh_token: t.refresh_token });
  return saveToken(c, { ...nt, refresh_token: nt.refresh_token || t.refresh_token }).access_token;
}

async function api(c, endpoint, body) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await accessToken(c, { force: attempt > 0 });
    const res = await fetch(`${c.apiBase}/${endpoint}`, { method: 'POST', body: JSON.stringify(body), headers: {
      'Content-Type': 'application/json; charset=UTF-8', Authorization: `Bearer ${token}`,
      'x-client-id': c.clientId, 'x-version': VERSION, 'x-caller-trace-id': crypto.randomUUID() } });
    if (res.status === 401 && attempt === 0) continue;
    if (res.headers.get('x-health-app-privacy') === '2') throw new HuaweiError('The patient has not turned on HUAWEI Health Kit in the Huawei Health app yet. Android: Me > Privacy management, turn on HUAWEI Health Kit. iPhone: Me > Third party services > HUAWEI Health Kit, touch LINK. Then run the pull again.');
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new HuaweiError(`Huawei returned ${res.status}${data.error ? ': ' + (data.error.message || data.error) : ''}`);
    return data;
  }
}

export function tzOffset(tz, at = new Date()) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(at).find(p => p.type === 'timeZoneName').value;
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(part); return m ? `${m[1]}${m[2]}${m[3] || '00'}` : '+0000';
}
const ymd = (d, tz) => dayOf(d, tz).replace(/-/g, '');

/** Windows of at most `size` days, oldest first, covering the last `days` days up to now. */
export function windows(days, size, now = Date.now()) {
  const out = []; let end = now;
  const start = now - days * DAY_MS;
  while (end > start) { const s = Math.max(start, end - size * DAY_MS); out.unshift([s, end]); end = s; }
  return out;
}

/** Reads the last `days` days. Returns { days, readings, warnings }. */
export async function pull(c, { days = 14, tz = 'Asia/Manila', now = Date.now() } = {}) {
  if (!(days >= 1 && days <= 120)) throw new HuaweiError('Choose between 1 and 120 days.');
  const warnings = [], dayFields = new Map(), offset = tzOffset(tz, new Date(now));
  // 1. Daily statistics, one type at a time so one refused type doesn't stop the rest.
  for (const [k, type] of Object.entries(TYPES)) {
    for (const [s, e] of windows(days, 31, now)) {
      try {
        const res = await api(c, 'sampleSet:dailyPolymerize', { dataTypes: [type], startDay: ymd(s, tz), endDay: ymd(e, tz), timeZone: offset });
        for (const g of res.group || []) {
          const day = dayOf(g.startTime, tz);
          for (const s2 of g.sampleSet || []) for (const p of s2.samplePoints || []) Object.assign(dayFields.get(day) || dayFields.set(day, { day }).get(day), statToDayFields(p));
        }
      } catch (err) {
        if (err instanceof HuaweiError && /HUAWEI Health Kit in the Huawei Health app|Not signed in|expired|sign-in failed/.test(err.message)) throw err;
        warnings.push(`${k}: ${err.message}`); break;
      }
    }
  }
  // 2. Individual blood pressure, oxygen and temperature readings (respiration has no detail data at Huawei).
  const samples = [];
  for (const type of [TYPES.bp, TYPES.spo2, TYPES.temp]) {
    for (const [s, e] of windows(days, 30, now)) {
      try { samples.push(...pointsOf(await api(c, 'sampleSet:polymerize', { polymerizeWith: [{ dataTypeName: type }], startTime: Math.round(s), endTime: Math.round(e) })).map(pointToSample).filter(Boolean)); }
      catch (err) { warnings.push(`${type.split('.').pop()} readings: ${err.message}`); break; }
    }
  }
  // Days with readings but no statistics still get a summary; bpCount comes from the readings.
  for (const d of summarize(samples, { tz })) {
    const ex = dayFields.get(d.day) || dayFields.set(d.day, { day: d.day }).get(d.day);
    for (const [k, v] of Object.entries(d)) if (ex[k] == null) ex[k] = v;
    if (d.bpCount) ex.bpCount = d.bpCount;
  }
  const out = [...dayFields.values()].filter(d => Object.keys(d).length > 1);
  return { days: out, readings: toReadings(samples, { source: 'huawei', device: 'Huawei watch' }), warnings };
}
