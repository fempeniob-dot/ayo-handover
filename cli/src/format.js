// The ayo-vitals/1 file format: what the AYO app imports from Profile → Connected devices.
// These limits must match VITAL_LIMITS and VRANGE in site/index.html. test/parity.test.js checks that.

export const FORMAT = 'ayo-vitals/1';
export const MAX_DAYS = 120;
export const MAX_READINGS = 2000;

// Daily summary fields and the values that are physically possible for each.
export const DAY_LIMITS = {
  restingHr: [25, 220], avgHr: [25, 230], maxHr: [25, 250],
  spo2Avg: [50, 100], spo2Min: [50, 100],
  steps: [0, 100000],
  bpCount: [0, 200], bpSysAvg: [60, 260], bpDiaAvg: [30, 160], bpSysMax: [60, 260], bpDiaMax: [30, 160],
  rrAvg: [4, 60], rrMin: [4, 60], rrMax: [4, 60],
  tempCAvg: [33, 43]
};

// Individual readings (spot measurements). Same ranges as the app's manual-entry form.
export const READING_LIMITS = {
  sys: [60, 260], dia: [30, 160], hr: [25, 250], spo2: [50, 100], rr: [4, 60], tempC: [33, 43], weightKg: [20, 300]
};

export const SOURCES = ['huawei', 'huawei-export', 'csv', 'bluetooth', 'demo'];

const isNum = v => typeof v === 'number' && Number.isFinite(v);
const inRange = (v, [lo, hi]) => isNum(v) && v >= lo && v <= hi;

/** Returns a list of plain-language problems; an empty list means the app will accept the file. */
export function validate(doc) {
  const errs = [];
  if (!doc || typeof doc !== 'object' || doc.format !== FORMAT) return ['This is not an AYO readings file.'];
  const days = doc.days || [], readings = doc.readings || [];
  if (!Array.isArray(days) || !Array.isArray(readings)) return ['days and readings must be lists.'];
  if (!days.length && !readings.length) return ['The file has no days of readings.'];
  if (days.length > MAX_DAYS) errs.push(`Import at most ${MAX_DAYS} days at a time.`);
  if (readings.length > MAX_READINGS) errs.push(`Import at most ${MAX_READINGS} readings at a time.`);
  const seen = new Set();
  days.forEach(d => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.day || '')) { errs.push('A day has an unreadable date.'); return; }
    if (seen.has(d.day)) errs.push(`${d.day} appears twice.`); seen.add(d.day);
    for (const [k, lim] of Object.entries(DAY_LIMITS)) if (d[k] != null && !inRange(d[k], lim)) errs.push(`${d.day}: ${k} ${d[k]} is not a possible value.`);
    if (d.bpSysAvg != null && d.bpDiaAvg != null && d.bpDiaAvg >= d.bpSysAvg) errs.push(`${d.day}: diastolic must be lower than systolic.`);
    if (d.spo2Min != null && d.spo2Avg != null && d.spo2Min > d.spo2Avg) errs.push(`${d.day}: lowest oxygen is above the average.`);
    if (d.rrMin != null && d.rrMax != null && d.rrMin > d.rrMax) errs.push(`${d.day}: lowest breathing rate is above the highest.`);
  });
  readings.forEach((r, i) => {
    const at = Date.parse(r.at || '');
    if (!r.at || Number.isNaN(at)) { errs.push(`Reading ${i + 1} has an unreadable time.`); return; }
    if (at > Date.now() + 5 * 60e3) errs.push(`Reading ${i + 1} is in the future.`);
    const vals = Object.keys(READING_LIMITS).filter(k => r[k] != null);
    if (!vals.length) errs.push(`Reading ${i + 1} has no values.`);
    vals.forEach(k => { if (!inRange(r[k], READING_LIMITS[k])) errs.push(`Reading ${i + 1}: ${k} ${r[k]} is not a possible value.`); });
    if ((r.sys != null) !== (r.dia != null)) errs.push(`Reading ${i + 1}: blood pressure needs both numbers.`);
    if (r.sys != null && r.dia != null && r.dia >= r.sys) errs.push(`Reading ${i + 1}: diastolic must be lower than systolic.`);
  });
  return errs;
}

/** Builds a file object. Days and readings are sorted; empty lists are left out. */
export function makeDoc({ source, device, demo = false, days = [], readings = [] }) {
  const doc = { format: FORMAT, source, device: String(device || 'Watch').slice(0, 60), demo: !!demo, createdAt: new Date().toISOString() };
  if (days.length) doc.days = [...days].sort((a, b) => a.day.localeCompare(b.day));
  if (readings.length) doc.readings = [...readings].sort((a, b) => a.at.localeCompare(b.at));
  return doc;
}
