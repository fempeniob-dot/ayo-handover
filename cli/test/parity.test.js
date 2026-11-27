// The CLI and the app must agree on what a valid readings file is. This reads the app's own code from app/ayo-app.html.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { DAY_LIMITS, READING_LIMITS, FORMAT, validate, makeDoc } from '../src/format.js';
import { demoData, SCENARIOS } from '../src/sources/demo.js';

const html = fs.readFileSync(fileURLToPath(new URL('../../app/ayo-app.html', import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const grab = re => { const m = re.exec(html); assert.ok(m, 'not found in app/ayo-app.html: ' + re); return m[0]; };
const ctx = vm.createContext({});
vm.runInContext([
  grab(/const VITALS_FORMAT = [^;]+;/), grab(/const VITAL_LIMITS = \{[^;]+\};/), grab(/const READING_KEYS = [^;]+;/), grab(/const VRANGE = \{[^;]+\};/),
  grab(/function validateVitals\(doc\) \{[\s\S]*?\n\}\n/),
  'this.app = { VITALS_FORMAT, VITAL_LIMITS, READING_KEYS, VRANGE, validateVitals };'
].join('\n'), ctx);
const app = ctx.app;
const plain = o => JSON.parse(JSON.stringify(o));

test('same format name', () => assert.equal(app.VITALS_FORMAT, FORMAT));
test('same daily summary limits', () => assert.deepEqual(plain(app.VITAL_LIMITS), DAY_LIMITS));
test('same individual reading limits', () => {
  assert.deepEqual([...app.READING_KEYS].sort(), Object.keys(READING_LIMITS).sort());
  for (const k of app.READING_KEYS) assert.deepEqual(plain(app.VRANGE[k]), READING_LIMITS[k], k);
});
test('the app accepts every file the CLI makes', () => {
  for (const s of Object.keys(SCENARIOS)) assert.deepEqual(plain(app.validateVitals(makeDoc({ source: 'demo', demo: true, ...demoData({ scenario: s }) }))), [], s);
});
test('the app and the CLI reject the same bad files', () => {
  const base = makeDoc({ source: 'csv', days: [{ day: '2026-11-20', rrAvg: 16 }], readings: [{ at: '2026-11-20T00:00:00Z', rr: 16 }] });
  const bad = [
    { ...base, format: 'other' },
    { ...base, days: [{ day: '2026-11-20', rrAvg: 80 }] },
    { ...base, days: [{ day: '2026-11-20', rrMin: 20, rrMax: 15 }] },
    { ...base, days: [{ day: '2026-11-20', bpSysAvg: 80, bpDiaAvg: 90 }] },
    { ...base, readings: [{ at: '2026-11-20T00:00:00Z', rr: 2 }] },
    { ...base, readings: [{ at: '2026-11-20T00:00:00Z', sys: 120 }] },
    { ...base, readings: [{ at: 'later', hr: 70 }] },
    { ...base, days: [], readings: [] }
  ];
  for (const d of bad) { assert.ok(app.validateVitals(d).length > 0, JSON.stringify(d).slice(0, 120)); assert.ok(validate(d).length > 0); }
  assert.deepEqual(plain(app.validateVitals(base)), []); assert.deepEqual(validate(base), []);
});
