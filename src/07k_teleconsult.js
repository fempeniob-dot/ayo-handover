/* ═══════════ VIDEO CONSULTATIONS AND CARE-TEAM MEETINGS ═══════════
   Patients and family book online consultations with AYO doctors; doctors also hold clinician-only
   care-team meetings about a patient, and therapists can ask for one. Free during the pilot.
   Prototype: your own camera and microphone are real. Everyone else in a call is a labelled demo
   participant played by DemoEngine. A real video service (phase 2) replaces DemoEngine behind the same
   small interface; the screens stay as they are.
   Calls live in DB.calls, apart from home visits, so visit logic (trips, ratings, visit counts) never sees them. */

const CALL_EARLY_MIN = 10, CALL_GRACE_MIN = 30, CALL_RECORD_DAYS = 14, SLOT_DAYS = 14;
const WEEKDAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
const CALL_TONE = { booked: 'b-blue', live: 'b-green', done: 'b-grey', missed: 'b-red', cancelled: 'b-grey', requested: 'b-amber' };
const pad2 = n => String(n).padStart(2, '0');
const ymdLocal = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
function inMinutes(n) { const d = new Date(Date.now() + n * 60e3); d.setSeconds(0, 0); return d.toISOString(); }

let _rollAt = 0;
function calls() {
  DB.calls ||= []; DB.consults ||= [];
  if (Date.now() - _rollAt > 15000) {
    _rollAt = Date.now();
    /* The seeded "today" consultation stays joinable whenever the demo is opened */
    DB.calls.forEach(c => { if (c.demoLive && c.status === 'booked' && Date.now() > new Date(c.start).getTime() + 5 * 60e3) c.start = inMinutes(4); });
  }
  return DB.calls;
}
const callById = id => calls().find(c => c.id === id);
const consultOf = c => c && c.consultId ? DB.consults.find(x => x.id === c.consultId) : null;
const callEndMs = c => new Date(c.start).getTime() + (c.duration || 30) * 60e3;
function callState(c) {
  if (c.status === 'booked' && Date.now() > callEndMs(c) + CALL_GRACE_MIN * 60e3) return 'missed';
  if (c.status === 'live' && Date.now() > callEndMs(c) + 3 * 3600e3) return 'done';
  return c.status;
}
function joinOpen(c) {
  const s = callState(c), n = Date.now();
  return ['booked', 'live'].includes(s) && n >= new Date(c.start).getTime() - CALL_EARLY_MIN * 60e3 && n <= callEndMs(c) + CALL_GRACE_MIN * 60e3;
}
function callWhen(c) { return fmtDay(c.start) + ', ' + fmtTime(c.start); }
function ownerOf(pid) { return DB.users.find(u => u.role === 'patient' && !u.caregiver && u.patientId === pid); }
/* Everyone expected in the call besides the host */
function callGuests(c) {
  const out = [], o = ownerOf(c.patientId);
  if (c.kind === 'consult' && o) out.push({ userId: o.id, role: 'patient', status: 'accepted' });
  (c.invites || []).filter(i => i.status !== 'declined').forEach(i => { if (!out.some(x => x.userId === i.userId)) out.push({ userId: i.userId, role: i.role, status: i.status }); });
  return out;
}
function roleIn(c, id) {
  if (id === c.hostId) return 'host';
  const g = callGuests(c).find(x => x.userId === id); if (g) return g.role;
  const u = user(id); return u && u.caregiver && u.patientId === c.patientId && c.kind === 'consult' ? 'family' : null;
}
function roleToUser(c, role) { if (role === 'host') return c.hostId; const g = callGuests(c).find(x => x.role === role); return g && g.userId; }
/* Who may see a call: its host, the clinicians invited, the patient and family with the visits permission */
function mayView(u, c) {
  if (!u || !c) return false;
  if (u.id === c.hostId || u.id === c.requestedBy) return true;
  if ((c.invites || []).some(i => i.userId === u.id && i.status !== 'declined')) return true;
  if (c.kind === 'consult' && u.role === 'patient' && u.patientId === c.patientId) { if (!u.caregiver) return true; const g = careGrant(u); return !!(g && g.perms.visits); }
  return false;
}
/* A doctor outside the care team sees the record only when the patient shared it, from booking until 14 days after the call.
   Clinician-only meetings rely on the patient's consent to share with doctors. Access is audited where it is used. */
function recordShared(u, pid) {
  if (!u) return false;
  if (accessLevel(u, pid) === 'full') return true;
  if (u.role !== 'physician') return false;
  const p = patient(pid), now = Date.now();
  return calls().some(c => c.patientId === pid && !['cancelled', 'requested'].includes(c.status)
    && (c.hostId === u.id || (c.invites || []).some(i => i.userId === u.id && i.status !== 'declined'))
    && now <= callEndMs(c) + CALL_RECORD_DAYS * 864e5
    && (c.kind === 'consult' ? !!c.shareRecord : !!(p.consent && p.consent.share)));
}
function myCalls(u) { return calls().filter(c => mayView(u, c)).sort((a, b) => a.start.localeCompare(b.start)); }
function patientCalls(pid) { return calls().filter(c => c.patientId === pid && c.kind === 'consult').sort((a, b) => a.start.localeCompare(b.start)); }
function newCall(o) {
  const c = Object.assign({ id: uid('cl'), kind: 'consult', duration: 30, status: 'booked', invites: [], shareRecord: true, consent: {}, joined: [], transcript: [], draft: null, createdAt: new Date().toISOString(), createdBy: S.user.id }, o);
  calls().push(c); return c;
}
function callGo(id, c) { const u = user(id); return !u ? null : u.role === 'physician' ? { v: 'd_consults' } : u.role === 'provider' ? { v: 't_overview' } : { v: 'p_appts' }; }
function callLabel(c, clin) {
  const s = callState(c), needs = s === 'done' && !consultOf(c) && clin;
  const k = needs ? 'Needs a note' : { booked: 'Booked', live: 'In progress', done: 'Completed', missed: 'Missed', cancelled: 'Cancelled', requested: 'Requested' }[s];
  return badge(t(k), needs ? 'b-amber' : CALL_TONE[s]);
}

/* ─── Doctors' hours for online consultations ─── */
function availOf(u) { return Object.assign({ on: false, days: [1, 2, 3, 4, 5], from: '17:00', to: '20:00', slot: 30, accepting: true }, (u && u.avail) || {}); }
function daysText(days) { return WEEKDAYS.filter(([n]) => days.includes(n)).map(([, l]) => l).join(', '); }
function bookableDoctors(pid) {
  const own = (referralOf(pid) || {}).physicianId;
  return DB.users.filter(u => u.role === 'physician' && u.prc === 'Verified' && availOf(u).on && (availOf(u).accepting || u.id === own))
    .sort((a, b) => (b.id === own) - (a.id === own) || a.name.localeCompare(b.name));
}
function openSlots(doc, days = SLOT_DAYS) {
  const av = availOf(doc), out = [], earliest = Date.now() + 30 * 60e3;
  const busy = calls().filter(c => c.hostId === doc.id && ['booked', 'live'].includes(callState(c)));
  const [fh, fm] = av.from.split(':').map(Number), [th, tm] = av.to.split(':').map(Number);
  for (let i = 0; i < days; i++) {
    const d = new Date(); d.setDate(d.getDate() + i); d.setHours(0, 0, 0, 0);
    if (!av.days.includes(d.getDay())) continue;
    for (let m = fh * 60 + fm; m + av.slot <= th * 60 + tm; m += av.slot) {
      const s = new Date(d); s.setMinutes(m);
      if (s.getTime() < earliest || busy.some(c => Math.abs(new Date(c.start) - s) < av.slot * 60e3)) continue;
      out.push(s.toISOString());
    }
  }
  return out;
}

/* ─── Demo data ─── */
function seedCalls(db) {
  const U = id => db.users.find(u => u.id === id), P = id => db.patients.find(p => p.id === id);
  Object.assign(U('u_doc1'), { avail: { on: true, days: [1, 2, 3, 4, 5, 6], from: '17:00', to: '20:00', slot: 30, accepting: true }, license: { prc: '0098231 (demo)', ptr: '5532107 (demo)' } });
  Object.assign(U('u_doc2'), { avail: { on: true, days: [2, 4, 6], from: '09:00', to: '12:00', slot: 30, accepting: true }, license: { prc: '0104476 (demo)', ptr: '5532891 (demo)' } });
  P('p1').consent.tele = dAt(-2, 19); P('p2').consent.tele = dAt(-8, 15);
  const at = ms => { const d = new Date(ms); d.setSeconds(0, 0); return d.toISOString(); };
  const base = { joined: [], transcript: [], draft: null, demo: true };
  db.calls = [
    Object.assign({}, base, { id: 'cl_demo1', kind: 'consult', patientId: 'p1', hostId: 'u_doc1', start: at(Date.now() + 4 * 60e3), duration: 30, status: 'booked', demoLive: true,
      reason: 'Knee swells in the evenings. Is it safe to walk to church again?', bookedBy: 'u_pat1', createdAt: dAt(-2, 19), createdBy: 'u_pat1',
      invites: [{ userId: 'u_pt1', role: 'therapist', status: 'invited' }, { userId: 'u_fam1', role: 'family', status: 'accepted' }], shareRecord: true, consent: { aiNotes: null } }),
    Object.assign({}, base, { id: 'cl_past1', kind: 'consult', patientId: 'p2', hostId: 'u_doc2', start: dAt(-6, 10), duration: 30, status: 'done', startedAt: dAt(-6, 10, 2), endedAt: dAt(-6, 10, 21), durationMin: 19,
      reason: 'Dizziness some mornings, and blood pressure before exercise', bookedBy: 'u_pat2', createdAt: dAt(-8, 15), createdBy: 'u_pat2',
      invites: [{ userId: 'u_pt1', role: 'therapist', status: 'accepted' }], shareRecord: true, consent: { aiNotes: 'yes' },
      joined: [{ userId: 'u_doc2', at: dAt(-6, 10, 2) }, { userId: 'u_pat2', at: dAt(-6, 10, 3) }, { userId: 'u_pt1', at: dAt(-6, 10, 5) }], transcriptDeletedAt: dAt(-6, 11), consultId: 'cs_past1' }),
    Object.assign({}, base, { id: 'cl_team1', kind: 'team', patientId: 'p2', hostId: 'u_doc2', start: dAt(1, 14), duration: 30, status: 'booked',
      reason: 'Exercise holds after high blood pressure readings; plan for the next 4 weeks', requestedBy: 'u_pt1', createdAt: dAt(-1, 17), createdBy: 'u_doc2',
      invites: [{ userId: 'u_pt1', role: 'therapist', status: 'accepted' }], shareRecord: true, consent: { aiNotes: 'no' } }),
    Object.assign({}, base, { id: 'cl_req1', kind: 'team', patientId: 'p1', hostId: 'u_doc1', start: dAt(2, 16), duration: 30, status: 'requested',
      reason: 'Progression of stair training and pain after walking to the market', proposed: 'Thursday or Friday afternoon', requestedBy: 'u_pt1', createdAt: dAt(0, 8, 40), createdBy: 'u_pt1',
      invites: [{ userId: 'u_pt1', role: 'therapist', status: 'accepted' }], shareRecord: true, consent: { aiNotes: 'no' } })
  ];
  db.consults = [{ id: 'cs_past1', callId: 'cl_past1', patientId: 'p2', doctorId: 'u_doc2', kind: 'consult', signedAt: dAt(-6, 11), aiUsed: true, shareWithPatient: true, attendees: ['u_doc2', 'u_pat2', 'u_pt1'],
    note: { S: 'Dizziness on 2 mornings this week, on standing up before breakfast, lasting a few minutes. No falls, chest pain, new weakness or trouble speaking. Missed losartan once.',
      O: 'Home BP mostly 130s to 150s over 80s before exercise. Therapist: Berg 38/56, gait 0.60 m/s with quad cane.',
      A: 'Recovering ischemic stroke. Hypertension, less controlled on days a dose is missed. Morning dizziness likely positional; no red flags.',
      P: 'Continue losartan 50 mg every morning; use a pill organizer. Rise slowly from bed. Keep the BP check before each exercise session. Video follow-up in 4 weeks.' },
    advice: '• Take your losartan every morning. A pill box helps you remember.\n• Sit on the edge of the bed for a minute before you stand up.\n• Keep checking your blood pressure before each exercise session.\n• Call 911 if you have chest pain, new weakness, numbness or trouble speaking.',
    follow: 'consult', weeks: 4, patientSummary: '', rxNo: 'RX-DEMO-0001',
    rx: [{ generic: 'Losartan potassium', brand: '', strength: '50 mg', form: 'Tablet', dose: '1 tablet', freq: 'once a day in the morning', duration: '30 days', qty: '30', notes: 'For blood pressure. Do not skip doses.' }] }];
  db.documents = (db.documents || []).concat([{ id: 'doc_mc1', patientId: 'p2', name: 'Medical certificate (signed).pdf', size: '142 KB', by: 'u_doc2', at: dAt(-6, 11, 5), vis: 'shared', callId: 'cl_past1', kind: 'Medical certificate', demo: true }]);
  const ev = (pid, at_, text, icon, tone) => db.events.push({ id: uid('e'), patientId: pid, type: 'consult', at: at_, text, vis: ['patient', 'physician', 'provider'], icon, tone });
  ev('p2', dAt(-6, 10, 21), 'Online consultation with Dr. Celine Go completed', 'video', 'blue');
  ev('p2', dAt(-6, 11), 'Doctor’s advice added by Dr. Celine Go', 'file-text', 'green');
  ev('p2', dAt(-6, 11), 'Prescription issued by Dr. Celine Go', 'pill', 'blue');
  ev('p1', dAt(-2, 19), 'Online consultation booked with Dr. Paolo Ybañez', 'video', 'blue');
  return db;
}
{ const sv0 = seedVitals; seedVitals = db => seedCalls(sv0(db)); }

/* History lines written by the system, translated for patients and family */
EVENT_PATTERNS.push([/^Online consultation booked with (.+)$/, 'Online consultation booked with {x}'], [/^Online consultation with (.+) completed$/, 'Online consultation with {x} completed'],
  [/^Doctor’s advice added by (.+)$/, 'Doctor’s advice added by {x}'], [/^Prescription issued by (.+)$/, 'Prescription issued by {x}'], [/^Your care team met about your (care)$/, 'Your care team met about your care']);

/* ─── One row per call, shared by every list ─── */
function callRow(c, opts = {}) {
  const u = S.user, clin = u.role !== 'patient', p = patient(c.patientId), st = callState(c), host = u.id === c.hostId;
  const open = joinOpen(c) && (clin || can('visits')), prim = opts.primary !== false;
  const when = st === 'requested' ? 'Requested ' + ago(c.createdAt) + (c.proposed ? ' · suggested: ' + c.proposed : '') : callWhen(c);
  const who = clin ? `${c.kind === 'team' ? 'Team meeting' : 'Consultation'} · ${p.name}${host ? '' : ' · ' + nameOf(c.hostId)}` : t('With {name}', { name: nameOf(c.hostId) });
  const act = open ? `<button class="btn sm${prim ? ' primary' : ''}" data-a="callJoin" data-id="${c.id}">${ic('video')}${host && st === 'booked' ? t('Start') : t('Join')}</button>`
    : host && st === 'done' && !consultOf(c) ? `<button class="btn sm" data-a="modal" data-m="cNote" data-id="${c.id}">${ic('notebook-pen')}Write note</button>` : '';
  return `<div class="li call-row"><span class="icon-tile ${open ? 'green' : st === 'requested' ? 'amber' : 'blue'}">${ic(c.kind === 'team' ? 'users' : 'video')}</span>
    <button class="linkish" data-a="modal" data-m="call" data-id="${c.id}"><span class="t" style="display:block">${esc(when)}</span><span class="s" style="display:block">${esc(who)}${c.reason ? ' · ' + esc(c.reason) : ''}</span></button>
    <span class="call-meta">${callLabel(c, clin)}${act}</span></div>`;
}

/* ─── Call details: everyone who can see the call ─── */
MODALS.call = m => {
  const c = callById(m.id), u = S.user, clin = u.role !== 'patient';
  if (!c || !mayView(u, c)) return { title: t('Online consultation'), body: unauthorized() };
  const p = patient(c.patientId), st = callState(c), host = user(c.hostId), isHost = u.id === c.hostId, patSide = !clin && c.kind === 'consult', cs = consultOf(c);
  const guests = callGuests(c).filter(g => g.role !== 'patient');
  const rows = [[t('When'), `${esc(fmtDate(c.start, { weekday: 'long', month: 'long', day: 'numeric' }))}, ${fmtTime(c.start)} (${c.duration} min)`]];
  if (st === 'requested') rows[0] = ['Requested', esc(ago(c.createdAt) + ' by ' + nameOf(c.requestedBy)) + (c.proposed ? '<br><span class="small muted">Suggested: ' + esc(c.proposed) + '</span>' : '')];
  rows.push([c.kind === 'team' ? 'Host' : t('Doctor'), esc(host.name + ' · ' + t(host.title))]);
  if (clin) rows.push(['Patient', esc(p.name + ', ' + age(p.dob) + ' · ' + p.address.brgy)]);
  rows.push([c.kind === 'team' ? 'Agenda' : t('Reason'), esc(c.reason || '–')]);
  if (guests.length) rows.push([t('Also invited'), guests.map(g => esc(nameOf(g.userId)) + (g.status === 'invited' ? ` <span class="muted small">(${t('invited')})</span>` : '')).join(', ')]);
  if (c.kind === 'consult') rows.push([t('Your record'), esc(c.shareRecord ? t('Shared with the doctor for this consultation') : t('Not shared. The doctor sees only this booking.'))], [t('AI notes'), esc(c.consent.aiNotes === 'yes' ? t('Allowed') : t('Not allowed'))]);
  if (c.file) rows.push([t('Attachment'), esc(c.file.name + ' · ' + c.file.size)]);
  let body = `<div class="stack"><dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  if (patSide && st === 'booked' && can('visits')) body += switchRow({ id: 'cl-ai', label: t('Allow AI notes during the call'), hint: esc(t('An AI listens and drafts notes for the doctor to check. You can change this until the call.')), checked: c.consent.aiNotes === 'yes', change: 'callAiConsent', data: `data-id="${c.id}"` });
  if (st === 'booked' && !joinOpen(c)) body += `<p class="small muted">${t('You can join from 10 minutes before the start time.')}</p>`;
  if (cs && (clin || c.kind === 'consult')) body += `<div><button class="btn" data-a="modal" data-m="consult" data-id="${cs.id}">${ic('file-text')}${clin ? 'Open the note' : t('See the doctor’s advice')}</button></div>`;
  body += `<p class="small muted">${t('Free during the AYO pilot. Demo: the other people in the call are simulated.')}</p></div>`;
  let foot = `<button class="btn" data-a="close">${t('Close')}</button>`;
  if (st === 'booked' && (isHost || (patSide && can('visits')))) foot = `<button class="btn danger" data-a="modal" data-m="confirm" data-ttl="${esc(t('Cancel this call?'))}" data-msg="${esc(t('Everyone invited will be told.'))}" data-ok="${esc(t('Cancel call'))}" data-act="callCancel" data-id="${c.id}">${t('Cancel call')}</button>` + foot;
  if (isHost && st === 'booked') foot = `<button class="btn" data-a="modal" data-m="callInvite" data-id="${c.id}">${ic('user-plus')}Invite</button>` + foot;
  if (isHost && st === 'requested') foot = `<button class="btn danger" data-a="callDecline" data-id="${c.id}">Decline</button><button class="btn" data-a="close">Close</button><button class="btn primary" data-a="modal" data-m="newCall" data-req="${c.id}">${ic('calendar-plus')}Schedule</button>`;
  if (isHost && st === 'done' && !cs) foot += `<button class="btn primary" data-a="modal" data-m="cNote" data-id="${c.id}">${ic('notebook-pen')}Write note</button>`;
  if (joinOpen(c) && (clin || can('visits'))) foot += `<button class="btn primary" data-a="callJoin" data-id="${c.id}">${ic('video')}${isHost && st === 'booked' ? t('Start call') : t('Join call')}</button>`;
  return { title: c.kind === 'team' ? 'Care-team meeting' : t('Online consultation'), sub: callLabel(c, clin), body, foot };
};
I.callAiConsent = el => {
  const c = callById(el.dataset.id); if (!c || !mayView(S.user, c) || S.user.role !== 'patient' || !can('visits')) return;
  Object.assign(c.consent, { aiNotes: el.checked ? 'yes' : 'no', aiBy: S.user.id, aiAt: new Date().toISOString() });
  audit(el.checked ? 'Allowed AI notes for a video call' : 'Turned off AI notes for a video call', c.patientId);
  if (!el.checked && c.aiOn) c.aiOn = false;
  saveDB(); toast(el.checked ? t('AI notes allowed for this call') : t('AI notes turned off for this call'));
};
A.callCancel = d => {
  const c = callById(d.id); if (!c || !mayView(S.user, c) || callState(c) !== 'booked') return;
  if (S.user.role === 'patient' && !can('visits')) return;
  if (S.user.role !== 'patient' && S.user.id !== c.hostId) return;
  Object.assign(c, { status: 'cancelled', cancelledBy: S.user.id, cancelledAt: new Date().toISOString() });
  const what = c.kind === 'team' ? 'Care-team meeting' : 'Online consultation';
  [c.hostId, ...callGuests(c).map(g => g.userId)].filter(id => id !== S.user.id && roleIn(c, id) !== 'family').forEach(id => notify(id, `${what} on ${callWhen(c)} was cancelled by ${S.user.name}`, callGo(id, c)));
  audit(`Cancelled ${what.toLowerCase()}`, c.patientId); saveDB(); closeModal(); toast(t('Call cancelled'));
};
A.callDecline = d => {
  const c = callById(d.id); if (!c || c.hostId !== S.user.id || callState(c) !== 'requested') return;
  c.status = 'cancelled'; c.cancelledBy = S.user.id; c.cancelledAt = new Date().toISOString();
  notify(c.requestedBy, `${S.user.name} declined the care-team meeting request about ${patient(c.patientId).name}. You can reply in Clinical messages.`, { v: 't_messages', id: c.patientId, tab: 'clinical' });
  audit('Declined care-team meeting request', c.patientId); saveDB(); closeModal(); toast('Request declined');
};
A.callJoin = d => openCall(d.id);

/* ─── Patients and family: book an online consultation ─── */
A.bookStart = () => { S.book = { step: 'doctor' }; openModal('book'); };
A.bookDoc = d => { S.book = { step: 'time', doc: d.id }; openModal('book'); };
A.bookDay = d => { S.book.day = d.k; openModal('book'); };
A.bookSlot = d => { S.book.slot = d.s; S.book.step = 'details'; openModal('book'); };
A.bookBack = d => { S.book.step = d.s; openModal('book'); };
MODALS.book = () => {
  const p = me(), b = S.book || (S.book = { step: 'doctor' });
  if (!can('visits')) return { title: t('Book an online consultation'), body: lockedNote('confirm or change visits') };
  if (b.step === 'doctor') {
    const docs = bookableDoctors(p.id), own = (referralOf(p.id) || {}).physicianId;
    return { title: t('Book an online consultation'), sub: esc(t('A video call with a doctor in the AYO network.')),
      body: `<div class="stack"><div class="callout green">${ic('gift')}<span class="txt">${t('Online consultations are free during the AYO pilot.')}</span></div>
        <div class="list card">${docs.length ? docs.map(d => { const s = openSlots(d)[0];
          return `<button class="li" data-a="bookDoc" data-id="${d.id}">${avatar(d.name)}<span class="grow"><span class="t" style="display:block">${esc(d.name)}${d.id === own ? ' ' + badge(t('Your doctor'), 'b-green') : ''}</span><span class="s" style="display:block">${esc(t(d.title))} · ${esc(s ? t('Next free time: {when}', { when: fmtStamp(s) }) : t('No free times in the next 2 weeks'))}</span></span>${ic('chevron-right')}</button>`; }).join('')
          : empty('stethoscope', t('No doctors are taking online consultations right now'))}</div></div>`,
      foot: `<button class="btn" data-a="close">${t('Cancel')}</button>` };
  }
  const doc = user(b.doc);
  if (b.step === 'time') {
    const slots = openSlots(doc), days = [...new Set(slots.map(s => dayKey(s)))], day = days.includes(b.day) ? b.day : days[0];
    return { title: t('Choose a time'), sub: esc(doc.name + ' · ' + t(doc.title)),
      body: days.length ? `<div class="stack"><div class="chip-row" role="group" aria-label="${esc(t('Day'))}">${days.map(k => `<button class="chip" data-a="bookDay" data-k="${k}" aria-pressed="${k === day}">${esc(fmtDay(slots.find(x => dayKey(x) === k)))}</button>`).join('')}</div>
        <div class="slot-grid" role="group" aria-label="${esc(t('Time'))}">${slots.filter(s => dayKey(s) === day).map(s => `<button class="btn" data-a="bookSlot" data-s="${s}">${fmtTime(s)}</button>`).join('')}</div>
        <p class="small muted">${esc(t('Times are in Philippine time. Each consultation is {n} minutes.', { n: availOf(doc).slot }))}</p></div>` : empty('calendar-x', t('No free times in the next 2 weeks')),
      foot: `<button class="btn" data-a="bookBack" data-s="doctor">${t('Back')}</button>` };
  }
  const r = referralOf(p.id), th = r && r.providerId ? user(r.providerId) : null;
  const fam = isFamily() ? [] : careMembers(p.id).filter(c => c.perms.visits);
  const needConsent = !(p.consent && p.consent.tele);
  return { title: t('Confirm your consultation'), sub: esc(doc.name + ' · ' + fmtStamp(b.slot)),
    body: `<form id="bookf" class="stack" data-submit="book" novalidate>
      ${field({ name: 'reason', label: t('What would you like to talk about?'), type: 'textarea', rows: 3, required: true, placeholder: t('For example: my knee swells in the evening'), err: t('Tell the doctor briefly why you are booking.') })}
      <div class="field"><label for="bk-file">${t('Photo or document for the doctor')} <span class="muted">(${t('optional')})</span></label><input id="bk-file" class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" style="padding-top:8px"></div>
      ${th ? `<label class="check"><input type="checkbox" name="therapist" checked> ${esc(t('Invite my therapist {name} to join', { name: firstName(th.name) }))}</label>` : ''}
      ${fam.map(c => `<label class="check"><input type="checkbox" name="family" value="${c.userId}"> ${esc(t('Invite {name} to join', { name: c.name }))}</label>`).join('')}
      ${switchRow({ id: 'bk-share', label: t('Share my AYO record with the doctor'), hint: esc(t('Visit notes, progress, vital signs and medicines, for this consultation only.')), checked: true, change: 'noop' })}
      ${switchRow({ id: 'bk-ai', label: t('Allow AI notes during the call'), hint: esc(t('An AI listens and drafts notes for the doctor to check. You can change this until the call.')), checked: false, change: 'noop' })}
      ${needConsent ? `<div class="callout blue">${ic('info')}<span class="txt">${t('Online consultations happen by video. The doctor can’t examine you fully and may ask you to see a doctor in person or go to a hospital. AYO protects your information under the Data Privacy Act of 2012.')}</span></div>
        <label class="check field check-wrap"><input type="checkbox" name="tele" required> <span>${t('I understand and agree to consult by video.')}</span></label>` : ''}
      <p class="small muted">${t('Demo: the doctor and the others in the call are simulated.')}</p></form>`,
    foot: `<button class="btn" data-a="bookBack" data-s="time">${t('Back')}</button><button class="btn primary" type="submit" form="bookf">${ic('calendar-check')}${t('Book consultation')}</button>` };
};
F.book = f => {
  if (!can('visits')) return; const p = me(), b = S.book || {}; const fd = validate(f); if (!fd) return;
  const doc = user(b.doc);
  if (!doc || !openSlots(doc).includes(b.slot)) { toast(t('That time was just taken. Choose another.'), 'err'); S.book.step = 'time'; openModal('book'); return; }
  const file = fd.get('file');
  if (file && file.size > 10 * 1048576) return toast(t('That file is larger than 10 MB.'), 'err');
  const att = file && file.size ? { name: file.name, size: fmtSize(file.size) } : null;
  const r = referralOf(p.id), invites = [];
  if (fd.get('therapist') && r && r.providerId) invites.push({ userId: r.providerId, role: 'therapist', status: 'invited' });
  fd.getAll('family').forEach(id => invites.push({ userId: id, role: 'family', status: 'accepted' }));
  const c = newCall({ kind: 'consult', patientId: p.id, hostId: doc.id, start: b.slot, duration: availOf(doc).slot, reason: fd.get('reason').trim(), file: att, invites, bookedBy: S.user.id,
    shareRecord: $('#bk-share', f).checked, consent: { aiNotes: $('#bk-ai', f).checked ? 'yes' : 'no', aiBy: S.user.id, aiAt: new Date().toISOString() } });
  if (fd.get('tele')) { p.consent = p.consent || {}; p.consent.tele = new Date().toISOString(); }
  if (att) DB.documents.push({ id: uid('doc'), patientId: p.id, name: att.name, size: att.size, by: S.user.id, at: new Date().toISOString(), vis: 'shared', callId: c.id, kind: 'From the patient' });
  notify(doc.id, `New online consultation: ${p.name}, ${callWhen(c)}. Reason: ${c.reason}`, { v: 'd_consults' });
  invites.filter(i => i.role === 'therapist').forEach(i => notify(i.userId, `${p.name} invited you to their online consultation with ${doc.name}, ${callWhen(c)}`, { v: 't_overview' }));
  logEvent(p.id, 'consult', `Online consultation booked with ${doc.name}`, ['patient', 'physician', 'provider'], 'video', 'blue');
  audit('Booked online consultation', p.id); saveDB(); S.book = null;
  openModal('call', { id: c.id }); toast(t('Booked. We’ll remind you before the call.'));
};

/* ─── Doctors: the Consultations page ─── */
function docCallCount() {
  const today = new Date().toISOString();
  return calls().filter(c => c.hostId === S.user.id && ((sameDay(c.start, today) && ['booked', 'live'].includes(callState(c))) || callState(c) === 'requested' || (callState(c) === 'done' && !consultOf(c)))).length;
}
NAVS.physician.splice(1, 0, ['d_consults', 'Consultations', 'video', docCallCount]);
VIEWS.d_consults = { role: 'physician', render(p) {
  const all = myCalls(S.user), mine = all.filter(c => c.hostId === S.user.id), tab = p.tab || 'today', today = new Date().toISOString(), av = availOf(S.user);
  const g = { today: all.filter(c => sameDay(c.start, today) && !['cancelled', 'requested'].includes(callState(c))) };
  g.upcoming = all.filter(c => callState(c) === 'booked' && !g.today.includes(c));
  g.requests = mine.filter(c => callState(c) === 'requested');
  g.note = mine.filter(c => callState(c) === 'done' && !consultOf(c));
  g.past = all.filter(c => !g.today.includes(c) && !g.upcoming.includes(c) && !g.requests.includes(c)).reverse();
  const tabs = [['today', 'Today'], ['upcoming', 'Upcoming'], ['requests', 'Requests'], ['note', 'Needs a note'], ['past', 'Past']];
  const list = g[tab] || [];
  return `<div class="page-head"><div><h1 class="h1">Consultations</h1><p class="sub">Online consultations with patients, and care-team meetings. Free during the pilot.</p></div>
    <div class="row wrap"><button class="btn" data-a="modal" data-m="avail">${ic('calendar-clock')}Hours</button><button class="btn primary" data-a="modal" data-m="newCall" data-kind="team">${ic('users')}New team meeting</button></div></div>
  ${av.on ? `<div class="callout green">${ic('video')}<span class="txt">Patients can book you ${esc(daysText(av.days))}, ${av.from} to ${av.to}, ${av.slot}-minute calls${av.accepting ? '' : ', your own patients only'}.</span></div>`
    : `<div class="callout amber">${ic('video-off')}<span class="txt">You aren’t taking online consultations. Turn them on in Hours.</span></div>`}
  <div class="tabs" role="tablist" aria-label="Consultations">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-a="go" data-v="d_consults" data-tab="${k}">${l} <span class="n">${g[k].length}</span></button>`).join('')}</div>
  <section class="card list">${list.length ? list.map(callRow).join('') : empty('video', { today: 'No calls today', upcoming: 'Nothing booked yet', requests: 'No requests', note: 'All notes are signed', past: 'No past calls' }[tab], tab === 'today' ? 'Booked consultations and team meetings appear here.' : '')}</section>
  <p class="small muted">${ic('flask-conical')} Prototype: your camera and microphone are real; patients and colleagues in the call are simulated.</p>`;
} };
MODALS.avail = () => {
  const av = availOf(S.user);
  return { title: 'Online consultation hours', sub: 'Patients and their families can book these times. Free during the pilot.',
    body: `<form id="avf" class="stack" data-submit="avail" novalidate>
      ${switchRow({ id: 'av-on', label: 'Take online consultations', hint: 'Turn off to stop new bookings. Booked calls stay.', checked: av.on, change: 'noop' })}
      <fieldset class="vgroup" style="border:0;padding:0;margin:0"><legend class="label">Days</legend><div class="chips">${WEEKDAYS.map(([n, l]) => `<label class="chip"><input type="checkbox" name="days" value="${n}" ${av.days.includes(n) ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>
      <div class="grid2">${field({ name: 'from', label: 'From', type: 'time', value: av.from, required: true })}${field({ name: 'to', label: 'To', type: 'time', value: av.to, required: true })}</div>
      ${field({ name: 'slot', label: 'Length of each call', options: [{ v: 15, l: '15 minutes' }, { v: 30, l: '30 minutes' }], value: av.slot, required: true })}
      ${switchRow({ id: 'av-new', label: 'Accept new patients', hint: 'Off: only patients you referred can book you.', checked: av.accepting, change: 'noop' })}</form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="avf">Save</button>` };
};
F.avail = f => {
  const fd = validate(f); if (!fd) return; const days = fd.getAll('days').map(Number), on = $('#av-on', f).checked;
  if (fd.get('from') >= fd.get('to')) return toast('The end time must be after the start time.', 'err');
  if (on && !days.length) return toast('Choose at least one day.', 'err');
  const u = DB.users.find(x => x.id === S.user.id);
  u.avail = { on, days, from: fd.get('from'), to: fd.get('to'), slot: Number(fd.get('slot')), accepting: $('#av-new', f).checked };
  audit('Changed online consultation hours'); saveDB(); closeModal(); toast('Hours saved');
};

/* Doctors schedule a follow-up with a patient, or a clinician-only care-team meeting */
MODALS.newCall = m => {
  const req = m.req ? callById(m.req) : null, kind = req ? 'team' : (m.kind || 'consult'), pts = myPatients(S.user);
  const s = new Date(Date.now() + 15 * 60e3); s.setMinutes(Math.ceil(s.getMinutes() / 15) * 15, 0, 0);
  const docs = DB.users.filter(x => x.role === 'physician' && x.id !== S.user.id);
  return { title: req ? 'Schedule the requested meeting' : kind === 'team' ? 'New care-team meeting' : 'Schedule an online consultation',
    sub: req ? esc('Asked by ' + nameOf(req.requestedBy) + (req.proposed ? ' · suggested: ' + req.proposed : '')) : '',
    body: `<form id="ncf" class="stack" data-submit="newCall" data-req="${req ? req.id : ''}" novalidate>
      ${field({ name: 'pid', label: 'Patient', options: pts.map(x => ({ v: x.id, l: x.name })), value: req ? req.patientId : (m.pid || ''), required: true })}
      ${req ? '<input type="hidden" name="kind" value="team">' : field({ name: 'kind', label: 'Type', options: [{ v: 'consult', l: 'Online consultation with the patient' }, { v: 'team', l: 'Care-team meeting (clinicians only)' }], value: kind, required: true })}
      <div class="grid3">${field({ name: 'date', label: 'Date', type: 'date', value: ymdLocal(s), required: true, attrs: `min="${ymdLocal(new Date())}"` })}${field({ name: 'time', label: 'Time', type: 'time', value: pad2(s.getHours()) + ':' + pad2(s.getMinutes()), required: true })}${field({ name: 'dur', label: 'Length', options: [{ v: 15, l: '15 min' }, { v: 30, l: '30 min' }, { v: 45, l: '45 min' }, { v: 60, l: '60 min' }], value: 30, required: true })}</div>
      ${field({ name: 'reason', label: 'Reason or agenda', type: 'textarea', rows: 2, value: req ? req.reason : '', required: true })}
      <label class="check"><input type="checkbox" name="therapist" checked> Invite the patient’s therapist</label>
      <label class="check"><input type="checkbox" name="family"> Invite family members who help with visits (online consultations only)</label>
      ${field({ name: 'second', label: 'Second-opinion doctor (care-team meetings only)', options: docs.map(x => ({ v: x.id, l: x.name + ', ' + x.title })) })}
      <p class="small muted">The patient is told about online consultations. A care-team meeting shows in their history only as “Your care team met about your care”.</p></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="ncf">${ic('calendar-plus')}Schedule</button>` };
};
F.newCall = f => {
  const fd = validate(f); if (!fd) return; const pid = fd.get('pid'), p = patient(pid);
  if (accessLevel(S.user, pid) !== 'full') return toast('You can schedule calls only for your own patients.', 'err');
  const kind = fd.get('kind') || 'team', start = new Date(fd.get('date') + 'T' + fd.get('time')), dur = Number(fd.get('dur') || 30), reqId = f.dataset.req;
  if (isNaN(start.getTime()) || start.getTime() < Date.now() - 60e3) return toast('Choose a time from now on.', 'err');
  const clash = calls().find(c => c.hostId === S.user.id && c.id !== reqId && ['booked', 'live'].includes(callState(c)) && Math.abs(new Date(c.start) - start) < Math.max(dur, c.duration) * 60e3);
  if (clash) return toast(`That overlaps with your call about ${patient(clash.patientId).name} at ${fmtTime(clash.start)}.`, 'err');
  const second = kind === 'team' ? fd.get('second') : '';
  if (second && !(p.consent && p.consent.share)) return toast(`${firstName(p.name)} hasn’t agreed to share their record with doctors, so a second opinion can’t be invited.`, 'err');
  const r = referralOf(pid), invites = [];
  if (fd.get('therapist') && r && r.providerId) invites.push({ userId: r.providerId, role: 'therapist', status: 'invited' });
  if (kind === 'consult' && fd.get('family')) careMembers(pid).filter(cm => cm.perms.visits).forEach(cm => invites.push({ userId: cm.userId, role: 'family', status: 'accepted' }));
  if (second) invites.push({ userId: second, role: 'doctor', status: 'invited' });
  const req = reqId ? callById(reqId) : null; let c;
  if (req) {
    invites.forEach(i => { if (!req.invites.some(x => x.userId === i.userId)) req.invites.push(i); });
    Object.assign(req, { status: 'booked', start: start.toISOString(), duration: dur, reason: fd.get('reason').trim() }); c = req;
    notify(req.requestedBy, `${S.user.name} scheduled the care-team meeting about ${p.name}: ${callWhen(req)}`, { v: 't_overview' });
  } else c = newCall({ kind, patientId: pid, hostId: S.user.id, start: start.toISOString(), duration: dur, reason: fd.get('reason').trim(), invites, consent: { aiNotes: 'no' } });
  c.invites.filter(i => i.role !== 'family' && i.userId !== (req && req.requestedBy)).forEach(i => notify(i.userId, `${S.user.name} invited you to ${kind === 'team' ? 'a care-team meeting' : 'an online consultation'} about ${p.name}: ${callWhen(c)}`, callGo(i.userId, c)));
  if (kind === 'consult') { const o = ownerOf(pid); if (o) notify(o.id, `Your doctor scheduled an online consultation: ${callWhen(c)}`, { v: 'p_appts' }); logEvent(pid, 'consult', `Online consultation booked with ${S.user.name}`, ['patient', 'physician', 'provider'], 'video', 'blue'); }
  audit(`Scheduled ${kind === 'team' ? 'care-team meeting' : 'online consultation'}`, pid); saveDB(); closeModal();
  go('d_consults', { tab: sameDay(c.start, new Date().toISOString()) ? 'today' : 'upcoming' }); toast(kind === 'team' ? 'Meeting scheduled' : 'Consultation scheduled');
};

/* Invite more people: therapist, family (consultations), a second-opinion doctor (team meetings) */
MODALS.callInvite = m => {
  const c = callById(m.id); if (!c || c.hostId !== S.user.id) return { title: 'Invite', body: unauthorized() };
  const p = patient(c.patientId), r = referralOf(p.id), have = new Set(callGuests(c).map(g => g.userId).concat(c.hostId)), opts = [];
  if (r && r.providerId && !have.has(r.providerId)) opts.push({ v: r.providerId + '|therapist', l: nameOf(r.providerId) + ' · therapist' });
  if (c.kind === 'consult') careMembers(p.id).filter(cm => cm.perms.visits && !have.has(cm.userId)).forEach(cm => opts.push({ v: cm.userId + '|family', l: cm.name + ' · ' + cm.relation }));
  if (c.kind === 'team') DB.users.filter(x => x.role === 'physician' && !have.has(x.id)).forEach(x => opts.push({ v: x.id + '|doctor', l: x.name + ' · ' + x.title + ' (second opinion)' }));
  return { title: 'Invite to the call', sub: esc(p.name + ' · ' + callWhen(c)),
    body: opts.length ? `<form id="cif" class="stack" data-submit="callInvite" data-id="${c.id}" novalidate>${field({ name: 'who', label: 'Who', options: opts, required: true })}${c.kind === 'team' ? `<p class="small muted">A second-opinion doctor sees ${esc(firstName(p.name))}’s record only if ${esc(firstName(p.name))} agreed to share it with doctors.</p>` : ''}</form>` : `<p class="muted">Everyone who can be invited is already on the list.</p>`,
    foot: `<button class="btn" data-a="close">Cancel</button>${opts.length ? `<button class="btn primary" type="submit" form="cif">${ic('user-plus')}Invite</button>` : ''}` };
};
F.callInvite = f => {
  const c = callById(f.dataset.id); if (!c || c.hostId !== S.user.id) return; const fd = validate(f); if (!fd) return;
  const [id, role] = fd.get('who').split('|'), p = patient(c.patientId);
  if (role === 'doctor' && !(p.consent && p.consent.share)) return toast(`${firstName(p.name)} hasn’t agreed to share their record with doctors.`, 'err');
  (c.invites ||= []).push({ userId: id, role, status: role === 'family' ? 'accepted' : 'invited' });
  if (role !== 'family') notify(id, `${S.user.name} invited you to ${c.kind === 'team' ? 'a care-team meeting' : 'an online consultation'} about ${p.name}: ${callWhen(c)}`, callGo(id, c));
  audit('Invited ' + nameOf(id) + ' to a video call', c.patientId); saveDB(); S.modal = null; renderModal();
  const live = CALL.id === c.id && CALL.stage === 'in';
  if (live) { if (role === 'family') ENGINE.arrive(id); else ENGINE.ring(id); } else render();
  toast(live ? (role === 'family' ? 'Invited ' + firstName(nameOf(id)) : 'Calling ' + firstName(nameOf(id)) + '…') : 'Invitation sent');
};

/* Therapists ask the referring doctor for a care-team meeting */
MODALS.reqCall = m => {
  const p = patient(m.pid), r = referralOf(m.pid);
  if (!p || accessLevel(S.user, m.pid) !== 'full' || !r || !r.physicianId) return { title: 'Team call', body: unauthorized('This patient has no referring doctor in AYO.') };
  return { title: 'Ask for a care-team meeting', sub: esc(p.name + ' · with ' + nameOf(r.physicianId)),
    body: `<form id="rqf" class="stack" data-submit="reqCall" data-pid="${p.id}" novalidate>
      ${field({ name: 'reason', label: 'What do you want to discuss?', type: 'textarea', rows: 3, required: true, placeholder: 'For example: stair training and pain after walking' })}
      ${field({ name: 'proposed', label: 'Times that suit you', placeholder: 'For example: Thursday or Friday afternoon' })}
      <p class="small muted">${esc(nameOf(r.physicianId))} gets the request and picks a time. Patients aren’t in care-team meetings; their history shows only that the team met.</p></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="rqf">${ic('send')}Send request</button>` };
};
F.reqCall = f => {
  const pid = f.dataset.pid, p = patient(pid), r = referralOf(pid); if (accessLevel(S.user, pid) !== 'full' || !r || !r.physicianId) return;
  const fd = validate(f); if (!fd) return; const reason = fd.get('reason').trim(), proposed = (fd.get('proposed') || '').trim();
  newCall({ kind: 'team', status: 'requested', patientId: pid, hostId: r.physicianId, start: new Date(Date.now() + 864e5).toISOString(), reason, proposed, requestedBy: S.user.id, invites: [{ userId: S.user.id, role: 'therapist', status: 'accepted' }], consent: { aiNotes: 'no' } });
  DB.messages.push({ id: uid('m'), patientId: pid, channel: 'clinical', from: S.user.id, text: `Asked for a care-team video meeting: ${reason}${proposed ? '. Times that suit me: ' + proposed : ''}`, at: new Date().toISOString() });
  notify(r.physicianId, `${S.user.name} asked for a care-team video meeting about ${p.name}`, { v: 'd_consults', tab: 'requests' });
  audit('Requested care-team meeting', pid); saveDB(); closeModal(); toast('Request sent to ' + nameOf(r.physicianId));
};

/* ─── Calls inside the existing screens ─── */
function consultsSection(pid) {
  const cs = DB.consults.filter(x => x.patientId === pid).sort((a, b) => b.signedAt.localeCompare(a.signedAt));
  const up = calls().filter(c => c.patientId === pid && ['booked', 'live', 'requested'].includes(callState(c)) && mayView(S.user, c));
  if (!cs.length && !up.length) return '';
  return `<section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Video consultations and meetings</h2></div><div class="list">${up.map(callRow).join('')}
    ${cs.map(x => `<button class="li" data-a="modal" data-m="consult" data-id="${x.id}"><span class="icon-tile ${x.kind === 'team' ? 'blue' : 'green'}">${ic(x.kind === 'team' ? 'users' : 'file-text')}</span><span class="grow"><span class="t" style="display:block">${x.kind === 'team' ? 'Team meeting note' : 'Consult note'} · ${esc(nameOf(x.doctorId))}</span><span class="s" style="display:block">${esc(fmtStamp(x.signedAt))}${x.rx && x.rx.length ? ' · prescription' : ''}</span></span>${ic('chevron-right')}</button>`).join('')}</div></section>`;
}
/* Doctor overview: today's calls, requests and notes to write */
{ const r = VIEWS.d_overview.render; VIEWS.d_overview.render = p => {
  const html = r(p), now = new Date().toISOString(), today = myCalls(S.user).filter(c => sameDay(c.start, now) && ['booked', 'live'].includes(callState(c)));
  const reqs = calls().filter(c => c.hostId === S.user.id && callState(c) === 'requested').length, notes = calls().filter(c => c.hostId === S.user.id && callState(c) === 'done' && !consultOf(c)).length;
  if (!today.length && !reqs && !notes) return html;
  const sub = [today[0] ? 'Next at ' + fmtTime(today[0].start) + ', ' + patient(today[0].patientId).name : '', reqs ? plural(reqs, 'meeting request') : '', notes ? plural(notes, 'note') + ' to sign' : ''].filter(Boolean).join(' · ');
  const card = `<button class="card li mini-strip" data-a="go" data-v="d_consults"><span class="icon-tile blue">${ic('video')}</span><span class="grow"><span class="t" style="display:block">${today.length ? plural(today.length, 'video call') + ' today' : 'Online consultations'}</span><span class="s" style="display:block">${esc(sub)}</span></span>${ic('chevron-right')}</button>`;
  const i = html.indexOf('<div class="stats six">'); return i < 0 ? html + card : html.slice(0, i) + card + html.slice(i);
}; }
/* Doctor's patient record: video call buttons and the consult history */
{ const r = VIEWS.d_patient.render; VIEWS.d_patient.render = p => {
  let html = r(p); if (accessLevel(S.user, p.id) !== 'full') return html;
  html = html.replace('<div class="row wrap"><button class="btn" data-a="go" data-v="d_messages"', `<div class="row wrap"><button class="btn" data-a="modal" data-m="newCall" data-kind="consult" data-pid="${p.id}">${ic('video')}Video call</button><button class="btn" data-a="modal" data-m="newCall" data-kind="team" data-pid="${p.id}">${ic('users')}Team meeting</button><button class="btn" data-a="go" data-v="d_messages"`);
  if (p.tab === 'vitals') return html;
  const sec = consultsSection(p.id), marker = '<section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Documents</h2>';
  return sec && html.includes(marker) ? html.replace(marker, sec + marker) : html;
}; }
/* Therapist: calls on the overview and the schedule, and "Team call" in the patient workspace */
function callsCardFor(u) {
  const list = myCalls(u).filter(c => ['booked', 'live', 'requested'].includes(callState(c))).slice(0, 6);
  if (!list.length) return '';
  return `<section class="section"><div class="section-head"><h2 class="h3">Video calls</h2><span class="small muted num">${list.length}</span></div><div class="card list">${list.map(c => callRow(c, { primary: false })).join('')}</div></section>`;
}
{ const r = VIEWS.t_overview.render; VIEWS.t_overview.render = p => { const html = r(p), card = callsCardFor(S.user), i = html.indexOf('<div class="grid2"'); return !card ? html : i < 0 ? html + card : html.slice(0, i) + card + html.slice(i); }; }
{ const r = VIEWS.t_schedule.render; VIEWS.t_schedule.render = p => {
  const html = r(p), d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + (p.f ? Number(p.f) : 0));
  const list = myCalls(S.user).filter(c => sameDay(c.start, d.toISOString()) && ['booked', 'live', 'done'].includes(callState(c)));
  return list.length ? html.replace('<div class="day-col">', `<div class="day-col"><section class="card list" style="margin-bottom:12px">${list.map(callRow).join('')}</section>`) : html;
}; }
{ const r = VIEWS.t_patient.render; VIEWS.t_patient.render = p => {
  let html = r(p); if (accessLevel(S.user, p.id) !== 'full') return html;
  html = html.replace('<div class="row wrap"><button class="btn" data-a="modal" data-m="newAppt"', `<div class="row wrap"><button class="btn" data-a="modal" data-m="reqCall" data-pid="${p.id}">${ic('users')}Team call</button><button class="btn" data-a="modal" data-m="newAppt"`);
  if ((p.tab || 'overview') !== 'overview') return html;
  const sec = consultsSection(p.id), marker = '<section class="card pad stack"><h2 class="h3">Recent history</h2>';
  return !sec ? html : html.includes(marker) ? html.replace(marker, sec + marker) : html + sec;
}; }
/* Patient and family: online consultations on Appointments, the home card, records and profile */
{ const r = VIEWS.p_appts.render; VIEWS.p_appts.render = p => {
  const html = r(p), list = patientCalls(S.user.patientId);
  const up = list.filter(c => ['booked', 'live'].includes(callState(c))), past = list.filter(c => !up.includes(c)).reverse().slice(0, 4);
  const hasJoin = up.some(c => joinOpen(c) && can('visits'));
  const sec = `<section class="section"><div class="section-head"><h2 class="h3">${t('Online consultations')}</h2>${can('visits') ? `<button class="btn sm${hasJoin ? '' : ' primary'}" data-a="bookStart">${ic('video')}${t('Book')}</button>` : ''}</div>
    <div class="card list">${up.length ? up.map(callRow).join('') : `<div class="li static"><span class="grow small muted" style="white-space:normal">${t('Talk to a doctor by video without leaving home. Free during the pilot.')}</span></div>`}${past.map(callRow).join('')}</div></section>`;
  const i = html.indexOf('<div class="seg-ctl"'); return i < 0 ? html + sec : html.slice(0, i) + sec + html.slice(i);
}; }
{ const n0 = nextAction; nextAction = function (p, r) {
  const c = patientCalls(p.id).find(joinOpen);
  if (c && can('visits')) return { icon: 'video', title: t('Online consultation with {name}', { name: nameOf(c.hostId) }),
    body: callState(c) === 'live' ? t('The doctor has started the call.') : t('Starts at {time}. You can join now and wait for the doctor.', { time: fmtTime(c.start) }),
    btn: `<button class="btn primary" data-a="callJoin" data-id="${c.id}">${ic('video')}${t('Join call')}</button><button class="btn ghost" data-a="modal" data-m="call" data-id="${c.id}">${t('Details')}</button>` };
  return n0(p, r);
}; }
function patientConsults(pid) { return DB.consults.filter(x => x.patientId === pid && (x.kind === 'consult' || x.shareWithPatient)).sort((a, b) => b.signedAt.localeCompare(a.signedAt)); }
{ const r0 = VIEWS.p_records.render; VIEWS.p_records.render = p => {
  const mine = p.tab === 'consults', list = patientConsults(S.user.patientId);
  let html = r0(mine ? Object.assign({}, p, { tab: 'timeline' }) : p);
  const open = '<div class="tabs" role="tablist">', i = html.indexOf(open); if (i < 0) return html;
  const btn = `<button role="tab" aria-selected="${mine}" data-a="go" data-v="p_records" data-tab="consults">${t('Consultations')} <span class="n">${list.length}</span></button>`;
  html = html.slice(0, i + open.length) + btn + html.slice(i + open.length);
  if (!mine) return html;
  const j = html.indexOf('</div>', i) + 6;
  const head = html.slice(0, j).replace('aria-selected="true" data-a="go" data-v="p_records" data-tab="timeline"', 'aria-selected="false" data-a="go" data-v="p_records" data-tab="timeline"');
  const body = !can('progress') ? `<div class="card pad">${lockedNote('progress and reports')}</div>` : `<div class="card list">${list.length ? list.map(x => `<button class="li" data-a="modal" data-m="consult" data-id="${x.id}"><span class="icon-tile ${x.kind === 'team' ? 'blue' : 'green'}">${ic(x.kind === 'team' ? 'users' : 'video')}</span><span class="grow"><span class="t" style="display:block">${esc(x.kind === 'team' ? t('Your care team met about your care') : t('Online consultation with {name}', { name: nameOf(x.doctorId) }))}</span><span class="s" style="display:block">${esc(fmtDate(x.signedAt))}${x.rx && x.rx.length ? ' · ' + esc(t('Prescription')) : ''}</span></span>${ic('chevron-right')}</button>`).join('')
    : empty('video', t('No consultations yet'), t('Advice and prescriptions from online consultations appear here.'))}</div>`;
  return head + body;
}; }
{ const r = VIEWS.p_profile.render; VIEWS.p_profile.render = p => {
  const html = r(p); if (isFamily()) return html; const pt = me(), c = pt.consent || {};
  const rows = switchRow({ id: 'pf-aiteam', label: t('Allow AI notes in care-team meetings'), hint: esc(t('Your doctor and therapist may use an AI to draft notes when they meet about your care. They check every note.')), checked: !!c.aiTeam, change: 'consentAiTeam' })
    + (c.tele ? `<div class="lockline">${ic('video')}${esc(t('Online consultation consent given {date}.', { date: fmtDate(c.tele) }))}</div>` : '');
  const marker = `<div class="row wrap"><button class="btn sm" data-a="modal" data-m="access" data-id="${pt.id}">`;
  return html.includes(marker) ? html.replace(marker, rows + marker) : html;
}; }
I.consentAiTeam = el => {
  if (isFamily()) return; const p = me(); p.consent = p.consent || {}; p.consent.aiTeam = el.checked;
  audit('Changed AI notes consent for care-team meetings', p.id);
  logEvent(p.id, 'consent', el.checked ? 'Patient allowed AI notes in care-team meetings' : 'Patient turned off AI notes in care-team meetings', ['patient', 'physician', 'provider'], 'shield-check', 'blue');
  saveDB(); toast(el.checked ? t('AI notes allowed in care-team meetings') : t('AI notes turned off in care-team meetings'));
};
/* AYO network team: counts only, never what was discussed */
{ const r = VIEWS.a_overview.render; VIEWS.a_overview.render = p => {
  const html = r(p), wk = Date.now() - 7 * 864e5, recent = calls().filter(c => c.status !== 'requested' && new Date(c.start).getTime() >= wk && new Date(c.start).getTime() <= Date.now() + 7 * 864e5);
  const n = s => recent.filter(c => callState(c) === s).length;
  const stats = [['Booked, coming up', calls().filter(c => callState(c) === 'booked').length], ['Completed', n('done')], ['Missed', n('missed')], ['Team meetings held', recent.filter(c => c.kind === 'team' && callState(c) === 'done').length]];
  return html + `<section class="card pad stack" style="margin-top:16px"><div class="section-head"><h2 class="h3">Online consultations</h2><span class="small muted">This week · counts only</span></div>
    <div class="stats four">${stats.map(([k, v]) => `<div class="stat" style="cursor:default"><span class="k">${k}</span><div class="v">${v}</div></div>`).join('')}</div>
    <p class="small muted">Free during the pilot. The network team sees counts, never what was discussed.</p></section>`;
}; }
/* Reminders: the day before and 15 minutes before (in-app notifications in this prototype) */
{ const r0 = runReminders; runReminders = function () {
  r0(); const u = S.user; if (!u) return; DB.reminded ||= []; let n = 0;
  const once = (k, fn) => { if (DB.reminded.includes(k)) return; DB.reminded.push(k); fn(); n++; };
  myCalls(u).filter(c => callState(c) === 'booked' && (u.role !== 'patient' || can('visits'))).forEach(c => {
    const ms = new Date(c.start) - Date.now(), who = u.role === 'patient' ? nameOf(c.hostId) : patient(c.patientId).name;
    if (ms > 15 * 60e3 && ms < 26 * 3600e3) once('cd|' + u.id + '|' + c.id + '|' + c.start, () => notify(u.id, `Reminder: video call with ${who} ${fmtDay(c.start).toLowerCase()} at ${fmtTime(c.start)}`, callGo(u.id, c)));
    if (ms > -5 * 60e3 && ms <= 15 * 60e3) once('cs|' + u.id + '|' + c.id + '|' + c.start, () => notify(u.id, `Your video call with ${who} starts at ${fmtTime(c.start)}. Join from ${u.role === 'patient' ? 'Appointments' : 'Consultations'}.`, callGo(u.id, c)));
  });
  if (n) saveDB();
}; }
{ const l0 = A.logout; A.logout = (...a) => { closeCall(true); return l0(...a); }; }
{ const r0 = A.resetDemo; A.resetDemo = (...a) => { closeCall(true); return r0(...a); }; }

/* ─── The call ───
   The call screen has its own root (#call-root) so app re-renders never touch the live video.
   It redraws only the part that changed (stage, bar, panel), so typing in the note is never interrupted. */
const CALL = { id: null };
/* Demo stand-in for the video service. A real provider implements the same calls:
   join, hostStarted, guestWaiting, admit, ring, arrive, askAi, leave, and reports back through emit(type, userId). */
const DemoEngine = {
  t: [], c: null, me: null, emit: null,
  join(c, me, emit) { this.leave(); this.c = c; this.me = me; this.emit = emit; },
  later(ms, f) { this.t.push(setTimeout(() => { if (this.c) f(); }, ms)); },
  hostStarted() {
    callGuests(this.c).forEach((g, i) => {
      if (g.role === 'patient' || g.role === 'family') this.later(1500 + i * 900, () => this.emit('waiting', g.userId));
      else if (g.status === 'accepted') this.later(2600 + i * 700, () => this.emit('joined', g.userId));
    });
  },
  guestWaiting() {
    const c = this.c;
    this.later(2400, () => {
      this.emit('admitted', c.hostId);
      callGuests(c).filter(g => g.userId !== this.me && (g.role === 'patient' || g.status === 'accepted')).forEach((g, i) => this.later(1200 + i * 900, () => this.emit('joined', g.userId)));
    });
  },
  admit(id) { this.later(500, () => this.emit('joined', id)); },
  ring(id) { this.emit('ringing', id); this.later(2200, () => this.emit('joined', id)); },
  arrive(id) { this.later(1500, () => this.emit('waiting', id)); },
  askAi() { this.later(1800, () => this.emit('aiConsent', 'yes')); },
  leave() { this.t.forEach(clearTimeout); this.t = []; this.c = null; }
};
const ENGINE = DemoEngine;

function callRoot() { let r = document.getElementById('call-root'); if (!r) { r = document.createElement('div'); r.id = 'call-root'; document.body.insertBefore(r, document.getElementById('modal-root')); } return r; }
const isCallHost = () => { const c = callById(CALL.id); return !!(c && S.user && c.hostId === S.user.id); };
const mmss = s => `${Math.floor(s / 60)}:${pad2(s % 60)}`;
function stopTracks(s) { if (s) s.getTracks().forEach(tr => tr.stop()); }
async function openCall(id) {
  const c = callById(id);
  if (!c || !mayView(S.user, c) || (S.user.role === 'patient' && !can('visits'))) return toast(t('You can’t join this call.'), 'err');
  if (!NET.online) return toast(t('You’re offline. Connect to the internet to join the call.'), 'err');
  if (!joinOpen(c)) return toast(t('This call isn’t open. You can join from 10 minutes before the start time.'), 'info');
  closeCall(true);
  Object.assign(CALL, { id, stage: 'check', stream: null, screen: null, mic: true, cam: document.documentElement.dataset.saver !== 'on', camId: '', micId: '', devices: [], mediaErr: '',
    people: {}, panel: 'summary', panelOpen: DEVICE !== 'mobile', startedAt: 0, left: false, asked: false, script: null, aiI: 0, aiT: 0, tick: 0, rec: null, recFails: 0, meter: null });
  S.modal = null; renderModal();
  document.documentElement.classList.add('in-call');
  drawCall(); audit('Opened video call', c.patientId); saveDB();
  await startMedia(); if (CALL.id === id && CALL.stage === 'check') { drawCall(); const b = $('#call-root [data-a="callEnter"]'); if (b) b.focus(); }
}
async function startMedia() {
  const id = CALL.id; stopTracks(CALL.stream); CALL.stream = null; CALL.mediaErr = '';
  const md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) { CALL.mediaErr = 'unsupported'; return; }
  const audio = CALL.micId ? { deviceId: { exact: CALL.micId } } : true;
  const video = CALL.cam ? (CALL.camId ? { deviceId: { exact: CALL.camId } } : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }) : false;
  let s = null;
  try { s = await md.getUserMedia({ audio, video }); }
  catch (e) {
    if (e && e.name === 'NotAllowedError') { CALL.mediaErr = 'blocked'; return; }
    try { s = await md.getUserMedia({ audio, video: false }); if (CALL.cam) CALL.mediaErr = 'nocam'; CALL.cam = false; }
    catch (e2) { CALL.mediaErr = e2 && e2.name === 'NotAllowedError' ? 'blocked' : 'nodevice'; return; }
  }
  if (CALL.id !== id) { stopTracks(s); return; }
  CALL.stream = s; s.getAudioTracks().forEach(tr => { tr.enabled = CALL.mic; });
  try { CALL.devices = (await md.enumerateDevices()).filter(d => d.kind === 'videoinput' || d.kind === 'audioinput'); } catch (e) { CALL.devices = []; }
}
function startMeter() {
  stopMeter(); const s = CALL.stream; if (!s || !s.getAudioTracks().length) return;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    const ctx = new AC(), an = ctx.createAnalyser(); an.fftSize = 256; ctx.createMediaStreamSource(s).connect(an);
    const buf = new Uint8Array(an.frequencyBinCount), m = { ctx, raf: 0 };
    const loop = () => { if (CALL.meter !== m) return; an.getByteTimeDomainData(buf); let peak = 0; for (const v of buf) peak = Math.max(peak, Math.abs(v - 128)); const el = $('#mic-level'); if (el) el.style.width = Math.min(100, peak / 48 * 100) + '%'; m.raf = requestAnimationFrame(loop); };
    CALL.meter = m; m.raf = requestAnimationFrame(loop);
  } catch (e) { CALL.meter = null; }
}
function stopMeter() { const m = CALL.meter; CALL.meter = null; if (m) { cancelAnimationFrame(m.raf); try { m.ctx.close(); } catch (e) { } } }
function endLocal() {
  ENGINE.leave(); stopRecognition(); clearInterval(CALL.aiT); clearInterval(CALL.tick); stopMeter();
  stopTracks(CALL.stream); stopTracks(CALL.screen); CALL.stream = CALL.screen = null; CALL.people = {};
}
function closeCall(silent) {
  const had = !!CALL.id; endLocal(); CALL.id = null; CALL.stage = null;
  const r = document.getElementById('call-root'); if (r) r.innerHTML = '';
  document.documentElement.classList.remove('in-call');
  if (had && !silent) render();
}
A.callClose = () => closeCall();

/* Drawing */
function callTitle(c) {
  const clin = S.user.role !== 'patient', p = patient(c.patientId);
  return c.kind === 'team' ? 'Care-team meeting · ' + p.name : clin ? 'Online consultation · ' + p.name : t('Online consultation with {name}', { name: nameOf(c.hostId) });
}
function drawCall() {
  const c = callById(CALL.id); if (!c) { closeCall(); return; }
  const panel = CALL.stage === 'in' && CALL.panelOpen && sideTabs(c).length;
  callRoot().innerHTML = `<div class="call" role="dialog" aria-modal="true" aria-label="${esc(callTitle(c))}">
    <header class="call-top" id="call-top">${topHTML(c)}</header>
    ${CALL.stage === 'check' ? checkHTML(c) : CALL.stage === 'waiting' ? waitHTML(c) : CALL.stage === 'ended' ? endedHTML(c)
      : `<div class="call-body ${panel ? 'with-panel' : ''}"><div class="call-stage" id="call-stage">${stageHTML(c)}</div>${panel ? `<aside class="call-panel" id="call-panel" aria-label="Call tools">${panelHTML(c)}</aside>` : ''}</div><div class="call-bar" id="call-bar">${barHTML(c)}</div>`}
    <div class="sr" aria-live="polite" id="call-live"></div></div>`;
  afterDraw(callRoot());
  if (CALL.stage === 'check') startMeter(); else stopMeter();
}
function drawPart(id, html) { const el = document.getElementById(id); if (!el) return; el.innerHTML = html; afterDraw(el); }
function afterDraw(scope) {
  $$('video[data-self]', scope).forEach(v => { const s = v.dataset.self === 'screen' ? CALL.screen : CALL.stream; if (s && v.srcObject !== s) { v.srcObject = s; v.play().catch(() => { }); } });
  if (window.lucide) lucide.createIcons();
  animateIndicators(scope);
}
function say(msg) { const el = $('#call-live'); if (el) el.textContent = msg; }
function topHTML(c) {
  const live = CALL.stage === 'in';
  return `<div style="flex:1;min-width:0"><b class="call-title">${esc(callTitle(c))}</b><div class="small call-sub">${live ? `<span class="rec-dot" aria-hidden="true"></span><span id="call-timer">${mmss(Math.floor((Date.now() - CALL.startedAt) / 1000))}</span>` : esc(callWhen(c))}</div></div>
    ${c.aiOn && live ? `<span class="ai-pill">${ic('sparkles')}${t('AI notetaker on')}</span>` : ''}<span class="demo-pill dark">${ic('flask-conical')}${t('Demo call')}</span>`;
}
function selfMedia() {
  const vid = CALL.stream && CALL.cam && CALL.stream.getVideoTracks().some(tr => tr.readyState === 'live');
  return vid ? `<video data-self="cam" autoplay muted playsinline></video>` : `<div class="tile-av">${avatar(S.user.name, 'xl')}<span class="small">${CALL.cam && !CALL.mediaErr ? t('Starting camera…') : t('Camera off')}</span></div>`;
}
function micBtn() { const l = CALL.mic ? t('Mute microphone') : t('Unmute microphone'); return `<button class="cbtn ${CALL.mic ? '' : 'off'}" data-a="callMic" aria-pressed="${!CALL.mic}" aria-label="${esc(l)}" title="${esc(l)}">${ic(CALL.mic ? 'mic' : 'mic-off')}</button>`; }
function camBtn() { const l = CALL.cam ? t('Turn camera off') : t('Turn camera on'); return `<button class="cbtn ${CALL.cam ? '' : 'off'}" data-a="callCam" aria-pressed="${!CALL.cam}" aria-label="${esc(l)}" title="${esc(l)}">${ic(CALL.cam ? 'video' : 'video-off')}</button>`; }
function deviceSelect(k, label, list) {
  const id = 'dev-' + k;
  return `<div class="field"><label for="${id}">${esc(label)}</label><select class="input" id="${id}" data-change="callDevice" data-k="${k}">${list.map((d, i) => `<option value="${esc(d.deviceId)}" ${CALL[k] === d.deviceId ? 'selected' : ''}>${esc(d.label || label + ' ' + (i + 1))}</option>`).join('')}</select></div>`;
}
function phoneHelp(c, asButton) {
  const host = S.user.id === c.hostId, p = patient(c.patientId);
  if (host && c.kind === 'consult') { const l = 'Call ' + firstName(p.name) + ' by phone'; return asButton ? `<a class="cbtn" href="tel:${esc(p.phone.replace(/\s/g, ''))}" aria-label="${esc(l)}" title="${esc(l)}">${ic('phone')}</a>` : `<a class="small" href="tel:${esc(p.phone.replace(/\s/g, ''))}">${ic('phone')} ${esc(l)} (${esc(p.phone)})</a>`; }
  if (S.user.role === 'patient' && c.kind === 'consult') { const l = t('Ask for a phone call instead'); return asButton ? `<button class="cbtn" data-a="callAskPhone" aria-label="${esc(l)}" title="${esc(l)}">${ic('phone')}</button>` : `<button class="btn ghost sm" data-a="callAskPhone">${ic('phone')}${esc(l)}</button>`; }
  return '';
}
function checkHTML(c) {
  const host = S.user.id === c.hostId, cams = CALL.devices.filter(d => d.kind === 'videoinput'), mics = CALL.devices.filter(d => d.kind === 'audioinput');
  const err = { blocked: t('Your browser blocked the camera and microphone. Allow them in the browser settings, then try again.'), nodevice: t('No camera or microphone was found. You can still join and listen, or ask for a phone call.'),
    unsupported: t('This browser can’t use a camera here. Try Chrome, or ask for a phone call.'), nocam: t('The camera isn’t available, so you’ll join with your voice only.') }[CALL.mediaErr];
  const other = S.user.role === 'patient' ? nameOf(c.hostId) : patient(c.patientId).name;
  return `<div class="call-check">
    <div class="tile self check-tile">${selfMedia()}<span class="who">${esc(t('You'))}</span></div>
    <div class="check-side stack">
      <div><h2 class="h2">${t('Ready to join?')}</h2><p class="small muted">${esc(callWhen(c))} · ${esc(other)}</p></div>
      ${err ? `<div class="callout ${CALL.mediaErr === 'nocam' ? 'blue' : 'amber'}">${ic('triangle-alert')}<span class="txt">${esc(err)}</span></div>` : ''}
      <div class="row" style="gap:10px">${micBtn()}${camBtn()}<div style="flex:1;min-width:80px"><div class="meter" aria-hidden="true"><span id="mic-level"></span></div><span class="small muted">${t('Speak to test your microphone.')}</span></div></div>
      ${cams.length > 1 ? deviceSelect('camId', t('Camera'), cams) : ''}${mics.length > 1 ? deviceSelect('micId', t('Microphone'), mics) : ''}
      ${S.user.role === 'patient' && c.kind === 'consult' ? switchRow({ id: 'cc-ai', label: t('Allow AI notes during the call'), hint: esc(t('An AI listens and drafts notes for the doctor to check. You can change this until the call.')), checked: c.consent.aiNotes === 'yes', change: 'callAiConsent', data: `data-id="${c.id}"` }) : ''}
      ${document.documentElement.dataset.saver === 'on' ? `<p class="small muted">${t('Save mobile data is on, so your camera starts off.')}</p>` : ''}
      <div class="row wrap" style="gap:8px"><button class="btn primary lg" data-a="callEnter">${ic('video')}${host && callState(c) === 'booked' ? t('Start call') : t('Join now')}</button><button class="btn lg" data-a="callClose">${t('Not now')}</button></div>
      ${phoneHelp(c, false)}
      <p class="small muted">${t('Demo: everyone else in this call is simulated. Your camera and microphone stay on this device.')}</p>
    </div></div>`;
}
function waitHTML(c) {
  const clin = S.user.role !== 'patient';
  return `<div class="call-wait"><div class="wait-card"><div class="tile self">${selfMedia()}<span class="who">${esc(t('You'))}</span></div>
    <span class="spinner" aria-hidden="true"></span><h2 class="h2">${esc(clin ? 'Waiting for ' + nameOf(c.hostId) + ' to start' : t('Waiting for {name} to let you in', { name: nameOf(c.hostId) }))}</h2>
    <p class="small call-sub">${t('Stay on this screen. The call opens by itself.')}</p>
    <div class="row" style="gap:10px;justify-content:center">${micBtn()}${camBtn()}<button class="cbtn end" data-a="callLeave" aria-label="${esc(t('Leave'))}" title="${esc(t('Leave'))}">${ic('phone-off')}</button></div></div></div>`;
}
function endedHTML(c) {
  const host = S.user.id === c.hostId, cs = consultOf(c);
  return `<div class="call-ended"><div class="ended-card"><span class="icon-tile grey">${ic('phone-off')}</span><h2 class="h2">${CALL.left ? t('You left the call') : t('The call has ended')}</h2>
    ${host && c.durationMin ? `<p class="call-sub">${c.durationMin} min · ${esc(patient(c.patientId).name)}</p>` : ''}
    <div class="row wrap" style="justify-content:center;gap:8px">${host && !cs ? `<button class="btn primary" data-a="callFinish">${ic('notebook-pen')}Write the note</button>` : ''}${!host && CALL.left && joinOpen(c) ? `<button class="btn" data-a="callRejoin">${t('Rejoin')}</button>` : ''}<button class="btn" data-a="callClose">${t('Close')}</button></div>
    ${host && (c.transcript || []).length ? '<p class="small call-sub">The AI transcript is kept until you sign the note, then deleted.</p>' : ''}</div></div>`;
}
function selfTile() { return `<div class="tile self" data-uid="${S.user.id}">${selfMedia()}<span class="who">${CALL.mic ? '' : ic('mic-off')}${esc(t('You'))}</span></div>`; }
function remoteTile(c, id) {
  const label = { host: c.kind === 'team' ? 'Host' : t('Doctor'), patient: t('Patient'), family: t('Family'), therapist: t('Therapist'), doctor: t('Doctor') }[roleIn(c, id)] || '';
  return `<div class="tile" data-uid="${id}"><div class="tile-av">${avatar(nameOf(id), 'xl')}</div><span class="who">${esc(nameOf(id))}${label ? ' · ' + esc(label) : ''}</span><span class="demo-tag">${t('Demo participant')}</span></div>`;
}
function stageHTML(c) {
  const host = S.user.id === c.hostId, ids = Object.keys(CALL.people), st = s => ids.filter(id => CALL.people[id] === s);
  const tiles = [selfTile(), ...st('in').map(id => remoteTile(c, id))];
  if (CALL.screen) tiles.unshift(`<div class="tile screen"><video data-self="screen" autoplay muted playsinline></video><span class="who">${ic('monitor-up')}${esc(t('You are presenting'))}</span></div>`);
  const notHere = host ? callGuests(c).filter(g => !['patient', 'family'].includes(g.role) && !CALL.people[g.userId]).map(g => g.userId) : [];
  const chips = [
    ...st('waiting').map(id => `<span class="pchip">${avatar(nameOf(id), 'sm')}<span>${esc(t('{name} is waiting', { name: firstName(nameOf(id)) }))}</span>${host ? `<button class="btn sm primary" data-a="callAdmit" data-id="${id}">${t('Admit')}</button>` : ''}</span>`),
    ...st('ringing').map(id => `<span class="pchip">${avatar(nameOf(id), 'sm')}<span>${esc('Calling ' + firstName(nameOf(id)) + '…')}</span></span>`),
    ...notHere.map(id => `<span class="pchip">${avatar(nameOf(id), 'sm')}<span>${esc(firstName(nameOf(id)))} · not here yet</span><button class="btn sm" data-a="callRing" data-id="${id}">${ic('phone-outgoing')}Ring</button></span>`)
  ];
  return `${chips.length ? `<div class="call-strip">${chips.join('')}</div>` : ''}<div class="tiles">${tiles.join('')}</div>`;
}
function barHTML(c) {
  const host = S.user.id === c.hostId, share = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && DEVICE === 'desktop', tabs = sideTabs(c);
  const b = (a, icon, label, on, extra = '') => `<button class="cbtn ${on ? 'on' : ''}" data-a="${a}" aria-label="${esc(label)}" title="${esc(label)}" ${extra}>${ic(icon)}</button>`;
  return `${micBtn()}${camBtn()}
    ${share ? b('callShare', 'monitor-up', CALL.screen ? t('Stop presenting') : t('Present your screen'), !!CALL.screen, `aria-pressed="${!!CALL.screen}"`) : ''}
    ${host ? b('modal', 'user-plus', 'Invite someone', false, `data-m="callInvite" data-id="${c.id}"`) : ''}
    ${host ? b('callAi', 'sparkles', c.aiOn ? 'Stop AI notetaker' : 'Start AI notetaker', !!c.aiOn, `aria-pressed="${!!c.aiOn}"`) : ''}
    ${!host && S.user.role === 'patient' && c.aiOn ? b('callAiOff', 'sparkles', t('Stop AI notes'), true) : ''}
    ${phoneHelp(c, true)}
    ${tabs.length ? b('callPanel', 'panel-right', 'Notes and patient summary', CALL.panelOpen, `aria-pressed="${CALL.panelOpen}"`) : ''}
    <button class="cbtn end" data-a="${host ? 'callEndAsk' : 'callLeave'}" aria-label="${esc(host ? t('End the call for everyone') : t('Leave the call'))}" title="${esc(host ? t('End the call for everyone') : t('Leave the call'))}">${ic('phone-off')}</button>`;
}
function redraw(parts) {
  const c = callById(CALL.id); if (!c) return;
  if (CALL.stage !== 'in') { drawCall(); return; }
  if (parts.includes('stage')) drawPart('call-stage', stageHTML(c));
  if (parts.includes('bar')) drawPart('call-bar', barHTML(c));
  if (parts.includes('top')) drawPart('call-top', topHTML(c));
  if (parts.includes('panel')) drawPart('call-panel', panelHTML(c));
}

/* Controls */
A.callMic = () => {
  CALL.mic = !CALL.mic; if (CALL.stream) CALL.stream.getAudioTracks().forEach(tr => { tr.enabled = CALL.mic; });
  const c = callById(CALL.id); if (!CALL.mic) stopRecognition(); else if (c && c.aiOn && isCallHost()) startRecognition();
  if (CALL.stage === 'check' || CALL.stage === 'waiting') drawCall(); else redraw(['bar', 'stage']);
};
A.callCam = async () => {
  CALL.cam = !CALL.cam;
  if (!CALL.cam) { if (CALL.stream) CALL.stream.getVideoTracks().forEach(tr => { tr.stop(); CALL.stream.removeTrack(tr); }); }
  else {
    try { const s = await navigator.mediaDevices.getUserMedia({ video: CALL.camId ? { deviceId: { exact: CALL.camId } } : { facingMode: 'user' } }); const tr = s.getVideoTracks()[0]; if (CALL.stream) CALL.stream.addTrack(tr); else CALL.stream = s; if (CALL.mediaErr === 'nocam') CALL.mediaErr = ''; }
    catch (e) { CALL.cam = false; toast(t('The camera couldn’t start.'), 'err'); }
  }
  if (CALL.stage === 'check' || CALL.stage === 'waiting') drawCall(); else redraw(['bar', 'stage']);
};
I.callDevice = async el => { CALL[el.dataset.k] = el.value; await startMedia(); if (CALL.stage === 'check') drawCall(); };
A.callShare = async () => {
  if (CALL.screen) { stopTracks(CALL.screen); CALL.screen = null; redraw(['stage', 'bar']); return; }
  try {
    CALL.screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
    CALL.screen.getVideoTracks()[0].addEventListener('ended', () => { CALL.screen = null; if (CALL.id) redraw(['stage', 'bar']); });
    redraw(['stage', 'bar']);
  } catch (e) { if (e && e.name !== 'NotAllowedError') toast(t('Screen sharing isn’t available here.'), 'err'); }
};
A.callAskPhone = () => {
  const c = callById(CALL.id) || null; if (!c) return; const p = patient(c.patientId);
  notify(c.hostId, `${p.name} asked for a phone call instead of video (${p.phone})`, { v: 'd_consults' }); audit('Asked for a phone call instead of video', p.id); saveDB();
  toast(t('{name} has been asked to call you on {phone}.', { name: nameOf(c.hostId), phone: p.phone }));
};
A.callPanel = () => { CALL.panelOpen = !CALL.panelOpen; drawCall(); };
A.callEnter = () => {
  const c = callById(CALL.id); if (!c) return;
  if (!joinOpen(c)) { toast(t('This call has ended.'), 'info'); closeCall(); return; }
  const u = S.user, host = u.id === c.hostId, now = new Date().toISOString();
  (c.joined ||= []).push({ userId: u.id, at: now });
  const inv = (c.invites || []).find(i => i.userId === u.id); if (inv && inv.status === 'invited') inv.status = 'accepted';
  ENGINE.join(c, u.id, onCallEvent); stopMeter();
  if (host) { if (c.status === 'booked') Object.assign(c, { status: 'live', startedAt: now }); CALL.stage = 'in'; CALL.startedAt = Date.now(); ENGINE.hostStarted(); }
  else { CALL.stage = 'waiting'; ENGINE.guestWaiting(); }
  audit(host ? 'Started video call' : 'Joined video call', c.patientId); saveDB();
  clearInterval(CALL.tick); CALL.tick = setInterval(() => { const el = $('#call-timer'); if (el && CALL.startedAt) el.textContent = mmss(Math.floor((Date.now() - CALL.startedAt) / 1000)); }, 1000);
  drawCall();
};
function onCallEvent(type, id) {
  const c = callById(CALL.id); if (!c) return;
  const name = id && user(id) ? firstName(nameOf(id)) : '';
  if (type === 'admitted') { CALL.people[id] = 'in'; CALL.stage = 'in'; CALL.startedAt = Date.now(); drawCall(); say(t('{name} let you in', { name })); return; }
  if (type === 'aiConsent') {
    Object.assign(c.consent, { aiNotes: 'yes', aiBy: 'demo', aiAt: new Date().toISOString() }); CALL.asked = false; saveDB();
    toast(`${firstName(patient(c.patientId).name)} allowed AI notes (demo participant)`); aiStart(); return;
  }
  if (type === 'waiting') { CALL.people[id] = 'waiting'; say(t('{name} is waiting to join', { name })); }
  if (type === 'ringing') CALL.people[id] = 'ringing';
  if (type === 'joined') {
    CALL.people[id] = 'in'; say(t('{name} joined', { name }));
    const inv = (c.invites || []).find(i => i.userId === id); if (inv) inv.status = 'accepted';
    (c.joined ||= []).push({ userId: id, at: new Date().toISOString(), demo: true }); saveDB();
  }
  if (type === 'left') { delete CALL.people[id]; say(t('{name} left', { name })); }
  if (CALL.stage === 'in') redraw(['stage']);
}
A.callAdmit = d => { if (!isCallHost()) return; CALL.people[d.id] = 'joining'; ENGINE.admit(d.id); redraw(['stage']); };
A.callRing = d => { if (!isCallHost()) return; ENGINE.ring(d.id); redraw(['stage']); };
A.callLeave = () => { const c = callById(CALL.id); endLocal(); CALL.stage = 'ended'; CALL.left = true; if (c) { audit('Left video call', c.patientId); saveDB(); } drawCall(); };
A.callEndAsk = () => openModal('confirm', { ttl: 'End the call for everyone?', msg: 'Everyone leaves the call. You can write the note next.', ok: 'End call', act: 'callEndYes' });
A.callEndYes = () => {
  const c = callById(CALL.id); S.modal = null; renderModal(); if (!c || !isCallHost()) return;
  Object.assign(c, { status: 'done', endedAt: new Date().toISOString(), durationMin: CALL.startedAt ? Math.max(1, Math.round((Date.now() - CALL.startedAt) / 60e3)) : 0, aiOn: false });
  endLocal(); CALL.stage = 'ended'; CALL.left = false;
  if (c.kind === 'team') logEvent(c.patientId, 'meeting', 'Your care team met about your care', ['patient', 'physician', 'provider'], 'users', 'blue');
  else logEvent(c.patientId, 'consult', `Online consultation with ${user(c.hostId).name} completed`, ['patient', 'physician', 'provider'], 'video', 'blue');
  audit('Ended video call', c.patientId); saveDB(); drawCall();
};
A.callFinish = () => { const id = CALL.id; closeCall(true); go('d_consults', { tab: 'note' }); openModal('cNote', { id }); };
A.callRejoin = () => openCall(CALL.id);

/* Side panel for clinicians: patient summary for everyone in the care team; note, AI notes, prescription and documents for the host */
function sideTabs(c) {
  if (S.user.role === 'patient') return [];
  const host = S.user.id === c.hostId, tabs = [['summary', 'Patient']];
  if (host) tabs.push(['note', 'Note'], ['ai', 'AI notes']);
  if (host && c.kind === 'consult') tabs.push(['rx', 'Rx']);
  if (host) tabs.push(['docs', 'Files']);
  return tabs;
}
function panelHTML(c) {
  const tabs = sideTabs(c); if (!tabs.some(([k]) => k === CALL.panel)) CALL.panel = tabs[0][0];
  const body = { summary: () => summaryHTML(c), note: () => noteFormHTML(c, 'panel'), ai: () => aiPanelHTML(c), rx: () => rxPanelHTML(c), docs: () => docsPanelHTML(c) }[CALL.panel]();
  return `<div class="tabs" role="tablist" aria-label="Call tools">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${CALL.panel === k}" data-a="callTab" data-k="${k}">${l}</button>`).join('')}</div><div class="panel-body stack">${body}</div>`;
}
A.callTab = d => { CALL.panel = d.k; redraw(['panel']); };
function summaryHTML(c) {
  const u = S.user, pid = c.patientId, p = patient(pid), r = referralOf(pid), shared = recordShared(u, pid);
  if (S._seenCallRec !== c.id + u.id) { audit(shared ? 'Viewed record in a video call' : 'Viewed booking in a video call', pid); saveDB(); S._seenCallRec = c.id + u.id; }
  const head = `<div class="row" style="gap:12px">${avatar(p.name, 'lg')}<div style="min-width:0"><b>${esc(p.name)}</b><div class="small muted">${age(p.dob)} years · ${esc(p.sex)} · ${esc(p.address.brgy)}</div></div></div>
    <dl class="kv"><dt>${c.kind === 'team' ? 'Agenda' : 'Reason'}</dt><dd>${esc(c.reason || '–')}</dd>${c.file ? `<dt>Attachment</dt><dd>${esc(c.file.name)}</dd>` : ''}</dl>`;
  if (!shared) return head + `<div class="callout amber">${ic('lock')}<span class="txt">${esc(firstName(p.name))} didn’t share their AYO record for this consultation. Ask what you need during the call.</span></div>`;
  const last = (DB.vitals || []).filter(v => v.patientId === pid).sort((a, b) => a.at.localeCompare(b.at)).pop();
  const lm = signedNotes(pid).filter(n => n.measures).slice(-1)[0], ck = checkinsOf(pid).slice(-1)[0];
  const rows = [r && ['Problem', r.diagnosis || r.reason], ['Conditions', p.history], ['Medicines', p.meds], ['Allergies', p.allergies], r && r.precautions && ['Precautions', r.precautions],
    last && ['Latest vitals', valuesText(last) + ' · ' + fmtStamp(last.at)],
    lm && ['Latest measures', Object.entries(lm.measures).filter(([, v]) => v != null).map(([k, v]) => MEASURE_DEFS[k].label + ' ' + v + MEASURE_DEFS[k].unit).join(' · ')],
    ck && ['Last check-in', `Pain ${ck.pain}/10, ${ck.trend} · ${fmtDay(ck.at)}`],
    DB.hep.some(h => h.patientId === pid) && ['Home exercises', Math.round(adherence(pid).pct * 100) + '% done this week'],
    r && r.providerId && ['Therapist', nameOf(r.providerId)]].filter(Boolean);
  return head + `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v || '–')}</dd>`).join('')}</dl>
    <p class="small muted">${accessLevel(u, pid) === 'full' ? 'You’re in this patient’s care team.' : 'Shared by the patient for this consultation. Your access is recorded.'}</p>`;
}

/* ─── AI notetaker ───
   Needs the patient's yes: per call for consultations, once in Profile for care-team meetings. Everyone in the call sees it.
   Prototype: the browser transcribes the doctor's own microphone where it can (Chrome), and demo participants' lines are scripted.
   "Draft note" fills the subjective, objective and plan, the advice and the follow-up; the assessment is always the doctor's.
   Production (phase 2): a speech-to-text service handles each person's audio (English, Tagalog and Cebuano mixed), and AYO's
   server asks Claude (claude-opus-5-5, structured output for the note sections, API key kept on the server) for the draft.
   The doctor edits and signs. The transcript is deleted when the note is signed. */
const AI_LINE_MS = 1800;
const SR_OK = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
function aiAllowed(c) { const p = patient(c.patientId); return c.kind === 'team' ? !!(p.consent && p.consent.aiTeam) : c.consent.aiNotes === 'yes'; }
function transcriptLine(l) { return `<li><b>${esc(firstName(nameOf(l.who)))}</b> ${esc(l.text)}${l.demo ? ' <span class="muted small">(demo)</span>' : l.live ? ' <span class="muted small">(your voice)</span>' : ''}</li>`; }
function aiPanelHTML(c) {
  const p = patient(c.patientId), ok = aiAllowed(c), lines = c.transcript || [], team = c.kind === 'team';
  const ownerIn = CALL.people[(ownerOf(c.patientId) || {}).id] === 'in';
  return `<div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${ic('sparkles')} AI notetaker</b>${c.aiOn ? badge('On', 'b-green') : badge('Off', 'b-grey')}</div>
    ${ok ? '' : `<div class="callout amber">${ic('lock')}<span class="txt">${esc(team ? firstName(p.name) + ' hasn’t allowed AI notes in care-team meetings. They can turn it on in their Profile.' : firstName(p.name) + ' hasn’t allowed AI notes for this call.')}</span></div>`}
    <div class="row wrap" style="gap:8px">${c.aiOn ? `<button class="btn" data-a="callAi">Stop the notetaker</button>`
      : ok ? `<button class="btn primary" data-a="callAi">${ic('sparkles')}Start the notetaker</button>`
      : !team ? `<button class="btn" data-a="callAiAsk" ${CALL.asked || !ownerIn ? 'disabled' : ''}>${CALL.asked ? 'Waiting for an answer…' : esc('Ask ' + firstName(p.name) + ' to allow it')}</button>${ownerIn ? '' : `<span class="small muted">Admit ${esc(firstName(p.name))} first.</span>`}` : ''}
      ${lines.length || c.aiOn ? `<button class="btn" id="ai-draft-btn" data-a="cDraftAi" data-id="${c.id}" ${lines.length ? '' : 'disabled'}>${ic('wand-sparkles')}Draft note from transcript</button>` : ''}</div>
    <p class="small muted">Everyone in the call sees when it is on. ${SR_OK() ? 'The browser transcribes your own voice; ' : 'This browser can’t transcribe your voice; '}demo participants’ lines are scripted. The transcript is deleted when you sign the note.</p>
    <ol class="transcript" id="ai-lines" aria-live="polite">${lines.map(transcriptLine).join('')}</ol>`;
}
A.callAi = () => {
  const c = callById(CALL.id); if (!c || !isCallHost()) return;
  if (c.aiOn) { aiStop(); return; }
  if (!aiAllowed(c)) { CALL.panel = 'ai'; CALL.panelOpen = true; drawCall(); toast('The patient hasn’t allowed AI notes.', 'err'); return; }
  aiStart();
};
A.callAiAsk = () => {
  const c = callById(CALL.id); if (!c || !isCallHost() || c.kind !== 'consult' || CALL.asked) return;
  CALL.asked = true; audit('Asked the patient to allow AI notes', c.patientId); saveDB(); ENGINE.askAi(); redraw(['panel']);
  toast(`Asked ${firstName(patient(c.patientId).name)} to allow AI notes`);
};
/* The patient can stop it at any time from their side of the call */
A.callAiOff = () => {
  const c = callById(CALL.id); if (!c || S.user.role !== 'patient') return;
  Object.assign(c.consent, { aiNotes: 'no', aiBy: S.user.id, aiAt: new Date().toISOString() }); c.aiOn = false;
  audit('Stopped AI notes during a video call', c.patientId); saveDB(); redraw(['top', 'bar']); toast(t('AI notes turned off for this call'));
};
function aiStart() {
  const c = callById(CALL.id); if (!c) return;
  c.aiOn = true; c.aiStartedAt ||= new Date().toISOString(); audit('Started AI notetaker', c.patientId); saveDB();
  CALL.script = demoScript(c); clearInterval(CALL.aiT); CALL.aiT = setInterval(aiTick, AI_LINE_MS);
  startRecognition(); CALL.panel = 'ai'; CALL.panelOpen = true; drawCall();
}
function aiStop() { const c = callById(CALL.id); if (c) { c.aiOn = false; audit('Stopped AI notetaker', c.patientId); saveDB(); } clearInterval(CALL.aiT); stopRecognition(); drawCall(); }
function aiTick() {
  const c = callById(CALL.id); if (!c || !c.aiOn || CALL.stage !== 'in') return;
  const script = CALL.script || [];
  while (CALL.aiI < script.length) {
    const [role, text] = script[CALL.aiI++], id = roleToUser(c, role);
    if (!id || (id !== S.user.id && CALL.people[id] !== 'in')) continue;  // that person isn't in the call
    addLine(c, { who: id, text, demo: true }); return;
  }
  clearInterval(CALL.aiT);
}
function addLine(c, l) {
  if (!c) return; l.at = new Date().toISOString(); (c.transcript ||= []).push(l); saveDB();
  const ol = $('#ai-lines'); if (ol) { ol.insertAdjacentHTML('beforeend', transcriptLine(l)); ol.scrollTop = ol.scrollHeight; }
  const db_ = $('#ai-draft-btn'); if (db_) db_.disabled = false;
  const tile = document.querySelector(`#call-root .tile[data-uid="${l.who}"]`); if (tile) { tile.classList.add('speaking'); setTimeout(() => tile.classList.remove('speaking'), 1500); }
}
function startRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, c = callById(CALL.id);
  if (!SR || !c || !c.aiOn || !CALL.mic || CALL.rec || CALL.recFails > 3) return;
  try {
    const rec = new SR(); rec.lang = 'en-PH'; rec.continuous = true; rec.interimResults = false;
    rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { const txt = e.results[i][0].transcript.trim(); if (txt) addLine(callById(CALL.id), { who: S.user.id, text: txt, live: true }); } };
    rec.onerror = () => { CALL.recFails++; };
    rec.onend = () => { CALL.rec = null; const cc = callById(CALL.id); if (cc && cc.aiOn && CALL.mic && CALL.stage === 'in' && CALL.recFails <= 3) setTimeout(startRecognition, 500); };
    rec.start(); CALL.rec = rec;
  } catch (e) { CALL.rec = null; CALL.recFails++; }
}
function stopRecognition() { const r = CALL.rec; CALL.rec = null; if (r) { r.onend = null; try { r.stop(); } catch (e) { } } }
/* Scripted lines for the demo participants, built from the patient's own record */
function demoScript(c) {
  const p = patient(c.patientId), first = firstName(p.name), r = referralOf(p.id) || {}, pain = (checkinsOf(p.id).slice(-1)[0] || {}).pain;
  const ortho = /knee|hip|ankle|arthroplast|fracture/i.test((r.diagnosis || '') + ' ' + (r.reason || ''));
  const lm = signedNotes(p.id).filter(n => n.measures).slice(-1)[0], mk = lm && Object.keys(lm.measures).find(k => k !== 'pain' && lm.measures[k] != null);
  const measure = mk ? `${MEASURE_DEFS[mk].label} was ${lm.measures[mk]}${MEASURE_DEFS[mk].unit.trim()} at the last session` : 'Progress was steady at the last session';
  const ad = `Home exercises are about ${Math.round(adherence(p.id).pct * 100)} percent done this week`;
  const bp = (DB.vitals || []).filter(v => v.patientId === p.id && v.sys != null).sort((a, b) => a.at.localeCompare(b.at)).pop();
  const med = String(p.meds || '').split(/[;,]/)[0].replace(/\s+\d.*$/, '').trim();
  const thName = firstName(nameOf(roleToUser(c, 'therapist') || ''));
  if (c.kind === 'team') return [
    ['host', `Thanks for joining. Let’s review ${first}’s progress and agree on the plan.`],
    ['therapist', `${measure}. ${ad}.`],
    ...(bp ? [['therapist', `The latest home blood pressure was ${bp.sys} over ${bp.dia}.`]] : []),
    ['doctor', `The record looks consistent. I agree with continuing the current approach.`],
    ['host', `Continue the current program and keep the blood pressure check before each session.`],
    ['host', `${thName || 'The therapist'} will update the home exercises this week. Follow up in 4 weeks.`]
  ];
  return [
    ['host', `Good afternoon, ${first}. How have you been since your last visit?`],
    ['patient', pain != null ? `The pain is about ${pain} out of 10 now, mostly after walking.` : `I feel a little better, but it still hurts after walking.`],
    ['patient', ortho ? `Sometimes it swells a little in the evening.` : `I get tired quickly after the exercises.`],
    ['family', `We also noticed ${first} sleeps better now.`],
    ['therapist', `${measure}. ${ad}.`],
    ['host', `That is good progress. Continue your home exercises every day.`],
    ['host', ortho ? `Use an ice pack for 15 minutes when it swells, and keep the leg raised.` : `Rest between sets and drink water during the exercises.`],
    ...(med ? [['host', `Continue your ${med.toLowerCase()} as prescribed.`]] : []),
    ['host', `Follow up in 2 weeks by video. Go to the hospital if ${ortho ? 'it becomes red, hot and very swollen, or if you get a fever' : 'you have chest pain, new weakness or trouble speaking'}.`]
  ];
}
function lastVitalsText(pid) { const v = (DB.vitals || []).filter(x => x.patientId === pid).sort((a, b) => a.at.localeCompare(b.at)).pop(); return v ? valuesText(v) + ' (' + fmtDay(v.at) + ')' : ''; }
/* Rule-based stand-in for the server-side AI summary: groups what each person said into the note's sections */
function aiDraft(c) {
  const lines = c.transcript || [], said = roles => lines.filter(l => roles.includes(roleIn(c, l.who))).map(l => l.text.trim().replace(/\s+/g, ' '));
  const pat = said(['patient', 'family']), ther = said(['therapist']), docs = said(['host', 'doctor']);
  const planRe = /\b(continue|start|stop|add|take|use|avoid|increase|decrease|reduce|follow ?up|refer|go to|keep|rest|update|review|check|drink)\b/i;
  const plan = docs.filter(s => planRe.test(s));
  const fu = plan.map(s => /follow ?up in (\d+) (day|week|month)s?/i.exec(s)).find(Boolean);
  const weeks = fu ? (/^week/i.test(fu[2]) ? Number(fu[1]) : /^month/i.test(fu[2]) ? Number(fu[1]) * 4 : 1) : null;
  if (c.kind === 'team') return { discussion: [...ther.map(s => 'Therapist: ' + s), ...said(['doctor']).filter(s => !planRe.test(s)).map(s => 'Second opinion: ' + s)].join('\n'), decisions: plan.join('\n'), actions: plan.filter(s => /\bwill\b|follow ?up/i.test(s)).join('\n') };
  const v = lastVitalsText(c.patientId);
  return { S: pat.length ? 'Patient and family report: ' + pat.join(' ') : '', O: [ther.length ? 'Therapist: ' + ther.join(' ') : '', v ? 'Latest home vitals: ' + v : ''].filter(Boolean).join('\n'),
    P: plan.join('\n'), advice: plan.map(s => '• ' + s).join('\n'), follow: weeks ? 'consult' : null, weeks: weeks || null };
}
A.cDraftAi = d => {
  const c = callById(d.id); if (!c || c.hostId !== S.user.id) return;
  const n = aiDraft(c), dr = callDraft(c); let filled = 0;
  Object.entries(n).forEach(([k, v]) => { if (v == null || v === '') return; if (k === 'follow' || k === 'weeks') { dr[k] = v; return; } if (!String(dr[k] || '').trim()) { dr[k] = v; filled++; } });
  dr.ai = true; audit('Drafted a note with the AI notetaker', c.patientId); saveDB();
  if (S.modal && S.modal.type === 'cNote') openModal('cNote', { id: c.id }); else if (CALL.id === c.id) { CALL.panel = 'note'; redraw(['panel']); }
  toast(filled ? 'Draft added. Check every line before signing.' : 'Nothing new to add from the transcript.');
};

/* ─── The note ─── */
const NOTE_FIELDS = { consult: [['S', 'Subjective', 3], ['O', 'Objective', 3], ['A', 'Assessment', 2], ['P', 'Plan', 3]], team: [['discussion', 'Discussion', 4], ['decisions', 'Decisions and plan', 3], ['actions', 'Actions (who, by when)', 2]] };
const REQUIRED_NOTE = ['A', 'P', 'advice', 'decisions'];
const FOLLOW = [['none', 'No follow-up needed'], ['consult', 'Another online consultation'], ['visit', 'See the doctor in person'], ['therapy', 'Continue therapy with the therapist'], ['hospital', 'Go to a hospital now']];
const FOLLOW_PT = { none: 'No follow-up needed.', consult: 'Book another online consultation in about {n} weeks.', visit: 'See your doctor in person.', therapy: 'Continue home therapy with your therapist.', hospital: 'Go to a hospital emergency room now.' };
function callDraft(c) { return c.draft ||= { rx: [], follow: 'none', weeks: 2 }; }
function noteField(c, k, label, rows, req) {
  const id = 'cd-' + k + '-' + Math.random().toString(36).slice(2, 6);
  return `<div class="field"><label for="${id}">${esc(label)}${req ? '' : ' <span class="muted">(optional)</span>'}</label><textarea class="input" id="${id}" name="${k}" rows="${rows}" data-input="cDraft" data-id="${c.id}" data-k="${k}" ${req ? 'required' : ''}>${esc(callDraft(c)[k] || '')}</textarea><span class="err" role="alert">This field is required.</span></div>`;
}
function noteFormHTML(c, where) {
  const d = callDraft(c), live = callState(c) === 'live';
  return `<form class="stack" id="cnote-${where}" data-submit="cSign" data-id="${c.id}" novalidate>
    ${d.ai ? `<div class="callout blue">${ic('sparkles')}<span class="txt"><b>AI draft (demo).</b> Check and edit every line before signing. The assessment is yours: the AI never decides the diagnosis or treatment.</span></div>` : ''}
    ${NOTE_FIELDS[c.kind].map(([k, l, rows]) => noteField(c, k, l, rows, REQUIRED_NOTE.includes(k))).join('')}
    ${c.kind === 'consult' ? noteField(c, 'advice', 'Advice for the patient (plain language; they will see this)', 3, true)
      + `<div class="grid2"><div class="field"><label for="cd-fu-${where}">Follow-up</label><select class="input" id="cd-fu-${where}" name="follow" data-change="cDraftSel" data-id="${c.id}" data-k="follow">${FOLLOW.map(([k, l]) => `<option value="${k}" ${d.follow === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${d.follow === 'consult' ? `<div class="field"><label for="cd-wk-${where}">In how many weeks</label><input class="input" id="cd-wk-${where}" name="weeks" type="number" min="1" max="26" value="${d.weeks || 2}" data-input="cDraft" data-id="${c.id}" data-k="weeks"></div>` : ''}</div>`
      : switchRow({ id: 'cn-share-' + where, label: 'Share a summary with the patient', hint: 'Off: the patient sees only that the care team met.', checked: !!d.share, change: 'cDraftShare', data: `data-id="${c.id}"` })
        + (d.share ? noteField(c, 'patientSummary', 'Summary for the patient (plain language)', 3, true) : '')}
    ${d.rx && d.rx.length ? `<p class="small">${ic('pill')} ${plural(d.rx.length, 'medicine')} will be prescribed when you sign.</p>` : ''}
    ${where === 'panel' ? `<p class="small muted">${live ? 'Your draft saves as you type. Sign it after the call ends.' : 'Your draft saves as you type.'}</p>` : ''}
  </form>`;
}
let _cdT = 0;
I.cDraft = el => { const c = callById(el.dataset.id); if (!c || c.hostId !== S.user.id) return; callDraft(c)[el.dataset.k] = el.dataset.k === 'weeks' ? Number(el.value) || 2 : el.value; clearTimeout(_cdT); _cdT = setTimeout(saveDB, 400); };
I.cDraftSel = el => { const c = callById(el.dataset.id); if (!c || c.hostId !== S.user.id) return; callDraft(c)[el.dataset.k] = el.value; saveDB(); redrawNote(c); };
I.cDraftShare = el => { const c = callById(el.dataset.id); if (!c || c.hostId !== S.user.id) return; callDraft(c).share = el.checked; saveDB(); redrawNote(c); };
function redrawNote(c) { if (S.modal && S.modal.type === 'cNote') openModal('cNote', { id: c.id }); else if (CALL.id === c.id) redraw(['panel']); }
MODALS.cNote = m => {
  const c = callById(m.id); if (!c || c.hostId !== S.user.id) return { title: 'Note', body: unauthorized() };
  if (consultOf(c)) return { title: 'This note is signed', body: `<p>Signed ${esc(fmtStamp(consultOf(c).signedAt))}.</p>`, foot: `<button class="btn primary" data-a="modal" data-m="consult" data-id="${c.consultId}">Open the note</button>` };
  const p = patient(c.patientId), d = callDraft(c), lines = (c.transcript || []).length;
  return { title: c.kind === 'team' ? 'Care-team meeting note' : 'Consult note', sub: esc(p.name + ' · ' + callWhen(c)), wide: true,
    body: `<div class="stack">${lines && !d.ai ? `<div class="callout blue">${ic('sparkles')}<span class="txt">The AI notetaker kept ${plural(lines, 'line')} of transcript. <button class="btn sm" data-a="cDraftAi" data-id="${c.id}">Draft the note from it</button></span></div>` : ''}
      ${callState(c) === 'live' ? `<div class="callout amber">${ic('video')}<span class="txt">The call is still running. End it before signing.</span></div>` : ''}
      ${noteFormHTML(c, 'modal')}
      ${c.kind === 'consult' ? `<details class="disclose" ${d.rx.length ? 'open' : ''}><summary>Prescription${d.rx.length ? ' (' + d.rx.length + ')' : ''}</summary>${rxPanelHTML(c)}</details>` : ''}
      <details class="disclose"><summary>Documents (${DB.documents.filter(x => x.callId === c.id).length})</summary>${docsPanelHTML(c)}</details></div>`,
    foot: `<button class="btn" data-a="close">Save draft and close</button><button class="btn primary" type="submit" form="cnote-modal">${ic('pen-line')}Sign note</button>` };
};
F.cSign = f => {
  const c = callById(f.dataset.id); if (!c || c.hostId !== S.user.id || consultOf(c)) return;
  if (callState(c) === 'live') return toast('End the call before signing.', 'err');
  const fd = validate(f); if (!fd) return; const d = callDraft(c);
  NOTE_FIELDS[c.kind].forEach(([k]) => { d[k] = (fd.get(k) || '').trim(); });
  if (c.kind === 'consult') d.advice = (fd.get('advice') || '').trim(); else if (d.share) d.patientSummary = (fd.get('patientSummary') || '').trim();
  const now = new Date().toISOString(), p = patient(c.patientId), doc = S.user;
  const cs = { id: uid('cs'), callId: c.id, patientId: c.patientId, doctorId: doc.id, kind: c.kind, signedAt: now, note: Object.fromEntries(NOTE_FIELDS[c.kind].map(([k]) => [k, d[k]])),
    advice: d.advice || '', follow: c.kind === 'consult' ? d.follow || 'none' : 'none', weeks: d.follow === 'consult' ? d.weeks || 2 : null, rx: c.kind === 'consult' ? (d.rx || []).slice() : [], rxNo: '',
    aiUsed: !!d.ai, shareWithPatient: c.kind === 'consult' || !!d.share, patientSummary: c.kind === 'team' && d.share ? d.patientSummary : '', attendees: [...new Set((c.joined || []).map(j => j.userId))] };
  if (cs.rx.length) cs.rxNo = 'RX-' + now.slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
  DB.consults.push(cs); c.consultId = cs.id; c.draft = null;
  if ((c.transcript || []).length) c.transcriptDeletedAt = now; c.transcript = []; c.aiOn = false;
  const r = referralOf(c.patientId), team = [r && r.providerId, r && r.physicianId, ...(c.invites || []).filter(i => ['therapist', 'doctor'].includes(i.role)).map(i => i.userId)].filter(id => id && id !== doc.id);
  [...new Set(team)].forEach(id => notify(id, `${c.kind === 'team' ? 'Care-team meeting note' : 'Consult note'} for ${p.name} signed by ${doc.name}`, user(id).role === 'physician' ? { v: 'd_patient', id: p.id } : { v: 't_patient', id: p.id }));
  const o = ownerOf(p.id);
  if (c.kind === 'consult') {
    if (o) notify(o.id, `Your advice from the online consultation with ${doc.name} is ready${cs.rx.length ? ', with a prescription' : ''}`, { v: 'p_records', tab: 'consults' });
    logEvent(p.id, 'consult', `Doctor’s advice added by ${doc.name}`, ['patient', 'physician', 'provider'], 'file-text', 'green');
    if (cs.rx.length) logEvent(p.id, 'consult', `Prescription issued by ${doc.name}`, ['patient', 'physician', 'provider'], 'pill', 'blue');
  } else if (cs.shareWithPatient && o) notify(o.id, 'Your care team met about your care. A summary is in My Records.', { v: 'p_records', tab: 'consults' });
  audit(`Signed ${c.kind === 'team' ? 'care-team meeting note' : 'consult note'}${cs.rx.length ? ' and prescription ' + cs.rxNo : ''}`, p.id); saveDB();
  if (CALL.id === c.id) closeCall(true);
  S.modal = null; render(); toast(cs.rx.length ? 'Note signed and prescription issued' : 'Note signed');
};

/* ─── E-prescription (draft feature: needs legal review before real use) ─── */
const RX_FORMS = ['Tablet', 'Capsule', 'Syrup', 'Suspension', 'Cream', 'Ointment', 'Drops', 'Inhaler', 'Other'];
/* Controlled medicines need a special paper prescription. Starting list for pharmacy and legal review. */
const RX_BLOCK = /\b(morphine|oxycodone|hydrocodone|hydromorphone|fentanyl|codeine|tramadol|tapentadol|pethidine|meperidine|methadone|buprenorphine|nalbuphine|diazepam|alprazolam|clonazepam|lorazepam|midazolam|bromazepam|phenobarbital|zolpidem|methylphenidate|ketamine)\b/i;
function rxPanelHTML(c) {
  const d = callDraft(c), p = patient(c.patientId), sugg = String(p.meds || '').split(/[;,]/).map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
  return `<div class="stack">
    ${d.rx.length ? `<ol class="rx-draft">${d.rx.map((x, i) => `<li><div class="row" style="gap:8px;align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(x.generic)}</b>${x.brand ? ` (${esc(x.brand)})` : ''} ${esc(x.strength)} ${esc(x.form)} #${esc(x.qty)}<div class="small muted">${esc(x.dose)}, ${esc(x.freq)}${x.duration ? ', ' + esc(x.duration) : ''}${x.notes ? '. ' + esc(x.notes) : ''}</div></div><button class="btn ghost sm" type="button" data-a="rxRemove" data-id="${c.id}" data-i="${i}" aria-label="Remove ${esc(x.generic)}">${ic('trash-2')}</button></div></li>`).join('')}</ol>` : '<p class="small muted">No medicines added.</p>'}
    <form class="stack rx-form" data-submit="rxAdd" data-id="${c.id}" novalidate>
      <div class="grid2">${field({ name: 'generic', label: 'Generic name', required: true, attrs: 'list="rx-sugg" autocomplete="off"', placeholder: 'e.g. Celecoxib' })}${field({ name: 'brand', label: 'Brand', placeholder: 'Optional' })}</div>
      <datalist id="rx-sugg">${sugg.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <div class="grid2">${field({ name: 'strength', label: 'Strength', required: true, placeholder: 'e.g. 200 mg' })}${field({ name: 'form', label: 'Form', options: RX_FORMS, value: 'Tablet', required: true })}</div>
      <div class="grid2">${field({ name: 'dose', label: 'Dose', required: true, placeholder: 'e.g. 1 tablet' })}${field({ name: 'freq', label: 'How often', required: true, placeholder: 'e.g. twice a day after meals' })}</div>
      <div class="grid2">${field({ name: 'duration', label: 'How long', placeholder: 'e.g. 7 days' })}${field({ name: 'qty', label: 'Quantity', required: true, placeholder: 'e.g. 14' })}</div>
      ${field({ name: 'notes', label: 'Instructions', placeholder: 'e.g. Only when needed for pain' })}
      <div class="row" style="justify-content:flex-end"><button class="btn">${ic('plus')}Add medicine</button></div></form>
    <p class="small muted">Generic name required (Generics Act). Controlled medicines such as opioids and sedatives need a special paper prescription and can’t be added. Draft feature: needs legal review before real use.</p></div>`;
}
F.rxAdd = f => {
  const c = callById(f.dataset.id); if (!c || c.hostId !== S.user.id || consultOf(c)) return;
  const fd = validate(f, { generic: v => RX_BLOCK.test(v) ? 'Controlled medicines need a special paper prescription. Prescribe it outside AYO.' : '', brand: v => RX_BLOCK.test(v) ? 'Controlled medicines can’t be prescribed here.' : '' }); if (!fd) return;
  const g = k => (fd.get(k) || '').trim();
  callDraft(c).rx.push({ generic: g('generic'), brand: g('brand'), strength: g('strength'), form: fd.get('form'), dose: g('dose'), freq: g('freq'), duration: g('duration'), qty: g('qty'), notes: g('notes') });
  audit('Added a medicine to a draft prescription', c.patientId); saveDB(); redrawRx(c); toast('Added to the prescription');
};
A.rxRemove = d => { const c = callById(d.id); if (!c || c.hostId !== S.user.id || consultOf(c)) return; callDraft(c).rx.splice(Number(d.i), 1); saveDB(); redrawRx(c); };
function redrawRx(c) { if (S.modal && S.modal.type === 'cNote') openModal('cNote', { id: c.id }); else if (CALL.id === c.id) redraw(['panel']); }

/* ─── Signed documents (file name and size only in the prototype) ─── */
function docsPanelHTML(c) {
  const docs = DB.documents.filter(x => x.callId === c.id);
  return `<div class="stack">${docs.length ? `<div class="list">${docs.map(x => `<div class="li static">${ic('paperclip')}<span class="grow"><span class="t" style="display:block">${esc(x.name)}</span><span class="s" style="display:block">${esc(x.kind || 'Document')} · ${esc(x.size)} · ${x.vis === 'shared' ? 'Patient can see it' : 'Clinicians only'}</span></span></div>`).join('')}</div>` : '<p class="small muted">No documents yet.</p>'}
    <div><button class="btn" type="button" data-a="modal" data-m="cDoc" data-id="${c.id}">${ic('upload')}Upload a signed document</button></div>
    <p class="small muted">Signed prescriptions, medical certificates or lab requests (PDF or photo). Prototype: only the file name and size are kept.</p></div>`;
}
MODALS.cDoc = m => ({ title: 'Upload a signed document', body: `<form id="cdf" class="stack" data-submit="cDoc" data-id="${m.id}" novalidate>
    ${field({ name: 'kind', label: 'Document', options: ['Signed prescription', 'Medical certificate', 'Lab request', 'Other'], value: 'Medical certificate', required: true })}
    <div class="field"><label for="cd-file">File</label><input id="cd-file" class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required style="padding-top:8px"><span class="err" role="alert">Choose a file.</span></div>
    ${field({ name: 'vis', label: 'Who can see it', options: [{ v: 'shared', l: 'Patient and care team' }, { v: 'clinical', l: 'Clinicians only' }], value: 'shared', required: true })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="cdf">${ic('upload')}Upload</button>` });
F.cDoc = f => {
  const c = callById(f.dataset.id); if (!c || c.hostId !== S.user.id) return; const fd = validate(f); if (!fd) return; const file = fd.get('file');
  if (file.size > 10 * 1048576) return toast('That file is larger than 10 MB.', 'err');
  DB.documents.push({ id: uid('doc'), patientId: c.patientId, name: file.name, size: fmtSize(file.size), by: S.user.id, at: new Date().toISOString(), vis: fd.get('vis'), callId: c.id, kind: fd.get('kind') });
  audit(`Uploaded ${fd.get('kind').toLowerCase()} ${file.name}`, c.patientId);
  const o = ownerOf(c.patientId); if (consultOf(c) && fd.get('vis') === 'shared' && o) notify(o.id, `${S.user.name} added a document to your consultation: ${fd.get('kind')}`, { v: 'p_records', tab: 'documents' });
  saveDB(); toast('Uploaded ' + file.name);
  if (CALL.id === c.id && CALL.stage === 'in') { S.modal = null; renderModal(); CALL.panel = 'docs'; redraw(['panel']); }
  else if (consultOf(c)) openModal('consult', { id: c.consultId }); else openModal('cNote', { id: c.id });
};

/* ─── After the call: advice for the patient, the full note for the care team, the printable prescription ─── */
function consultAllowed(cs, u) {
  if (u.role === 'patient') { if (u.patientId !== cs.patientId || !(cs.kind === 'consult' || cs.shareWithPatient)) return false; if (!u.caregiver) return true; const g = careGrant(u); return !!(g && g.perms.progress); }
  return cs.doctorId === u.id || recordShared(u, cs.patientId);
}
MODALS.consult = m => {
  const cs = DB.consults.find(x => x.id === m.id), u = S.user;
  if (!cs || !consultAllowed(cs, u)) { if (cs) { audit('Blocked access attempt', cs.patientId); saveDB(); } return { title: t('Consultation'), body: unauthorized() }; }
  const p = patient(cs.patientId), doc = user(cs.doctorId), isPat = u.role === 'patient';
  audit(isPat ? 'Viewed consultation advice' : 'Viewed consult note', p.id); saveDB();
  const docs = DB.documents.filter(x => x.callId === cs.callId && (!isPat || x.vis === 'shared'));
  const rxBtn = cs.rx && cs.rx.length ? `<div><button class="btn" data-a="modal" data-m="rx" data-id="${cs.id}">${ic('pill')}${t('View prescription')}</button></div>` : '';
  const docsHTML = docs.length ? `<div class="list card">${docs.map(x => `<div class="li static">${ic('paperclip')}<span class="grow"><span class="t" style="display:block">${esc(x.name)}</span><span class="s" style="display:block">${esc(t(x.kind || 'Document'))} · ${esc(x.size)}</span></span></div>`).join('')}</div>` : '';
  if (isPat) {
    const team = cs.kind === 'team', fu = !team ? t(FOLLOW_PT[cs.follow] || FOLLOW_PT.none, { n: cs.weeks || 2 }) : '';
    return { title: team ? t('Your care team met about your care') : t('Advice from {name}', { name: doc.name }), sub: esc(fmtStamp(cs.signedAt)),
      body: `<div class="stack"><section class="card pad"><p style="white-space:pre-wrap">${esc(team ? cs.patientSummary : cs.advice)}</p></section>
        ${fu ? `<div class="callout ${cs.follow === 'hospital' ? 'red' : 'blue'}">${ic(cs.follow === 'hospital' ? 'siren' : 'calendar')}<span class="txt"><b>${t('Next step')}:</b> ${esc(fu)}</span></div>` : ''}
        ${rxBtn}${docsHTML}<p class="small muted">${t('Questions about this advice? Message your care team.')}</p></div>`,
      foot: `${!team && cs.follow === 'consult' && can('visits') ? `<button class="btn" data-a="bookStart">${ic('calendar-plus')}${t('Book a follow-up')}</button>` : ''}<button class="btn primary" data-a="close">${t('Done')}</button>` };
  }
  return { title: cs.kind === 'team' ? 'Care-team meeting note' : 'Consult note', sub: esc(p.name + ' · ' + doc.name + ' · ' + fmtStamp(cs.signedAt)), wide: true,
    body: `<div class="stack"><dl class="kv">${NOTE_FIELDS[cs.kind].map(([k, l]) => `<dt>${l}</dt><dd style="white-space:pre-wrap">${esc(cs.note[k] || '–')}</dd>`).join('')}
      ${cs.kind === 'consult' ? `<dt>Advice to the patient</dt><dd style="white-space:pre-wrap">${esc(cs.advice)}</dd><dt>Follow-up</dt><dd>${esc((FOLLOW.find(x => x[0] === cs.follow) || FOLLOW[0])[1])}${cs.follow === 'consult' ? ', in ' + cs.weeks + ' weeks' : ''}</dd>`
        : `<dt>Shared with the patient</dt><dd style="white-space:pre-wrap">${cs.shareWithPatient ? esc(cs.patientSummary) : 'No. Their history shows only that the team met.'}</dd>`}
      <dt>In the call</dt><dd>${esc((cs.attendees || []).map(nameOf).join(', ') || '–')}</dd></dl>
      ${cs.aiUsed ? `<p class="small muted">${ic('sparkles')} Drafted with the AI notetaker and checked by ${esc(doc.name)}. The transcript was deleted when the note was signed.</p>` : ''}
      ${rxBtn}${docsHTML}${cs.doctorId === u.id ? `<div><button class="btn" data-a="modal" data-m="cDoc" data-id="${cs.callId}">${ic('upload')}Upload a signed document</button></div>` : ''}</div>`,
    foot: `<button class="btn primary" data-a="close">Done</button>` };
};
MODALS.rx = m => {
  const cs = DB.consults.find(x => x.id === m.id), u = S.user;
  if (!cs || !cs.rx.length || !consultAllowed(cs, u)) return { title: t('Prescription'), body: unauthorized() };
  const doc = user(cs.doctorId), p = patient(cs.patientId), lic = doc.license || {};
  audit('Viewed prescription ' + cs.rxNo, p.id); saveDB();
  return { title: t('Prescription'), sub: esc(cs.rxNo), wide: true,
    body: `<div class="rx-sheet"><div class="rx-wm" aria-hidden="true">PROTOTYPE · NOT VALID FOR DISPENSING</div>
      <header><b style="font-size:17px">${esc(doc.name)}</b><div class="small">${esc(doc.title)}</div><div class="small">PRC Lic. No. ${esc(lic.prc || '–')} · PTR No. ${esc(lic.ptr || '–')}</div><div class="small">AYO online consultation · ${esc(fmtDate(cs.signedAt, { month: 'long', day: 'numeric', year: 'numeric' }))}</div></header>
      <hr class="divider"><div class="rx-pt"><span><b>${t('Patient')}:</b> ${esc(p.name)}</span><span><b>${t('Age')}:</b> ${age(p.dob)}</span><span><b>${t('Sex')}:</b> ${esc(t(p.sex))}</span><span><b>${t('Address')}:</b> ${esc([p.address.brgy, p.address.city].filter(Boolean).join(', '))}</span></div>
      <div class="rx-symbol" aria-hidden="true">℞</div>
      <ol class="rx-items">${cs.rx.map(x => `<li><b>${esc(x.generic)}</b>${x.brand ? ` (${esc(x.brand)})` : ''} ${esc(x.strength)} ${esc(t(x.form))} <span class="muted">#${esc(x.qty)}</span><div class="small">Sig: ${esc(x.dose)}, ${esc(x.freq)}${x.duration ? ', ' + esc(x.duration) : ''}${x.notes ? '. ' + esc(x.notes) : ''}</div></li>`).join('')}</ol>
      <footer><div class="rx-sign">${esc(doc.name)}<div class="small muted">${t('Signed electronically')} · ${esc(fmtStamp(cs.signedAt))}</div></div></footer></div>
      <p class="small muted">${t('Prototype only: not valid for buying medicines. E-prescriptions need legal review before real use.')}</p>`,
    foot: `<button class="btn" data-a="close">${t('Close')}</button><button class="btn primary" data-a="printRx">${ic('printer')}${t('Print')}</button>` };
};
A.printRx = () => { document.body.classList.add('print-rx'); const done = () => { document.body.classList.remove('print-rx'); window.removeEventListener('afterprint', done); }; window.addEventListener('afterprint', done); window.print(); };

/* Draft translations for online consultations and care-team meetings. Native-speaker and clinical review required before launch. */
Object.assign(DICT.ceb, {
  "A video call with a doctor in the AYO network.": "Video call uban sa doktor sa AYO network.",
  "AI notes": "AI notes",
  "AI notes allowed for this call": "Gitugotan ang AI notes niini nga tawag",
  "AI notes allowed in care-team meetings": "Gitugotan ang AI notes sa mga miting sa grupo sa pag-atiman",
  "AI notes turned off for this call": "Gipalong ang AI notes niini nga tawag",
  "AI notes turned off in care-team meetings": "Gipalong ang AI notes sa mga miting sa grupo sa pag-atiman",
  "AI notetaker on": "Naka-on ang AI notetaker",
  "Address": "Adres",
  "Admit": "Pasudlon",
  "Advice and prescriptions from online consultations appear here.": "Makita dinhi ang tambag ug reseta gikan sa online nga konsulta.",
  "Advice from {name}": "Tambag gikan kang {name}",
  "Age": "Edad",
  "Allow AI notes during the call": "Tugoti ang AI notes samtang sa tawag",
  "Allow AI notes in care-team meetings": "Tugoti ang AI notes sa mga miting sa grupo sa pag-atiman",
  "Allowed": "Gitugotan",
  "Also invited": "Gidapit usab",
  "An AI listens and drafts notes for the doctor to check. You can change this until the call.": "Maminaw ang AI ug mohimo og draft sa notes nga susihon sa doktor. Mausab nimo kini hangtod sa tawag.",
  "Ask for a phone call instead": "Pangayo og tawag sa telepono hinuon",
  "Attachment": "Gilakip",
  "Book": "Pag-book",
  "Book a follow-up": "Pag-book og follow-up",
  "Book an online consultation": "Pag-book og online nga konsulta",
  "Book another online consultation in about {n} weeks.": "Pag-book og laing online nga konsulta human sa mga {n} ka semana.",
  "Book consultation": "I-book ang konsulta",
  "Booked": "Na-book na",
  "Booked. We’ll remind you before the call.": "Na-book na. Pahinumdoman ka namo sa dili pa ang tawag.",
  "Call cancelled": "Gikansela ang tawag",
  "Camera": "Camera",
  "Camera off": "Naka-off ang camera",
  "Cancel call": "Kanselahon ang tawag",
  "Cancel this call?": "Kanselahon kini nga tawag?",
  "Choose a time": "Pili og oras",
  "Confirm your consultation": "Kumpirmaha ang imong konsulta",
  "Consultation": "Konsulta",
  "Consultations": "Mga konsulta",
  "Continue home therapy with your therapist.": "Padayona ang therapy sa balay uban sa imong therapist.",
  "Day": "Adlaw",
  "Demo call": "Demo nga tawag",
  "Demo participant": "Demo nga kauban",
  "Demo: everyone else in this call is simulated. Your camera and microphone stay on this device.": "Demo: ang tanang uban pa niini nga tawag gi-simulate lang. Ang imong camera ug mikropono magpabilin niini nga device.",
  "Demo: the doctor and the others in the call are simulated.": "Demo: gi-simulate lang ang doktor ug ang uban pa sa tawag.",
  "Doctor": "Doktor",
  "Document": "Dokumento",
  "End the call for everyone": "Tapuson ang tawag para sa tanan",
  "Everyone invited will be told.": "Pahibaw-on ang tanang gidapit.",
  "Family": "Pamilya",
  "For example: my knee swells in the evening": "Pananglitan: mohubag ang akong tuhod sa gabii",
  "Free during the AYO pilot. Demo: the other people in the call are simulated.": "Libre samtang sa AYO pilot. Demo: gi-simulate lang ang ubang tawo sa tawag.",
  "From the patient": "Gikan sa pasyente",
  "Go to a hospital emergency room now.": "Adto dayon sa emergency room sa ospital.",
  "I understand and agree to consult by video.": "Nakasabot ko ug miuyon nga magkonsulta pinaagi sa video.",
  "Invite my therapist {name} to join": "Dapita ang akong therapist nga si {name}",
  "Invite {name} to join": "Dapita si {name}",
  "Join": "Moapil",
  "Join call": "Moapil sa tawag",
  "Join now": "Moapil karon",
  "Lab request": "Hangyo sa lab",
  "Leave": "Mobiya",
  "Leave the call": "Mobiya sa tawag",
  "Medical certificate": "Medical certificate",
  "Microphone": "Mikropono",
  "Mute microphone": "I-mute ang mikropono",
  "Needs a note": "Kinahanglan og note",
  "Next free time: {when}": "Sunod nga libre nga oras: {when}",
  "Next step": "Sunod nga lakang",
  "No camera or microphone was found. You can still join and listen, or ask for a phone call.": "Walay nakit-ang camera o mikropono. Makaapil ka gihapon ug maminaw, o mangayo og tawag sa telepono.",
  "No consultations yet": "Wala pay konsulta",
  "No doctors are taking online consultations right now": "Walay doktor nga nagdawat og online nga konsulta karon",
  "No follow-up needed.": "Dili na kinahanglan ang follow-up.",
  "No free times in the next 2 weeks": "Walay libre nga oras sa sunod 2 ka semana",
  "Not allowed": "Dili gitugotan",
  "Not shared. The doctor sees only this booking.": "Wala gipaambit. Kini lang nga booking ang makita sa doktor.",
  "Online consultation": "Online nga konsulta",
  "Online consultation consent given {date}.": "Gihatag ang pagtugot sa online nga konsulta {date}.",
  "Online consultation with {name}": "Online nga konsulta uban kang {name}",
  "Online consultations": "Mga online nga konsulta",
  "Online consultations are free during the AYO pilot.": "Libre ang online nga konsulta samtang sa AYO pilot.",
  "Online consultations happen by video. The doctor can’t examine you fully and may ask you to see a doctor in person or go to a hospital. AYO protects your information under the Data Privacy Act of 2012.": "Ang online nga konsulta pinaagi sa video. Dili ka masusi og hingpit sa doktor ug basin hangyoon ka nga magpatan-aw sa doktor nga personal o moadto sa ospital. Gipanalipdan sa AYO ang imong impormasyon ubos sa Data Privacy Act of 2012.",
  "Photo or document for the doctor": "Litrato o dokumento para sa doktor",
  "Prescription": "Reseta",
  "Present your screen": "Ipakita ang imong screen",
  "Print": "I-print",
  "Prototype only: not valid for buying medicines. E-prescriptions need legal review before real use.": "Prototype lang: dili magamit sa pagpalit og tambal. Kinahanglan pa susihon sa legal ang e-reseta una gamiton.",
  "Questions about this advice? Message your care team.": "Naa kay pangutana bahin niini nga tambag? Pag-mensahe sa imong grupo sa pag-atiman.",
  "Ready to join?": "Andam na ka moapil?",
  "Rejoin": "Moapil pag-usab",
  "Requested": "Gihangyo",
  "Save mobile data is on, so your camera starts off.": "Naka-on ang Save mobile data, mao nga naka-off ang imong camera sa sugod.",
  "Screen sharing isn’t available here.": "Dili magamit dinhi ang pagpakita sa screen.",
  "See the doctor’s advice": "Tan-awa ang tambag sa doktor",
  "See your doctor in person.": "Magpatan-aw sa imong doktor nga personal.",
  "Share my AYO record with the doctor": "Ipaambit ang akong AYO record sa doktor",
  "Shared with the doctor for this consultation": "Gipaambit sa doktor para niini nga konsulta",
  "Signed electronically": "Gipirmahan sa elektronik nga paagi",
  "Signed prescription": "Pinirmahan nga reseta",
  "Speak to test your microphone.": "Pagsulti aron sulayan ang imong mikropono.",
  "Start call": "Sugdi ang tawag",
  "Starting camera…": "Gisugdan ang camera…",
  "Starts at {time}. You can join now and wait for the doctor.": "Magsugod sa {time}. Makaapil ka na karon ug maghulat sa doktor.",
  "Stay on this screen. The call opens by itself.": "Pabilin niini nga screen. Moabli ra ang tawag.",
  "Stop AI notes": "Hunonga ang AI notes",
  "Stop presenting": "Hunonga ang pagpakita",
  "Talk to a doctor by video without leaving home. Free during the pilot.": "Pakigsulti sa doktor pinaagi sa video bisan wala mogawas sa balay. Libre samtang sa pilot.",
  "Tell the doctor briefly why you are booking.": "Isulti sa mubo sa doktor kung nganong nag-book ka.",
  "That time was just taken. Choose another.": "Nakuha na kana nga oras. Pili og lain.",
  "The call has ended": "Natapos na ang tawag",
  "The camera couldn’t start.": "Wala nakasugod ang camera.",
  "The camera isn’t available, so you’ll join with your voice only.": "Dili magamit ang camera, mao nga tingog lang nimo ang moapil.",
  "The doctor has started the call.": "Gisugdan na sa doktor ang tawag.",
  "This browser can’t use a camera here. Try Chrome, or ask for a phone call.": "Dili makagamit og camera kini nga browser dinhi. Sulayi ang Chrome, o mangayo og tawag sa telepono.",
  "This call has ended.": "Natapos na kini nga tawag.",
  "This call isn’t open. You can join from 10 minutes before the start time.": "Dili pa abli kini nga tawag. Makaapil ka gikan 10 minutos sa dili pa ang oras sa pagsugod.",
  "Time": "Oras",
  "Times are in Philippine time. Each consultation is {n} minutes.": "Ang mga oras sa oras sa Pilipinas. Matag konsulta {n} ka minutos.",
  "Turn camera off": "Palonga ang camera",
  "Turn camera on": "I-on ang camera",
  "Unmute microphone": "I-unmute ang mikropono",
  "View prescription": "Tan-awa ang reseta",
  "Visit notes, progress, vital signs and medicines, for this consultation only.": "Mga note sa bisita, progreso, vital signs ug tambal, para lang niini nga konsulta.",
  "Waiting for {name} to let you in": "Naghulat nga pasudlon ka ni {name}",
  "What would you like to talk about?": "Unsa ang gusto nimong hisgutan?",
  "With {name}": "Uban kang {name}",
  "You": "Ikaw",
  "You are presenting": "Nagpakita ka sa imong screen",
  "You can join from 10 minutes before the start time.": "Makaapil ka gikan 10 minutos sa dili pa ang oras sa pagsugod.",
  "You can’t join this call.": "Dili ka makaapil niini nga tawag.",
  "You left the call": "Mibiya ka sa tawag",
  "Your browser blocked the camera and microphone. Allow them in the browser settings, then try again.": "Gibabagan sa imong browser ang camera ug mikropono. Tugoti sila sa settings sa browser, unya sulayi pag-usab.",
  "Your care team met about your care": "Nagmiting ang imong grupo sa pag-atiman bahin sa imong pag-atiman",
  "Your doctor": "Imong doktor",
  "Your doctor and therapist may use an AI to draft notes when they meet about your care. They check every note.": "Mahimong mogamit og AI ang imong doktor ug therapist sa paghimo og draft sa notes kung magmiting sila bahin sa imong pag-atiman. Susihon nila ang matag note.",
  "Your record": "Imong record",
  "You’re offline. Connect to the internet to join the call.": "Offline ka. Pagkonektar sa internet aron makaapil sa tawag.",
  "invited": "gidapit",
  "{name} has been asked to call you on {phone}.": "Gihangyo si {name} nga tawagan ka sa {phone}.",
  "{name} is waiting": "Naghulat si {name}",
  "{name} is waiting to join": "Naghulat si {name} nga makaapil",
  "{name} joined": "Miapil si {name}",
  "{name} left": "Mibiya si {name}",
  "{name} let you in": "Gipasulod ka ni {name}",
  "Online consultation booked with {x}": "Na-book ang online nga konsulta uban kang {x}",
  "Online consultation with {x} completed": "Nahuman ang online nga konsulta uban kang {x}",
  "Doctor’s advice added by {x}": "Gidugang ni {x} ang tambag sa doktor",
  "Prescription issued by {x}": "Reseta nga gihatag ni {x}"
});
Object.assign(DICT.fil, {
  "A video call with a doctor in the AYO network.": "Video call kasama ang doktor sa AYO network.",
  "AI notes": "AI notes",
  "AI notes allowed for this call": "Pinayagan ang AI notes sa tawag na ito",
  "AI notes allowed in care-team meetings": "Pinayagan ang AI notes sa mga pulong ng grupo ng pangangalaga",
  "AI notes turned off for this call": "Pinatay ang AI notes sa tawag na ito",
  "AI notes turned off in care-team meetings": "Pinatay ang AI notes sa mga pulong ng grupo ng pangangalaga",
  "AI notetaker on": "Naka-on ang AI notetaker",
  "Address": "Address",
  "Admit": "Papasukin",
  "Advice and prescriptions from online consultations appear here.": "Makikita rito ang payo at reseta mula sa online na konsulta.",
  "Advice from {name}": "Payo mula kay {name}",
  "Age": "Edad",
  "Allow AI notes during the call": "Payagan ang AI notes habang nasa tawag",
  "Allow AI notes in care-team meetings": "Payagan ang AI notes sa mga pulong ng grupo ng pangangalaga",
  "Allowed": "Pinapayagan",
  "Also invited": "Inimbita rin",
  "An AI listens and drafts notes for the doctor to check. You can change this until the call.": "Makikinig ang AI at gagawa ng draft ng notes na susuriin ng doktor. Mababago mo ito hanggang sa tawag.",
  "Ask for a phone call instead": "Humiling ng tawag sa telepono sa halip",
  "Attachment": "Kalakip",
  "Book": "Mag-book",
  "Book a follow-up": "Mag-book ng follow-up",
  "Book an online consultation": "Mag-book ng online na konsulta",
  "Book another online consultation in about {n} weeks.": "Mag-book ng isa pang online na konsulta pagkalipas ng mga {n} linggo.",
  "Book consultation": "I-book ang konsulta",
  "Booked": "Naka-book",
  "Booked. We’ll remind you before the call.": "Naka-book na. Paaalalahanan ka namin bago ang tawag.",
  "Call cancelled": "Kinansela ang tawag",
  "Camera": "Camera",
  "Camera off": "Naka-off ang camera",
  "Cancel call": "Kanselahin ang tawag",
  "Cancel this call?": "Kanselahin ang tawag na ito?",
  "Choose a time": "Pumili ng oras",
  "Confirm your consultation": "Kumpirmahin ang iyong konsulta",
  "Consultation": "Konsulta",
  "Consultations": "Mga konsulta",
  "Continue home therapy with your therapist.": "Ituloy ang therapy sa bahay kasama ang iyong therapist.",
  "Day": "Araw",
  "Demo call": "Demo na tawag",
  "Demo participant": "Demo na kalahok",
  "Demo: everyone else in this call is simulated. Your camera and microphone stay on this device.": "Demo: kunwari lang ang lahat ng iba pa sa tawag na ito. Mananatili sa device na ito ang iyong camera at mikropono.",
  "Demo: the doctor and the others in the call are simulated.": "Demo: kunwari lang ang doktor at ang iba pa sa tawag.",
  "Doctor": "Doktor",
  "Document": "Dokumento",
  "End the call for everyone": "Tapusin ang tawag para sa lahat",
  "Everyone invited will be told.": "Sasabihan ang lahat ng inimbita.",
  "Family": "Pamilya",
  "For example: my knee swells in the evening": "Halimbawa: namamaga ang tuhod ko sa gabi",
  "Free during the AYO pilot. Demo: the other people in the call are simulated.": "Libre habang AYO pilot. Demo: kunwari lang ang ibang tao sa tawag.",
  "From the patient": "Mula sa pasyente",
  "Go to a hospital emergency room now.": "Pumunta ngayon sa emergency room ng ospital.",
  "I understand and agree to consult by video.": "Naiintindihan ko at pumapayag akong magpakonsulta sa video.",
  "Invite my therapist {name} to join": "Imbitahan ang aking therapist na si {name}",
  "Invite {name} to join": "Imbitahan si {name}",
  "Join": "Sumali",
  "Join call": "Sumali sa tawag",
  "Join now": "Sumali ngayon",
  "Lab request": "Request sa lab",
  "Leave": "Umalis",
  "Leave the call": "Umalis sa tawag",
  "Medical certificate": "Medical certificate",
  "Microphone": "Mikropono",
  "Mute microphone": "I-mute ang mikropono",
  "Needs a note": "Kailangan ng note",
  "Next free time: {when}": "Susunod na bakanteng oras: {when}",
  "Next step": "Susunod na hakbang",
  "No camera or microphone was found. You can still join and listen, or ask for a phone call.": "Walang nakitang camera o mikropono. Makakasali ka pa rin at makikinig, o humiling ng tawag sa telepono.",
  "No consultations yet": "Wala pang konsulta",
  "No doctors are taking online consultations right now": "Walang doktor na tumatanggap ng online na konsulta ngayon",
  "No follow-up needed.": "Hindi na kailangan ng follow-up.",
  "No free times in the next 2 weeks": "Walang bakanteng oras sa susunod na 2 linggo",
  "Not allowed": "Hindi pinapayagan",
  "Not shared. The doctor sees only this booking.": "Hindi ibinahagi. Ang booking lang na ito ang makikita ng doktor.",
  "Online consultation": "Online na konsulta",
  "Online consultation consent given {date}.": "Ibinigay ang pahintulot sa online na konsulta noong {date}.",
  "Online consultation with {name}": "Online na konsulta kay {name}",
  "Online consultations": "Mga online na konsulta",
  "Online consultations are free during the AYO pilot.": "Libre ang online na konsulta habang AYO pilot.",
  "Online consultations happen by video. The doctor can’t examine you fully and may ask you to see a doctor in person or go to a hospital. AYO protects your information under the Data Privacy Act of 2012.": "Sa video ginagawa ang online na konsulta. Hindi ka lubusang masusuri ng doktor at maaaring hilingin sa iyong magpatingin nang personal o pumunta sa ospital. Pinoprotektahan ng AYO ang iyong impormasyon ayon sa Data Privacy Act of 2012.",
  "Photo or document for the doctor": "Larawan o dokumento para sa doktor",
  "Prescription": "Reseta",
  "Present your screen": "Ipakita ang iyong screen",
  "Print": "I-print",
  "Prototype only: not valid for buying medicines. E-prescriptions need legal review before real use.": "Prototype lang: hindi magagamit sa pagbili ng gamot. Kailangan pang suriin ng legal ang e-reseta bago gamitin.",
  "Questions about this advice? Message your care team.": "May tanong tungkol sa payong ito? Mag-mensahe sa iyong grupo ng pangangalaga.",
  "Ready to join?": "Handa ka nang sumali?",
  "Rejoin": "Sumali ulit",
  "Requested": "Hiniling",
  "Save mobile data is on, so your camera starts off.": "Naka-on ang Save mobile data, kaya naka-off muna ang iyong camera.",
  "Screen sharing isn’t available here.": "Hindi available dito ang pagbabahagi ng screen.",
  "See the doctor’s advice": "Tingnan ang payo ng doktor",
  "See your doctor in person.": "Magpatingin sa iyong doktor nang personal.",
  "Share my AYO record with the doctor": "Ibahagi ang aking AYO record sa doktor",
  "Shared with the doctor for this consultation": "Ibinahagi sa doktor para sa konsultang ito",
  "Signed electronically": "Pinirmahan nang elektroniko",
  "Signed prescription": "Pinirmahang reseta",
  "Speak to test your microphone.": "Magsalita para subukan ang iyong mikropono.",
  "Start call": "Simulan ang tawag",
  "Starting camera…": "Sinisimulan ang camera…",
  "Starts at {time}. You can join now and wait for the doctor.": "Magsisimula nang {time}. Puwede ka nang sumali ngayon at hintayin ang doktor.",
  "Stay on this screen. The call opens by itself.": "Manatili sa screen na ito. Kusang magbubukas ang tawag.",
  "Stop AI notes": "Itigil ang AI notes",
  "Stop presenting": "Itigil ang pagpapakita",
  "Talk to a doctor by video without leaving home. Free during the pilot.": "Kausapin ang doktor sa video nang hindi umaalis ng bahay. Libre habang pilot.",
  "Tell the doctor briefly why you are booking.": "Sabihin nang maikli sa doktor kung bakit ka nag-book.",
  "That time was just taken. Choose another.": "Nakuha na ang oras na iyon. Pumili ng iba.",
  "The call has ended": "Tapos na ang tawag",
  "The camera couldn’t start.": "Hindi nakapagsimula ang camera.",
  "The camera isn’t available, so you’ll join with your voice only.": "Hindi available ang camera, kaya boses mo lang ang sasali.",
  "The doctor has started the call.": "Sinimulan na ng doktor ang tawag.",
  "This browser can’t use a camera here. Try Chrome, or ask for a phone call.": "Hindi makagamit ng camera ang browser na ito rito. Subukan ang Chrome, o humiling ng tawag sa telepono.",
  "This call has ended.": "Tapos na ang tawag na ito.",
  "This call isn’t open. You can join from 10 minutes before the start time.": "Hindi pa bukas ang tawag na ito. Makakasali ka mula 10 minuto bago ang oras ng simula.",
  "Time": "Oras",
  "Times are in Philippine time. Each consultation is {n} minutes.": "Nasa oras ng Pilipinas ang mga oras. Bawat konsulta ay {n} minuto.",
  "Turn camera off": "Patayin ang camera",
  "Turn camera on": "Buksan ang camera",
  "Unmute microphone": "I-unmute ang mikropono",
  "View prescription": "Tingnan ang reseta",
  "Visit notes, progress, vital signs and medicines, for this consultation only.": "Mga note ng pagbisita, progreso, vital signs at gamot, para lang sa konsultang ito.",
  "Waiting for {name} to let you in": "Hinihintay na papasukin ka ni {name}",
  "What would you like to talk about?": "Ano ang gusto mong pag-usapan?",
  "With {name}": "Kasama si {name}",
  "You": "Ikaw",
  "You are presenting": "Ipinapakita mo ang iyong screen",
  "You can join from 10 minutes before the start time.": "Makakasali ka mula 10 minuto bago ang oras ng simula.",
  "You can’t join this call.": "Hindi ka makakasali sa tawag na ito.",
  "You left the call": "Umalis ka sa tawag",
  "Your browser blocked the camera and microphone. Allow them in the browser settings, then try again.": "Hinarang ng iyong browser ang camera at mikropono. Payagan ang mga ito sa settings ng browser, saka subukan ulit.",
  "Your care team met about your care": "Nagpulong ang iyong grupo ng pangangalaga tungkol sa iyong pangangalaga",
  "Your doctor": "Doktor mo",
  "Your doctor and therapist may use an AI to draft notes when they meet about your care. They check every note.": "Maaaring gumamit ng AI ang iyong doktor at therapist sa paggawa ng draft ng notes kapag nagpupulong sila tungkol sa iyong pangangalaga. Sinusuri nila ang bawat note.",
  "Your record": "Record mo",
  "You’re offline. Connect to the internet to join the call.": "Offline ka. Kumonekta sa internet para makasali sa tawag.",
  "invited": "inimbita",
  "{name} has been asked to call you on {phone}.": "Hiniling kay {name} na tawagan ka sa {phone}.",
  "{name} is waiting": "Naghihintay si {name}",
  "{name} is waiting to join": "Naghihintay si {name} na makasali",
  "{name} joined": "Sumali si {name}",
  "{name} left": "Umalis si {name}",
  "{name} let you in": "Pinapasok ka ni {name}",
  "Online consultation booked with {x}": "Naka-book ang online na konsulta kay {x}",
  "Online consultation with {x} completed": "Natapos ang online na konsulta kay {x}",
  "Doctor’s advice added by {x}": "Idinagdag ni {x} ang payo ng doktor",
  "Prescription issued by {x}": "Resetang ibinigay ni {x}"
});
