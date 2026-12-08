/* ─── Vitals: patient and family screens ─── */
function vitalsOn(p) { const r = referralOf(p.id); return !!(r && r.status === 'In Progress' && DB.plans[p.id] && can('vitals')); }
function sharedNote() { return `<span class="lockline vshare">${ic('users')}${t('Shared with your care team')}</span>`; }
function medTermsNote() { return LANG === 'en' ? '' : `<p class="small muted">${t('Some medical terms are shown in English until a reviewed translation is ready.')}</p>`; }
function lastHint(pid, k) {
  const l = k === 'bp' ? lastValue(pid, 'sys') : lastValue(pid, k); if (!l) return '';
  const v = k === 'bp' ? fmtBP(l.r) : l.v;
  return t('Last: {v}, {when}', { v, when: fmtDay(l.at) });
}
function effectiveLevel(r) { const a = (DB.alerts || []).find(x => x.readingId === r.id || x.recheckId === r.id); return a ? (a.status === 'recheck' ? 'recheck' : a.level) : (r.level || classify(r, limitsOf(r.patientId)).level); }
const LEVEL_ICON = { ok: 'circle-check', watch: 'eye', hold: 'octagon-pause', urgent: 'siren', recheck: 'timer' };
const LEVEL_TILE = { ok: 'green', watch: 'amber', hold: 'red', urgent: 'red', recheck: 'amber' };
function bigInput(name, label, { hint = '', min, max, step = 1, value = '', unit = '' }) {
  const id = 'v-' + name;
  return `<div class="field vfield"><label for="${id}">${label}</label><div class="vin"><input id="${id}" name="${name}" class="input big num" type="number" inputmode="${step < 1 ? 'decimal' : 'numeric'}" min="${min}" max="${max}" step="${step}" value="${value ?? ''}" autocomplete="off">${unit ? `<span class="unit">${unit}</span>` : ''}</div>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}<span class="err" role="alert"></span></div>`;
}
function vitalsForm(p, { recheck = null, inModal = false } = {}) {
  const pid = p.id, dr = S.vDraft || {}, gate = exerciseGate(pid);
  const ctx0 = recheck ? (DB.vitals.find(x => x.id === recheck.readingId) || {}).context : dr.context || (hasBpPrecaution(pid) && gate.state !== 'locked' ? 'pre-exercise' : new Date().getHours() < 11 ? 'morning' : 'other');
  const seg = (name, opts, val, lbl) => `<div class="field"><span class="label" id="${name}-l">${lbl}</span><div class="seg-ctl full" role="radiogroup" aria-labelledby="${name}-l">${opts.map(([k, l]) => `<button type="button" role="radio" data-a="vSeg" data-n="${name}" data-k="${k}" aria-pressed="${val === k}" aria-checked="${val === k}">${t(l)}</button>`).join('')}</div><input type="hidden" name="${name}" value="${val || ''}"></div>`;
  const dev = dr.source === 'bluetooth' ? `<div class="callout blue">${ic('bluetooth')}<span class="txt">${esc(t('Filled in from {device}. Check the numbers before saving.', { device: dr.device || t('your device') }))}</span></div>` : '';
  return `<form class="stack vform" data-submit="vitals" data-pid="${pid}" data-modal="${inModal ? 1 : ''}" novalidate>
    ${dev}
    ${recheck ? '' : seg('context', CONTEXTS, ctx0, t('When is this reading?'))}
    <fieldset class="vgroup"><legend class="label">${t('Blood pressure')} <span class="muted small">(mmHg)</span></legend>
      <div class="vbp">${bigInput('sys', t('Top number'), { min: 60, max: 260, value: dr.sys })}<span class="slash" aria-hidden="true">/</span>${bigInput('dia', t('Bottom number'), { min: 30, max: 160, value: dr.dia })}</div>
      <span class="hint">${esc(lastHint(pid, 'bp'))}</span>
      <details class="disclose vtip"><summary>${t('How to measure correctly')}</summary><p class="small">${t('Sit quietly for 5 minutes with your back supported and feet flat. Rest your arm on a table at heart level. No coffee, smoking or exercise for 30 minutes before. Don’t talk during the reading.')}</p></details></fieldset>
    <div class="grid2 vpair">${bigInput('hr', t('Heart rate'), { min: 25, max: 250, value: dr.hr, unit: 'bpm', hint: lastHint(pid, 'hr') })}${bigInput('spo2', t('Oxygen level (SpO2)'), { min: 50, max: 100, value: dr.spo2, unit: '%', hint: lastHint(pid, 'spo2') })}</div>
    <div class="grid2 vpair">${bigInput('rr', t('Breathing rate'), { min: 4, max: 60, value: dr.rr, unit: t('per min'), hint: lastHint(pid, 'rr') })}<details class="disclose vtip" style="align-self:center"><summary>${t('How to count breathing')}</summary><p class="small">${t('Rest for 5 minutes first. Count how many times the chest rises in 30 seconds, then double it. It is most accurate when someone else counts without saying so.')}</p></details></div>
    <details class="disclose" ${dr.tempC || dr.weightKg ? 'open' : ''}><summary>${t('Temperature and weight')}</summary><div class="grid2 vpair">${bigInput('tempC', t('Temperature'), { min: 33, max: 43, step: 0.1, value: dr.tempC, unit: '°C', hint: lastHint(pid, 'tempC') })}${bigInput('weightKg', t('Weight'), { min: 20, max: 300, step: 0.1, value: dr.weightKg, unit: 'kg', hint: lastHint(pid, 'weightKg') })}</div></details>
    ${onBpMedicine(pid) ? seg('meds', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']], dr.meds || '', isFamily() ? esc(t('Did {name} take blood pressure medicine today?', { name: firstName(p.name) })) : t('Did you take your blood pressure medicine today?')) : ''}
    <fieldset class="vgroup"><legend class="label">${isFamily() ? esc(t('Does {name} have any of these right now?', { name: firstName(p.name) })) : t('Any of these right now?')}</legend>
      <div class="chips">${SYMPTOMS.map(([k, l]) => `<label class="chip"><input type="checkbox" name="symptoms" value="${k}" ${(dr.symptoms || []).includes(k) ? 'checked' : ''}>${t(l)}</label>`).join('')}</div></fieldset>
    <input type="hidden" name="source" value="${dr.source || 'manual'}"><input type="hidden" name="device" value="${esc(dr.device || '')}"><input type="hidden" name="recheck" value="${recheck ? recheck.id : ''}">
    <p class="err-all small" role="alert" hidden></p>
    <div class="row wrap" style="justify-content:space-between;gap:8px">
      ${hasBluetooth() ? `<button type="button" class="btn" data-a="modal" data-m="vDevice" data-from="${inModal ? 'modal' : 'inline'}">${ic('bluetooth')}${t('Connect a device')}</button>` : `<p class="small muted vnobt">${ic('bluetooth-off')}${t('This browser can’t connect to Bluetooth devices (for example on iPhone). Type the numbers from your device instead.')}</p>`}
      <button class="btn ${inModal ? 'primary' : ''}">${ic('check')}${recheck ? t('Save re-check') : t('Save reading')}</button></div>
  </form>`;
}
function resultBlock(p, r) {
  const lvl = effectiveLevel(r), al = (DB.alerts || []).find(x => x.readingId === r.id || x.recheckId === r.id);
  return `<div class="vresult ${lvl}" role="status"><span class="icon-tile ${LEVEL_TILE[lvl]}">${ic(LEVEL_ICON[lvl])}</span><div style="flex:1;min-width:0">
    <b>${esc(lvl === 'recheck' ? t('Measure again in 5 minutes') : patientResult(lvl))}</b>
    <div class="small muted num">${esc(valuesText(r))} · ${fmtTime(r.at)}${r.source === 'bluetooth' ? ' · ' + t('from device') : ''}</div>
    ${al && al.status === 'acked' && al.ackBy && !al.byClinician ? `<div class="small vack">${ic('check-check')}${esc(t('{name} reviewed this reading.', { name: firstName(nameOf(al.ackBy)) }))}</div>` : ''}
    ${al && al.status === 'queued' ? `<div class="small vack">${ic('wifi-off')}${t('Saved on this phone. It will send to your care team when you’re back online.')}</div>` : ''}</div></div>
    ${lvl === 'urgent' ? `<section class="sos-card"><div><div class="small">${t('Philippine emergency hotline')}</div><div class="sos-num num">911</div><div class="small">${t('If you feel unwell, call now.')}</div></div><div class="row" style="gap:8px"><a class="btn primary" href="tel:911">${ic('phone')}${t('Call')}</a><button class="btn" data-a="modal" data-m="emergency">${t('More numbers')}</button></div></section>` : ''}`;
}
function recheckBlock(p, a) {
  const first = DB.vitals.find(x => x.id === a.readingId) || {}, urgentNum = a.level === 'urgent';
  return `<div class="callout amber">${ic('timer')}<span class="txt"><b>${esc(t('This reading is high: {v}.', { v: valuesText(first) }))}</b> ${t('Sit quietly and rest. Measure again at {time}. Your care team will be told if it is still high.', { time: fmtTime(a.recheckDue) })}</span></div>
    ${urgentNum ? `<div class="callout red">${ic('siren')}<span class="txt">${t('If you feel unwell now, don’t wait: call 911.')} <button class="btn sm" data-a="modal" data-m="emergency">${t('Emergency numbers')}</button></span></div>` : ''}`;
}
function vitalsCard(p) {
  if (!vitalsOn(p)) return '';
  const pid = p.id, gate = exerciseGate(pid), today = todayReadings(pid), last = today[today.length - 1];
  const rc = gate.state === 'recheck' ? gate.alert : null, open = S.vForm || rc || (!today.length && gate.state === 'need');
  const name = firstName(p.name);
  let body;
  if (rc) body = recheckBlock(p, rc) + vitalsForm(p, { recheck: rc });
  else if (open) body = (gate.state === 'need' ? `<p class="small">${isFamily() ? esc(t('{name}’s therapist asked for a blood pressure check before each exercise session.', { name })) : t('Your therapist asked you to check your blood pressure before each exercise session.')}</p>` : '') + vitalsForm(p);
  else if (last) body = resultBlock(p, last) + `<div class="row" style="justify-content:flex-end"><button class="btn sm" data-a="vOpen">${ic('plus')}${t('Add another reading')}</button></div>`;
  else { const l = lastValue(pid, 'sys'); body = `<div class="vitals-summary"><span class="icon-tile blue">${ic('heart-pulse')}</span><div class="vsum-text"><b>${isFamily() ? esc(t('No reading for {name} today', { name })) : t('No reading today')}</b><div class="small muted">${l ? esc(t('Last blood pressure: {v}, {when}', { v: fmtBP(l.r), when: fmtDay(l.at) })) : t('Add blood pressure, heart rate, oxygen or temperature.')}</div></div><button class="btn sm" data-a="vOpen">${ic('plus')}${t('Add reading')}</button></div>`; }
  return `<section class="card pad stack vitals-card" aria-label="${esc(t('Vitals'))}" id="vitals-card">
    <div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><h2 class="h3">${isFamily() ? esc(t('{name}’s vitals', { name })) : t('Vitals')}</h2>${sharedNote()}</div>
    ${body}${medTermsNote()}</section>`;
}
A.vOpen = () => { S.vForm = true; S.vDraft = null; render(); setTimeout(() => { const i = $('#v-sys'); if (i) i.focus({ preventScroll: true }); $('#vitals-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); };
A.vSeg = (d, el) => { const g = el.closest('.seg-ctl'); $$('button', g).forEach(b => { b.setAttribute('aria-pressed', b === el); b.setAttribute('aria-checked', b === el); }); el.closest('form').elements[d.n].value = d.k; slideIndicator(g); };
MODALS.vitals = () => {
  const p = me(); if (!can('vitals')) return { title: t('Vitals'), body: lockedNote('vital signs') };
  const gate = exerciseGate(p.id), rc = gate.state === 'recheck' ? gate.alert : null;
  return { title: rc ? t('Measure again') : isFamily() ? esc(t('{name}’s vitals', { name: firstName(p.name) })) : t('Check your vitals'), sub: sharedNote(), body: (rc ? recheckBlock(p, rc) : '') + vitalsForm(p, { recheck: rc, inModal: true }) + medTermsNote() };
};
F.vitals = f => {
  const p = me(); if (!can('vitals') || f.dataset.pid !== p.id) return;
  const fd = new FormData(f), vals = {}; let bad = false;
  $$('.vfield', f).forEach(x => x.classList.remove('invalid'));
  const setErr = (k, msg) => { const fl = $('#v-' + k, f)?.closest('.vfield'); if (fl) { fl.classList.add('invalid'); fl.querySelector('.err').textContent = msg; } bad = true; };
  Object.keys(VRANGE).forEach(k => { const raw = (fd.get(k) || '').trim(); if (raw === '') return; const v = Number(raw);
    if (!isFinite(v) || v < VRANGE[k][0] || v > VRANGE[k][1]) setErr(k, t('Check this number: it should be between {a} and {b}.', { a: VRANGE[k][0], b: VRANGE[k][1] })); else vals[k] = k === 'tempC' || k === 'weightKg' ? Math.round(v * 10) / 10 : Math.round(v); });
  if ((vals.sys != null) !== (vals.dia != null) && !bad) setErr(vals.sys == null ? 'sys' : 'dia', t('Enter both blood pressure numbers.'));
  if (vals.sys != null && vals.dia != null && vals.dia >= vals.sys) setErr('dia', t('The bottom number should be lower than the top number.'));
  const all = $('.err-all', f);
  if (!bad && !Object.keys(vals).length) { all.textContent = t('Enter at least one reading.'); all.hidden = false; bad = true; } else all.hidden = true;
  if (bad) { const e = $('.vfield.invalid input', f); if (e) e.focus(); return; }
  Object.assign(vals, { context: fd.get('context') || undefined, meds: fd.get('meds') || undefined, symptoms: fd.getAll('symptoms'), source: fd.get('source') || 'manual', device: fd.get('device') || undefined });
  if (!vals.context) delete vals.context;
  const res = saveReading(p.id, vals);
  S.vForm = false; S.vDraft = null; if (f.dataset.modal) S.modal = null;
  render();
  const lvl = res.result;
  if (lvl === 'recheck') toast(t('Rest for 5 minutes, then measure again'));
  else if (lvl === 'urgent') { openModal('emergency'); }
  else toast(lvl === 'ok' ? t('Reading saved') : res.alert && res.alert.status === 'queued' ? t('Saved on this phone. It will send to your care team when you’re back online.') : t('Reading saved. Your care team has been told.'));
  setTimeout(() => $('#vitals-card')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
};

/* Home: vitals card under the daily check-in, and next action follows the exercise gate */
{ const r = VIEWS.p_home.render; VIEWS.p_home.render = p => { runEscalations(); return r(p); }; }
{ const n0 = nextAction; nextAction = function (p, r) {
  const na = n0(p, r);
  if (!r || r.status !== 'In Progress' || !can('exercises') || !DB.plans[p.id]) return na;
  const g = exerciseGate(p.id), name = firstName(p.name);
  if (g.state === 'locked') return { icon: 'octagon-pause', title: isFamily() ? esc(t('{name} should rest today', { name })) : t('Rest today'), body: isFamily() ? t('Exercises are paused for today because of a high reading. The care team has been told.') : t('Your exercises are paused for today because of your reading. Your care team will contact you.'), btn: '' };
  if (g.state === 'recheck') return { icon: 'timer', title: t('Measure again at {time}', { time: fmtTime(g.alert.recheckDue) }), body: t('Rest until then. Exercises wait until the re-check.'), btn: can('vitals') ? `<button class="btn primary" data-a="modal" data-m="vitals">${ic('heart-pulse')}${t('Enter re-check')}</button>` : '' };
  if (g.state === 'need' && na.icon === 'dumbbell') return { icon: 'heart-pulse', title: t('Check blood pressure before exercising'), body: t('It takes 2 minutes. Your therapist asked for this before each exercise session.'), btn: can('vitals') ? `<button class="btn primary" data-a="modal" data-m="vitals">${ic('heart-pulse')}${t('Check blood pressure')}</button>` : '' };
  return na;
}; }

/* My Care: gate card above exercises, done buttons locked, My vitals charts */
function gateCard(pid) {
  const g = exerciseGate(pid), p = patient(pid), name = firstName(p.name);
  if (g.state === 'ok') return '';
  if (g.state === 'locked') return `<section class="card pad row gate-card locked" style="gap:12px"><span class="icon-tile red">${ic('octagon-pause')}</span><div style="flex:1;min-width:0"><b>${t('Exercises paused for today')}</b><div class="small muted">${isFamily() ? esc(t('{name}’s reading today was above the safe limit. {name} should rest. The therapist will say when to start again.', { name })) : t('Your reading today was above your safe limit. Rest today. Your therapist will tell you when to start again.')}</div></div></section>`;
  if (g.state === 'recheck') return `<section class="card pad row gate-card" style="gap:12px"><span class="icon-tile amber">${ic('timer')}</span><div style="flex:1;min-width:0"><b>${t('Measure again at {time}', { time: fmtTime(g.alert.recheckDue) })}</b><div class="small muted">${t('Exercises wait until the re-check.')}</div></div>${can('vitals') ? `<button class="btn sm" data-a="modal" data-m="vitals">${t('Enter re-check')}</button>` : ''}</section>`;
  return `<section class="card pad row gate-card" style="gap:12px"><span class="icon-tile amber">${ic('heart-pulse')}</span><div style="flex:1;min-width:0"><b>${t('Check blood pressure first')}</b><div class="small muted">${t('Your therapist asked for a blood pressure check before exercising.')}</div></div>${can('vitals') ? `<button class="btn sm" data-a="modal" data-m="vitals">${t('Check now')}</button>` : ''}</section>`;
}
function dailySeries(pid, days) {
  const list = readingsOf(pid, days), byDay = {};
  list.forEach(r => { const k = dayKey(r.at); (byDay[k] ||= { at: r.at, rs: [] }).rs.push(r); });
  const keys = Object.keys(byDay).sort((a, b) => byDay[a].at.localeCompare(byDay[b].at));
  const pick = (k, f) => keys.map(d => { const v = byDay[d].rs.map(r => r[k]).filter(v => v != null); return v.length ? f(...v) : null; });
  return { labels: keys.map(d => String(new Date(byDay[d].at).getDate())), at: keys.map(d => byDay[d].at), sys: pick('sys', Math.max), dia: pick('dia', Math.max), hr: pick('hr', Math.max), spo2: pick('spo2', Math.min), rr: pick('rr', Math.max), tempC: pick('tempC', Math.max), weightKg: pick('weightKg', (...v) => v[v.length - 1]) };
}
function vitalsCharts(pid, days, clin = false) {
  const s = dailySeries(pid, days), L = limitsOf(pid), every = s.labels.length > 16 ? 3 : s.labels.length > 9 ? 2 : 1, tr = clin ? (x => x) : t;
  const has = k => s[k].filter(v => v != null).length;
  const box = (title, chart) => chart ? `<div class="vchart"><b class="small chart-cap">${esc(title)}</b>${chart}</div>` : '';
  if (!s.labels.length) return `<p class="small muted">${clin ? 'No readings in this period.' : t('No readings in this period.')}</p>`;
  const hBp = clin ? 170 : 145, hSub = clin ? 140 : 118;
  return `<div class="vcharts">
    ${has('sys') ? box(tr('Blood pressure (mmHg), highest each day'), lineChart({ labels: s.labels, series: [{ values: s.sys, color: 'var(--red)' }, { values: s.dia, color: 'var(--info)' }], height: hBp, every, limits: [{ v: L.bpHoldSys, label: tr('Hold') + ' ' + L.bpHoldSys, tone: 'red' }, { v: L.bpWatchSys, label: tr('Watch') + ' ' + L.bpWatchSys, tone: 'amber' }], title: tr('Blood pressure') })) + `<div class="row small muted vlegend"><span class="lg red"></span>${tr('Top number')}<span class="lg blue"></span>${tr('Bottom number')}</div>` : ''}
    ${has('hr') ? box(tr('Heart rate (bpm)'), lineChart({ labels: s.labels, series: [{ values: s.hr, color: 'var(--red)' }], height: hSub, every, limits: clin ? [{ v: L.hrWatchHi, label: 'Watch ' + L.hrWatchHi, tone: 'amber' }, { v: L.hrWatchLo, label: 'Watch ' + L.hrWatchLo, tone: 'amber' }] : [], title: tr('Heart rate') })) : ''}
    ${has('spo2') ? box(tr('Oxygen level (%), lowest each day'), lineChart({ labels: s.labels, series: [{ values: s.spo2, color: 'var(--red)' }], height: hSub, every, max: 100, limits: [{ v: L.spo2Watch, label: tr('Watch') + ' ' + L.spo2Watch, tone: 'amber' }, ...(clin ? [{ v: L.spo2Urgent, label: 'Urgent ' + L.spo2Urgent, tone: 'red' }] : [])], title: tr('Oxygen level') })) : ''}
    ${has('rr') ? box(tr('Breathing rate (breaths/min), highest each day'), lineChart({ labels: s.labels, series: [{ values: s.rr, color: 'var(--red)' }], height: hSub, every, limits: [{ v: L.rrWatchHi, label: tr('Watch') + ' ' + L.rrWatchHi, tone: 'amber' }, ...(clin ? [{ v: L.rrUrgentHi, label: 'Urgent ' + L.rrUrgentHi, tone: 'red' }] : [])], title: tr('Breathing rate') })) : ''}
    ${has('tempC') ? box(tr('Temperature (°C)'), lineChart({ labels: s.labels, series: [{ values: s.tempC, color: 'var(--red)' }], height: hSub, every, limits: [{ v: L.tempWatch, label: tr('Watch') + ' ' + L.tempWatch, tone: 'amber' }], title: tr('Temperature') })) : ''}
    ${has('weightKg') > 1 ? box(tr('Weight (kg)'), lineChart({ labels: s.labels, series: [{ values: s.weightKg, color: 'var(--red)' }], height: hSub, every, title: tr('Weight') })) : ''}
  </div>`;
}
A.vRange = d => { S.vRange = Number(d.k); render(); };
function myVitalsSection(p) {
  if (!can('vitals')) return '';
  const days = S.vRange || 7, name = firstName(p.name);
  return `<section class="section" id="my-vitals"><div class="section-head"><h2 class="h3">${isFamily() ? esc(t('{name}’s vitals', { name })) : t('My vitals')}</h2>
    <div class="seg-ctl" role="group" aria-label="${esc(t('Period'))}">${[[7, '7 days'], [30, '30 days']].map(([k, l]) => `<button data-a="vRange" data-k="${k}" aria-pressed="${days === k}">${t(l)}</button>`).join('')}</div></div>
    <div class="card pad stack">${vitalsCharts(p.id, days)}${sharedNote()}<p class="small muted">${t('Readings you or your family enter at home. Your therapist also checks them at visits.')}</p>${medTermsNote()}</div></section>`;
}
{ const r = VIEWS.p_care.render; VIEWS.p_care.render = p => {
  runEscalations();
  let html = r(p); const pt = me(); if (!DB.plans[pt.id]) return html;
  const g = exerciseGate(pt.id);
  if (g.state !== 'ok' && can('exercises')) {
    const marker = `<section class="section"><div class="section-head"><h2 class="h3">${t('Today’s exercises')}</h2>`;
    html = html.replace(marker, gateCard(pt.id) + marker).replace(/<button class="donebtn" data-a="toggleEx"([^>]*)aria-pressed="false"/g, `<button class="donebtn" disabled data-a="toggleEx"$1aria-pressed="false"`);
  }
  return html.replace(/<\/div><\/div>$/, myVitalsSection(pt) + '</div></div>');
}; }
{ const t0 = A.toggleEx; A.toggleEx = (d, el) => {
  const h = DB.hep.find(x => x.id === d.id); if (!h) return;
  if (!doneToday(h.id)) { const g = exerciseGate(h.patientId);
    if (g.state === 'locked') { S.modal = null; render(); toast(t('Exercises are paused for today. Please rest.'), 'err'); return; }
    if (g.state === 'need' || g.state === 'recheck') { openModal('vitals'); toast(t('Check blood pressure first')); return; } }
  return t0(d, el);
}; }

/* Bluetooth device connection (Chrome and Edge on Android, Windows, Mac; not iPhone or Firefox) */
MODALS.vDevice = m => {
  S.vFrom = m.from || S.vFrom || 'inline';
  if (!hasBluetooth()) return { title: t('Connect a device'), body: `<div class="stack"><div class="callout blue">${ic('bluetooth-off')}<span class="txt">${t('This browser can’t connect to Bluetooth devices (for example on iPhone). Type the numbers from your device instead.')}</span></div></div>`, foot: `<button class="btn primary" data-a="close">${t('OK')}</button>` };
  return { title: t('Connect a device'), sub: esc(t('Turn on your device and keep it close to the phone.')),
    body: `<div class="stack"><div class="list card">${Object.entries(BT_PROFILES).map(([k, b]) => `<button class="li" data-a="btConnect" data-k="${k}"><span class="icon-tile red">${ic(b.icon)}</span><span class="grow"><span class="t" style="display:block">${t(b.label)}</span><span class="s" style="display:block">${t('Standard Bluetooth health device')}</span></span>${ic('chevron-right')}</button>`).join('')}</div>
      <p class="small muted" id="bt-status" role="status">${t('Works with most Bluetooth blood pressure monitors, pulse oximeters and thermometers. Readings stay on this phone until you save them.')}</p></div>`,
    foot: `<button class="btn" data-a="${S.vFrom === 'modal' ? 'modal' : 'close'}" data-m="vitals">${t('Back')}</button>` };
};
A.btConnect = async d => {
  const prof = BT_PROFILES[d.k], st = $('#bt-status'), say = m => { if (st) st.textContent = m; };
  try {
    say(t('Choose your device in the list that appears.'));
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [prof.service] }] });
    say(t('Connecting to {name}…', { name: dev.name || t('your device') }));
    const srv = await (await dev.gatt.connect()).getPrimaryService(prof.service);
    let ch = null, uuid = null;
    for (const c of prof.chars) { try { ch = await srv.getCharacteristic(c); uuid = c; break; } catch (e) { } }
    if (!ch) throw new Error('nochar');
    say(t('Connected. Take a reading on the device now.'));
    const vals = await new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('timeout')), 120000);
      ch.addEventListener('characteristicvaluechanged', e => { const v = parseGatt(d.k, uuid, e.target.value); if (Object.values(v).some(x => x != null)) { clearTimeout(to); res(v); } });
      ch.startNotifications().catch(rej);
    });
    try { dev.gatt.disconnect(); } catch (e) { }
    const clean = Object.fromEntries(Object.entries(vals).filter(([, v]) => v != null));
    S.vDraft = Object.assign({}, S.vDraft || {}, clean, { source: 'bluetooth', device: dev.name || t(prof.label) });
    toast(t('Reading received from {name}', { name: dev.name || t(prof.label) }));
    if (S.vFrom === 'modal') openModal('vitals'); else { S.modal = null; S.vForm = true; render(); }
  } catch (e) {
    if (e && e.name === 'NotFoundError') { say(t('No device chosen.')); return; }
    say(e && e.message === 'timeout' ? t('No reading arrived. Take a reading on the device and try again.') : t('Couldn’t connect. Check the device is on and try again, or type the numbers instead.'));
  }
};

/* Family permission and emergency-contact consent on Profile */
{ const r = VIEWS.p_profile.render; VIEWS.p_profile.render = p => {
  let html = r(p); if (isFamily()) return html; const pt = me(), c = pt.consent || {};
  const lastTest = (DB.sms || []).filter(m => m.patientId === pt.id && m.kind === 'test').pop();
  const sw = switchRow({ id: 'pf-sms', label: t('Text my emergency contact if a reading is urgent'), hint: esc(t('AYO sends {name} a text message. AYO is not an emergency service: call 911 in an emergency.', { name: pt.emergency?.name || t('your emergency contact') })), checked: !!c.smsEmergency, change: 'consentSms' });
  html = html.replace(`<div class="row wrap"><button class="btn sm" data-a="modal" data-m="access" data-id="${pt.id}">`, sw + `<div class="row wrap"><button class="btn sm" data-a="modal" data-m="access" data-id="${pt.id}">`);
  const em = `<section class="section"><h2 class="h3">${t('Emergency contact')}</h2><div class="card pad">`;
  const extra = pt.emergency && pt.emergency.phone ? `<div class="row wrap etest" style="margin-top:12px;gap:8px"><button class="btn sm" data-a="smsTest">${ic('message-square')}${t('Send a test message')}</button><span class="small muted">${lastTest ? esc(t('Last test: {when}', { when: fmtDate(lastTest.at) })) : t('So they know what an AYO alert looks like.')}</span></div>` : '';
  const k = html.indexOf(em); if (k < 0) return html; const e = html.indexOf('</dl>', k) + 5;
  return html.slice(0, e) + extra + html.slice(e);
}; }
I.consentSms = el => { if (isFamily()) return; const p = me(); p.consent.smsEmergency = el.checked; audit('Changed emergency text consent', p.id); logEvent(p.id, 'consent', el.checked ? 'Patient allowed AYO to text the emergency contact about urgent readings' : 'Patient stopped AYO texting the emergency contact', ['patient', 'provider'], 'shield-check', 'blue'); saveDB(); toast(el.checked ? t('Your emergency contact will get a text if a reading is urgent') : t('AYO will not text your emergency contact')); };
A.smsTest = () => { const p = me(); if (isFamily() || !p.emergency?.phone) return; sendSms(p.id, 'test', `AYO test message: this is how an urgent health alert for ${p.name} would look. No action needed.`); audit('Sent test message to emergency contact', p.id); saveDB(); render(); toast(t('Test message sent to {name} (demo)', { name: firstName(p.emergency.name) })); };
{ const f0 = F.editProfile; F.editProfile = f => { const p = me(), before = p.emergency?.phone; f0(f); if (p.emergency?.phone && p.emergency.phone !== before && p.consent?.smsEmergency) { sendSms(p.id, 'test', `AYO test message: ${p.name} added you as emergency contact. If a reading is urgent, AYO will text you. No action needed.`); saveDB(); toast(t('Test message sent to {name} (demo)', { name: firstName(p.emergency.name) })); } }; }
