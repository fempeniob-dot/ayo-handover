import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, makeDoc, FORMAT } from '../src/format.js';

const day = (extra = {}) => ({ day: '2026-11-20', restingHr: 70, spo2Avg: 96, spo2Min: 94, rrAvg: 16, rrMin: 13, rrMax: 19, ...extra });
const doc = (o = {}) => ({ format: FORMAT, source: 'csv', device: 'X', days: [day()], ...o });

test('accepts a good file', () => assert.deepEqual(validate(doc()), []));
test('rejects other formats', () => assert.deepEqual(validate({ format: 'x' }), ['This is not an AYO readings file.']));
test('needs days or readings', () => assert.match(validate(doc({ days: [] }))[0], /no days/));
test('respiration out of range', () => {
  assert.match(validate(doc({ days: [day({ rrAvg: 70 })] })).join(), /rrAvg 70/);
  assert.match(validate(doc({ days: [day({ rrMin: 2 })] })).join(), /rrMin 2/);
});
test('respiration min above max', () => assert.match(validate(doc({ days: [day({ rrMin: 20, rrMax: 18 })] })).join(), /breathing rate/));
test('diastolic must be below systolic', () => assert.match(validate(doc({ days: [day({ bpSysAvg: 90, bpDiaAvg: 95 })] })).join(), /diastolic/));
test('duplicate days', () => assert.match(validate(doc({ days: [day(), day()] })).join(), /twice/));
test('strings are not numbers', () => assert.match(validate(doc({ days: [day({ restingHr: '70' })] })).join(), /restingHr/));
test('at most 120 days', () => {
  const days = Array.from({ length: 121 }, (_, i) => ({ day: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), restingHr: 70 }));
  assert.match(validate(doc({ days })).join(), /120 days/);
});
test('readings: checks values, pairs and times', () => {
  const r = (x) => validate(doc({ days: undefined, readings: [{ at: '2026-11-20T07:00:00Z', ...x }] }));
  assert.deepEqual(r({ sys: 130, dia: 85, rr: 18 }), []);
  assert.match(r({ sys: 130 }).join(), /both numbers/);
  assert.match(r({ rr: 90 }).join(), /rr 90/);
  assert.match(r({}).join(), /no values/);
  assert.match(validate(doc({ readings: [{ at: 'soon', hr: 70 }] })).join(), /unreadable time/);
  assert.match(validate(doc({ readings: [{ at: new Date(Date.now() + 3600e3).toISOString(), hr: 70 }] })).join(), /future/);
});
test('makeDoc sorts and labels', () => {
  const d = makeDoc({ source: 'demo', device: 'W', demo: true, days: [day({ day: '2026-11-21' }), day()] });
  assert.equal(d.format, FORMAT); assert.equal(d.demo, true); assert.deepEqual(d.days.map(x => x.day), ['2026-11-20', '2026-11-21']); assert.equal(d.readings, undefined);
});
