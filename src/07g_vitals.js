/* ═══════════ Vital signs and smart escalation ═══════════
   Readings (blood pressure, heart rate, oxygen, temperature, weight) entered by the patient or family,
   read from a Bluetooth device, or measured by the therapist at a visit.
   Fixed, per-patient limits decide the alert level. Nothing here diagnoses: the care team decides.
   Escalation: watch → care team notified. hold → rest, no exercises, therapist and doctor alerted,
   AYO team after 30 minutes without acknowledgement. urgent → also SOS card, AYO team at once and an SMS
   to the emergency contact (with the patient's consent). AYO team and clinic staff never see values. */

const LEVELS = ['ok', 'watch', 'hold', 'urgent'];
const LEVEL_LABEL = { ok: 'Normal', watch: 'Watch', hold: 'Hold', urgent: 'Urgent' };
const LEVEL_TONE = { ok: 'b-green', watch: 'b-amber', hold: 'b-red', urgent: 'b-red' };
const CONTEXTS = [['pre-exercise', 'Before exercise'], ['post-exercise', 'After exercise'], ['morning', 'Morning'], ['other', 'Other']];
const DEFAULT_LIMITS = { bpWatchSys: 160, bpWatchDia: 95, bpHoldSys: 180, bpHoldDia: 100, bpLowSys: 90, bpLowDia: 60, hrWatchHi: 110, hrUrgentHi: 130, hrWatchLo: 55, hrUrgentLo: 45, spo2Watch: 94, spo2Urgent: 90, tempWatch: 37.5, tempUrgent: 38.5, rrWatchHi: 24, rrUrgentHi: 30, rrWatchLo: 10, rrUrgentLo: 8 };
/* Respiration limits are proposed adult defaults for review by AYO's clinical lead before launch. */
const LIMIT_FIELDS = [
  ['Blood pressure', [['bpWatchSys', 'Watch above, systolic'], ['bpWatchDia', 'Watch above, diastolic'], ['bpHoldSys', 'Hold above, systolic'], ['bpHoldDia', 'Hold above, diastolic'], ['bpLowSys', 'Watch below, systolic'], ['bpLowDia', 'Watch below, diastolic']]],
  ['Resting heart rate', [['hrWatchHi', 'Watch above'], ['hrUrgentHi', 'Urgent above'], ['hrWatchLo', 'Watch below'], ['hrUrgentLo', 'Urgent below']]],
  ['Oxygen (SpO2)', [['spo2Watch', 'Watch below'], ['spo2Urgent', 'Urgent below']]],
  ['Temperature', [['tempWatch', 'Watch at or above'], ['tempUrgent', 'Urgent at or above']]],
  ['Breathing rate (breaths/min)', [['rrWatchHi', 'Watch above'], ['rrUrgentHi', 'Urgent above'], ['rrWatchLo', 'Watch below'], ['rrUrgentLo', 'Urgent below']]]
];
const VRANGE = { sys: [60, 260], dia: [30, 160], hr: [25, 250], spo2: [50, 100], rr: [4, 60], tempC: [33, 43], weightKg: [20, 300] };
/* Red-flag symptoms. "urgent" ones are 911 signs whatever the numbers; "up" ones raise the level by one. */
const SYMPTOMS = [['chest', 'Chest pain or pressure', 'urgent'], ['breath', 'Trouble breathing', 'urgent'], ['weak', 'New weakness, numbness or trouble speaking', 'urgent'], ['headache', 'Severe headache', 'up'], ['dizzy', 'Dizziness or feeling faint', 'up'], ['vision', 'Blurred vision', 'up']];
const RECHECK_MIN = 5, RECHECK_DEADLINE_MIN = 15, AYO_ESCALATE_MIN = 30;

function limitsOf(pid) { return Object.assign({}, DEFAULT_LIMITS, (DB.vitalLimits || {})[pid] || {}); }
function readingsOf(pid, days = 3650) { const from = Date.now() - days * 864e5; return (DB.vitals || []).filter(r => r.patientId === pid && new Date(r.at) >= from).sort((a, b) => a.at.localeCompare(b.at)); }
function todayReadings(pid) { const now = new Date().toISOString(); return readingsOf(pid, 2).filter(r => sameDay(r.at, now)); }
function lastValue(pid, k) { const r = readingsOf(pid).filter(x => x[k] != null).pop(); return r ? { v: r[k], at: r.at, r } : null; }
function alertsOf(pid) { return (DB.alerts || []).filter(a => a.patientId === pid).sort((a, b) => b.at.localeCompare(a.at)); }
function hasBpPrecaution(pid) { const r = referralOf(pid); return !!(r && /blood pressure/i.test(r.precautions || '')); }
function onBpMedicine(pid) { const p = patient(pid); return !!(p && /hypertension/i.test(p.history || '')); }
const lvlN = l => LEVELS.indexOf(l);
const maxLevel = (...ls) => LEVELS[Math.max(0, ...ls.map(lvlN))];

/* Fixed rules. Returns the level and one reason per value outside its limits. */
function classifyValues(r, L) {
  const out = [];
  const add = (k, level, code, lim) => out.push({ k, level, code, lim });
  if (r.sys != null || r.dia != null) {
    const s = r.sys ?? 0, d = r.dia ?? 0;
    if (s > L.bpHoldSys || d > L.bpHoldDia) add('bp', 'hold', 'bpHold', `${L.bpHoldSys}/${L.bpHoldDia}`);
    else if (s > L.bpWatchSys || d > L.bpWatchDia) add('bp', 'watch', 'bpHigh', `${L.bpWatchSys}/${L.bpWatchDia}`);
    else if ((r.sys != null && s < L.bpLowSys) || (r.dia != null && d < L.bpLowDia)) add('bp', 'watch', 'bpLow', `${L.bpLowSys}/${L.bpLowDia}`);
  }
  if (r.hr != null) {
    if (r.hr > L.hrUrgentHi) add('hr', 'urgent', 'hrHigh', L.hrUrgentHi); else if (r.hr < L.hrUrgentLo) add('hr', 'urgent', 'hrLow', L.hrUrgentLo);
    else if (r.hr > L.hrWatchHi) add('hr', 'watch', 'hrHigh', L.hrWatchHi); else if (r.hr < L.hrWatchLo) add('hr', 'watch', 'hrLow', L.hrWatchLo);
  }
  if (r.spo2 != null) { if (r.spo2 < L.spo2Urgent) add('spo2', 'urgent', 'spo2Low', L.spo2Urgent); else if (r.spo2 < L.spo2Watch) add('spo2', 'watch', 'spo2Low', L.spo2Watch); }
  if (r.rr != null) {
    if (r.rr > L.rrUrgentHi) add('rr', 'urgent', 'rrHigh', L.rrUrgentHi); else if (r.rr < L.rrUrgentLo) add('rr', 'urgent', 'rrLow', L.rrUrgentLo);
    else if (r.rr > L.rrWatchHi) add('rr', 'watch', 'rrHigh', L.rrWatchHi); else if (r.rr < L.rrWatchLo) add('rr', 'watch', 'rrLow', L.rrWatchLo);
  }
  if (r.tempC != null) { if (r.tempC >= L.tempUrgent) add('tempC', 'urgent', 'tempHigh', L.tempUrgent); else if (r.tempC >= L.tempWatch) add('tempC', 'watch', 'tempHigh', L.tempWatch); }
  return { level: maxLevel('ok', ...out.map(x => x.level)), reasons: out };
}
function classify(r, L) {
  const v = classifyValues(r, L), sy = (r.symptoms || []).map(k => SYMPTOMS.find(s => s[0] === k)).filter(Boolean);
  let level = v.level;
  if (sy.some(s => s[2] === 'urgent')) level = 'urgent';
  else if (sy.some(s => s[2] === 'up')) level = LEVELS[Math.min(3, Math.max(1, lvlN(level) + 1))];
  return { level, numLevel: v.level, reasons: v.reasons, redFlag: sy.length > 0 };
}
/* A high reading without red-flag symptoms is measured again after 5 minutes before anyone is alerted.
   Exception: very low oxygen with symptoms goes straight through. */
function needsRecheck(c) { return lvlN(c.level) >= 2 && !c.redFlag; }

const fmtBP = r => r.sys != null && r.dia != null ? `${r.sys}/${r.dia}` : r.sys != null ? `${r.sys}/–` : '';
function valuesText(r) {
  return [fmtBP(r) && `BP ${fmtBP(r)}`, r.hr != null && `HR ${r.hr}`, r.spo2 != null && `SpO2 ${r.spo2}%`, r.rr != null && `RR ${r.rr}/min`, r.tempC != null && `${r.tempC} °C`, r.weightKg != null && `${r.weightKg} kg`].filter(Boolean).join(' · ');
}
/* Clinician wording for one reason */
function reasonText(x, r) {
  const m = { bpHold: `Blood pressure ${fmtBP(r)} above the hold limit ${x.lim}`, bpHigh: `Blood pressure ${fmtBP(r)} above ${x.lim}`, bpLow: `Blood pressure ${fmtBP(r)} below ${x.lim}`,
    hrHigh: `Heart rate ${r.hr} above ${x.lim}`, hrLow: `Heart rate ${r.hr} below ${x.lim}`, spo2Low: `Oxygen ${r.spo2}% below ${x.lim}%`, rrHigh: `Breathing rate ${r.rr}/min above ${x.lim}`, rrLow: `Breathing rate ${r.rr}/min below ${x.lim}`, tempHigh: `Temperature ${r.tempC} °C at or above ${x.lim} °C` };
  return m[x.code] || x.code;
}
const SHORT_REASON = { bpHold: 'blood pressure above the hold limit', bpHigh: 'blood pressure high', bpLow: 'blood pressure low', hrHigh: 'heart rate high', hrLow: 'heart rate low', spo2Low: 'oxygen low', rrHigh: 'breathing fast', rrLow: 'breathing slow', tempHigh: 'temperature high' };
/* Patient wording: plain language, no numbers beyond what they typed */
function patientResult(level) {
  return {
    ok: t('Your readings look normal.'),
    watch: t('A little outside your usual range. Your care team has been told and will check it.'),
    hold: t('Rest today and skip your exercises. Your therapist and doctor have been told and will contact you.'),
    urgent: t('Call 911 now if you feel unwell. Your care team and emergency contact are being told.')
  }[level];
}

/* ─── Seed: about 14 days of readings for the two patients in active care ─── */
function seedVitals(db) {
  const vit = [], alerts = [], sms = [];
  const at = (d, h, m = 0) => dAt(-d, h, m);
  const R = (pid, by, when, o) => { const r = Object.assign({ id: uid('vs'), patientId: pid, at: when, by, source: 'manual', context: 'morning', symptoms: [], demo: true }, o); vit.push(r); return r; };
  // Ramon: controlled hypertension, steady readings, weight once a week
  for (let d = 14; d >= 1; d--) {
    const w = (d * 7) % 5;
    R('p1', d % 4 === 0 ? 'u_fam1' : 'u_pat1', at(d, 7, 20 + w), { sys: 126 + w * 2 + (d % 3), dia: 78 + w, hr: 68 + (d % 5), spo2: 97 + (d % 2), rr: 15 + (d % 3), weightKg: d % 7 === 0 ? 78.4 - (14 - d) * 0.05 : null, meds: 'yes', source: d % 3 === 0 ? 'bluetooth' : 'manual', device: d % 3 === 0 ? 'Omron BP7150 (demo)' : undefined });
  }
  // Lourdes: post-stroke, BP precaution. Mostly 130s-150s before exercise, one hold episode 4 days ago, a watch reading yesterday.
  for (let d = 14; d >= 1; d--) {
    if (d === 4) continue;
    R('p2', 'u_pat2', at(d, 8, 5 + (d % 4) * 5), { context: 'pre-exercise', sys: 134 + ((d * 5) % 14), dia: 82 + (d % 6), hr: 72 + (d % 7), spo2: 96 + (d % 3 === 0 ? 0 : 1), rr: 16 + (d % 4), meds: 'yes' });
  }
  const y = vit.find(r => r.patientId === 'p2' && sameDay(r.at, at(1, 8))); Object.assign(y, { sys: 164, dia: 96 });
  alerts.push({ id: uid('al'), patientId: 'p2', readingId: y.id, at: y.at, level: 'watch', status: 'acked', reasons: classifyValues(y, DEFAULT_LIMITS).reasons, notified: [{ to: 'u_pt1', at: y.at }, { to: 'u_doc2', at: y.at }], ackBy: 'u_pt1', ackAt: at(1, 9, 40), outcome: 'Reviewed. Rechecked by phone at 9:30 (148/90). Will review medicines with Dr. Go at Thursday visit.', demo: true });
  const e1 = R('p2', 'u_pat2', at(4, 8, 10), { context: 'pre-exercise', sys: 186, dia: 104, hr: 84, spo2: 97, meds: 'no' });
  const e2 = R('p2', 'u_pat2', at(4, 8, 17), { context: 'pre-exercise', sys: 182, dia: 101, hr: 80, meds: 'no', recheckOf: e1.id });
  R('p2', 'u_pat2', at(4, 15, 30), { context: 'other', sys: 148, dia: 88, hr: 76, meds: 'yes' });
  alerts.push({ id: uid('al'), patientId: 'p2', readingId: e1.id, recheckId: e2.id, at: e1.at, level: 'hold', status: 'acked', reasons: classifyValues(e2, DEFAULT_LIMITS).reasons,
    notified: [{ to: 'u_pt1', at: e2.at }, { to: 'u_doc2', at: e2.at }], ackBy: 'u_pt1', ackAt: at(4, 8, 29), outcome: 'Called patient. Missed losartan this morning, took it now. No symptoms. Advised rest and no exercise today, re-check this afternoon (148/88 at 3:30 PM).', demo: true });
  // Today: an unanswered hold for Lourdes, escalated to the AYO team after 30 minutes
  const t0 = new Date(Date.now() - 58 * 60e3), t1 = new Date(t0.getTime() + 6 * 60e3);
  const h1 = R('p2', 'u_pat2', t0.toISOString(), { context: 'pre-exercise', sys: 184, dia: 102, hr: 88, spo2: 96, meds: 'yes', symptoms: [] });
  const h2 = R('p2', 'u_pat2', t1.toISOString(), { context: 'pre-exercise', sys: 183, dia: 100, hr: 86, meds: 'yes', recheckOf: h1.id });
  alerts.push({ id: uid('al'), patientId: 'p2', readingId: h1.id, recheckId: h2.id, at: h1.at, level: 'hold', status: 'open', reasons: classifyValues(h2, DEFAULT_LIMITS).reasons,
    notified: [{ to: 'u_pt1', at: h2.at }, { to: 'u_doc2', at: h2.at }], escalatedAyoAt: new Date(t1.getTime() + AYO_ESCALATE_MIN * 60e3).toISOString(), opsLog: [], demo: true });
  sms.push({ id: uid('sm'), patientId: 'p2', to: '0917 555 0110', name: 'Mark Abellana', kind: 'test', text: 'AYO test message: this is how an urgent health alert for Lourdes Abellana would look. No action needed.', at: at(30, 10), demo: true });
  db.vitals = vit; db.alerts = alerts; db.sms = sms; db.vitalLimits = {};
  db.patients.filter(p => ['p1', 'p2'].includes(p.id)).forEach(p => { p.consent.smsEmergency = true; });
  db.notifications.push({ id: uid('n'), userId: 'u_pt1', text: 'Vitals hold: Lourdes Abellana, blood pressure above the hold limit', at: h2.at, read: false, go: { v: 't_patient', id: 'p2', tab: 'vitals' } });
  db.notifications.push({ id: uid('n'), userId: 'u_doc2', text: 'Vitals hold: Lourdes Abellana, blood pressure above the hold limit', at: h2.at, read: false, go: { v: 'd_patient', id: 'p2', tab: 'vitals' } });
  db.notifications.push({ id: uid('n'), userId: 'u_adm1', text: 'Alert waiting 30 minutes: Lourdes Abellana. Call her therapist.', at: alerts[2].escalatedAyoAt, read: false, go: { v: 'a_alerts' } });
  return db;
}

/* ─── Escalation engine ─── */
function careTeamOf(pid) { const r = referralOf(pid); return r ? [r.providerId, r.physicianId].filter(Boolean) : []; }
function admins() { return DB.users.filter(u => u.role === 'admin').map(u => u.id); }
/* Patient-side notifications: the patient, plus family members who may see vitals */
function notifyPatientSide(pid, text, famText) {
  const pu = DB.users.find(u => u.role === 'patient' && !u.caregiver && u.patientId === pid);
  if (pu) DB.notifications.push({ id: uid('n'), userId: pu.id, text, at: new Date().toISOString(), read: false, go: { v: 'p_home' } });
  ((patient(pid).careCircle) || []).filter(c => c.status === 'active' && c.userId && c.perms.vitals).forEach(c => DB.notifications.push({ id: uid('n'), userId: c.userId, text: famText, at: new Date().toISOString(), read: false, go: { v: 'p_home' } }));
}
function clinicianGo(uid_, pid) { const u = user(uid_); return u && u.role === 'physician' ? { v: 'd_patient', id: pid, tab: 'vitals' } : { v: 't_patient', id: pid, tab: 'vitals' }; }
function sendSms(pid, kind, text) {
  const p = patient(pid), e = p.emergency; if (!e || !e.phone) return null;
  const m = { id: uid('sm'), patientId: pid, to: e.phone, name: e.name, kind, text, at: new Date().toISOString(), demo: true };
  DB.sms.push(m); return m;
}
/* Sends the alert to the right people for its level. Runs at once, or from the outbox when the phone was offline. */
function escalate(a, why = '') {
  const p = patient(a.patientId), now = new Date().toISOString(), lvl = a.level, label = LEVEL_LABEL[lvl];
  const r = DB.vitals.find(x => x.id === (a.recheckId || a.readingId)) || {};
  const what = a.reasons.length ? SHORT_REASON[a.reasons[0].code] : (r.symptoms || []).length ? 'red-flag symptom reported' : 'reading outside limits';
  a.status = a.status === 'acked' ? 'acked' : 'open'; a.notified = a.notified || []; a.sentAt = now;
  careTeamOf(a.patientId).forEach(id => { notify(id, `Vitals ${label.toLowerCase()}: ${p.name}, ${what.toLowerCase()}${why ? ' (' + why + ')' : ''}`, clinicianGo(id, p.id)); a.notified.push({ to: id, at: now }); });
  logEvent(p.id, 'vitals', `${label} alert sent to the care team: ${valuesText(r)}`, ['provider', 'physician'], 'activity', lvl === 'watch' ? 'amber' : 'red');
  if (lvl === 'urgent') {
    admins().forEach(id => notify(id, `Urgent alert: ${p.name}. Make sure the care team has it.`, { v: 'a_alerts' }));
    a.escalatedAyoAt = now;
    if (p.consent && p.consent.smsEmergency) { const m = sendSms(p.id, 'urgent', `AYO alert: ${firstName(p.name)} reported an urgent health reading at ${fmtTime(now)}. Please check on ${firstName(p.name)} now. If they are unwell, call 911.`); if (m) a.smsId = m.id; }
  }
  if (lvl !== 'watch') notifyPatientSide(p.id, t('Your care team has your reading and will contact you.'), t('{name}’s care team has the reading and will contact {name}.', { name: firstName(p.name) }));
  audit(`Vitals ${label.toLowerCase()} alert sent`, p.id);
}
function dispatchAlert(a, why) {
  if (!NET.online) { a.status = 'queued'; DB.outbox.push({ id: uid('ob'), kind: 'alert', payload: { alertId: a.id, why }, at: new Date().toISOString() }); return false; }
  escalate(a, why); return true;
}
/* Time-based steps: missed re-checks go through with the first reading; unanswered holds reach the AYO team. */
let _escT = 0;
function runEscalations(force) {
  if (!DB || !DB.alerts || (!force && Date.now() - _escT < 20000)) return; _escT = Date.now();
  let changed = false; const now = Date.now();
  DB.alerts.forEach(a => {
    if (a.status === 'recheck' && now > new Date(a.recheckDeadline).getTime()) { a.recheckMissed = true; changed = true; dispatchAlert(a, 're-check not done within 15 minutes'); }
    if (a.status === 'open' && a.level === 'hold' && !a.escalatedAyoAt && now - new Date(a.sentAt || a.at).getTime() > AYO_ESCALATE_MIN * 60e3) {
      a.escalatedAyoAt = new Date().toISOString(); changed = true;
      admins().forEach(id => notify(id, `Alert waiting ${AYO_ESCALATE_MIN} minutes: ${patient(a.patientId).name}. Call the therapist.`, { v: 'a_alerts' }));
      audit('Hold alert escalated to the AYO team', a.patientId);
    }
  });
  if (changed) saveDB();
}
/* Saves a reading and decides what happens next. Returns { reading, alert, result }. */
function saveReading(pid, vals, opts = {}) {
  const L = limitsOf(pid), now = new Date().toISOString();
  const r = Object.assign({ id: uid('vs'), patientId: pid, at: now, by: S.user.id, source: 'manual', context: 'other', symptoms: [] }, vals);
  DB.vitals.push(r);
  const c = classify(r, L); r.level = c.level;
  const pending = (DB.alerts || []).find(a => a.patientId === pid && a.status === 'recheck');
  let alert = null, result = c.level;
  if (opts.byClinician) {
    if (lvlN(c.level) >= 1) { alert = { id: uid('al'), patientId: pid, readingId: r.id, at: now, level: c.level, status: 'acked', reasons: c.reasons, notified: [], ackBy: S.user.id, ackAt: now, outcome: 'Measured by the therapist at the visit.', byClinician: true };
      DB.alerts.push(alert); const doc = referralOf(pid)?.physicianId; if (doc && lvlN(c.level) >= 2) { notify(doc, `Vitals ${LEVEL_LABEL[c.level].toLowerCase()} at visit: ${patient(pid).name}, ${valuesText(r)}`, clinicianGo(doc, pid)); alert.notified.push({ to: doc, at: now }); } }
  } else if (pending) {
    r.recheckOf = pending.readingId; pending.recheckId = r.id;
    const first = DB.vitals.find(x => x.id === pending.readingId);
    if (lvlN(c.level) >= 2) { pending.level = c.level; pending.reasons = c.reasons.length ? c.reasons : pending.reasons; dispatchAlert(pending); }
    else { pending.level = 'watch'; pending.reasons = classifyValues(first, L).reasons; pending.note = 'First reading high, re-check ' + (c.level === 'ok' ? 'normal' : 'improved'); dispatchAlert(pending, 'first reading high, re-check lower'); }
    result = pending.level;
    alert = pending;
  } else if (needsRecheck(c)) {
    alert = { id: uid('al'), patientId: pid, readingId: r.id, at: now, level: c.level, status: 'recheck', reasons: c.reasons, recheckDue: new Date(Date.now() + RECHECK_MIN * 60e3).toISOString(), recheckDeadline: new Date(Date.now() + RECHECK_DEADLINE_MIN * 60e3).toISOString(), opsLog: [] };
    DB.alerts.push(alert); result = 'recheck';
  } else if (lvlN(c.level) >= 1) {
    alert = { id: uid('al'), patientId: pid, readingId: r.id, at: now, level: c.level, status: 'open', reasons: c.reasons, opsLog: [] };
    DB.alerts.push(alert); dispatchAlert(alert);
  }
  audit('Recorded vital signs', pid); saveDB();
  return { reading: r, alert, result, c };
}
/* Offline: alerts wait in the outbox next to signed notes */
{ const f0 = flushOutbox; flushOutbox = function () {
  const al = DB.outbox.filter(it => it.kind === 'alert'); DB.outbox = DB.outbox.filter(it => it.kind !== 'alert');
  al.forEach(it => { const a = DB.alerts.find(x => x.id === it.payload.alertId); if (a) { a.status = 'open'; escalate(a, it.payload.why); } });
  if (al.length) { saveDB(); NET.flash = t('Back online. Your reading was sent to your care team.'); render(); setTimeout(() => { NET.flash = ''; renderNetBanner(); }, 3500); }
  f0();
}; }

/* Exercise gate: patients with a blood pressure precaution check BP before exercising; a hold or urgent
   reading today pauses exercises until tomorrow. */
function exerciseGate(pid) {
  const today = new Date().toISOString();
  const al = (DB.alerts || []).filter(a => a.patientId === pid && sameDay(a.at, today) && !a.byClinician);
  if (al.some(a => a.status === 'recheck')) return { state: 'recheck', alert: al.find(a => a.status === 'recheck') };
  const stop = al.find(a => lvlN(a.level) >= 2 && !a.cleared);
  if (stop) return { state: 'locked', alert: stop };
  if (hasBpPrecaution(pid) && !todayReadings(pid).some(r => r.sys != null)) return { state: 'need' };
  return { state: 'ok' };
}

/* AI summary (demo). In production a model on AYO's server writes this from the same facts and a clinician
   checks it. Here the facts are assembled in the app so the card can be reviewed. */
function alertSummary(a) {
  const r1 = DB.vitals.find(x => x.id === a.readingId) || {}, r2 = a.recheckId ? DB.vitals.find(x => x.id === a.recheckId) : null, last = r2 || r1;
  const wk = readingsOf(a.patientId, 7).filter(x => x.id !== r1.id && x.id !== (r2 || {}).id);
  const highs = wk.filter(x => lvlN(x.level || classify(x, limitsOf(a.patientId)).level) >= 2 && !x.recheckOf).length;
  const month = readingsOf(a.patientId, 30).filter(x => x.sys != null && !x.recheckOf && x.id !== r1.id);
  const med = arr => { const s = [...arr].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
  const ck = checkinsOf(a.patientId).filter(c => sameDay(c.at, a.at)).pop();
  const ctx = (CONTEXTS.find(c => c[0] === r1.context) || [, 'Other'])[1].toLowerCase();
  const lines = [
    `${valuesText(r1)} (${ctx}, ${fmtTime(r1.at)})${r2 ? `; re-check ${valuesText(r2)} at ${fmtTime(r2.at)}` : a.status === 'recheck' ? '; re-check pending' : ''}.`,
    highs ? `${plural(highs + 1, 'high reading')} in the last 7 days.` : 'First high reading in the last 7 days.',
    month.length >= 5 ? `Usual blood pressure this month: about ${med(month.map(x => x.sys))}/${med(month.map(x => x.dia))}.` : '',
    last.meds ? `Blood pressure medicine today: ${last.meds === 'yes' ? 'taken' : last.meds === 'no' ? 'NOT taken' : 'not sure'}.` : '',
    (last.symptoms || []).length ? `Symptoms: ${last.symptoms.map(k => SYMPTOMS.find(s => s[0] === k)[1].toLowerCase()).join(', ')}.` : 'No red-flag symptoms reported.',
    ck ? `Pain check-in today: ${ck.pain}/10.` : ''
  ].filter(Boolean);
  return lines;
}

/* ─── Bluetooth: standard GATT health profiles (IEEE 11073-20601 number formats) ─── */
const BT_PROFILES = {
  bp: { label: 'Blood pressure monitor', icon: 'heart-pulse', service: 0x1810, chars: [0x2A35] },
  hr: { label: 'Heart rate monitor', icon: 'activity', service: 0x180D, chars: [0x2A37] },
  spo2: { label: 'Pulse oximeter', icon: 'droplet', service: 0x1822, chars: [0x2A5E, 0x2A5F] },
  temp: { label: 'Thermometer', icon: 'thermometer', service: 0x1809, chars: [0x2A1C] }
};
/* 16-bit SFLOAT: 4-bit signed exponent, 12-bit signed mantissa. Reserved values mean "no reading". */
function sfloat(raw) {
  if ([0x07FF, 0x0800, 0x07FE, 0x0802, 0x0801].includes(raw)) return null;
  let m = raw & 0x0FFF, e = raw >> 12;
  if (m >= 0x0800) m -= 0x1000; if (e >= 0x8) e -= 0x10;
  return m * Math.pow(10, e);
}
/* 32-bit FLOAT: 8-bit signed exponent, 24-bit signed mantissa */
function float32(raw) {
  raw = raw >>> 0; const m0 = raw & 0x00FFFFFF;
  if ([0x007FFFFF, 0x00800000, 0x007FFFFE, 0x00800002, 0x00800001].includes(m0)) return null;
  let m = m0, e = raw >>> 24; if (m >= 0x800000) m -= 0x1000000; if (e >= 0x80) e -= 0x100;
  return m * Math.pow(10, e);
}
const r1d = v => v == null ? null : Math.round(v * 10) / 10;
function parseGatt(kind, uuid, dv) {
  const u16 = o => dv.getUint16(o, true), f = dv.getUint8(0);
  if (uuid === 0x2A35) { // Blood Pressure Measurement
    const kpa = f & 1, k = kpa ? 7.50062 : 1; let o = 1;
    const sys = sfloat(u16(o)), dia = sfloat(u16(o + 2)); o += 6; if (f & 2) o += 7;
    const pulse = f & 4 ? sfloat(u16(o)) : null;
    return { sys: sys == null ? null : Math.round(sys * k), dia: dia == null ? null : Math.round(dia * k), hr: pulse == null ? null : Math.round(pulse) };
  }
  if (uuid === 0x2A37) return { hr: f & 1 ? u16(1) : dv.getUint8(1) }; // Heart Rate Measurement
  if (uuid === 0x2A5E || uuid === 0x2A5F) { const s = sfloat(u16(1)), p = sfloat(u16(3)); return { spo2: s == null ? null : Math.round(s), hr: p == null ? null : Math.round(p) }; } // PLX spot-check / continuous
  if (uuid === 0x2A1C) { const v = float32(dv.getUint32(1, true)); return { tempC: v == null ? null : r1d(f & 1 ? (v - 32) * 5 / 9 : v) }; } // Temperature Measurement
  return {};
}
const hasBluetooth = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
