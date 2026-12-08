/* ─── Connected devices: smartwatch readings (consumer device data, never clinical measurements) ───
   Readings arrive as an "ayo-vitals/1" file made by the ayo-vitals command-line tool (cli/), which reads
   Huawei Health Kit after the patient approves access. A live connection needs AYO's own Huawei developer
   approval and a server, so this version imports files and ships labelled demo readings. */
const VITALS_FORMAT = 'ayo-vitals/1';
const VITAL_LIMITS = { restingHr: [25, 220], avgHr: [25, 230], maxHr: [25, 250], spo2Avg: [50, 100], spo2Min: [50, 100], steps: [0, 100000], bpCount: [0, 200], bpSysAvg: [60, 260], bpDiaAvg: [30, 160], bpSysMax: [60, 260], bpDiaMax: [30, 160], rrAvg: [4, 60], rrMin: [4, 60], rrMax: [4, 60], tempCAvg: [33, 43] };
const READING_KEYS = ['sys', 'dia', 'hr', 'spo2', 'rr', 'tempC', 'weightKg'];
const IMPORT_ALERT_HOURS = 2; // imported readings newer than this go through the normal alert rules; older ones are history only
function deviceOf(pid) { return (DB.devices || []).find(d => d.patientId === pid && !d.removed); }
function watchDaysOf(pid, n = 14) { return (DB.watchDays || []).filter(v => v.patientId === pid).sort((a, b) => a.at.localeCompare(b.at)).slice(-n); }
function validateVitals(doc) {
  const errs = [];
  if (!doc || typeof doc !== 'object' || doc.format !== VITALS_FORMAT) return ['This is not an AYO readings file.'];
  const days = doc.days || [], readings = doc.readings || [];
  if (!Array.isArray(days) || !Array.isArray(readings) || (!days.length && !readings.length)) return ['The file has no days of readings.'];
  if (days.length > 120) errs.push('Import at most 120 days at a time.');
  if (readings.length > 2000) errs.push('Import at most 2000 readings at a time.');
  days.forEach(d => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.day || '')) errs.push('A day has an unreadable date.');
    for (const [k, [lo, hi]] of Object.entries(VITAL_LIMITS)) if (d[k] != null && !(typeof d[k] === 'number' && d[k] >= lo && d[k] <= hi)) errs.push(`${d.day}: ${k} ${d[k]} is not a possible value.`);
    if (d.bpSysAvg != null && d.bpDiaAvg != null && d.bpDiaAvg >= d.bpSysAvg) errs.push(`${d.day}: diastolic must be lower than systolic.`);
    if (d.rrMin != null && d.rrMax != null && d.rrMin > d.rrMax) errs.push(`${d.day}: lowest breathing rate is above the highest.`);
  });
  readings.forEach((r, i) => {
    const at = Date.parse(r.at || '');
    if (Number.isNaN(at)) { errs.push(`Reading ${i + 1} has an unreadable time.`); return; }
    if (at > Date.now() + 5 * 60e3) errs.push(`Reading ${i + 1} is in the future.`);
    const ks = READING_KEYS.filter(k => r[k] != null);
    if (!ks.length) errs.push(`Reading ${i + 1} has no values.`);
    ks.forEach(k => { const [lo, hi] = VRANGE[k]; if (!(typeof r[k] === 'number' && r[k] >= lo && r[k] <= hi)) errs.push(`Reading ${i + 1}: ${k} ${r[k]} is not a possible value.`); });
    if ((r.sys != null) !== (r.dia != null)) errs.push(`Reading ${i + 1}: blood pressure needs both numbers.`);
    if (r.sys != null && r.dia != null && r.dia >= r.sys) errs.push(`Reading ${i + 1}: diastolic must be lower than systolic.`);
  });
  return errs;
}
/* Flags only prompt a person to look. They never diagnose and never go to the patient as alarms. */
function vitalsFlags(pid) {
  const v = watchDaysOf(pid, 14), out = []; if (v.length < 3) return out;
  const recent = v.slice(-3), low = recent.filter(x => x.spo2Min != null && x.spo2Min < 92).sort((a, b) => a.spo2Min - b.spo2Min)[0];
  if (low) out.push({ level: 'amber', text: `Lowest blood oxygen ${low.spo2Min}% on ${fmtDate(low.at)}` });
  const L = typeof limitsOf === 'function' ? limitsOf(pid) : { bpHoldSys: 160, bpHoldDia: 100, rrWatchHi: 24 };
  const hiBp = recent.filter(x => x.bpSysMax != null && (x.bpSysMax > L.bpHoldSys || x.bpDiaMax > L.bpHoldDia)).sort((a, b) => b.bpSysMax - a.bpSysMax)[0];
  if (hiBp) out.push({ level: 'amber', text: `Highest watch blood pressure ${hiBp.bpSysMax}/${hiBp.bpDiaMax} on ${fmtDate(hiBp.at)}, above the hold limit` });
  const base = v.slice(0, -3).map(x => x.restingHr).filter(x => x != null), now = recent.map(x => x.restingHr).filter(x => x != null);
  if (base.length >= 4 && now.length === 3) { const b = base.reduce((a, c) => a + c, 0) / base.length, n = now.reduce((a, c) => a + c, 0) / 3;
    if (n - b >= 10) out.push({ level: 'amber', text: `Resting heart rate up about ${Math.round(n - b)} bpm on the last 3 days` }); }
  const rb = v.slice(0, -3).map(x => x.rrAvg).filter(x => x != null), rn = recent.map(x => x.rrAvg).filter(x => x != null);
  if (rb.length >= 4 && rn.length === 3) { const b = rb.reduce((a, c) => a + c, 0) / rb.length, n = rn.reduce((a, c) => a + c, 0) / 3;
    if (n - b >= 4) out.push({ level: 'amber', text: `Breathing rate up about ${Math.round(n - b)} breaths/min on the last 3 days (average ${Math.round(n)})` }); }
  const rhi = recent.filter(x => x.rrMax != null && x.rrMax > L.rrWatchHi).sort((a, b) => b.rrMax - a.rrMax)[0];
  if (rhi && !out.some(f => /Breathing/.test(f.text))) out.push({ level: 'amber', text: `Highest breathing rate ${rhi.rrMax}/min on ${fmtDate(rhi.at)}, above the watch limit ${L.rrWatchHi}` });
  return out;
}
function importVitals(pid, doc) {
  const errs = validateVitals(doc); if (errs.length) return { errs };
  let added = 0, updated = 0;
  (doc.days || []).forEach(d => {
    const [y, m, dd] = d.day.split('-').map(Number), at = new Date(y, m - 1, dd, 12).toISOString(), key = dayKey(at);
    const row = { patientId: pid, day: key, at, source: doc.source === 'huawei' ? 'huawei' : 'demo', device: String(doc.device || 'Watch').slice(0, 60), demo: !!doc.demo || doc.source !== 'huawei' };
    Object.keys(VITAL_LIMITS).forEach(k => { row[k] = d[k] ?? null; });
    const ex = DB.watchDays.find(v => v.patientId === pid && v.day === key);
    if (ex) { Object.assign(ex, row); updated++; } else { DB.watchDays.push({ id: uid('vt'), ...row }); added++; }
  });
  let dev = deviceOf(pid);
  if (!dev) { dev = { id: uid('dv'), patientId: pid, kind: doc.source === 'huawei' ? 'huawei' : 'demo', name: String(doc.device || 'Watch').slice(0, 60), connectedAt: new Date().toISOString(), share: true, demo: !!doc.demo }; DB.devices.push(dev); }
  dev.lastSync = new Date().toISOString(); dev.demo = dev.demo && !!doc.demo;
  const rd = importReadings(pid, doc);
  const what = [(doc.days || []).length && plural(doc.days.length, 'day') + ' of watch readings', rd.added && plural(rd.added, 'device reading')].filter(Boolean).join(' and ');
  logEvent(pid, 'device', `Imported ${what || 'readings (no new ones)'}`, ['patient', 'provider'], 'watch', 'blue');
  audit('Imported watch readings', pid); saveDB();
  return { added, updated, readings: rd.added, alerts: rd.alerts };
}
/* Individual readings in the file (cuff, oximeter, thermometer, or watch spot checks).
   Recent ones go through saveReading(), so the usual re-check and escalation rules apply; older ones are added as history. */
function importReadings(pid, doc) {
  let added = 0, alerts = 0; const cutoff = Date.now() - IMPORT_ALERT_HOURS * 3600e3;
  const src = ['bluetooth', 'huawei', 'csv', 'huawei-export', 'demo'].includes(doc.source) ? doc.source : 'import';
  [...(doc.readings || [])].sort((a, b) => a.at.localeCompare(b.at)).forEach(x => {
    const at = new Date(x.at).toISOString();
    if ((DB.vitals || []).some(v => v.patientId === pid && v.at === at && v.imported)) return; // same file imported twice
    const vals = { at, source: x.source === 'bluetooth' ? 'bluetooth' : src, device: String(x.device || doc.device || '').slice(0, 60) || undefined, imported: true, context: 'other', demo: !!doc.demo || undefined };
    READING_KEYS.forEach(k => { if (x[k] != null) vals[k] = k === 'tempC' || k === 'weightKg' || k === 'rr' ? Math.round(x[k] * 10) / 10 : Math.round(x[k]); });
    if (Date.parse(at) >= cutoff) { const res = saveReading(pid, vals); if (res.alert) alerts++; }
    else { const r = Object.assign({ id: uid('vs'), patientId: pid, by: S.user.id, symptoms: [] }, vals); r.level = classify(r, limitsOf(pid)).level; DB.vitals.push(r); }
    added++;
  });
  return { added, alerts };
}
const fmtSteps = n => n == null ? '–' : Number(n).toLocaleString(LOCALE());

/* Patient and family: one compact card in My Care */
function watchCard(pid) {
  const dev = deviceOf(pid), v = watchDaysOf(pid, 7), last = v[v.length - 1];
  if (!dev || !last) return isFamily() ? '' : `<section class="card pad row watch-empty" style="gap:12px"><span class="icon-tile blue">${ic('watch')}</span><div class="grow"><b>${t('Have a smartwatch?')}</b><div class="small muted">${t('Share your steps and heart rate so your therapist can see how active you are between visits.')}</div></div><button class="btn sm" data-a="modal" data-m="devices">${t('Connect')}</button></section>`;
  const tiles = [['heart-pulse', t('Resting heart rate'), last.restingHr != null ? last.restingHr + ' bpm' : '–'], ['droplet', t('Blood oxygen'), last.spo2Avg != null ? last.spo2Avg + '%' : '–'], ['activity', t('Blood pressure'), last.bpSysAvg != null ? last.bpSysAvg + '/' + last.bpDiaAvg : '–'], ['footprints', t('Steps'), fmtSteps(last.steps)]];
  return `<section class="section"><div class="section-head"><h2 class="h3">${isFamily() ? esc(t('From {name}’s watch', { name: firstName(me().name) })) : t('From your watch')}</h2>${dev.demo ? badge(t('Demo data'), 'b-amber') : ''}</div>
    <div class="card pad stack watch-card"><div class="vital-tiles">${tiles.map(([i, l, val]) => `<div class="vital"><span class="vi">${ic(i)}</span><span class="small muted">${l}</span><b class="num">${val}</b></div>`).join('')}</div>
    ${v.length > 1 ? `<b class="small chart-cap">${t('Steps, last {n} days', { n: v.length })}</b>` + lineChart({ labels: v.map(x => new Date(x.at).toLocaleDateString(LOCALE(), { weekday: 'narrow' })), series: [{ values: v.map(x => x.steps), color: 'var(--red)' }], height: 108, min: 0, fmt: n => n >= 1000 ? (n / 1000) + 'k' : n, title: t('Steps, last {n} days', { n: v.length }) }) : ''}
    <p class="small muted">${esc(t('From {device}, last updated {when}. Watch readings are not medical measurements. If you feel unwell, call your therapist or 911.', { device: dev.name, when: fmtDate(dev.lastSync) }))}</p></div></section>`;
}
{ const r = VIEWS.p_care.render; VIEWS.p_care.render = p => {
  const html = r(p), pid = S.user.patientId; if (!DB.plans[pid] || (isFamily() && !can('progress'))) return html;
  return html.replace(/<\/div><\/div>$/, watchCard(pid) + '</div></div>');
}; }

/* Profile: connected devices */
function devicesSection(p) {
  const dev = deviceOf(p.id);
  return `<section class="section"><h2 class="h3">${t('Connected devices')}</h2><div class="card pad stack">
    ${dev ? `<div class="row" style="gap:12px"><span class="icon-tile blue">${ic('watch')}</span><div class="grow" style="min-width:0"><b>${esc(dev.name)}</b><div class="small muted">${esc(t('Last updated {when}', { when: fmtDate(dev.lastSync) }))}</div></div>${dev.demo ? badge(t('Demo data'), 'b-amber') : badge(t('Connected'), 'b-green')}</div>
      ${switchRow({ id: 'dv-share', label: t('Share watch readings with my therapist'), hint: t('Steps, heart rate, blood oxygen and breathing rate. Your therapist decides if anything needs a call.'), checked: dev.share, change: 'devShare' })}
      <div class="row wrap"><button class="btn sm" data-a="modal" data-m="devices">${ic('upload')}${t('Import readings')}</button><button class="btn sm ghost danger" data-a="modal" data-m="confirm" data-ttl="${esc(t('Disconnect {name}?', { name: dev.name }))}" data-msg="${esc(t('Readings already shared stay in your record. New readings will not be added.'))}" data-ok="${esc(t('Disconnect'))}" data-act="devRemove" data-id="${dev.id}">${t('Disconnect')}</button></div>`
    : `<div class="row" style="gap:12px"><span class="icon-tile grey">${ic('watch')}</span><div class="grow"><b>${t('No watch connected')}</b><div class="small muted">${t('Huawei watches are supported first.')}</div></div><button class="btn sm" data-a="modal" data-m="devices">${t('Connect')}</button></div>`}
  </div></section>`;
}
{ const r = VIEWS.p_profile.render; VIEWS.p_profile.render = p => {
  const html = r(p); if (isFamily()) return html;
  const marker = `<section class="section"><h2 class="h3">${t('Privacy and consent')}</h2>`;
  return html.includes(marker) ? html.replace(marker, devicesSection(me()) + marker) : html;
}; }
MODALS.devices = () => {
  if (isFamily()) return { title: t('Connected devices'), body: lockedNote('progress and reports') };
  return { title: t('Connect a watch'), sub: t('Huawei watches first. More brands later.'),
    body: `<div class="stack">
      <ol class="steps-list"><li>${t('Make sure your watch syncs to the Huawei Health app on your phone.')}</li><li>${t('Sign in with your Huawei ID and choose what to share: steps, heart rate, blood oxygen.')}</li><li>${t('AYO adds a summary of each day. You can stop sharing at any time.')}</li></ol>
      <div class="callout amber">${ic('info')}<span class="txt">${t('Direct sign-in to Huawei is not switched on in this version yet. For now, import a readings file from the AYO vitals tool, or try it with demo readings.')}</span></div>
      <label class="btn file-btn" for="dv-file">${ic('upload')}${t('Import readings file')}</label><input type="file" id="dv-file" accept=".json,application/json" data-change="vitalsFile" hidden>
      <p class="small muted">${t('Watch readings are not medical measurements and are never used as your therapist’s test results.')}</p></div>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" data-a="devDemo">${t('Use demo readings')}</button>` };
};
function importToast(r) {
  const d = r.added + r.updated, n = r.readings || 0;
  const parts = [d && (d === 1 ? t('1 day of watch readings') : t('{n} days of watch readings', { n: d })), n && (n === 1 ? t('1 device reading') : t('{n} device readings', { n }))].filter(Boolean);
  const msg = parts.length ? t('Imported {what}', { what: parts.join(t(' and ')) }) : t('No new readings in this file');
  return r.alerts ? msg + '. ' + t('Your care team has been told about a recent reading.') : msg;
}
I.vitalsFile = el => {
  const f = el.files && el.files[0]; if (!f) return;
  if (f.size > 512 * 1024) { toast(t('That file is too large.')); return; }
  f.text().then(txt => { let doc; try { doc = JSON.parse(txt); } catch (e) { toast(t('This is not an AYO readings file.')); return; }
    const r = importVitals(me().id, doc);
    if (r.errs) { toast(t(r.errs[0])); return; }
    closeModal(); render(); toast(importToast(r)); });
};
A.devDemo = () => {
  const days = []; for (let i = 7; i >= 1; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = 7 - i;
    days.push({ day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, restingHr: 72 - (k % 3), avgHr: 82 + (k % 2), maxHr: 110 + k, spo2Avg: 96 + (k % 2), spo2Min: 94, steps: 1500 + k * 180, bpCount: 2, bpSysAvg: 126 + (k % 4) * 2, bpDiaAvg: 78 + (k % 3), bpSysMax: 132 + (k % 4) * 2, bpDiaMax: 82 + (k % 3) }); }
  const r = importVitals(me().id, { format: VITALS_FORMAT, source: 'demo', device: 'Huawei Watch (demo)', demo: true, days });
  closeModal(); render(); toast(t('Imported {n} days of readings', { n: r.added + r.updated }));
};
I.devShare = el => { const p = me(), d = deviceOf(p.id); if (!d || isFamily()) return; d.share = el.checked;
  logEvent(p.id, 'consent', el.checked ? 'Patient shared watch readings with the therapist' : 'Patient stopped sharing watch readings', ['patient', 'provider'], 'shield-check', 'blue');
  audit('Changed watch sharing', p.id); saveDB(); toast(el.checked ? t('Your therapist can see your watch readings') : t('Your therapist will no longer see new watch readings')); };
A.devRemove = d => { const p = me(), dev = (DB.devices || []).find(x => x.id === d.id && x.patientId === p.id); if (!dev || isFamily()) return;
  dev.removed = true; dev.share = false; logEvent(p.id, 'device', 'Disconnected ' + dev.name, ['patient', 'provider'], 'watch', ''); audit('Disconnected watch', p.id); saveDB(); closeModal(); toast(t('Watch disconnected')); };

/* Therapist: watch panel in the patient workspace, only when the patient shares */
function watchPanel(pid) {
  const dev = deviceOf(pid); if (!dev || !dev.share) return '';
  const v = watchDaysOf(pid, 14); if (!v.length) return '';
  const flags = vitalsFlags(pid), lbl = v.map(x => String(new Date(x.at).getDate()));
  return `<section class="card pad stack watch-panel"><div class="section-head"><h2 class="h3">Watch readings</h2><span class="badge b-grey nodot">${dev.demo ? 'Demo data · ' : ''}Patient’s watch</span></div>
    ${flags.map(f => `<div class="callout ${f.level}">${ic('watch')}<span class="txt"><b>${esc(f.text)}.</b> Consider a call before the next visit.</span></div>`).join('')}
    <div class="grid2"><div><b class="small chart-cap">Resting heart rate, bpm (estimated by the watch)</b>${lineChart({ labels: lbl, series: [{ values: v.map(x => x.restingHr), color: 'var(--red)' }], unit: ' bpm', height: 140, title: 'Resting heart rate (estimated by the watch)' })}</div><div><b class="small chart-cap">Steps per day</b>${lineChart({ labels: lbl, series: [{ values: v.map(x => x.steps), color: 'var(--red)' }], min: 0, height: 140, fmt: n => n >= 1000 ? (n / 1000) + 'k' : n, title: 'Steps per day' })}</div></div>
    ${v.some(x => x.bpSysAvg != null) ? `<div><b class="small chart-cap">Blood pressure from the watch, daily average (mmHg)</b>${lineChart({ labels: lbl, series: [{ values: v.map(x => x.bpSysAvg), color: 'var(--red)' }, { values: v.map(x => x.bpDiaAvg), color: 'var(--blue, #2F6A9A)' }], unit: ' mmHg', height: 140, title: 'Watch blood pressure, systolic and diastolic' })}<p class="small muted">Red: systolic. Blue: diastolic. Confirm with a cuff reading before changing the plan.</p></div>` : ''}
    ${v.some(x => x.rrAvg != null) ? `<div><b class="small chart-cap">Breathing rate from the watch, breaths/min (daily average; usually measured during sleep)</b>${lineChart({ labels: lbl, series: [{ values: v.map(x => x.rrAvg), color: 'var(--red)' }], unit: '/min', height: 140, limits: [{ v: limitsOf(pid).rrWatchHi, label: 'Watch ' + limitsOf(pid).rrWatchHi, tone: 'amber' }], title: 'Breathing rate (estimated by the watch)' })}</div>` : ''}
    <p class="small muted">${esc(dev.name)}, last updated ${fmtDate(dev.lastSync)}. Consumer device readings. Not clinical measurements and not used in outcome charts; record your own measurements at the visit.</p></section>`;
}
{ const r = VIEWS.t_patient.render; VIEWS.t_patient.render = p => {
  const html = r(p); if ((p.tab || 'overview') !== 'overview' || accessLevel(S.user, p.id) !== 'full') return html;
  const panel = watchPanel(p.id); if (!panel) return html;
  const marker = '<section class="card pad stack"><h2 class="h3">Recent history</h2>';
  return html.includes(marker) ? html.replace(marker, panel + marker) : html + panel;
}; }

/* Draft translations for the patient-facing text above (need native review, like the rest of DICT) */
Object.assign(DICT.ceb, {
  'Have a smartwatch?': 'Naa kay smartwatch?', 'Share your steps and heart rate so your therapist can see how active you are between visits.': 'I-share ang imong lakang ug heart rate aron makita sa imong therapist kung unsa ka aktibo tali sa mga bisita.',
  'Connect': 'Ikonekta', 'Resting heart rate': 'Heart rate samtang nagpahulay', 'Blood oxygen': 'Oxygen sa dugo', 'Steps': 'Lakang', 'From your watch': 'Gikan sa imong relo', 'From {name}’s watch': 'Gikan sa relo ni {name}',
  'Demo data': 'Demo nga datos', 'Steps, last {n} days': 'Lakang, miaging {n} ka adlaw',
  'From {device}, last updated {when}. Watch readings are not medical measurements. If you feel unwell, call your therapist or 911.': 'Gikan sa {device}, katapusang update {when}. Ang basa sa relo dili medikal nga sukod. Kung dili maayo ang imong pamati, tawagi ang imong therapist o 911.',
  'Connected devices': 'Konektado nga mga device', 'Last updated {when}': 'Katapusang update {when}', 'Connected': 'Konektado', 'Share watch readings with my therapist': 'I-share ang basa sa relo sa akong therapist',
  'Steps, heart rate, blood oxygen and breathing rate. Your therapist decides if anything needs a call.': 'Lakang, heart rate, oxygen sa dugo ug gikusgon sa pagginhawa. Ang imong therapist ang modesisyon kung kinahanglan motawag.',
  'Import readings': 'Pag-import og basa', 'Disconnect {name}?': 'Idiskonekta ang {name}?', 'Readings already shared stay in your record. New readings will not be added.': 'Ang na-share na nga basa magpabilin sa imong rekord. Wala nay bag-ong basa nga idugang.',
  'Disconnect': 'Idiskonekta', 'No watch connected': 'Walay konektado nga relo', 'Huawei watches are supported first.': 'Ang Huawei nga relo ang una nga suportado.', 'Connect a watch': 'Ikonekta ang relo', 'Huawei watches first. More brands later.': 'Huawei una. Daghan pang brand sunod.',
  'Make sure your watch syncs to the Huawei Health app on your phone.': 'Siguroha nga nag-sync ang imong relo sa Huawei Health app sa imong telepono.', 'Sign in with your Huawei ID and choose what to share: steps, heart rate, blood oxygen.': 'Mag-sign in gamit ang imong Huawei ID ug pilia kung unsa ang i-share: lakang, heart rate, oxygen sa dugo.',
  'AYO adds a summary of each day. You can stop sharing at any time.': 'Ang AYO magdugang og summary matag adlaw. Mahimo kang mohunong og share bisan kanus-a.',
  'Direct sign-in to Huawei is not switched on in this version yet. For now, import a readings file from the AYO vitals tool, or try it with demo readings.': 'Ang direktang pag-sign in sa Huawei wala pa ma-on niini nga bersyon. Sa karon, pag-import og file gikan sa AYO vitals tool, o sulayi gamit ang demo nga basa.',
  'Import readings file': 'Pag-import og file', 'Watch readings are not medical measurements and are never used as your therapist’s test results.': 'Ang basa sa relo dili medikal nga sukod ug dili gyud gamiton isip resulta sa test sa imong therapist.',
  'Use demo readings': 'Gamita ang demo nga basa', 'Imported {n} days of readings': 'Na-import ang {n} ka adlaw nga basa', 'This is not an AYO readings file.': 'Dili kini AYO nga file sa basa.', 'That file is too large.': 'Dako kaayo ang file.',
  'Your therapist can see your watch readings': 'Makita na sa imong therapist ang basa sa imong relo', 'Your therapist will no longer see new watch readings': 'Dili na makita sa imong therapist ang bag-ong basa sa relo', 'Watch disconnected': 'Na-diskonekta ang relo'
});
Object.assign(DICT.fil, {
  'Have a smartwatch?': 'May smartwatch ka ba?', 'Share your steps and heart rate so your therapist can see how active you are between visits.': 'Ibahagi ang iyong hakbang at heart rate para makita ng therapist kung gaano ka kaaktibo sa pagitan ng mga bisita.',
  'Connect': 'Ikonekta', 'Resting heart rate': 'Heart rate habang nagpapahinga', 'Blood oxygen': 'Oxygen sa dugo', 'Steps': 'Hakbang', 'From your watch': 'Mula sa iyong relo', 'From {name}’s watch': 'Mula sa relo ni {name}',
  'Demo data': 'Demo na datos', 'Steps, last {n} days': 'Hakbang, nakaraang {n} araw',
  'From {device}, last updated {when}. Watch readings are not medical measurements. If you feel unwell, call your therapist or 911.': 'Mula sa {device}, huling update {when}. Ang basa ng relo ay hindi medikal na sukat. Kung masama ang pakiramdam mo, tawagan ang iyong therapist o 911.',
  'Connected devices': 'Mga nakakonektang device', 'Last updated {when}': 'Huling update {when}', 'Connected': 'Nakakonekta', 'Share watch readings with my therapist': 'Ibahagi ang basa ng relo sa aking therapist',
  'Steps, heart rate, blood oxygen and breathing rate. Your therapist decides if anything needs a call.': 'Hakbang, heart rate, oxygen sa dugo at bilis ng paghinga. Ang therapist ang magpapasya kung kailangang tumawag.',
  'Import readings': 'Mag-import ng basa', 'Disconnect {name}?': 'Idiskonekta ang {name}?', 'Readings already shared stay in your record. New readings will not be added.': 'Mananatili sa iyong rekord ang naibahagi na. Hindi na madadagdagan ng bagong basa.',
  'Disconnect': 'Idiskonekta', 'No watch connected': 'Walang nakakonektang relo', 'Huawei watches are supported first.': 'Huawei na relo muna ang suportado.', 'Connect a watch': 'Ikonekta ang relo', 'Huawei watches first. More brands later.': 'Huawei muna. Iba pang brand sa susunod.',
  'Make sure your watch syncs to the Huawei Health app on your phone.': 'Siguraduhing nagsi-sync ang relo sa Huawei Health app sa iyong telepono.', 'Sign in with your Huawei ID and choose what to share: steps, heart rate, blood oxygen.': 'Mag-sign in gamit ang Huawei ID at piliin ang ibabahagi: hakbang, heart rate, oxygen sa dugo.',
  'AYO adds a summary of each day. You can stop sharing at any time.': 'Magdadagdag ang AYO ng buod bawat araw. Puwede kang huminto sa pagbabahagi anumang oras.',
  'Direct sign-in to Huawei is not switched on in this version yet. For now, import a readings file from the AYO vitals tool, or try it with demo readings.': 'Hindi pa naka-on sa bersyong ito ang direktang pag-sign in sa Huawei. Sa ngayon, mag-import ng file mula sa AYO vitals tool, o subukan gamit ang demo na basa.',
  'Import readings file': 'Mag-import ng file', 'Watch readings are not medical measurements and are never used as your therapist’s test results.': 'Ang basa ng relo ay hindi medikal na sukat at hindi ginagamit bilang resulta ng test ng therapist.',
  'Use demo readings': 'Gamitin ang demo na basa', 'Imported {n} days of readings': 'Na-import ang {n} araw ng basa', 'This is not an AYO readings file.': 'Hindi ito AYO na file ng basa.', 'That file is too large.': 'Masyadong malaki ang file.',
  'Your therapist can see your watch readings': 'Nakikita na ng therapist ang basa ng iyong relo', 'Your therapist will no longer see new watch readings': 'Hindi na makikita ng therapist ang bagong basa ng relo', 'Watch disconnected': 'Na-diskonekta ang relo'
});
