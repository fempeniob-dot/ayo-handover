/* ─── Vitals: clinician screens (referring physician and therapist), and the AYO team's alert queue ───
   Clinicians see values, limits and summaries. The AYO team sees who has an alert and how long it has
   waited, never the readings. Clinic front desk sees nothing. */
function canSeeVitals(u, pid) { return !!u && ['provider', 'physician'].includes(u.role) && accessLevel(u, pid) === 'full'; }
const minsBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 60e3));
const fmtMins = m => m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} d`;
function alertStatusLine(a) {
  const sent = (a.notified || []).map(n => firstName(nameOf(n.to))).filter((v, i, x) => x.indexOf(v) === i);
  const bits = [];
  if (a.status === 'recheck') bits.push(`Waiting for the patient’s re-check (due ${fmtTime(a.recheckDue)})`);
  if (a.status === 'queued') bits.push('Saved on the patient’s phone while offline; sends on reconnect');
  if (sent.length && !a.byClinician) bits.push(`Sent to ${sent.join(' and ')} at ${fmtTime((a.notified[0] || {}).at || a.at)}`);
  if (a.escalatedAyoAt) bits.push(`AYO team alerted at ${fmtTime(a.escalatedAyoAt)}`);
  if (a.smsId) { const m = DB.sms.find(x => x.id === a.smsId); if (m) bits.push(`Text sent to ${m.name} (demo)`); }
  return bits.join(' · ');
}
function alertCard(a, { full = true } = {}) {
  const r = DB.vitals.find(x => x.id === (a.recheckId || a.readingId)) || {}, first = DB.vitals.find(x => x.id === a.readingId) || {};
  const open = ['open', 'recheck', 'queued'].includes(a.status);
  const why = a.reasons.length ? a.reasons.map(x => reasonText(x, a.recheckId ? r : first)).join('; ') : (r.symptoms || []).length ? 'Red-flag symptom reported' : 'Outside limits';
  return `<div class="alert-row ${open ? 'open' : ''}"><span class="icon-tile ${LEVEL_TILE[a.level]}">${ic(LEVEL_ICON[a.level])}</span>
    <div class="stack" style="gap:6px;min-width:0"><div class="row wrap" style="gap:8px">${badge(LEVEL_LABEL[a.level], LEVEL_TONE[a.level])}${open ? badge(a.status === 'recheck' ? 'Re-check pending' : 'Not acknowledged', 'b-grey') : badge('Acknowledged', 'b-green')}<span class="small muted">${fmtStamp(a.at)}</span></div>
      <b>${esc(why)}</b>${a.note ? `<span class="small muted">${esc(a.note)}</span>` : ''}
      <span class="small muted">${esc(alertStatusLine(a))}</span>
      ${a.status === 'acked' && !a.byClinician ? `<span class="small"><b>${esc(nameOf(a.ackBy))}</b> after ${fmtMins(minsBetween(a.sentAt || a.at, a.ackAt))}: ${esc(a.outcome)}${a.cleared ? ' <span class="badge b-green nodot">Cleared to exercise today</span>' : ''}</span>` : a.byClinician ? `<span class="small">${esc(a.outcome)}</span>` : ''}
      ${full && !a.byClinician ? (open ? aiCard(a) : `<details class="disclose"><summary>Alert summary</summary>${aiCard(a)}</details>`) : ''}</div>
    <div class="acts">${open && a.status !== 'recheck' ? `<button class="btn sm primary" data-a="modal" data-m="vAck" data-id="${a.id}">${ic('check')}Acknowledge</button>` : ''}</div></div>`;
}
function aiCard(a) {
  return `<section class="card pad stack ai-card" style="gap:8px"><div class="row wrap" style="gap:8px"><span class="badge b-blue nodot">${ic('sparkles')}AI summary · demo</span></div><ul class="small">${alertSummary(a).map(l => `<li>${esc(l)}</li>`).join('')}</ul>
    <p class="small muted">Check against the readings below. In this prototype the summary is put together in the app from the record; in the live version an AI model on AYO’s server drafts it. It never decides the alert level.</p></section>`;
}
function readingsTable(pid) {
  const list = readingsOf(pid, 30).reverse();
  if (!list.length) return empty('heart-pulse', 'No readings yet', 'Readings from home or from visits appear here.');
  const src = r => r.source === 'bluetooth' ? `Bluetooth${r.device ? ' · ' + esc(r.device) : ''}` : r.source === 'wearable' ? 'Wearable' : r.imported ? `Imported file${r.device ? ' · ' + esc(r.device) : ''}` : 'Typed in';
  return `<div class="table-wrap"><table class="tbl"><thead><tr><th>When</th><th>Context</th><th>BP</th><th>HR</th><th>SpO2</th><th>RR</th><th>Temp</th><th>Weight</th><th>Source</th><th>Entered by</th><th>Result</th></tr></thead><tbody>
    ${list.map(r => { const lvl = effectiveLevel(r); return `<tr class="static"><td class="num">${fmtStamp(r.at)}</td><td>${esc((CONTEXTS.find(c => c[0] === r.context) || [, '–'])[1])}${r.recheckOf ? ' <span class="badge b-grey nodot">Re-check</span>' : ''}</td><td class="num">${fmtBP(r) || '–'}</td><td class="num">${r.hr ?? '–'}</td><td class="num">${r.spo2 != null ? r.spo2 + '%' : '–'}</td><td class="num">${r.rr ?? '–'}</td><td class="num">${r.tempC ?? '–'}</td><td class="num">${r.weightKg ?? '–'}</td><td>${src(r)}</td><td>${esc(nameOf(r.by))}</td><td>${badge(lvl === 'recheck' ? 'Re-check' : LEVEL_LABEL[lvl], lvl === 'recheck' ? 'b-amber' : LEVEL_TONE[lvl])}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}
function limitsForm(pid) {
  const L = limitsOf(pid), custom = Object.keys((DB.vitalLimits || {})[pid] || {}).length;
  return `<form class="stack" data-submit="vLimits" data-pid="${pid}" novalidate>
    ${LIMIT_FIELDS.map(([g, fs]) => `<fieldset class="vgroup" style="border:0;padding:0;margin:0"><legend class="label">${g}</legend><div class="limits-grid">${fs.map(([k, l]) => field({ name: k, label: l, type: 'number', value: L[k], required: true, attrs: `step="${k.startsWith('temp') ? '0.1' : '1'}" inputmode="decimal"` })).join('')}</div></fieldset>`).join('')}
    <p class="small muted">${custom ? 'Custom limits for this patient.' : 'Using AYO default limits.'} Changes apply to new readings and are recorded in the activity log.</p>
    <div class="row wrap" style="justify-content:flex-end;gap:8px">${custom ? `<button type="button" class="btn" data-a="vLimitsReset" data-id="${pid}">Reset to defaults</button>` : ''}<button class="btn primary">${ic('check')}Save limits</button></div></form>`;
}
function vitalsPanel(pid) {
  if (!canSeeVitals(S.user, pid)) return unauthorized();
  runEscalations();
  if (S._seenV !== pid) { audit('Viewed vital signs', pid); saveDB(); S._seenV = pid; }
  const days = S.vcRange || 14, al = alertsOf(pid), open = al.filter(a => ['open', 'recheck', 'queued'].includes(a.status)), recent = al.filter(a => !open.includes(a) && Date.now() - new Date(a.at) < 14 * 864e5).slice(0, 5);
  const gate = exerciseGate(pid), r = referralOf(pid);
  return `${hasBpPrecaution(pid) ? `<div class="callout red">${ic('triangle-alert')}<span class="txt"><b>Precaution:</b> ${esc(r.precautions)} The patient is asked for a blood pressure reading before each exercise session.</span></div>` : ''}
    ${gate.state === 'locked' ? `<div class="callout amber">${ic('octagon-pause')}<span class="txt">Home exercises are paused for today after a ${LEVEL_LABEL[gate.alert.level].toLowerCase()} reading. Acknowledge the alert and tick “cleared to exercise” if the patient may continue.</span></div>` : ''}
    <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Alerts</h2><span class="small muted">${open.length} open</span></div>
      ${open.length || recent.length ? `<div>${open.map(a => alertCard(a)).join('')}${recent.map(a => alertCard(a)).join('')}</div>` : `<div style="padding:0 16px 16px">${empty('circle-check', 'No alerts in the last 14 days', 'Readings outside this patient’s limits appear here.')}</div>`}</section>
    <section class="card pad stack"><div class="section-head"><h2 class="h3">Trends</h2><div class="seg-ctl" role="group" aria-label="Period">${[[14, '14 days'], [30, '30 days']].map(([k, l]) => `<button data-a="vcRange" data-k="${k}" aria-pressed="${days === k}">${l}</button>`).join('')}</div></div>
      ${vitalsCharts(pid, days, true).replace('class="vcharts"', 'class="vcharts two"')}<p class="small muted">Home readings are entered by the patient or family, or read from a Bluetooth device; visit readings are measured by the therapist. Highest blood pressure, heart rate and breathing rate, and lowest oxygen, are plotted for each day.</p></section>
    <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Readings, last 30 days</h2></div>${readingsTable(pid)}</section>
    <section class="card pad stack"><div class="section-head"><h2 class="h3">Alert limits</h2></div>${limitsForm(pid)}</section>`;
}
A.vcRange = d => { S.vcRange = Number(d.k); render(); };
F.vLimits = f => {
  const pid = f.dataset.pid; if (!canSeeVitals(S.user, pid)) return;
  const fd = validate(f); if (!fd) return; const L = {};
  Object.keys(DEFAULT_LIMITS).forEach(k => { const v = Number(fd.get(k)); if (isFinite(v)) L[k] = v; });
  if (L.bpHoldSys <= L.bpWatchSys || L.bpHoldDia <= L.bpWatchDia || L.hrUrgentHi <= L.hrWatchHi || L.hrUrgentLo >= L.hrWatchLo || L.spo2Urgent >= L.spo2Watch || L.tempUrgent <= L.tempWatch || L.rrUrgentHi <= L.rrWatchHi || L.rrUrgentLo >= L.rrWatchLo) { toast('Each urgent or hold limit must be further from normal than its watch limit.', 'err'); return; }
  DB.vitalLimits[pid] = Object.fromEntries(Object.entries(L).filter(([k, v]) => v !== DEFAULT_LIMITS[k]));
  audit('Changed vital sign limits', pid); logEvent(pid, 'vitals', `${nameOf(S.user.id)} changed the alert limits`, ['provider', 'physician'], 'sliders-horizontal', 'blue'); saveDB(); render(); toast('Limits saved');
};
A.vLimitsReset = d => { if (!canSeeVitals(S.user, d.id)) return; delete DB.vitalLimits[d.id]; audit('Reset vital sign limits', d.id); saveDB(); render(); toast('Back to AYO default limits'); };
const ACK_QUICK = ['Called patient', 'Advised rest', 'Re-check normal', 'Missed medicine, taken now', 'Visit moved earlier', 'Referred to doctor or hospital'];
MODALS.vAck = m => {
  const a = DB.alerts.find(x => x.id === m.id); if (!a || !canSeeVitals(S.user, a.patientId)) return { title: 'Alert', body: unauthorized() };
  return { title: 'Acknowledge alert', sub: esc(patient(a.patientId).name + ' · ' + LEVEL_LABEL[a.level] + ' · ' + fmtStamp(a.at)),
    body: `<form id="ackf" class="stack" data-submit="vAck" data-id="${a.id}" novalidate>${aiCard(a)}
      <div class="field"><span class="label">Quick notes</span><div class="chips">${ACK_QUICK.map(q => `<button type="button" class="chip" data-a="ackChip" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div>
      ${field({ name: 'outcome', label: 'What you did', type: 'textarea', rows: 3, required: true, placeholder: 'For example: Called patient, no symptoms, took medicine late. Re-check in 1 hour.' })}
      ${lvlN(a.level) >= 2 ? `<label class="check"><input type="checkbox" name="cleared"> Patient may do home exercises today</label>` : ''}
      <p class="small muted">The patient sees that you reviewed the reading. Your note goes to the care team only.</p></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="ackf">${ic('check')}Acknowledge</button>` };
};
A.ackChip = (d, el) => { const ta = el.closest('form').elements.outcome; ta.value = (ta.value.trim() ? ta.value.trim().replace(/\.?$/, '. ') : '') + d.q + '.'; el.classList.add('on'); ta.focus(); };
F.vAck = f => {
  const a = DB.alerts.find(x => x.id === f.dataset.id); if (!a || !canSeeVitals(S.user, a.patientId)) return;
  const fd = validate(f); if (!fd) return; const now = new Date().toISOString(), p = patient(a.patientId);
  Object.assign(a, { status: 'acked', ackBy: S.user.id, ackAt: now, outcome: fd.get('outcome').trim(), cleared: !!fd.get('cleared') });
  logEvent(p.id, 'vitals', `${nameOf(S.user.id)} acknowledged the ${LEVEL_LABEL[a.level].toLowerCase()} alert${a.cleared ? ' and cleared exercises for today' : ''}`, ['provider', 'physician'], 'check-check', 'green');
  notifyPatientSide(p.id, t('{name} reviewed your reading.', { name: firstName(nameOf(S.user.id)) }) + (a.cleared ? ' ' + t('You may do your exercises today.') : ''), t('{name} reviewed {patient}’s reading.', { name: firstName(nameOf(S.user.id)), patient: firstName(p.name) }));
  careTeamOf(p.id).filter(id => id !== S.user.id).forEach(id => notify(id, `${nameOf(S.user.id)} acknowledged the vitals alert for ${p.name}`, clinicianGo(id, p.id)));
  audit('Acknowledged vitals alert', p.id); saveDB(); closeModal(); toast('Alert acknowledged');
};

/* Therapist workspace tab and physician patient record */
WS_TABS.splice(1, 0, ['vitals', 'Vitals']);
{ const r = VIEWS.t_patient.render; VIEWS.t_patient.render = p => {
  if (p.tab !== 'vitals') return r(p);
  const html = r(p); if (accessLevel(S.user, p.id) !== 'full') return html;
  return html + vitalsPanel(p.id);
}; }
{ const r = VIEWS.d_patient.render; VIEWS.d_patient.render = p => {
  const html = r(p); if (accessLevel(S.user, p.id) !== 'full') return html;
  const tab = p.tab === 'vitals' ? 'vitals' : 'overview', n = alertsOf(p.id).filter(a => ['open', 'queued'].includes(a.status)).length;
  const tabs = `<div class="tabs" role="tablist" aria-label="Patient record">${[['overview', 'Overview'], ['vitals', 'Vitals']].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-a="go" data-v="d_patient" data-id="${p.id}" data-tab="${k}">${l}${k === 'vitals' && n ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
  const i = html.indexOf('<div class="stats four">'); if (i < 0) return html;
  return html.slice(0, i) + tabs + (tab === 'vitals' ? vitalsPanel(p.id) : html.slice(i));
}; }

/* Pre-session vitals step in the visit note, prefilled from today's home reading */
{ const r = VIEWS.t_note.render; VIEWS.t_note.render = p => {
  const html = r(p); if (accessLevel(S.user, p.id) !== 'full') return html;
  const draft = p.tab ? DB.notes.find(n => n.id === p.tab && n.authorId === S.user.id && n.status === 'draft') : null;
  const home = todayReadings(p.id).filter(x => !x.byClinician && user(x.by)?.role === 'patient').pop();
  const v = (draft && draft.vitals) || (home ? { sys: home.sys, dia: home.dia, hr: home.hr, spo2: home.spo2, rr: home.rr, tempC: home.tempC } : {});
  const gate = exerciseGate(p.id), L = limitsOf(p.id);
  const sec = `<section class="card pad stack" id="pre-vitals"><div class="section-head"><h2 class="h3">Pre-session vitals</h2>${home && !(draft && draft.vitals) ? badge('Prefilled from home reading', 'b-blue') : ''}</div>
    ${gate.state === 'locked' ? `<div class="callout red">${ic('octagon-pause')}<span class="txt">Today’s home reading was above the ${LEVEL_LABEL[gate.alert.level].toLowerCase()} limit. Re-measure now; do not start exercise if blood pressure is still above ${L.bpHoldSys}/${L.bpHoldDia}.</span></div>` : ''}
    <div class="grid3">${field({ name: 'vt_sys', label: 'BP systolic (mmHg)', type: 'number', value: v.sys ?? '', attrs: 'min="60" max="260" inputmode="numeric"' })}${field({ name: 'vt_dia', label: 'BP diastolic (mmHg)', type: 'number', value: v.dia ?? '', attrs: 'min="30" max="160" inputmode="numeric"' })}${field({ name: 'vt_hr', label: 'Heart rate (bpm)', type: 'number', value: v.hr ?? '', attrs: 'min="25" max="250" inputmode="numeric"' })}${field({ name: 'vt_spo2', label: 'SpO2 (%)', type: 'number', value: v.spo2 ?? '', attrs: 'min="50" max="100" inputmode="numeric"' })}${field({ name: 'vt_rr', label: 'Respiratory rate (/min)', type: 'number', value: v.rr ?? '', attrs: 'min="4" max="60" inputmode="numeric"' })}${field({ name: 'vt_tempC', label: 'Temperature (°C)', type: 'number', value: v.tempC ?? '', attrs: 'min="33" max="43" step="0.1" inputmode="decimal"' })}</div>
    <p class="small muted">${home ? `From the patient’s home reading at ${fmtTime(home.at)} (${esc(nameOf(home.by))}, patient-entered). Re-measure and update before exercise.` : 'No home reading today. Measure before exercise.'} Saved with the note and added to the vitals record when you sign.</p></section>`;
  const marker = '<section class="card pad stack"><div class="note-block"><span class="letter">S</span>';
  return html.replace(marker, sec + marker);
}; }
{ const c0 = collectNote; collectNote = function (f) {
  const res = c0(f), v = {};
  [['sys', 'vt_sys'], ['dia', 'vt_dia'], ['hr', 'vt_hr'], ['spo2', 'vt_spo2'], ['rr', 'vt_rr'], ['tempC', 'vt_tempC']].forEach(([k, n]) => { const el = f.elements[n]; if (el && el.value !== '' && isFinite(Number(el.value))) v[k] = k === 'tempC' ? Math.round(Number(el.value) * 10) / 10 : Math.round(Number(el.value)); });
  if (Object.keys(v).length) res.data.vitals = v; return res;
}; }
{ const s0 = finalizeSign; finalizeSign = function (ps, signedAt) {
  const out = s0(ps, signedAt), v = ps.data && ps.data.vitals;
  if (v && Object.keys(v).length) saveReading(ps.pid, Object.assign({}, v, { context: 'pre-exercise', source: 'manual', at: signedAt || new Date().toISOString() }), { byClinician: true });
  return out;
}; }
{ const m0 = MODALS.note; MODALS.note = m => {
  const res = m0(m), n = DB.notes.find(x => x.id === m.id);
  if (!n || !n.vitals || !res.body || res.body.includes('Clinical record')) return res;
  const line = `<div class="callout blue">${ic('heart-pulse')}<span class="txt"><b>Vitals before session:</b> ${esc(valuesText(n.vitals))}</span></div>`;
  res.body = res.body.replace('<div class="stack">', '<div class="stack">' + line); return res;
}; }

/* Dashboard card: alerts in the last 48 hours */
function recentAlertsFor(u) {
  return (DB.alerts || []).filter(a => Date.now() - new Date(a.at) < 48 * 3600e3 && !a.byClinician && a.status !== 'recheck' && accessLevel(u, a.patientId) === 'full')
    .sort((a, b) => (['open', 'queued'].includes(b.status) - ['open', 'queued'].includes(a.status)) || lvlN(b.level) - lvlN(a.level) || b.at.localeCompare(a.at));
}
function alertsDashCard(u) {
  const list = recentAlertsFor(u), v = u.role === 'physician' ? 'd_patient' : 't_patient', open = list.filter(a => ['open', 'queued'].includes(a.status)).length;
  if (!list.length) return `<div class="card li static mini-strip vitals-dash"><span class="icon-tile green">${ic('heart-pulse')}</span><span class="grow"><span class="t" style="display:block">No vitals alerts</span><span class="s" style="display:block">Last 48 hours</span></span></div>`;
  return `<section class="section vitals-dash"><div class="section-head"><h2 class="h3">Vitals alerts, last 48 hours</h2><span class="small muted">${open} open</span></div>
    <div class="card list">${list.slice(0, 5).map(a => { const r = DB.vitals.find(x => x.id === (a.recheckId || a.readingId)) || {}; const isOpen = ['open', 'queued'].includes(a.status);
      return `<button class="li" data-a="go" data-v="${v}" data-id="${a.patientId}" data-tab="vitals"><span class="icon-tile ${LEVEL_TILE[a.level]}">${ic(LEVEL_ICON[a.level])}</span><span class="grow"><span class="t" style="display:block">${esc(patient(a.patientId).name)} · ${esc(valuesText(r))}</span><span class="s" style="display:block">${LEVEL_LABEL[a.level]} · ${ago(a.at)}${isOpen ? ' · not acknowledged' : ' · acknowledged by ' + esc(firstName(nameOf(a.ackBy)))}</span></span>${badge(isOpen ? 'Open' : 'Done', isOpen ? LEVEL_TONE[a.level] : 'b-green')}</button>`; }).join('')}</div></section>`;
}
{ const r = VIEWS.t_overview.render; VIEWS.t_overview.render = p => { runEscalations(); const html = r(p), i = html.indexOf('<div class="grid2"'); return i < 0 ? html + alertsDashCard(S.user) : html.slice(0, i) + alertsDashCard(S.user) + html.slice(i); }; }
{ const r = VIEWS.d_overview.render; VIEWS.d_overview.render = p => { runEscalations(); const html = r(p), i = html.indexOf('<div class="stats six">'); return i < 0 ? html + alertsDashCard(S.user) : html.slice(0, i) + alertsDashCard(S.user) + html.slice(i); }; }

/* ─── AYO team: alert queue. Who, how long, who to call. No readings, no limits, no summaries. ─── */
NAVS.admin.splice(1, 0, ['a_alerts', 'Alerts', 'siren', () => (DB.alerts || []).filter(a => a.escalatedAyoAt && ['open', 'queued'].includes(a.status) && !a.opsHandled).length]);
function opsAlerts() { return (DB.alerts || []).filter(a => a.escalatedAyoAt && Date.now() - new Date(a.at) < 7 * 864e5); }
VIEWS.a_alerts = { role: 'admin', render() {
  runEscalations();
  const list = opsAlerts().sort((a, b) => (['open', 'queued'].includes(b.status) - ['open', 'queued'].includes(a.status)) || lvlN(b.level) - lvlN(a.level) || a.escalatedAyoAt.localeCompare(b.escalatedAyoAt));
  const open = list.filter(a => ['open', 'queued'].includes(a.status));
  return `<div class="page-head"><div><h1 class="h1">Alerts</h1><p class="sub">Hold alerts not acknowledged within ${AYO_ESCALATE_MIN} minutes, and every urgent alert. Your job: make sure the care team has it.</p></div></div>
  <div class="callout blue">${ic('shield')}<span class="txt">You see who has an alert and how long it has waited. Readings and clinical details stay with the care team.</span></div>
  <div class="stats">
    <div class="stat" style="cursor:default"><span class="k">${ic('siren')}Waiting for the care team</span><div class="v">${open.length}</div></div>
    <div class="stat" style="cursor:default"><span class="k">${ic('timer')}Longest wait</span><div class="v">${open.length ? fmtMins(Math.max(...open.map(a => minsBetween(a.sentAt || a.at, new Date().toISOString())))) : '–'}</div></div>
    <div class="stat" style="cursor:default"><span class="k">${ic('check-check')}Handled this week</span><div class="v">${list.length - open.length}</div></div>
  </div>
  <section class="card">${list.length ? list.map(a => { const p = patient(a.patientId), r = referralOf(a.patientId), isOpen = ['open', 'queued'].includes(a.status), wait = minsBetween(a.sentAt || a.at, isOpen ? new Date().toISOString() : a.ackAt);
    return `<div class="alert-row"><span class="icon-tile ${LEVEL_TILE[a.level]}">${ic(LEVEL_ICON[a.level])}</span><div class="stack" style="gap:6px;min-width:0">
      <div class="row wrap" style="gap:8px"><b>${esc(p.name)}</b><span class="small muted">${esc(p.address.brgy)}</span>${badge(LEVEL_LABEL[a.level], LEVEL_TONE[a.level])}${isOpen ? badge('Waiting ' + fmtMins(wait), 'b-red') : badge('Acknowledged after ' + fmtMins(wait), 'b-green')}</div>
      <span class="small">Therapist: <b>${esc(nameOf(r.providerId))}</b> · Doctor: <b>${esc(nameOf(r.physicianId))}</b>${a.smsId ? ' · Emergency contact texted (demo)' : ''}</span>
      ${(a.opsLog || []).map(l => `<span class="small muted">${fmtTime(l.at)} · ${esc(nameOf(l.by))}: ${esc(l.text)}</span>`).join('')}</div>
      <div class="acts row wrap" style="gap:8px">${isOpen ? `<button class="btn sm" data-a="modal" data-m="opsLog" data-id="${a.id}">${ic('phone')}Log a call</button>` : ''}</div></div>`; }).join('')
    : empty('circle-check', 'No escalated alerts', 'Alerts reach this queue when a care team hasn’t acknowledged them in time.')}</section>`;
} };
MODALS.opsLog = m => {
  const a = DB.alerts.find(x => x.id === m.id); if (!a || S.user.role !== 'admin') return { title: 'Alert', body: unauthorized() };
  const r = referralOf(a.patientId);
  return { title: 'Log a call', sub: esc(patient(a.patientId).name),
    body: `<form id="opsf" class="stack" data-submit="opsLog" data-id="${a.id}" novalidate>${field({ name: 'who', label: 'Who did you contact?', options: [nameOf(r.providerId) + ' (therapist)', nameOf(r.physicianId) + ' (doctor)', 'Patient or family'], value: nameOf(r.providerId) + ' (therapist)', required: true })}
      ${field({ name: 'res', label: 'Result', options: ['Reached, they are handling it', 'No answer, will try again', 'Left a message'], value: 'Reached, they are handling it', required: true })}
      ${field({ name: 'text', label: 'Note (no clinical details)', type: 'textarea', rows: 2 })}</form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="opsf">Save</button>` };
};
F.opsLog = f => {
  const a = DB.alerts.find(x => x.id === f.dataset.id); if (!a || S.user.role !== 'admin') return;
  const fd = validate(f); if (!fd) return;
  (a.opsLog ||= []).push({ at: new Date().toISOString(), by: S.user.id, text: `${fd.get('who')}: ${fd.get('res')}${fd.get('text').trim() ? '. ' + fd.get('text').trim() : ''}` });
  audit('Logged a call about an escalated alert', a.patientId); saveDB(); closeModal(); toast('Call logged');
};
/* Quality: response times per therapist (counts and minutes only) */
function responseStats() {
  const since = Date.now() - 30 * 864e5, by = {};
  (DB.alerts || []).filter(a => !a.byClinician && new Date(a.at) >= since && a.status !== 'recheck').forEach(a => {
    const r = referralOf(a.patientId); if (!r || !r.providerId) return; const s = (by[r.providerId] ||= { n: 0, mins: [], open: 0 }); s.n++;
    if (a.status === 'acked' && a.ackBy) s.mins.push(minsBetween(a.sentAt || a.at, a.ackAt)); else s.open++;
  });
  return Object.entries(by).map(([id, s]) => ({ id, n: s.n, open: s.open, med: s.mins.length ? [...s.mins].sort((x, y) => x - y)[Math.floor(s.mins.length / 2)] : null }));
}
{ const r = VIEWS.a_quality.render; VIEWS.a_quality.render = p => {
  const rows = responseStats();
  const sec = `<section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Alert response, last 30 days</h2><span class="small muted">Median time from alert to acknowledgement</span></div>
    ${rows.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Therapist</th><th>Alerts</th><th>Median time to acknowledge</th><th>Not yet acknowledged</th></tr></thead><tbody>${rows.map(x => `<tr class="static"><td>${esc(nameOf(x.id))}</td><td class="num">${x.n}</td><td class="num">${x.med != null ? fmtMins(x.med) : '–'}</td><td class="num">${x.open ? `<span class="badge b-red">${x.open}</span>` : '0'}</td></tr>`).join('')}</tbody></table></div>` : `<div style="padding:0 16px 16px">${empty('timer', 'No alerts yet', '')}</div>`}</section>`;
  return r(p) + sec;
}; }
