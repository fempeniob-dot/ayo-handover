#!/usr/bin/env node
// ayo-vitals: makes readings files (ayo-vitals/1) that patients import in the AYO app (Profile → Connected devices).
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { validate, makeDoc, FORMAT } from '../src/format.js';
import { summarize, toReadings } from '../src/summarize.js';
import { readCsv, TEMPLATE } from '../src/sources/csv.js';
import { readHuaweiExport } from '../src/sources/huawei-export.js';
import { demoData, SCENARIOS } from '../src/sources/demo.js';
import * as hw from '../src/sources/huawei-kit.js';

const HELP = `ayo-vitals: readings files for the AYO app (${FORMAT})

Usage:
  ayo-vitals demo [--days 14] [--scenario steady|high-bp|low-spo2|fast-breathing] [--seed 7] [-o file]
  ayo-vitals template csv
  ayo-vitals convert <file> --from csv|huawei-export [--device "Omron M2"] [--tz Asia/Manila] [-o file]
  ayo-vitals huawei login | pull [--days 14] [-o file] | status | logout
  ayo-vitals ble read --type bp|hr|spo2|temp [-o file]
  ayo-vitals validate <file>
  ayo-vitals show <file>

Without -o, the file is written to standard output.
Huawei needs HUAWEI_CLIENT_ID and HUAWEI_CLIENT_SECRET (AYO's Huawei app). Bluetooth needs: npm install @abandonware/noble
Readings from watches are consumer device data, not clinical measurements.`;

class UsageError extends Error {}
const say = m => process.stderr.write(m + '\n');

function writeDoc(doc, out) {
  const errs = validate(doc);
  if (errs.length) { say('The file would not import into AYO:'); errs.slice(0, 20).forEach(e => say('  - ' + e)); if (errs.length > 20) say(`  … and ${errs.length - 20} more`); process.exitCode = 1; return; }
  const text = JSON.stringify(doc, null, 2) + '\n';
  if (out) { fs.writeFileSync(out, text); say(`Wrote ${out}: ${(doc.days || []).length} days, ${(doc.readings || []).length} readings.`); }
  else process.stdout.write(text);
}
function readJson(file) {
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { throw new UsageError(`Can't read ${file}.`); }
  try { return JSON.parse(text); } catch { throw new UsageError(`${file} is not valid JSON.`); }
}
const num = (v, name, lo, hi) => { const n = Number(v); if (!Number.isInteger(n) || n < lo || n > hi) throw new UsageError(`--${name} must be a whole number from ${lo} to ${hi}.`); return n; };

function show(doc) {
  const cols = [['day', 10], ['restingHr', 7], ['avgHr', 6], ['spo2Avg', 6], ['spo2Min', 6], ['bpSysAvg', 6], ['bpDiaAvg', 6], ['rrAvg', 6], ['tempCAvg', 6], ['steps', 7]];
  const labels = { day: 'Day', restingHr: 'Rest HR', avgHr: 'Avg HR', spo2Avg: 'SpO2', spo2Min: 'Min', bpSysAvg: 'Sys', bpDiaAvg: 'Dia', rrAvg: 'Resp', tempCAvg: 'Temp', steps: 'Steps' };
  const line = r => cols.map(([k, w]) => String(r[k] ?? '–').padEnd(w)).join(' ');
  console.log(`${doc.device || 'Device'} · source ${doc.source}${doc.demo ? ' · DEMO DATA' : ''}`);
  if ((doc.days || []).length) { console.log(line(labels)); doc.days.forEach(d => console.log(line(d))); }
  if ((doc.readings || []).length) {
    console.log(`\n${doc.readings.length} individual readings:`);
    doc.readings.slice(-10).forEach(r => console.log(`  ${r.at}  ${[r.sys != null && `BP ${r.sys}/${r.dia}`, r.hr != null && `HR ${r.hr}`, r.spo2 != null && `SpO2 ${r.spo2}%`, r.rr != null && `Resp ${r.rr}/min`, r.tempC != null && `${r.tempC} °C`].filter(Boolean).join(' · ')}`));
    if (doc.readings.length > 10) console.log(`  (showing the last 10)`);
  }
  const errs = validate(doc); console.log(errs.length ? `\n${errs.length} problem(s): run "ayo-vitals validate" for details.` : '\nReady to import into AYO.');
}

async function main(argv) {
  const { values: o, positionals: pos } = parseArgs({ args: argv, allowPositionals: true, options: {
    out: { type: 'string', short: 'o' }, days: { type: 'string' }, scenario: { type: 'string' }, seed: { type: 'string' },
    from: { type: 'string' }, device: { type: 'string' }, tz: { type: 'string' }, type: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
  const [cmd, sub] = pos, tz = o.tz || 'Asia/Manila';
  if (o.help || !cmd || cmd === 'help') { console.log(HELP); return; }

  if (cmd === 'demo') {
    const scenario = o.scenario || 'steady';
    if (!SCENARIOS[scenario]) throw new UsageError(`Unknown scenario "${scenario}". Choose: ${Object.keys(SCENARIOS).join(', ')}`);
    const d = demoData({ days: o.days ? num(o.days, 'days', 1, 120) : 14, scenario, seed: o.seed ? num(o.seed, 'seed', 0, 2 ** 31) : 7 });
    return writeDoc(makeDoc({ source: 'demo', device: 'Huawei Watch (demo)', demo: true, ...d }), o.out);
  }
  if (cmd === 'template') { if (sub !== 'csv') throw new UsageError('Try: ayo-vitals template csv'); process.stdout.write(TEMPLATE); return; }
  if (cmd === 'convert') {
    if (!sub) throw new UsageError('Give the file to convert: ayo-vitals convert readings.csv --from csv');
    const from = o.from || (sub.toLowerCase().endsWith('.csv') ? 'csv' : sub.toLowerCase().endsWith('.json') ? 'huawei-export' : '');
    let res;
    if (from === 'csv') { let text; try { text = fs.readFileSync(sub, 'utf8'); } catch { throw new UsageError(`Can't read ${sub}.`); } res = readCsv(text, { tzOffset: hw.tzOffset(tz).replace(/(\d{2})(\d{2})$/, '$1:$2') }); }
    else if (from === 'huawei-export') res = readHuaweiExport(readJson(sub));
    else throw new UsageError('Say what kind of file it is: --from csv or --from huawei-export');
    res.errors.slice(0, 10).forEach(e => say('Skipped: ' + e));
    if (!res.samples.length) { process.exitCode = 1; return; }
    const source = from === 'csv' ? 'csv' : 'huawei-export', device = o.device || (from === 'csv' ? 'Home device' : 'Huawei watch');
    return writeDoc(makeDoc({ source, device, days: summarize(res.samples, { tz }), readings: toReadings(res.samples, { source, device }) }), o.out);
  }
  if (cmd === 'huawei') {
    const c = hw.config();
    if (sub === 'login') { await hw.login(c, { onUrl: u => say(`Open this link in a browser and sign in with the patient's HUAWEI ID:\n\n  ${u}\n\nWaiting for sign-in…`) }); say('Signed in. Now run: ayo-vitals huawei pull -o readings.json'); return; }
    if (sub === 'logout') { say(hw.logout(c) ? 'Signed out. The saved Huawei sign-in was removed from this computer.' : 'Not signed in.'); return; }
    if (sub === 'status') { const t = hw.loadToken(c); say(t ? `Signed in. Access ${t.expires_at > Date.now() ? 'valid until ' + new Date(t.expires_at).toLocaleString() : 'expired (it will refresh on the next pull)'}.` : 'Not signed in.'); return; }
    if (sub === 'pull') {
      const r = await hw.pull(c, { days: o.days ? num(o.days, 'days', 1, 120) : 14, tz });
      r.warnings.forEach(w => say('Note: ' + w));
      if (!r.days.length && !r.readings.length) { say('Huawei returned no readings for this period.'); process.exitCode = 1; return; }
      return writeDoc(makeDoc({ source: 'huawei', device: o.device || 'Huawei watch', days: r.days, readings: r.readings }), o.out);
    }
    throw new UsageError('Try: ayo-vitals huawei login | pull | status | logout');
  }
  if (cmd === 'ble') {
    if (sub !== 'read') throw new UsageError('Try: ayo-vitals ble read --type bp');
    const { readOnce } = await import('../src/sources/ble.js');
    const { values, device } = await readOnce(o.type || 'bp', { onStatus: say });
    say(`Reading received from ${device}: ${JSON.stringify(values)}`);
    const reading = { at: new Date().toISOString(), source: 'bluetooth', device, ...values };
    return writeDoc(makeDoc({ source: 'bluetooth', device: o.device || device, readings: [reading] }), o.out);
  }
  if (cmd === 'validate') {
    if (!sub) throw new UsageError('Give the file to check: ayo-vitals validate readings.json');
    const errs = validate(readJson(sub));
    if (errs.length) { say(`${sub} would not import into AYO:`); errs.forEach(e => say('  - ' + e)); process.exitCode = 1; } else say(`${sub} is ready to import into AYO.`);
    return;
  }
  if (cmd === 'show') { if (!sub) throw new UsageError('Give the file to show: ayo-vitals show readings.json'); return show(readJson(sub)); }
  if (cmd === 'check') {
    if (!sub) throw new UsageError('Give the file to check: ayo-vitals check readings.json');
    const doc = readJson(sub); const errs = validate(doc); show(doc);
    if (errs.length) process.exitCode = 1;
    return;
  }
  throw new UsageError(`Unknown command "${cmd}". Run ayo-vitals --help`);
}

main(process.argv.slice(2)).catch(e => {
  if (e instanceof UsageError || e instanceof hw.HuaweiError || e.code === 'ERR_PARSE_ARGS_UNKNOWN_OPTION' || e.code === 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE') say(e.message);
  else say(e.message || String(e));
  process.exitCode = e instanceof UsageError || String(e.code || '').startsWith('ERR_PARSE_ARGS') ? 2 : 1;
});
