// End-to-end test of ayo-vitals against a fake Huawei sign-in and Health Kit server. No network needed.
import http from 'node:http'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), cli = path.join(here, 'ayo-vitals.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ayo-vitals-'));
const ok = [], bad = []; const check = (n, c, x = '') => (c ? ok : bad).push((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x));
const seen = { auth: [], scopes: '' };
const NS = 1e6, now = Date.now();
const fake = http.createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c;
  if (req.url === '/oauth/token') {
    const f = new URLSearchParams(body); seen.grant = f.get('grant_type'); seen.secret = f.get('client_secret');
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ access_token: 'tok-1', refresh_token: 'ref-1', expires_in: 3600 }));
  }
  if (req.url === '/health/sampleSet:polymerize') {
    seen.auth.push(req.headers.authorization); const q = JSON.parse(body), name = q.polymerizeWith[0].dataTypeName;
    if (q.endTime < now - 864e5 * 2) return res.writeHead(200).end(JSON.stringify({ group: [] }));
    const mk = (t, v, k) => ({ startTime: String(t * NS), value: [{ fieldName: 'x', [k]: v }] });
    const t = q.startTime + 3600e3;
    const pts = name.includes('heart_rate') ? [60, 62, 64, 70, 80, 95, 66, 68, 72, 61].map((v, i) => mk(t + i * 6e5, v, 'floatValue'))
      : name.includes('spo2') ? [97, 95, 96].map((v, i) => mk(t + i * 6e5, v, 'floatValue'))
      : [1000, 1500, 250].map((v, i) => mk(t + i * 6e5, v, 'integerValue'));
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ group: [{ sampleSet: [{ samplePoints: pts }] }] }));
  }
  res.writeHead(404).end();
});
await new Promise(r => fake.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + fake.address().port;
const env = { ...process.env, AYO_VITALS_HOME: tmp, HUAWEI_CLIENT_ID: 'cid', HUAWEI_CLIENT_SECRET: 'sec', HUAWEI_OAUTH_BASE: base + '/oauth', HUAWEI_HEALTH_API: base + '/health', HUAWEI_REDIRECT_URI: 'http://127.0.0.1:8799/callback' };
function run(args, onOut) {
  return new Promise(res => { const p = spawn(process.execPath, [cli, ...args], { env }); let out = '', err = '';
    p.stdout.on('data', d => { out += d; onOut && onOut(out); }); p.stderr.on('data', d => err += d); p.on('close', code => res({ code, out, err })); });
}
// demo + check
const demoFile = path.join(tmp, 'demo.json');
let r = await run(['demo', '--days', '10', '--out', demoFile]);
const demo = JSON.parse(fs.readFileSync(demoFile, 'utf8'));
check('demo writes 10 labelled days', r.code === 0 && demo.days.length === 10 && demo.demo === true && demo.format === 'ayo-vitals/1');
r = await run(['check', demoFile]); check('check accepts the demo file and marks it DEMO', r.code === 0 && r.out.includes('DEMO DATA'));
fs.writeFileSync(path.join(tmp, 'bad.json'), JSON.stringify({ format: 'ayo-vitals/1', days: [{ day: '2026-11-20', restingHr: 400 }] }));
r = await run(['check', path.join(tmp, 'bad.json')]); check('check rejects impossible values', r.code === 1 && r.err.includes('restingHr'));
r = await run(['pull']); check('pull before login asks to sign in', r.code === 1 && r.err.includes('ayo-vitals login'));
// login: follow the printed link like a browser would
let fired = false;
r = await run(['login'], out => { const m = out.match(/https?:\/\/\S+authorize\?\S+/); if (m && !fired) { fired = true; const u = new URL(m[0]); seen.scopes = u.searchParams.get('scope');
  setTimeout(() => fetch(`${u.searchParams.get('redirect_uri')}?code=abc&state=${u.searchParams.get('state')}`).catch(() => {}), 100); } });
check('login exchanges the code for a token', r.code === 0 && seen.grant === 'authorization_code' && seen.secret === 'sec', r.err);
check('login asks for heart rate, blood oxygen and steps', /heartrate/.test(seen.scopes) && /oxygen/.test(seen.scopes) && /step/.test(seen.scopes));
const st = fs.statSync(path.join(tmp, 'token.json'));
check('token file is readable only by the owner', (st.mode & 0o077) === 0, (st.mode & 0o777).toString(8));
// pull
const pulled = path.join(tmp, 'pulled.json');
r = await run(['pull', '--days', '3', '--out', pulled]);
const doc = r.code === 0 ? JSON.parse(fs.readFileSync(pulled, 'utf8')) : { days: [] };
check('pull writes a valid Huawei file', r.code === 0 && doc.source === 'huawei' && doc.demo === false, r.err);
const last = doc.days[doc.days.length - 1] || {};
check('pull sends the bearer token', seen.auth.every(a => a === 'Bearer tok-1') && seen.auth.length === 9, seen.auth.length);
check('daily summary: steps added up', doc.days.some(d => d.steps === 2750), JSON.stringify(doc.days));
check('daily summary: SpO2 average and lowest', doc.days.some(d => d.spo2Avg === 96 && d.spo2Min === 95));
check('daily summary: resting below average heart rate', doc.days.every(d => d.restingHr == null || d.restingHr <= d.avgHr) && doc.days.some(d => d.maxHr === 95));
// refresh
const tok = JSON.parse(fs.readFileSync(path.join(tmp, 'token.json'))); tok.expires_at = Date.now() - 1; fs.writeFileSync(path.join(tmp, 'token.json'), JSON.stringify(tok));
r = await run(['pull', '--days', '1', '--out', pulled]); check('expired token is refreshed', r.code === 0 && seen.grant === 'refresh_token', r.err);
r = await run(['logout']); check('logout deletes the token', r.code === 0 && !fs.existsSync(path.join(tmp, 'token.json')));
fake.close(); fs.rmSync(tmp, { recursive: true, force: true });
console.log(ok.length + ' passed'); console.log(bad.length ? bad.join('\n') : 'ALL PASSED'); process.exit(bad.length ? 1 : 0);
