// Turns individual samples into the app's daily summaries.
// A sample is { at: ISO time, hr?, restingHr?, spo2?, sys?, dia?, rr?, tempC?, steps? }.
// Steps are treated as counts to add up; everything else as measurements to average.

const round = (v, dp = 0) => v == null ? null : Math.round(v * 10 ** dp) / 10 ** dp;
const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const min = a => a.length ? Math.min(...a) : null;
const max = a => a.length ? Math.max(...a) : null;

/** Local calendar day (YYYY-MM-DD) for a time, in the given IANA time zone (default Asia/Manila). */
export function dayOf(at, tz = 'Asia/Manila') {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at));
}

export function summarize(samples, { tz = 'Asia/Manila' } = {}) {
  const byDay = new Map();
  for (const s of samples) {
    const k = dayOf(s.at, tz);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(s);
  }
  const days = [];
  for (const [day, list] of byDay) {
    const pick = k => list.map(s => s[k]).filter(v => typeof v === 'number' && Number.isFinite(v));
    const hr = pick('hr'), rest = pick('restingHr'), spo2 = pick('spo2'), rr = pick('rr'), temp = pick('tempC'), steps = pick('steps');
    const bp = list.filter(s => s.sys != null && s.dia != null);
    // Resting heart rate: the watch's own estimate when present, otherwise the lowest tenth of the day's heart rates.
    let restingHr = rest.length ? avg(rest) : null;
    if (restingHr == null && hr.length >= 10) { const s = [...hr].sort((a, b) => a - b); restingHr = avg(s.slice(0, Math.max(1, Math.floor(s.length / 10)))); }
    const d = {
      day,
      restingHr: round(restingHr), avgHr: round(avg(hr)), maxHr: round(max(hr)),
      spo2Avg: round(avg(spo2)), spo2Min: round(min(spo2)),
      steps: steps.length ? Math.round(steps.reduce((a, b) => a + b, 0)) : null,
      bpCount: bp.length || null,
      bpSysAvg: round(avg(bp.map(s => s.sys))), bpDiaAvg: round(avg(bp.map(s => s.dia))),
      bpSysMax: round(max(bp.map(s => s.sys))), bpDiaMax: round(max(bp.map(s => s.dia))),
      rrAvg: round(avg(rr), 1), rrMin: round(min(rr), 1), rrMax: round(max(rr), 1),
      tempCAvg: round(avg(temp), 1)
    };
    for (const k of Object.keys(d)) if (d[k] == null) delete d[k];
    days.push(d);
  }
  return days.sort((a, b) => a.day.localeCompare(b.day));
}

/** Spot measurements worth passing to the app as individual readings (BP, SpO2, breathing, temperature). */
export function toReadings(samples, { source, device }) {
  return samples
    .filter(s => (s.sys != null && s.dia != null) || s.spo2 != null || s.rr != null || s.tempC != null)
    .map(s => {
      const r = { at: new Date(s.at).toISOString(), source, device };
      for (const k of ['sys', 'dia', 'hr', 'spo2', 'rr', 'tempC']) if (s[k] != null) r[k] = k === 'tempC' || k === 'rr' ? round(s[k], 1) : Math.round(s[k]);
      return r;
    });
}
