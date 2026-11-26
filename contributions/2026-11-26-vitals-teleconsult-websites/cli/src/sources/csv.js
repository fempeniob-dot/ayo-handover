// CSV files: one row per measurement. Column names are matched loosely so exports from other apps work too.

export const TEMPLATE = 'time,sys,dia,hr,spo2,rr,tempC,steps\n2026-11-20T07:30:00+08:00,128,82,72,97,16,36.6,\n2026-11-20T21:00:00+08:00,,,,,,,4200\n';

const ALIASES = {
  at: ['time', 'datetime', 'date_time', 'timestamp', 'measured_at', 'date'],
  sys: ['sys', 'systolic', 'systolic_pressure', 'bp_systolic', 'sbp'],
  dia: ['dia', 'diastolic', 'diastolic_pressure', 'bp_diastolic', 'dbp'],
  hr: ['hr', 'heart_rate', 'heartrate', 'pulse', 'bpm'],
  restingHr: ['resting_hr', 'resting_heart_rate', 'restinghr'],
  spo2: ['spo2', 'sp_o2', 'oxygen', 'oxygen_saturation', 'saturation', 'blood_oxygen'],
  rr: ['rr', 'resp', 'respiration', 'respiratory_rate', 'resp_rate', 'breathing_rate', 'breaths', 'breathe_rate'],
  tempC: ['tempc', 'temp', 'temperature', 'body_temperature', 'temp_c'],
  tempF: ['tempf', 'temp_f', 'temperature_f'],
  steps: ['steps', 'step_count', 'steps_delta']
};
const norm = s => String(s).trim().toLowerCase().replace(/[\s\-()%°]+/g, '_').replace(/^_+|_+$/g, '');

/** Splits CSV text into rows, handling quoted fields with commas, quotes and line breaks. */
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  // Spreadsheets set to some regional formats save with semicolons; decide from the header line.
  const first = text.split(/\r?\n/, 1)[0], sep = !first.includes(',') && first.includes(';') ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

/** Reads CSV text into samples. Returns { samples, errors }. Times without a zone are read in the given zone's offset. */
export function readCsv(text, { tzOffset = '+08:00' } = {}) {
  const rows = parseCsv(text); if (!rows.length) return { samples: [], errors: ['The CSV file is empty.'] };
  const head = rows[0].map(norm), col = {};
  for (const [k, names] of Object.entries(ALIASES)) { const i = head.findIndex(h => names.includes(h)); if (i >= 0) col[k] = i; }
  if (col.at == null) return { samples: [], errors: [`No time column found. Name one of the columns "time". Columns seen: ${rows[0].join(', ')}`] };
  if (Object.keys(col).length < 2) return { samples: [], errors: ['No reading columns found (sys, dia, hr, spo2, rr, tempC, steps).'] };
  const samples = [], errors = [];
  rows.slice(1).forEach((r, i) => {
    const line = i + 2, raw = (r[col.at] || '').trim();
    const iso = /[zZ]|[+-]\d{2}:?\d{2}$/.test(raw) ? raw : raw.replace(' ', 'T') + (raw.includes('T') || raw.includes(' ') ? '' : 'T12:00:00') + tzOffset;
    const t = Date.parse(iso);
    if (Number.isNaN(t)) { errors.push(`Line ${line}: can't read the time "${raw}".`); return; }
    const s = { at: new Date(t).toISOString() };
    for (const k of ['sys', 'dia', 'hr', 'restingHr', 'spo2', 'rr', 'tempC', 'tempF', 'steps']) {
      if (col[k] == null) continue;
      const v = (r[col[k]] || '').trim().replace(',', '.'); if (v === '') continue;
      const n = Number(v); if (!Number.isFinite(n)) { errors.push(`Line ${line}: ${rows[0][col[k]]} "${v}" is not a number.`); continue; }
      s[k] = n;
    }
    if (s.tempF != null) { if (s.tempC == null) s.tempC = Math.round((s.tempF - 32) * 5 / 9 * 10) / 10; delete s.tempF; }
    if (Object.keys(s).length > 1) samples.push(s);
  });
  return { samples, errors };
}
