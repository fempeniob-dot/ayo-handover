// Huawei Health Kit data types and how they map to AYO fields. See docs/huawei-health-kit.md for sources.

export const TYPES = {
  hr: 'com.huawei.instantaneous.heart_rate',
  restingHr: 'com.huawei.instantaneous.resting_heart_rate',
  bp: 'com.huawei.instantaneous.blood_pressure',
  spo2: 'com.huawei.instantaneous.spo2',
  rr: 'com.huawei.instantaneous.breathe_rate',
  temp: 'com.huawei.instantaneous.body.temperature',
  steps: 'com.huawei.continuous.steps.delta'
};

export const SCOPES = [
  'openid',
  'https://www.huawei.com/healthkit/heartrate.read',
  'https://www.huawei.com/healthkit/bloodpressure.read',
  'https://www.huawei.com/healthkit/oxygensaturation.read',
  'https://www.huawei.com/healthkit/pulmonary.read',
  'https://www.huawei.com/healthkit/bodytemperature.read',
  'https://www.huawei.com/healthkit/step.read'
];

// Daily statistics type → AYO day fields.
const STATS = {
  'com.huawei.continuous.heart_rate.statistics': { avg: 'avgHr', max: 'maxHr' },
  'com.huawei.continuous.resting_heart_rate.statistics': { avg: 'restingHr' },
  'com.huawei.continuous.body.blood_pressure.statistics': { systolic_pressure_avg: 'bpSysAvg', diastolic_pressure_avg: 'bpDiaAvg', systolic_pressure_max: 'bpSysMax', diastolic_pressure_max: 'bpDiaMax' },
  'com.huawei.continuous.spo2.statistics': { saturation_avg: 'spo2Avg', saturation_min: 'spo2Min' },
  'com.huawei.continuous.breathe_rate.statistics': { avgBreatheRate: 'rrAvg', minBreatheRate: 'rrMin', maxBreatheRate: 'rrMax' },
  'com.huawei.continuous.body.temperature.statistics': { avg: 'tempCAvg' },
  'com.huawei.continuous.steps.total': { steps: 'steps' }
};
const ONE_DECIMAL = new Set(['rrAvg', 'rrMin', 'rrMax', 'tempCAvg']);

/** { fieldName: number } for a sample point's value list. */
export function fieldsOf(point) {
  const out = {};
  for (const v of point.value || []) {
    const n = v.floatValue ?? v.integerValue ?? v.longValue ?? v.doubleValue;
    if (v.fieldName && n != null && Number.isFinite(Number(n))) out[v.fieldName] = Number(n);
  }
  return out;
}

/** Huawei sample-point times are nanoseconds; group times are milliseconds. Accepts numbers or strings. */
export function nsToIso(ns) {
  const ms = typeof ns === 'string' ? Number(BigInt(ns) / 1000000n) : Math.round(Number(ns) / 1e6);
  return new Date(ms).toISOString();
}

/** One detail sample point → an AYO sample, or null for types the CLI doesn't use. */
export function pointToSample(p) {
  const f = fieldsOf(p), at = nsToIso(p.startTime);
  switch (p.dataTypeName) {
    case TYPES.hr: return f.bpm != null ? { at, hr: f.bpm } : null;
    case TYPES.restingHr: return f.bpm != null ? { at, restingHr: f.bpm } : null;
    case TYPES.bp: return f.systolic_pressure != null && f.diastolic_pressure != null ? { at, sys: f.systolic_pressure, dia: f.diastolic_pressure, ...(f.sphygmus != null ? { hr: f.sphygmus } : {}) } : null;
    case TYPES.spo2: return f.saturation != null ? { at, spo2: f.saturation } : null;
    case TYPES.rr: return f.breatheRate != null ? { at, rr: f.breatheRate } : null;
    case TYPES.temp: return f.temperature != null ? { at, tempC: f.temperature } : null;
    case TYPES.steps: return f.steps_delta != null ? { at, steps: f.steps_delta } : null;
    default: return null;
  }
}

/** One daily statistics sample point → partial AYO day fields. */
export function statToDayFields(p) {
  const map = STATS[p.dataTypeName]; if (!map) return {};
  const f = fieldsOf(p), out = {};
  for (const [hw, ayo] of Object.entries(map)) if (f[hw] != null) out[ayo] = ONE_DECIMAL.has(ayo) ? Math.round(f[hw] * 10) / 10 : Math.round(f[hw]);
  return out;
}

/** Every sample point in a Health Kit response ({ group: [{ sampleSet: [{ samplePoints }] }] }). */
export function pointsOf(res) {
  const out = [];
  for (const g of (res && res.group) || []) for (const s of g.sampleSet || []) for (const p of s.samplePoints || []) out.push(p);
  return out;
}
