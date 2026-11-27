// Huawei Health Kit client against a local mock of Huawei's OAuth and Health Kit servers.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as hw from '../src/sources/huawei-kit.js';
import { validate, makeDoc } from '../src/format.js';

const DAY = 864e5, NOW = Date.parse('2026-11-26T04:00:00Z'); // noon in Manila
const ns = ms => String(BigInt(ms) * 1000000n);
const pt = (type, ms, fields, int = false) => ({ dataTypeName: type, startTime: ns(ms), endTime: ns(ms + 1000), value: Object.entries(fields).map(([fieldName, v]) => int ? { fieldName, integerValue: v } : { fieldName, floatValue: v }) });
const manilaMidnight = d => Date.parse(`${d}T00:00:00+08:00`);

const servers = [];
test.after(() => servers.forEach(s => { s.closeAllConnections(); s.close(); }));

function mock({ privacy = '1', expireFirst = false, refuse = [] } = {}) {
  const log = { token: [], api: [] }; let issued = 0;
  const srv = http.createServer((req, res) => {
    let body = ''; req.on('data', c => body += c); req.on('end', () => {
      const send = (code, obj, h = {}) => { res.writeHead(code, { 'Content-Type': 'application/json', ...h }); res.end(JSON.stringify(obj)); };
      if (req.url === '/oauth2/v3/token') {
        const f = Object.fromEntries(new URLSearchParams(body)); log.token.push(f);
        if (f.client_secret !== 'sec') return send(400, { error: 'invalid_client' });
        issued++; return send(200, { access_token: 'tok' + issued, refresh_token: 'ref' + issued, expires_in: 3600, scope: 'x' });
      }
      const ep = req.url.replace('/healthkit/v2/', ''), b = JSON.parse(body || '{}');
      log.api.push({ ep, b, auth: req.headers.authorization, cid: req.headers['x-client-id'], ver: req.headers['x-version'], trace: req.headers['x-caller-trace-id'] });
      if (expireFirst && log.api.length === 1) return send(401, { error: { message: 'token expired' } });
      if (ep === 'sampleSet:dailyPolymerize') {
        const type = b.dataTypes[0];
        if (refuse.includes(type)) return send(403, { error: { message: 'scope not granted' } });
        const days = ['2026-11-24', '2026-11-25'];
        const stat = {
          'com.huawei.instantaneous.heart_rate': ['com.huawei.continuous.heart_rate.statistics', { avg: 81.6, max: 120, min: 58, last: 75 }],
          'com.huawei.instantaneous.resting_heart_rate': ['com.huawei.continuous.resting_heart_rate.statistics', { avg: 66.2, max: 70 }],
          'com.huawei.instantaneous.blood_pressure': ['com.huawei.continuous.body.blood_pressure.statistics', { systolic_pressure_avg: 131, systolic_pressure_max: 142, diastolic_pressure_avg: 84, diastolic_pressure_max: 90 }],
          'com.huawei.instantaneous.spo2': ['com.huawei.continuous.spo2.statistics', { saturation_avg: 96.4, saturation_min: 92, saturation_max: 99 }],
          'com.huawei.instantaneous.breathe_rate': ['com.huawei.continuous.breathe_rate.statistics', { avgBreatheRate: 16, minBreatheRate: 12, maxBreatheRate: 21 }, true],
          'com.huawei.instantaneous.body.temperature': ['com.huawei.continuous.body.temperature.statistics', { avg: 36.64 }],
          'com.huawei.continuous.steps.delta': ['com.huawei.continuous.steps.total', { steps: 3456 }, true]
        }[type];
        return send(200, { group: days.map(d => ({ startTime: manilaMidnight(d), endTime: manilaMidnight(d) + DAY - 1, sampleSet: [{ samplePoints: [pt(stat[0], manilaMidnight(d), stat[1], stat[2])] }] })) }, { 'x-health-app-privacy': privacy });
      }
      if (ep === 'sampleSet:polymerize') {
        const type = b.polymerizeWith[0].dataTypeName, t = manilaMidnight('2026-11-25') + 7 * 3600e3;
        const pts = { 'com.huawei.instantaneous.blood_pressure': [pt(type, t, { systolic_pressure: 128, diastolic_pressure: 82, sphygmus: 70 }), pt(type, t + 12 * 3600e3, { systolic_pressure: 134, diastolic_pressure: 86 })],
          'com.huawei.instantaneous.spo2': [pt(type, t, { saturation: 95 })], 'com.huawei.instantaneous.body.temperature': [] }[type];
        return send(200, { group: [{ startTime: b.startTime, endTime: b.endTime, sampleSet: [{ samplePoints: pts }] }] }, { 'x-health-app-privacy': privacy });
      }
      send(404, {});
    });
  });
  servers.push(srv);
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r({ srv, log, base: `http://127.0.0.1:${srv.address().port}` })));
}

function cfg(base, extra = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ayo-hw-'));
  return hw.config({ HUAWEI_CLIENT_ID: '1234', HUAWEI_CLIENT_SECRET: 'sec', HUAWEI_OAUTH_BASE: base, HUAWEI_HEALTH_BASE: base + '/healthkit/v2', AYO_VITALS_CONFIG_DIR: dir, AYO_VITALS_PORT: '0', ...extra });
}

test('helpers: time zone offset, date windows', () => {
  assert.equal(hw.tzOffset('Asia/Manila'), '+0800');
  assert.equal(hw.tzOffset('UTC'), '+0000');
  const w = hw.windows(70, 31, NOW);
  assert.equal(w.length, 3); assert.equal(w[0][0], NOW - 70 * DAY); assert.equal(w.at(-1)[1], NOW);
  assert.ok(w.every(([s, e]) => e - s <= 31 * DAY));
});

test('needs AYO\'s Huawei app credentials', async () => {
  await assert.rejects(hw.login(hw.config({ AYO_VITALS_CONFIG_DIR: os.tmpdir() })), /HUAWEI_CLIENT_ID/);
  await assert.rejects(hw.pull(hw.config({ AYO_VITALS_CONFIG_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ayo-')) })), /Not signed in/);
});

test('login: authorize link, state check, code exchange, private token file', async () => {
  const m = await mock(); const c = cfg(m.base);
  // Port 0 would give a random port Huawei can't know about; pick a free one for the test.
  const probe = http.createServer(); await new Promise(r => probe.listen(0, '127.0.0.1', r)); c.port = probe.address().port; await new Promise(r => probe.close(r));
  const tok = await hw.login(c, { onUrl: async u => {
    const url = new URL(u);
    assert.equal(url.pathname, '/oauth2/v3/authorize');
    assert.equal(url.searchParams.get('access_type'), 'offline');
    assert.match(url.searchParams.get('scope'), /pulmonary\.read/);
    assert.match(url.searchParams.get('state'), /^[0-9a-zA-Z:/.]+$/);
    const cb = url.searchParams.get('redirect_uri');
    assert.equal((await fetch(`${cb}?code=abc&state=wrong`)).status, 400); // forged state is ignored
    assert.equal((await fetch(`${cb}?code=abc&state=${url.searchParams.get('state')}`)).status, 200);
  } });
  assert.equal(tok.access_token, 'tok1');
  assert.equal(m.log.token[0].grant_type, 'authorization_code'); assert.equal(m.log.token[0].code, 'abc');
  const file = path.join(c.dir, 'huawei-token.json');
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.ok(hw.logout(c)); assert.ok(!fs.existsSync(file));
});

async function signedIn(c, expiresAt = NOW * 2) {
  fs.mkdirSync(c.dir, { recursive: true });
  fs.writeFileSync(path.join(c.dir, 'huawei-token.json'), JSON.stringify({ access_token: 'old', refresh_token: 'ref0', expires_at: expiresAt }));
}

test('pull: daily statistics and readings map to a valid AYO file', async () => {
  const m = await mock(); const c = cfg(m.base); await signedIn(c);
  const r = await hw.pull(c, { days: 3, now: NOW });
  assert.deepEqual(r.warnings, []);
  const d25 = r.days.find(d => d.day === '2026-11-25');
  assert.deepEqual(d25, { day: '2026-11-25', avgHr: 82, maxHr: 120, restingHr: 66, bpSysAvg: 131, bpDiaAvg: 84, bpSysMax: 142, bpDiaMax: 90, spo2Avg: 96, spo2Min: 92, rrAvg: 16, rrMin: 12, rrMax: 21, tempCAvg: 36.6, steps: 3456, bpCount: 2 });
  assert.equal(r.readings.length, 3);
  assert.deepEqual(r.readings.find(x => x.sys === 128), { at: '2026-11-24T23:00:00.000Z', source: 'huawei', device: 'Huawei watch', sys: 128, dia: 82, hr: 70 });
  assert.deepEqual(validate(makeDoc({ source: 'huawei', days: r.days, readings: r.readings })), []);
  const daily = m.log.api.filter(a => a.ep === 'sampleSet:dailyPolymerize');
  assert.equal(daily.length, 7); // one request per type
  assert.deepEqual(daily[0].b, { dataTypes: ['com.huawei.instantaneous.heart_rate'], startDay: '20261123', endDay: '20261126', timeZone: '+0800' });
  assert.ok(m.log.api.every(a => a.auth === 'Bearer old' && a.cid === '1234' && a.ver && a.trace));
  const det = m.log.api.find(a => a.ep === 'sampleSet:polymerize');
  assert.equal(det.b.endTime - det.b.startTime, 3 * DAY);
});

test('pull: refreshes an expired token, and once more after a 401', async () => {
  const m = await mock({ expireFirst: true }); const c = cfg(m.base); await signedIn(c, Date.now() - 1000);
  await hw.pull(c, { days: 1, now: NOW });
  assert.deepEqual(m.log.token.map(t => t.grant_type), ['refresh_token', 'refresh_token']);
  assert.equal(m.log.token[0].refresh_token, 'ref0');
  assert.equal(hw.loadToken(c).refresh_token, 'ref2');
});

test('pull: a refused type becomes a warning, the rest still arrives', async () => {
  const m = await mock({ refuse: ['com.huawei.instantaneous.breathe_rate'] }); const c = cfg(m.base); await signedIn(c);
  const r = await hw.pull(c, { days: 2, now: NOW });
  assert.equal(r.warnings.length, 1); assert.match(r.warnings[0], /^rr: Huawei returned 403: scope not granted/);
  assert.ok(r.days.every(d => d.rrAvg == null && d.avgHr != null));
});

test('pull: tells the patient to turn on Health Kit in Huawei Health', async () => {
  const m = await mock({ privacy: '2' }); const c = cfg(m.base); await signedIn(c);
  await assert.rejects(hw.pull(c, { days: 1, now: NOW }), /Privacy management/);
});
