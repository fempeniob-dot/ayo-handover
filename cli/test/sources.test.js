import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, toReadings, dayOf } from '../src/summarize.js';
import { readCsv, parseCsv, TEMPLATE } from '../src/sources/csv.js';
import { readHuaweiExport } from '../src/sources/huawei-export.js';
import { demoData, SCENARIOS } from '../src/sources/demo.js';
import { validate, makeDoc } from '../src/format.js';
import { sfloat, float32, parseGatt } from '../src/gatt.js';
import { uuid16 } from '../src/sources/ble.js';

test('days follow Manila time', () => {
  assert.equal(dayOf('2026-11-20T16:30:00Z'), '2026-11-21'); // 00:30 in Manila
  assert.equal(dayOf('2026-11-20T15:30:00Z'), '2026-11-20');
});

test('summarize: averages, extremes, step totals and resting HR', () => {
  const hr = Array.from({ length: 20 }, (_, i) => ({ at: `2026-11-20T0${i % 9}:00:00+08:00`, hr: 60 + i }));
  const days = summarize([...hr,
    { at: '2026-11-20T07:00:00+08:00', sys: 130, dia: 80 }, { at: '2026-11-20T19:00:00+08:00', sys: 150, dia: 90 },
    { at: '2026-11-20T03:00:00+08:00', spo2: 93 }, { at: '2026-11-20T04:00:00+08:00', spo2: 97 },
    { at: '2026-11-20T03:00:00+08:00', rr: 14 }, { at: '2026-11-20T04:00:00+08:00', rr: 17 },
    { at: '2026-11-20T10:00:00+08:00', steps: 1000 }, { at: '2026-11-20T11:00:00+08:00', steps: 500 }]);
  assert.equal(days.length, 1);
  const d = days[0];
  assert.equal(d.day, '2026-11-20');
  assert.equal(d.restingHr, 61); // lowest tenth of 60..79 is 60 and 61; their average 60.5 rounds to 61
  assert.equal(d.avgHr, 70); assert.equal(d.maxHr, 79);
  assert.deepEqual([d.bpCount, d.bpSysAvg, d.bpDiaAvg, d.bpSysMax, d.bpDiaMax], [2, 140, 85, 150, 90]);
  assert.deepEqual([d.spo2Avg, d.spo2Min], [95, 93]);
  assert.deepEqual([d.rrAvg, d.rrMin, d.rrMax], [15.5, 14, 17]);
  assert.equal(d.steps, 1500);
  assert.deepEqual(validate(makeDoc({ source: 'csv', days })), []);
});

test('toReadings keeps spot measurements only', () => {
  const r = toReadings([{ at: '2026-11-20T07:00:00Z', hr: 70 }, { at: '2026-11-20T07:05:00Z', sys: 131.4, dia: 80.6, hr: 70 }, { at: '2026-11-20T07:06:00Z', rr: 16.25 }], { source: 'csv', device: 'D' });
  assert.equal(r.length, 2);
  assert.deepEqual(r[0], { at: '2026-11-20T07:05:00.000Z', source: 'csv', device: 'D', sys: 131, dia: 81, hr: 70 });
  assert.equal(r[1].rr, 16.3);
});

test('CSV: template converts', () => {
  const { samples, errors } = readCsv(TEMPLATE);
  assert.deepEqual(errors, []); assert.equal(samples.length, 2);
  assert.deepEqual(samples[0], { at: '2026-11-19T23:30:00.000Z', sys: 128, dia: 82, hr: 72, spo2: 97, rr: 16, tempC: 36.6 });
});
test('CSV: other apps\' column names, semicolons, Fahrenheit, local times', () => {
  const { samples, errors } = readCsv('Date Time;Systolic;Diastolic;Pulse;Respiratory Rate;Temperature F\n2026-11-20 07:30;140;90;80;22;99.5\n', { tzOffset: '+08:00' });
  assert.deepEqual(errors, []);
  assert.deepEqual(samples[0], { at: '2026-11-19T23:30:00.000Z', sys: 140, dia: 90, hr: 80, rr: 22, tempC: 37.5 });
});
test('CSV: quoted cells and bad rows', () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi"""\n'), [['a', 'b'], ['x, y', 'say "hi"']]);
  const { samples, errors } = readCsv('time,hr\nyesterday,70\n2026-11-20T07:00:00Z,abc\n2026-11-20T08:00:00Z,71\n');
  assert.equal(samples.length, 1); assert.equal(errors.length, 2);
  assert.match(readCsv('when,hr\n1,2').errors[0], /No time column/);
});

test('Huawei export: finds Health Kit sample points anywhere in the JSON', () => {
  const pt = (type, fields, sec) => ({ dataTypeName: type, startTime: String(BigInt(sec) * 1000000000n), endTime: '0', value: Object.entries(fields).map(([fieldName, v]) => ({ fieldName, floatValue: v })) });
  const json = { exportVersion: 1, data: [{ list: [pt('com.huawei.instantaneous.blood_pressure', { systolic_pressure: 135, diastolic_pressure: 85, sphygmus: 72 }, 1763600000)] }, { deep: { x: [pt('com.huawei.instantaneous.spo2', { saturation: 95 }, 1763600100), pt('com.huawei.unknown', { a: 1 }, 1763600200)] } }] };
  const { samples, errors } = readHuaweiExport(json);
  assert.deepEqual(errors, []);
  assert.deepEqual(samples, [{ at: new Date(1763600000e3).toISOString(), sys: 135, dia: 85, hr: 72 }, { at: new Date(1763600100e3).toISOString(), spo2: 95 }]);
  assert.match(readHuaweiExport({ nothing: true }).errors[0], /No Huawei readings/);
});

test('demo: every scenario makes a valid, repeatable, labelled file', () => {
  for (const s of Object.keys(SCENARIOS)) {
    const now = new Date('2026-11-26T12:00:00Z'), a = demoData({ scenario: s, now }), b = demoData({ scenario: s, now });
    assert.deepEqual(a, b, s);
    assert.deepEqual(validate(makeDoc({ source: 'demo', demo: true, ...a })), [], s);
    assert.equal(a.days.length, 14);
  }
  const fast = demoData({ scenario: 'fast-breathing', now: new Date('2026-11-26T12:00:00Z') });
  assert.ok(fast.days.at(-1).rrAvg >= 23);
  const hi = demoData({ scenario: 'high-bp', now: new Date('2026-11-26T12:00:00Z') });
  assert.ok(hi.readings.at(-1).sys > 180);
  assert.throws(() => demoData({ scenario: 'nope' }), /Unknown scenario/);
});

test('Bluetooth number formats', () => {
  assert.equal(sfloat(0x0078), 120);       // 120 × 10^0
  assert.equal(sfloat(0xF4D2), 123.4);    // 1234 × 10^-1
  assert.equal(sfloat(0x07FF), null);     // NaN marker
  assert.equal(float32(0xFF00016F), 36.7); // 367 × 10^-1
  assert.equal(float32(0x007FFFFF), null);
});
test('Bluetooth measurements decode like the app', () => {
  // Blood pressure, mmHg, with pulse: flags 0x04, sys 128, dia 82, MAP 97, pulse 71
  assert.deepEqual(parseGatt(0x2A35, Buffer.from([0x04, 0x80, 0x00, 0x52, 0x00, 0x61, 0x00, 0x47, 0x00])), { sys: 128, dia: 82, hr: 71 });
  // Blood pressure in kPa (flags 0x01): 16.0/10.9 kPa → 120/82 mmHg
  assert.deepEqual(parseGatt(0x2A35, Buffer.from([0x01, 0xA0, 0xF0, 0x6D, 0xF0, 0x00, 0x00])), { sys: 120, dia: 82, hr: null });
  assert.deepEqual(parseGatt(0x2A37, Buffer.from([0x00, 72])), { hr: 72 });
  assert.deepEqual(parseGatt(0x2A37, Buffer.from([0x01, 0x2C, 0x01])), { hr: 300 });
  assert.deepEqual(parseGatt(0x2A5E, Buffer.from([0x00, 0x61, 0x00, 0x48, 0x00])), { spo2: 97, hr: 72 });
  assert.deepEqual(parseGatt(0x2A1C, Buffer.from([0x00, 0x6F, 0x01, 0x00, 0xFF])), { tempC: 36.7 });
  assert.deepEqual(parseGatt(0x2A1C, Buffer.from([0x01, 0xE1, 0x03, 0x00, 0xFF])), { tempC: 37.4 }); // 99.3 °F = 37.4 °C
  assert.equal(uuid16('2a35'), 0x2A35); assert.equal(uuid16('00002a3500001000800000805f9b34fb'), 0x2A35);
});
