/* ═══════════ THERAPIST: release 2 ═══════════
   Visit trip and check-in, note templates, dictation, daily route, earnings, patient check-in flags. */

/* ─── Note templates: prompts only, never findings or numbers ─── */
const NOTE_TEMPLATES = {
  tka: { name: 'Knee replacement', measures: ['kneeFlex', 'tug'], hep: ['ex1', 'ex2', 'ex4'],
    S: '[Pain at rest and with walking, 0 to 10] [Sleep and swelling since last visit] [Walking aid used at home and outside] [Home exercises done, how often]',
    O: '[Incision and swelling] [Knee flexion and extension, degrees] [Quadriceps strength] [Gait pattern and aid] [Timed Up and Go, seconds]',
    A: '[Progress toward flexion and walking goals] [Limiting factors]',
    P: '[Next visit focus] [Exercise progression] [Visit frequency]', interventions: '[Mobilisation] [Strengthening] [Gait or stair training]' },
  tha: { name: 'Hip replacement', measures: ['tug', 'gait'], hep: ['ex2', 'ex8', 'ex3'],
    S: '[Pain at rest and with walking, 0 to 10] [Hip precautions followed] [Walking aid] [Falls or near-falls]',
    O: '[Wound] [Hip range within precautions] [Hip abductor strength] [Gait and aid] [Timed Up and Go, seconds]',
    A: '[Progress toward walking goals] [Precaution adherence]',
    P: '[Next visit focus] [Precautions review] [Visit frequency]', interventions: '[Transfers training] [Strengthening] [Gait training]' },
  stroke: { name: 'Stroke', measures: ['berg', 'gait'], hep: ['ex3', 'ex7', 'ex6'],
    S: '[Function at home since last visit] [Falls or near-falls] [Caregiver report] [Fatigue and mood]',
    O: '[Blood pressure before exercise] [Tone and strength, affected side] [Sitting and standing balance] [Berg Balance Scale] [10 m walk speed]',
    A: '[Progress toward mobility goals] [Fall risk] [Caregiver capacity]',
    P: '[Next visit focus] [Caregiver training] [Visit frequency]', interventions: '[Balance training] [Gait training] [Task practice]' },
  lbp: { name: 'Low back pain', measures: ['odi'], hep: ['ex9', 'ex8'],
    S: '[Pain pattern and 24-hour behaviour] [Aggravating and easing activities] [Sitting tolerance] [Red flags screened, none or describe]',
    O: '[Posture] [Lumbar movement] [Neurological screen if indicated] [Oswestry Disability Index, percent]',
    A: '[Response to treatment] [Main drivers of pain]',
    P: '[Next visit focus] [Ergonomic advice] [Exercise progression]', interventions: '[Manual therapy] [Motor control exercise] [Education]' },
  shoulder: { name: 'Frozen shoulder', measures: ['shoulderFlex'], hep: ['ex11', 'ex10'],
    S: '[Night pain] [Reaching overhead and behind back] [Daily tasks affected]',
    O: '[Shoulder flexion, degrees] [External rotation] [Pain on movement]',
    A: '[Stage and response to mobilisation]',
    P: '[Next visit focus] [Stretch dosage] [Visit frequency]', interventions: '[Gentle mobilisation] [Range of motion exercise]' },
  falls: { name: 'Falls and deconditioning', measures: ['tug', 'berg', 'sls'], hep: ['ex3', 'ex7', 'ex6'],
    S: '[Falls in the last month] [Dizziness] [Home hazards reported] [Endurance for daily tasks]',
    O: '[Oxygen saturation and heart rate during exercise] [Transfers] [Timed Up and Go, seconds] [Berg Balance Scale] [Single-leg stance, seconds]',
    A: '[Fall risk] [Endurance]',
    P: '[Home safety changes] [Exercise progression] [Visit frequency]', interventions: '[Balance training] [Strengthening] [Home safety review]' },
  ankle: { name: 'Ankle fracture', measures: ['ankleDF', 'sls'], hep: ['ex12', 'ex7'],
    S: '[Pain with weight bearing, 0 to 10] [Swelling] [Weight bearing status from surgeon]',
    O: '[Ankle dorsiflexion, degrees] [Swelling] [Single-leg stance, seconds] [Gait]',
    A: '[Progress toward weight bearing and return to activity]',
    P: '[Next visit focus] [Loading progression]', interventions: '[Mobilisation] [Balance] [Strengthening]' }
};
I.applyTemplate = el => {
  const tp = NOTE_TEMPLATES[el.value], f = $('#notef'); if (!tp || !f) return;
  let filled = 0;
  ['S', 'O', 'A', 'P', 'interventions'].forEach(k => { const x = f.elements[k]; if (x && !x.value.trim() && tp[k]) { x.value = tp[k]; filled++; x.closest('.field').classList.add('flash'); } });
  $$('input[name=track]', f).forEach(c => { if (tp.measures.includes(c.value) && !c.checked) { c.checked = true; } });
  if ($('input[name=track]', f)) I.trackToggle();
  $$('input[name=hep]', f).forEach(c => { if (tp.hep.includes(c.value)) c.checked = true; });
  f.dataset.template = el.value;
  toast(filled ? `${tp.name} template added to ${plural(filled, 'empty field')}. Replace every [prompt] before signing.` : 'Every field already has text, so nothing was replaced.', filled ? 'ok' : 'info');
};

/* ─── Dictation: the therapist's own voice only, inserted as text. Nothing is sent until the note is saved. ─── */
function addMics(scope = '#notef') {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  $$(scope + ' textarea').forEach(ta => {
    const lab = ta.closest('.field').querySelector('label'); if (!lab || lab.querySelector('.mic')) return;
    lab.classList.add('with-mic');
    lab.insertAdjacentHTML('beforeend', `<button type="button" class="btn ghost icon sm mic" data-a="dictate" data-for="${ta.id}" aria-label="Dictate into ${esc(lab.textContent)}" title="${SR ? 'Dictate' : 'Dictation is not available in this browser'}">${ic('mic')}</button>`);
  });
  if (window.lucide) lucide.createIcons();
}
let REC = null;
A.dictate = (d, btn) => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (REC) { REC.stop(); return; }
  if (!SR) return toast('Dictation is not available in this browser. Chrome on Android or a desktop browser supports it.', 'info');
  const ta = document.getElementById(d.for); if (!ta) return;
  try {
    REC = new SR(); REC.lang = 'en-PH'; REC.interimResults = false; REC.continuous = false;
    btn.classList.add('listening'); btn.setAttribute('aria-pressed', 'true');
    REC.onresult = e => { const txt = Array.from(e.results).map(r => r[0].transcript).join(' ').trim(); if (!txt) return; const s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + (s && !/\s$/.test(ta.value.slice(0, s)) ? ' ' : '') + txt + ta.value.slice(ta.selectionEnd ?? s); ta.dispatchEvent(new Event('input', { bubbles: true })); };
    REC.onerror = e => toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it in your browser settings to dictate.' : 'Dictation stopped: ' + e.error, 'err');
    REC.onend = () => { btn.classList.remove('listening'); btn.setAttribute('aria-pressed', 'false'); REC = null; };
    REC.start(); toast('Listening. Tap the microphone again to stop.', 'info');
  } catch (e) { REC = null; btn.classList.remove('listening'); toast('Dictation could not start here.', 'err'); }
};
{ const r = VIEWS.t_note.render; VIEWS.t_note.render = p => {
  // Opening a visit's note reuses the therapist's open draft for that patient instead of starting a second one
  if (!p.tab) { const d = DB.notes.filter(n => n.patientId === p.id && n.authorId === S.user.id && n.status === 'draft').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]; if (d) { p.tab = d.id; S.p.tab = d.id; } }
  onNext(() => addMics()); return r(p); }; }

/* ─── Visit trip: on the way, arrived, checked out ─── */
MODALS.tripStart = m => {
  const a = DB.appointments.find(x => x.id === m.id); const late = !!m.late;
  return { title: late ? 'Update arrival time' : 'Start trip to ' + firstName(patient(a.patientId).name), sub: esc(patient(a.patientId).address.brgy) + ' · ' + fmtTime(a.start),
    body: `<form id="tsf" class="stack" data-submit="tripStart" data-id="${a.id}" data-late="${late ? 1 : ''}" novalidate>
      <fieldset class="choice-group row-choices"><legend class="label">${late ? 'New estimate' : 'Estimated arrival'}</legend>${[10, 20, 30, 45].map((n, i) => `<label class="choice compact"><input type="radio" name="eta" value="${n}" ${i === 1 ? 'checked' : ''}><span class="choice-title num">${n} min</span></label>`).join('')}</fieldset>
      <p class="small muted">The patient${careMembers(a.patientId).length ? ' and their family' : ''} will see “${esc(firstName(S.user.name))} is on her way” with this estimate. Your location is not shared in this release.</p></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="tsf">${ic(late ? 'clock' : 'car')}${late ? 'Send new estimate' : 'Start trip'}</button>` };
};
F.tripStart = f => {
  const a = DB.appointments.find(x => x.id === f.dataset.id); if (!a || a.providerId !== S.user.id) return;
  const eta = Number(new FormData(f).get('eta')), now = Date.now(), late = !!f.dataset.late;
  a.trip = Object.assign(a.trip || {}, { state: 'en-route', startedAt: (a.trip && a.trip.startedAt) || new Date(now).toISOString(), eta, etaAt: new Date(now + eta * 60e3).toISOString(), lateCount: ((a.trip && a.trip.lateCount) || 0) + (late ? 1 : 0) });
  const pu = patientUser(a.patientId), nm = firstName(S.user.name);
  if (pu) notify(pu.id, late ? `${nm} is running a little late. New estimate: about ${eta} minutes.` : `${nm} is on her way. About ${eta} minutes.`, { v: 'p_home' });
  logEvent(a.patientId, 'trip', late ? `Therapist updated arrival estimate to ${eta} minutes` : `Therapist started the trip, estimated ${eta} minutes`, ['patient', 'provider'], 'car', 'blue'); audit(late ? 'Updated trip estimate' : 'Started trip', a.patientId);
  saveDB(); render(); openModal('appt', { id: a.id }); toast(late ? 'New estimate sent' : 'Trip started. The patient can see you’re on the way.');
};
A.tripArrive = d => {
  const a = DB.appointments.find(x => x.id === d.id); if (!a || a.providerId !== S.user.id || !a.trip) return;
  a.trip.state = 'arrived'; a.trip.arrivedAt = new Date().toISOString();
  const pu = patientUser(a.patientId); if (pu) notify(pu.id, `${firstName(S.user.name)} has arrived.`, { v: 'p_home' });
  logEvent(a.patientId, 'trip', 'Therapist checked in at ' + fmtTime(a.trip.arrivedAt), ['patient', 'provider'], 'map-pin', 'green'); audit('Checked in at visit', a.patientId);
  saveDB(); render(); openModal('appt', { id: a.id }); toast('Checked in at ' + fmtTime(a.trip.arrivedAt));
};
A.tripCheckout = d => {
  const a = DB.appointments.find(x => x.id === d.id); if (!a || a.providerId !== S.user.id || !a.trip) return;
  a.trip.state = 'done'; a.trip.checkOutAt = new Date().toISOString();
  logEvent(a.patientId, 'trip', 'Therapist checked out at ' + fmtTime(a.trip.checkOutAt), ['patient', 'provider'], 'log-out', ''); audit('Checked out of visit', a.patientId);
  saveDB(); go('t_note', { id: a.patientId, f: a.id }); toast('Checked out. Document the visit while it’s fresh.');
};
/* Trip state on schedule slots */
{ const orig = slotHTML; slotHTML = a => { let h = orig(a); const st = a.trip && a.trip.state; if (st === 'en-route') h = h.replace(/<span class="badge[^"]*">.*?<\/span><\/button>$/, `${badge('On the way', 'b-blue')}</button>`); else if (st === 'arrived') h = h.replace(/<span class="badge[^"]*">.*?<\/span><\/button>$/, `${badge('Checked in', 'b-green')}</button>`); return h; }; }

/* ─── Daily route ─── */
const BRGY = { Talamban: [10.3606, 123.9141], Banilad: [10.3417, 123.9132], Mabolo: [10.3168, 123.9137], Lahug: [10.3333, 123.8984], Guadalupe: [10.3197, 123.8856], 'Capitol Site': [10.3157, 123.8919], Labangon: [10.2975, 123.8838], Pardo: [10.2860, 123.8616] };
function km(a, b) { const R = 6371, r = x => x * Math.PI / 180, dLa = r(b[0] - a[0]), dLo = r(b[1] - a[1]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) * 1.35; }
function travelMin(a, b) { return Math.round(km(a, b) / 18 * 60) + 5; }
function routeFor(visits, base) {
  const stops = [{ label: 'Start', brgy: base, c: BRGY[base] || BRGY.Lahug }].concat(visits.map(a => { const p = patient(a.patientId); return { a, p, label: firstName(p.name), brgy: p.address.brgy, c: BRGY[p.address.brgy] || BRGY.Lahug }; }));
  const legs = stops.slice(1).map((s, i) => { const prev = stops[i], min = travelMin(prev.c, s.c); let tight = false;
    if (prev.a) { const free = (new Date(s.a.start) - new Date(prev.a.start)) / 60e3 - prev.a.duration; tight = free < min; return { min, tight, free: Math.round(free) }; }
    return { min, tight }; });
  return { stops, legs, total: legs.reduce((s, l) => s + l.min, 0) };
}
function routeMap(rt) {
  const pts = Object.values(BRGY), la = pts.map(p => p[0]), lo = pts.map(p => p[1]);
  const [a0, a1, o0, o1] = [Math.min(...la), Math.max(...la), Math.min(...lo), Math.max(...lo)], W = 320, H = 210, pad = 26;
  const xy = c => [pad + (c[1] - o0) / (o1 - o0) * (W - pad * 2), pad + (1 - (c[0] - a0) / (a1 - a0)) * (H - pad * 2)];
  const path = rt.stops.map((s, i) => (i ? 'L' : 'M') + xy(s.c).map(v => v.toFixed(1)).join(' ')).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="route-map" role="img" aria-label="Approximate map of today’s route">
    <rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="var(--surface-2)"/>
    ${Object.entries(BRGY).map(([n, c]) => { const [x, y] = xy(c); const right = x > W * .62; return `<circle cx="${x}" cy="${y}" r="3" fill="var(--border-strong)"/><text x="${right ? x - 14 : x + 14}" y="${y + 3}" class="map-lbl" text-anchor="${right ? 'end' : 'start'}">${n}</text>`; }).join('')}
    <path d="${path}" fill="none" stroke="var(--red)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 5"/>
    ${rt.stops.map((s, i) => { const [x, y] = xy(s.c); return `<g><circle cx="${x}" cy="${y}" r="11" fill="${i ? 'var(--red)' : 'var(--text)'}"/><text x="${x}" y="${y + 4}" text-anchor="middle" class="map-pin">${i || 'S'}</text></g>`; }).join('')}
  </svg>`;
}
function routeCard(visits, base) {
  if (!visits.length) return '';
  const rt = routeFor(visits, base), gmaps = 'https://www.google.com/maps/dir/' + rt.stops.map(s => encodeURIComponent((s.p && s.p.address.line ? s.p.address.line + ', ' : '') + s.brgy + ', Cebu City')).join('/');
  return `<section class="card pad stack route-card"><div class="section-head"><div><h2 class="h3">Route for the day</h2><p class="small muted">${plural(visits.length, 'stop')} · about ${rt.total} min of travel from ${esc(base)}</p></div><a class="btn sm" href="${gmaps}" target="_blank" rel="noopener">${ic('map')}Open in Google Maps</a></div>
    <div class="route-grid">${routeMap(rt)}
    <ol class="route-list">${rt.stops.map((s, i) => `<li><span class="pin ${i ? '' : 'start'}">${i || 'S'}</span><div style="min-width:0"><b>${i ? esc(s.p.name) : 'Start from ' + esc(s.brgy)}</b>${i ? `<div class="small muted">${fmtTime(s.a.start)} · ${esc(s.brgy)}</div>` : ''}${i < rt.stops.length - 1 ? `<div class="leg ${rt.legs[i].tight ? 'tight' : ''}">${ic('car')}${rt.legs[i].min} min drive${rt.legs[i].tight ? ` · only ${Math.max(0, rt.legs[i].free)} min between visits` : ''}</div>` : ''}</div></li>`).join('')}</ol></div>
    <p class="small muted">Travel times are estimates from barangay centres. Traffic is not included in this prototype.</p></section>`;
}
{ const r = VIEWS.t_schedule.render; VIEWS.t_schedule.render = p => {
  const html = r(p), base = new Date(); base.setHours(0, 0, 0, 0); const sel = p.f ? Number(p.f) : 0, day = new Date(base); day.setDate(day.getDate() + sel);
  const visits = myAppts().filter(a => sameDay(a.start, day.toISOString()) && !['cancelled', 'no-show'].includes(a.status));
  return html.replace('<div class="day-col">', routeCard(visits, S.user.base || 'Lahug') + '<div class="day-col">');
}; }

/* ─── Overview additions: check-in flags and visits waiting for a note ─── */
{ const r = VIEWS.t_overview.render; VIEWS.t_overview.render = p => {
  const html = r(p);
  const flags = myPatients(S.user).map(pt => ({ pt, f: checkinFlag(pt.id) })).filter(x => x.f && referralOf(x.pt.id).providerId === S.user.id);
  const undoc = myAppts().filter(a => a.trip && a.trip.checkOutAt && a.status !== 'completed');
  const today = myAppts().filter(a => sameDay(a.start, new Date().toISOString()) && !['cancelled', 'no-show'].includes(a.status));
  if (!flags.length && !undoc.length && !today.length) return html;
  const extra = `<div class="grid2 alert-row" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));align-items:start">
    ${flags.map(({ pt, f }) => `<button class="card pad alert-card ${f.level}" data-a="go" data-v="t_patient" data-id="${pt.id}"><span class="icon-tile ${f.level === 'high' ? 'red' : 'amber'}">${ic('activity')}</span><span style="min-width:0"><b>${esc(pt.name)}</b><span class="small" style="display:block">${esc(f.text)}</span><span class="small muted" style="display:block">Patient-reported check-in</span></span>${ic('chevron-right')}</button>`).join('')}
    ${undoc.map(a => `<button class="card pad alert-card" data-a="go" data-v="t_note" data-id="${a.patientId}" data-f="${a.id}"><span class="icon-tile blue">${ic('notebook-pen')}</span><span style="min-width:0"><b>Document ${esc(patient(a.patientId).name)}’s visit</b><span class="small muted" style="display:block">Checked out ${fmtTime(a.trip.checkOutAt)}, no signed note yet</span></span>${ic('chevron-right')}</button>`).join('')}
    ${today.length ? `<button class="card pad alert-card" data-a="go" data-v="t_schedule"><span class="icon-tile green">${ic('map')}</span><span style="min-width:0"><b>Route for today</b><span class="small muted" style="display:block">${plural(today.length, 'home visit')}, about ${routeFor(today, S.user.base || 'Lahug').total} min of travel</span></span>${ic('chevron-right')}</button>` : ''}
  </div>`;
  const i = html.indexOf('<div class="grid2"');
  return i < 0 ? html + extra : html.slice(0, i) + extra + html.slice(i);
}; }

/* ─── Patient workspace: daily check-ins ─── */
function checkinPanel(pid) {
  const list = checkinsOf(pid).slice(-14), f = checkinFlag(pid);
  if (!list.length) return `<section class="card pad stack"><h2 class="h3">Daily check-ins</h2>${empty('activity', 'No check-ins yet', 'The patient’s daily pain check-ins appear here.')}</section>`;
  return `<section class="card pad stack"><div class="section-head"><h2 class="h3">Daily check-ins</h2><span class="badge b-grey nodot">Patient-reported</span></div>
    ${f ? `<div class="callout ${f.level === 'high' ? 'red' : 'amber'}">${ic('activity')}<span class="txt"><b>${esc(f.text)}.</b> Consider a call before the next visit.</span></div>` : ''}
    ${lineChart({ labels: list.map(c => new Date(c.at).getDate() + ''), series: [{ values: list.map(c => c.pain), color: 'var(--info)' }], unit: '/10', min: 0, max: 10, height: 150, title: 'Patient-reported pain, last 14 check-ins' })}
    ${list.slice(-1)[0].note ? `<p class="small"><b>Latest note:</b> “${esc(list.slice(-1)[0].note)}”</p>` : ''}
    <p class="small muted">Reported by the patient or family between visits. Not a clinical measurement and not used in outcome charts.</p></section>`;
}
{ const r = VIEWS.t_patient.render; VIEWS.t_patient.render = p => {
  const html = r(p); if ((p.tab || 'overview') !== 'overview' || accessLevel(S.user, p.id) !== 'full') return html;
  const marker = '<section class="card pad stack"><h2 class="h3">Recent history</h2>';
  return html.includes(marker) ? html.replace(marker, checkinPanel(p.id) + marker) : html + checkinPanel(p.id);
}; }

/* ─── Settings: fees, packages and home base ─── */
{ const r = VIEWS.t_settings.render; VIEWS.t_settings.render = p => {
  const u = S.user, pk = (u.packages || [])[0] || {};
  const sec = `<section class="card pad stack"><div class="section-head"><h2 class="h3">Fees and route</h2>${badge('Shown to patients before their first visit', 'b-blue')}</div>
    <div class="grid3">${field({ name: 'fee', label: 'Fee per home visit (₱)', type: 'number', value: u.fee || '', attrs: 'min="0" step="50" inputmode="numeric"' })}${field({ name: 'pkVisits', label: 'Package visits', type: 'number', value: pk.visits || '', attrs: 'min="2" max="24"' })}${field({ name: 'pkPrice', label: 'Package price (₱)', type: 'number', value: pk.price || '', attrs: 'min="0" step="50"' })}</div>
    ${field({ name: 'base', label: 'Start your day from', options: Object.keys(BRGY), value: u.base || 'Lahug', hint: 'Used to plan your daily route.' })}</section>`;
  const marker = '<section class="card pad stack"><div class="section-head"><h2 class="h3">Plan</h2>';
  return r(p).replace(marker, sec + marker);
}; }
{ const orig = F.settings; F.settings = f => {
  const u = DB.users.find(x => x.id === S.user.id), fd = new FormData(f), fee = Number(fd.get('fee')), v = Number(fd.get('pkVisits')), pr = Number(fd.get('pkPrice'));
  if (fee >= 0) u.fee = fee || 0; u.packages = v && pr ? [{ visits: v, price: pr }] : []; u.base = fd.get('base') || u.base;
  orig(f);
}; }

/* ─── Earnings ─── */
function sparkline(vals, w = 120, h = 32) {
  const mx = Math.max(1, ...vals), step = vals.length > 1 ? w / (vals.length - 1) : 0;
  const pts = vals.map((v, i) => [i * step, h - 3 - (v / mx) * (h - 6)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' '), last = pts[pts.length - 1];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${d} L${w} ${h} L0 ${h} Z" fill="var(--red-soft)" stroke="none"/><path d="${d}" fill="none" stroke="var(--red)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="var(--red)"/></svg>`;
}
VIEWS.t_earnings = { role: 'provider', render() {
  const me_ = S.user.id, now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1);
  const pays = DB.payments.filter(x => x.providerId === me_ && x.status === 'paid').sort((a, b) => b.at.localeCompare(a.at));
  const month = pays.filter(x => new Date(x.at) >= m0), recv = month.reduce((s, x) => s + x.total, 0);
  const pending = myPatients(S.user).reduce((s, p) => s + balanceOf(p.id).items.filter(a => a.providerId === me_).reduce((t2, a) => t2 + feeOf(a.providerId), 0), 0);
  const visitsM = myAppts().filter(a => a.status === 'completed' && new Date(a.start) >= m0).length, missedM = myAppts().filter(a => a.status === 'no-show' && new Date(a.start) >= m0).length;
  const pk = DB.packages.filter(k => k.providerId === me_);
  const weeks = [...Array(8)].map((_, i) => 7 - i).map(w => pays.filter(x => { const d = -daysFromToday(x.at); return d >= w * 7 && d < (w + 1) * 7; }).reduce((s, x) => s + x.total, 0));
  const vweeks = [...Array(8)].map((_, i) => 7 - i).map(w => myAppts().filter(a => a.status === 'completed' && (() => { const d = -daysFromToday(a.start); return d >= w * 7 && d < (w + 1) * 7; })()).length);
  return `<div class="page-head"><div><h1 class="h1">Earnings</h1><p class="sub">${fmtDate(now.toISOString(), { month: 'long', year: 'numeric' })}. Only you${clinicOf(S.user) ? ' and your clinic owner' : ''} can see this page.</p></div></div>
  <div class="stats four">
    <div class="stat stat-spark" style="cursor:default"><span class="k">${ic('wallet')}Received this month</span><div class="v">${peso(recv)}</div>${sparkline(weeks)}</div>
    <div class="stat" style="cursor:default"><span class="k">${ic('clock')}Waiting for payment</span><div class="v">${peso(pending)}</div><span class="small muted">From completed visits</span></div>
    <div class="stat stat-spark" style="cursor:default"><span class="k">${ic('home')}Visits completed</span><div class="v">${visitsM}</div>${sparkline(vweeks)}</div>
    <div class="stat" style="cursor:default"><span class="k">${ic('package')}Packages</span><div class="v">${pk.length}</div><span class="small muted">${pk.reduce((s, k) => s + (k.visits - k.used), 0)} visits left to deliver</span></div>
  </div>
  <div class="grid2" style="align-items:start">
    <section class="card pad stack"><div class="section-head"><h2 class="h3">Received per week</h2><span class="small muted">Last 8 weeks</span></div>
      ${lineChart({ labels: weeks.map((_, i) => i === 7 ? 'This wk' : (7 - i) + 'w'), series: [{ values: weeks }], min: 0, height: 170, title: 'Amount received per week', fmt: v => v >= 1000 ? '₱' + (Math.round(v / 100) / 10) + 'k' : '₱' + Math.round(v) })}
      <p class="small muted">${missedM ? plural(missedM, 'missed visit') + ' this month.' : 'No missed visits this month.'}</p></section>
    <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Recent payments</h2></div>
      ${pays.length ? `<div class="list">${pays.slice(0, 8).map(x => `<button class="li" data-a="modal" data-m="receipt" data-id="${x.id}"><span class="icon-tile green">${ic('receipt')}</span><span class="grow"><span class="t" style="display:block">${esc(patient(x.patientId).name)} · ${peso(x.total)}</span><span class="s" style="display:block">${fmtDate(x.at)} · ${esc(x.method)} · ${esc(x.items.map(i => i.label).join(', '))}</span></span>${ic('chevron-right')}</button>`).join('')}</div>` : empty('wallet', 'No payments yet', 'Payments from patients appear here.')}</section>
  </div>
  <div class="callout blue">${ic('info')}<span class="txt">Payouts to your bank or e-wallet are not connected in this prototype. Amounts come from recorded payments only.</span></div>`;
} };
