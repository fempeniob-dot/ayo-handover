// Demo readings: realistic, repeatable (seeded), and always labelled demo.

export const SCENARIOS = {
  steady: 'Controlled blood pressure, normal oxygen and breathing',
  'high-bp': 'Blood pressure climbing over the last days, above the hold limit on the last day',
  'low-spo2': 'Oxygen dipping to 90-91% at night on the last 3 days',
  'fast-breathing': 'Breathing rate rising to the mid 20s on the last 3 days'
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pad = n => String(n).padStart(2, '0');
const localDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Returns { days, readings } for the last `days` days before today. */
export function demoData({ days = 14, scenario = 'steady', seed = 7, now = new Date() } = {}) {
  if (!SCENARIOS[scenario]) throw new Error(`Unknown scenario "${scenario}". Choose: ${Object.keys(SCENARIOS).join(', ')}`);
  const r = rng(seed), j = (n) => Math.round((r() - 0.5) * 2 * n);
  const outDays = [], readings = [];
  for (let i = days; i >= 1; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i); d.setHours(7, 30 + j(10), 0, 0);
    const late = i <= 3, k = days - i;
    let sys = 128 + j(5), dia = 82 + j(3), spo2Min = 94 + j(1), rr = 15 + j(1);
    if (scenario === 'high-bp') { sys = 132 + Math.round(k * 50 / Math.max(1, days - 1)) + j(3); dia = 84 + Math.round(k * 20 / Math.max(1, days - 1)) + j(2); }
    if (scenario === 'low-spo2' && late) spo2Min = 90 + j(1);
    if (scenario === 'fast-breathing' && late) rr = 23 + (3 - i) + j(1);
    const restingHr = 70 + j(3) + (scenario === 'fast-breathing' && late ? 8 : 0);
    outDays.push({
      day: localDay(d), restingHr, avgHr: restingHr + 10 + j(2), maxHr: restingHr + 40 + j(8),
      spo2Avg: Math.max(spo2Min + 1, 96 + j(1)), spo2Min, steps: 2500 + k * 120 + j(600),
      bpCount: 2, bpSysAvg: sys - 2, bpDiaAvg: dia - 1, bpSysMax: sys, bpDiaMax: dia,
      rrAvg: rr, rrMin: Math.max(8, rr - 3), rrMax: rr + 3, tempCAvg: Math.round((36.5 + j(2) / 10) * 10) / 10
    });
    readings.push({ at: d.toISOString(), sys, dia, hr: restingHr + 4, spo2: Math.max(spo2Min, 95 + j(1)), rr, source: 'demo', device: 'Huawei Watch (demo)' });
  }
  return { days: outDays, readings };
}
