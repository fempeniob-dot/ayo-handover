/* ═══════════ MULTI-DOCTOR CHRONOLOGICAL CASE STORY ═══════════
   Unified, clinician-only chronological clinical timeline for co-managing physicians and allied
   healthcare providers (PT, RN, OT, ST). Merges signed SOAP notes, consultations, documents, vitals
   alerts, and clinician Case Story entries with Care Team filter avatars, Clinical Acknowledgment
   controls (Reviewed, Cleared, Comment, Discuss on Call), threaded medical-only comments, @mentions,
   medical file uploads, e-Rx dosage updates, and 1-tap multi-specialty Video Case Conferences.
   RA 10173 isolation: strictly accessLevel(S.user, pid) === 'full' && ['physician','doctor','provider'].includes(S.user.role).
   Patients, family/OFW, clinic front desk, and AYO admin have zero access to Case Story. */

const CS_FILTERS = [
  ['all', 'All'],
  ['note', 'Notes & SOAP'],
  ['rx', 'Rx & Dosage'],
  ['file', 'Labs & Files'],
  ['vitals', 'Vitals & Alerts'],
  ['call', 'Case Calls']
];
const CS_FILE_CATS = ['Lab Result', 'Imaging', 'Release Note', 'Clinical Photo', 'Referral'];
const CS_DOC_ROLES = [
  { v: 'co-managing', l: 'Co-managing physician' },
  { v: 'consulting', l: 'Consulting specialist' },
  { v: 'lead', l: 'Lead physician' }
];
const CS_DISCIPLINES = ['PT', 'RN', 'OT', 'ST'];

function isClinicianRole(u) {
  return !!(u && ['physician', 'doctor', 'provider'].includes(u.role));
}
function isPhysicianRole(u) {
  return !!(u && ['physician', 'doctor'].includes(u.role));
}
function canAccessCaseStory(u, pid) {
  return !!(u && pid && isClinicianRole(u) && accessLevel(u, pid) === 'full');
}
const canAccessCaseStream = canAccessCaseStory;

function roleLabelShort(r) {
  return { lead: 'Lead', 'co-managing': 'Co-managing', consulting: 'Consulting' }[r] || r || 'Physician';
}
function shortClinicianName(name) {
  const clean = String(name || '').replace(/,.*$/, '').trim();
  if (/^Dr\./i.test(clean)) {
    const parts = clean.split(/\s+/);
    return parts.length >= 3 ? 'Dr. ' + parts[parts.length - 1] : clean;
  }
  return clean.split(/\s+/)[0] || clean;
}

/* ─── Multi-doctor & multi-provider care team lookups (backward-compatible with referral/doctorId/providerId) ─── */
function patientDoctors(pid) {
  const p = patient(pid), r = referralOf(pid);
  if (!p) return [];
  const out = [], seen = new Set();
  const add = (userId, specialty, role) => {
    if (!userId || seen.has(userId) || !user(userId)) return;
    seen.add(userId);
    out.push({ userId, specialty: specialty || user(userId).title || 'Physician', role: role || 'co-managing' });
  };
  (p.doctors || []).forEach(d => add(d.userId, d.specialty, d.role));
  if (p.doctorId) add(p.doctorId, user(p.doctorId)?.title, out.length ? 'co-managing' : 'lead');
  if (r && r.physicianId) add(r.physicianId, user(r.physicianId)?.title, out.length ? 'co-managing' : 'lead');
  return out;
}
function patientProviders(pid) {
  const p = patient(pid), r = referralOf(pid);
  if (!p) return [];
  const out = [], seen = new Set();
  const discOf = u => {
    if (!u) return 'PT';
    const t = String(u.title || '');
    if (/nurse|rn\b/i.test(t) || /\bRN\b/.test(u.name || '')) return 'RN';
    if (/occupational|otrp/i.test(t) || /\bOTRP\b/.test(u.name || '')) return 'OT';
    if (/speech|slp/i.test(t)) return 'ST';
    return 'PT';
  };
  const add = (userId, discipline) => {
    if (!userId || seen.has(userId) || !user(userId)) return;
    seen.add(userId);
    out.push({ userId, discipline: discipline || discOf(user(userId)) });
  };
  (p.providers || []).forEach(pr => add(pr.userId, pr.discipline));
  if (p.providerId) add(p.providerId);
  if (r && r.providerId) add(r.providerId);
  return out;
}
function caseTeamMembers(pid) {
  const docs = patientDoctors(pid).map(d => {
    const u = user(d.userId);
    return { userId: d.userId, name: u.name, shortName: shortClinicianName(u.name), kind: 'doctor', specialty: d.specialty, sub: `${d.specialty} · ${roleLabelShort(d.role)}`, shortSub: d.specialty.split(/\s+/)[0], role: d.role, dot: 'md' };
  });
  const provs = patientProviders(pid).map(pr => {
    const u = user(pr.userId);
    return { userId: pr.userId, name: u.name, shortName: shortClinicianName(u.name), kind: 'provider', specialty: u.title || pr.discipline, sub: pr.discipline, shortSub: pr.discipline, discipline: pr.discipline, dot: pr.discipline.toLowerCase() };
  });
  return docs.concat(provs);
}
function mentionTagFor(m) {
  return '@' + m.name.replace(/,.*$/, '').trim();
}
function parseMentions(text, pid) {
  const low = String(text || '').toLowerCase();
  if (!low.includes('@')) return [];
  return caseTeamMembers(pid).filter(m => {
    const clean = m.name.replace(/,.*$/, '').trim().toLowerCase();
    const parts = clean.replace(/^dr\.?\s+/, '').split(/\s+/);
    const last = parts[parts.length - 1];
    const first = parts[0];
    return low.includes('@' + clean)
      || (m.kind === 'doctor' && last && low.includes('@dr. ' + last))
      || (m.kind === 'doctor' && last && low.includes('@dr ' + last))
      || (first && low.includes('@' + first));
  }).map(m => m.userId);
}
function formatWithMentions(text) {
  const safe = esc(text || '');
  return safe.replace(/(@(?:Dr\.?\s+[A-Za-z\u00C0-\u024F]+(?:\s+[A-Za-z\u00C0-\u024F]+)?|[A-Za-z\u00C0-\u024F]+(?:\s+[A-Za-z\u00C0-\u024F]+)?))/g, '<span class="cs-mention">$1</span>');
}
function clinicianPrc(u) {
  if (!u) return '';
  if (u.license && u.license.prc) return 'PRC ' + u.license.prc;
  return u.prc === 'Verified' ? 'PRC Verified' : '';
}
function csDest(uid_, pid) {
  const u = user(uid_);
  if (!u) return null;
  if (isPhysicianRole(u)) return { v: 'd_patient', id: pid, tab: 'story' };
  if (u.role === 'provider') return { v: 't_patient', id: pid, tab: 'story' };
  return null;
}

/* Extend careTeamOf (vitals escalation) to include multi-doctor & multi-provider teams, deduplicated */
{
  const ct0 = careTeamOf;
  careTeamOf = function (pid) {
    const base = ct0(pid);
    const extra = caseTeamMembers(pid).map(m => m.userId);
    return [...new Set(base.concat(extra))].filter(Boolean);
  };
}

/* ─── Demo seed: multi-doctor & multi-provider care teams, Case Story posts, comments & clinical acks ─── */
function seedCaseStream(db) {
  const addUser = u => { if (!db.users.some(x => x.id === u.id)) db.users.push(u); };
  addUser({ id: 'u_doc3', role: 'physician', name: 'Dr. Elena Cruz', title: 'Cardiac Surgeon', email: 'ecruz@demo.ayo', prc: 'Verified',
    license: { prc: '0087412 (demo)', prcExpiry: '2028-12-31', ptr: '5519804 (demo)' },
    avail: { on: true, days: [1, 3, 5], from: '14:00', to: '17:00', slot: 30, accepting: false } });
  addUser({ id: 'u_doc4', role: 'physician', name: 'Dr. Marco Reyes', title: 'Rehab Medicine', email: 'mreyes@demo.ayo', prc: 'Verified',
    license: { prc: '0112905 (demo)', prcExpiry: '2028-12-31', ptr: '5540219 (demo)' },
    avail: { on: false, days: [2, 4], from: '10:00', to: '13:00', slot: 30, accepting: false } });
  addUser({ id: 'u_rn1', role: 'provider', name: 'Bea Santos, RN', title: 'Home Care Nurse', email: 'bsantos@demo.ayo', prc: 'Verified',
    areas: ['Talamban', 'Banilad'], specialties: ['Cardiac', 'Home Nursing'], plan: 'AYO Professional', fee: 900, base: 'Banilad' });
  addUser({ id: 'u_ot1', role: 'provider', name: 'Mark Lim, OTRP', title: 'Occupational Therapist', email: 'mlim@demo.ayo', prc: 'Verified',
    areas: ['Talamban', 'Mabolo'], specialties: ['Cardiac', 'ADL Rehab'], plan: 'AYO Professional', fee: 1100, base: 'Mabolo' });

  /* Hydrate multi-doctor & multi-provider care teams while preserving doctorId / providerId compatibility */
  const p1 = db.patients.find(p => p.id === 'p1');
  if (p1) {
    p1.doctorId = 'u_doc1';
    p1.providerId = 'u_pt1';
    p1.doctors = [
      { userId: 'u_doc3', specialty: 'Cardiac Surgery', role: 'lead' },
      { userId: 'u_doc1', specialty: 'Internal Medicine', role: 'co-managing' },
      { userId: 'u_doc4', specialty: 'Rehab Medicine', role: 'co-managing' }
    ];
    p1.providers = [
      { userId: 'u_pt1', discipline: 'PT' },
      { userId: 'u_rn1', discipline: 'RN' },
      { userId: 'u_ot1', discipline: 'OT' }
    ];
  }
  const p2 = db.patients.find(p => p.id === 'p2');
  if (p2) {
    p2.doctorId = 'u_doc2';
    p2.providerId = 'u_pt1';
    p2.doctors = [
      { userId: 'u_doc2', specialty: 'Neurology', role: 'lead' },
      { userId: 'u_doc4', specialty: 'Rehab Medicine', role: 'co-managing' }
    ];
    p2.providers = [
      { userId: 'u_pt1', discipline: 'PT' },
      { userId: 'u_rn1', discipline: 'RN' }
    ];
  }
  db.patients.forEach(p => {
    const ref = db.referrals.filter(r => r.patientId === p.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!p.doctorId && ref && ref.physicianId) p.doctorId = ref.physicianId;
    if (!p.providerId && ref && ref.providerId) p.providerId = ref.providerId;
    if (!p.doctors) {
      const u = p.doctorId && db.users.find(x => x.id === p.doctorId);
      p.doctors = u ? [{ userId: u.id, specialty: u.title || 'Physician', role: 'lead' }] : [];
    }
    if (!p.providers) {
      const u = p.providerId && db.users.find(x => x.id === p.providerId);
      p.providers = u ? [{ userId: u.id, discipline: 'PT' }] : [];
    }
  });

  /* Seed chronological Case Story updates (clinician-only) */
  db.caseUpdates = [
    {
      id: 'cu_p1_release',
      patientId: 'p1',
      type: 'note',
      category: 'Release Note',
      badge: 'Release Note',
      authorId: 'u_doc3',
      at: dAt(-18, 15, 0),
      title: 'Hospital Discharge and Home Rehab Release Note',
      body: 'Cleared for home-based post-operative cardiac and orthopedic rehabilitation in Talamban, Cebu City. Precautions: avoid lifting above 5 kg, kneeling, or deep squatting for 6 weeks. Co-managed with Dr. Paolo Ybañez (Internal Medicine) and Dr. Marco Reyes (Rehab Medicine).',
      file: { name: 'Discharge_Release_Note_Cabahug.pdf', size: '680 KB', category: 'Release Note' },
      locked: true,
      prc: 'PRC 0087412 (demo)',
      demo: true
    },
    {
      id: 'cu_p1_lab',
      patientId: 'p1',
      type: 'file',
      category: 'Lab Result',
      badge: 'Lab / Imaging',
      authorId: 'u_doc1',
      at: dAt(-2, 16, 20),
      title: 'Outpatient Lab Panel: Serum Creatinine, Potassium and INR',
      body: 'Serum creatinine 0.94 mg/dL (normal), potassium 4.2 mmol/L (normal), INR 1.1. Safe to titrate antihypertensive dose if morning home BP stays above 150/90 mmHg.',
      file: { name: 'Cabahug_Renal_INR_Panel.pdf', size: '412 KB', category: 'Lab Result' },
      locked: false,
      demo: true
    },
    {
      id: 'cu_p1_vitals',
      patientId: 'p1',
      type: 'vitals',
      category: 'Vitals Review',
      badge: 'Vitals & Watch Drift',
      authorId: 'u_rn1',
      at: dAt(-1, 9, 30),
      title: 'Morning Home BP 158/92 mmHg and 7-Day Resting HR Drift',
      body: 'Rechecked manual cuff BP at 158/92 mmHg after 5-minute rest. Watch trend shows mild 7-day resting heart rate drift (68 to 74 bpm). No chest pain, dyspnea, or ankle edema; lungs clear.',
      file: null,
      locked: true,
      prc: 'PRC Verified',
      demo: true
    },
    {
      id: 'cu_p1_rx',
      patientId: 'p1',
      type: 'rx',
      category: 'e-Rx Dosage Update',
      badge: 'e-Rx Dosage Update',
      authorId: 'u_doc1',
      at: dAt(0, 10, 45),
      title: 'Losartan potassium 100 mg Tablet (Updated from 50 mg)',
      body: 'Take 1 tablet by mouth once daily in the morning. Quantity: 30 tablets. Generic substitution allowed under RA 6675. Connected Pharmacy status: verified by Banilad partner pharmacist (20% Senior Citizen VAT-exempt applied), dispatched via Lalamove with 6-digit OTP.',
      rxChange: {
        drug: 'Losartan potassium',
        prev: '50 mg OD',
        next: '100 mg OD',
        rxNo: 'RX-DEMO-0412',
        pharmacyStatus: 'Dispatched via Lalamove (6-digit OTP active)'
      },
      file: { name: 'RX-DEMO-0412_Signed_QR.pdf', size: '184 KB', category: 'Release Note' },
      locked: true,
      prc: 'PRC 0098231 (demo)',
      demo: true
    },
    {
      id: 'cu_p1_call',
      patientId: 'p1',
      type: 'call',
      category: 'Case Conference',
      badge: 'Case Conference Summary',
      authorId: 'u_doc1',
      at: dAt(0, 11, 15),
      title: 'Multi-Specialty Case Conference: BP Titration and Walking Progression',
      body: 'Aligned on increasing Losartan to 100 mg OD, checking orthostatic BP for 48 hours, and progressing indoor ambulation to 10 minutes within post-op precautions.',
      soap: {
        S: 'Walking indoors without cane; mild evening knee stiffness; morning home BP trending in the 150s/90s.',
        O: 'Knee flexion 104 deg, TUG 13.0 s without cane, Creatinine 0.94 mg/dL, Potassium 4.2 mmol/L, INR 1.1.',
        A: 'Steady functional recovery post-op with persistent morning hypertension requiring ARB titration.',
        P: 'Increase Losartan to 100 mg OD; RN Bea Santos to recheck standing BP in 48 hours; PT Kyla Rosales and OT Mark Lim to advance stairs and ADL drills.'
      },
      attendees: ['u_doc3', 'u_doc1', 'u_doc4', 'u_pt1', 'u_rn1', 'u_ot1'],
      aiUsed: true,
      transcriptDeleted: true,
      transcriptDeletedAt: dAt(0, 11, 15),
      locked: true,
      prc: 'PRC 0098231 (demo)',
      demo: true
    },
    {
      id: 'cu_p2_release',
      patientId: 'p2',
      type: 'note',
      category: 'Release Note',
      badge: 'Release Note',
      authorId: 'u_doc2',
      at: dAt(-40, 14, 0),
      title: 'Post-Stroke Neurology Discharge and Rehab Release Note',
      body: 'Cleared for home stroke rehabilitation in Mabolo, Cebu City. Hold exercise if pre-session BP exceeds 180/100 mmHg. Co-managed with Dr. Marco Reyes (Rehab Medicine), Kyla Rosales, PTRP, and Bea Santos, RN.',
      file: null,
      locked: true,
      prc: 'PRC 0104476 (demo)',
      demo: true
    }
  ];

  /* Seed medical-only threaded comments with @mentions */
  db.caseComments = [
    {
      id: 'cc_1',
      patientId: 'p1',
      targetEventId: 'cu_p1_release',
      authorId: 'u_doc4',
      authorRole: 'physician',
      body: 'Reviewed discharge precautions @Dr. Elena Cruz. Assigned @Kyla Rosales and @Mark Lim for Talamban home visits.',
      mentions: ['u_doc3', 'u_pt1', 'u_ot1'],
      attachments: [],
      at: dAt(-18, 15, 30),
      demo: true
    },
    {
      id: 'cc_2',
      patientId: 'p1',
      targetEventId: 'cu_p1_lab',
      authorId: 'u_doc3',
      authorRole: 'physician',
      body: 'Renal panel and INR are within normal limits @Dr. Paolo Ybañez. No surgical contraindication to ARB titration.',
      mentions: ['u_doc1'],
      attachments: [],
      at: dAt(-2, 16, 45),
      demo: true
    },
    {
      id: 'cc_3',
      patientId: 'p1',
      targetEventId: 'cu_p1_rx',
      authorId: 'u_rn1',
      authorRole: 'provider',
      body: 'Confirmed with family that the previous 50 mg blister pack will be set aside once Lalamove delivers the 100 mg pack. Will log standing BP tomorrow @Dr. Paolo Ybañez @Kyla Rosales.',
      mentions: ['u_doc1', 'u_pt1'],
      attachments: [],
      at: dAt(0, 10, 55),
      demo: true
    },
    {
      id: 'cc_4',
      patientId: 'p1',
      targetEventId: 'cu_p1_call',
      authorId: 'u_pt1',
      authorRole: 'provider',
      body: 'Acknowledged @Dr. Paolo Ybañez and @Dr. Elena Cruz. Updated the next session plan and will document pre- and post-standing blood pressure with @Bea Santos.',
      mentions: ['u_doc1', 'u_doc3', 'u_rn1'],
      attachments: [],
      at: dAt(0, 11, 25),
      demo: true
    },
    {
      id: 'cc_5',
      patientId: 'p1',
      targetEventId: 'note:n5',
      authorId: 'u_ot1',
      authorRole: 'provider',
      body: 'Steady progress on indoor ambulation without assistive device @Kyla Rosales. Will initiate kitchen transfer and grab-bar drills at the next visit.',
      mentions: ['u_pt1'],
      attachments: [],
      at: dAt(-6, 14, 15),
      demo: true
    }
  ];

  /* Seed interactive Clinical Acknowledgments (Reviewed / Cleared) instead of generic likes */
  db.caseAcks = [
    { id: 'ca_1', patientId: 'p1', targetEventId: 'cu_p1_release', userId: 'u_doc4', kind: 'reviewed', at: dAt(-18, 15, 25), demo: true },
    { id: 'ca_2', patientId: 'p1', targetEventId: 'cu_p1_release', userId: 'u_doc3', kind: 'cleared', at: dAt(-18, 15, 1), demo: true },
    { id: 'ca_3', patientId: 'p1', targetEventId: 'cu_p1_lab', userId: 'u_doc3', kind: 'reviewed', at: dAt(-2, 16, 40), demo: true },
    { id: 'ca_4', patientId: 'p1', targetEventId: 'cu_p1_lab', userId: 'u_doc3', kind: 'cleared', at: dAt(-2, 16, 42), demo: true },
    { id: 'ca_5', patientId: 'p1', targetEventId: 'cu_p1_rx', userId: 'u_rn1', kind: 'reviewed', at: dAt(0, 10, 52), demo: true },
    { id: 'ca_6', patientId: 'p1', targetEventId: 'cu_p1_rx', userId: 'u_pt1', kind: 'reviewed', at: dAt(0, 11, 0), demo: true },
    { id: 'ca_7', patientId: 'p1', targetEventId: 'cu_p1_call', userId: 'u_doc3', kind: 'reviewed', at: dAt(0, 11, 20), demo: true },
    { id: 'ca_8', patientId: 'p1', targetEventId: 'cu_p1_call', userId: 'u_pt1', kind: 'reviewed', at: dAt(0, 11, 22), demo: true },
    { id: 'ca_9', patientId: 'p1', targetEventId: 'cu_p1_call', userId: 'u_doc3', kind: 'cleared', at: dAt(0, 11, 24), demo: true }
  ];
  return db;
}
{ const s0 = seedCalls; seedCalls = db => seedCaseStream(s0(db)); }

/* ─── Chronological Case Story merger across all 5 clinical collections ─── */
function buildCaseStream(pid) {
  const items = [];
  const updates = (DB.caseUpdates || []).filter(u => u.patientId === pid);
  const linkedDocIds = new Set(updates.map(u => u.docId).filter(Boolean));
  const linkedConsultIds = new Set(updates.map(u => u.consultId).filter(Boolean));

  const toneForType = tp => ({ note: 'b-green', rx: 'b-red', file: 'b-blue', vitals: 'b-amber', call: 'b-blue' }[tp] || 'b-grey');

  // 1. Clinician Case Story Posts (Release Notes, Lab Uploads, e-Rx Dosage Updates, Case Conferences, Progress Notes)
  updates.forEach(u => {
    const au = user(u.authorId);
    const cats = [u.type];
    if (u.file && u.type !== 'file' && u.type !== 'rx') cats.push('file');
    items.push({
      id: u.id,
      at: u.at,
      type: u.type,
      cats,
      badge: u.badge || ({ note: 'Progress Note', file: 'Lab / Imaging', rx: 'e-Rx Dosage Update', vitals: 'Vitals Review', call: 'Case Conference Summary' }[u.type] || 'Clinical Update'),
      badgeTone: u.category === 'Release Note' ? 'b-blue' : toneForType(u.type),
      authorId: u.authorId,
      authorName: au ? au.name : 'Care team',
      authorTitle: au ? (au.title || '') : '',
      authorPrc: u.prc || clinicianPrc(au),
      authorIsDoc: isPhysicianRole(au),
      title: u.title,
      body: u.body,
      locked: !!u.locked,
      pendingCoSign: !!u.pendingCoSign,
      coSignedBy: u.coSignedBy || null,
      coSignedAt: u.coSignedAt || null,
      file: u.file || null,
      rxChange: u.rxChange || null,
      soap: u.soap || null,
      attendees: u.attendees || null,
      aiUsed: !!u.aiUsed,
      transcriptDeleted: !!u.transcriptDeleted,
      sourceKind: 'caseUpdate',
      sourceId: u.id,
      demo: !!u.demo
    });
  });

  // 2. Signed SOAP notes (DB.notes)
  (DB.notes || []).filter(n => n.patientId === pid && n.status === 'signed').forEach(n => {
    const au = user(n.authorId);
    const meas = Object.entries(n.measures || {}).filter(([, v]) => v != null).map(([k, v]) => `${MEASURE_DEFS[k]?.label || k} ${v}${MEASURE_DEFS[k]?.unit || ''}`).join(' · ');
    const summaryParts = [n.S ? 'S: ' + n.S : '', n.O ? 'O: ' + n.O : '', n.A ? 'A: ' + n.A : '', n.P ? 'P: ' + n.P : ''].filter(Boolean);
    items.push({
      id: 'note:' + n.id,
      at: n.signedAt || n.createdAt,
      type: 'note',
      cats: ['note'],
      badge: noteTitle(n) + ' · SOAP',
      badgeTone: 'b-green',
      authorId: n.authorId,
      authorName: au ? au.name : 'Therapist',
      authorTitle: au ? (au.title || 'Therapist') : 'Therapist',
      authorPrc: clinicianPrc(au),
      authorIsDoc: isPhysicianRole(au),
      title: noteTitle(n) + (meas ? ' · ' + meas : ''),
      body: summaryParts.join('\n'),
      locked: true,
      amendments: n.amendments || [],
      sourceKind: 'note',
      sourceId: n.id,
      demo: !!n.demo
    });
  });

  // 3. Signed Consultations & Care-Team Meeting Notes (DB.consults)
  (DB.consults || []).filter(cs => cs.patientId === pid && !linkedConsultIds.has(cs.id)).forEach(cs => {
    const au = user(cs.doctorId);
    const noteText = Object.entries(cs.note || {}).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
    const hasRx = !!(cs.rx && cs.rx.length);
    items.push({
      id: 'consult:' + cs.id,
      at: cs.signedAt,
      type: 'call',
      cats: hasRx ? ['call', 'rx'] : ['call'],
      badge: cs.kind === 'team' ? 'Care-Team Meeting Note' : 'Online Consultation Note',
      badgeTone: 'b-blue',
      authorId: cs.doctorId,
      authorName: au ? au.name : 'Physician',
      authorTitle: au ? (au.title || 'Physician') : 'Physician',
      authorPrc: clinicianPrc(au),
      authorIsDoc: true,
      title: (cs.kind === 'team' ? 'Care-team meeting summary' : 'Online consultation summary') + (hasRx ? ' · ' + cs.rxNo : ''),
      body: noteText || cs.advice || 'Signed consultation record.',
      locked: true,
      attendees: cs.attendees || [],
      aiUsed: !!cs.aiUsed,
      transcriptDeleted: !!cs.aiUsed,
      hasRx,
      rxNo: cs.rxNo || '',
      sourceKind: 'consult',
      sourceId: cs.id,
      demo: true
    });
  });

  // 4. Uploaded Clinical Documents (DB.documents)
  (DB.documents || []).filter(d => d.patientId === pid && !linkedDocIds.has(d.id)).forEach(d => {
    const au = user(d.by);
    items.push({
      id: 'doc:' + d.id,
      at: d.at,
      type: 'file',
      cats: ['file'],
      badge: d.kind || 'Lab / Imaging',
      badgeTone: 'b-blue',
      authorId: d.by,
      authorName: au ? au.name : 'Care team',
      authorTitle: (au && au.title ? au.title + ' · ' : '') + (d.vis === 'shared' ? 'Shared with patient' : 'Clinicians only'),
      authorPrc: clinicianPrc(au),
      authorIsDoc: isPhysicianRole(au),
      title: d.name,
      body: (d.kind || 'Medical document') + ' uploaded to the patient record.',
      file: { name: d.name, size: d.size, category: d.kind || (d.vis === 'shared' ? 'Shared file' : 'Clinician file') },
      locked: !!(d.kind && /signed|certificate/i.test(d.kind)),
      sourceKind: 'document',
      sourceId: d.id,
      demo: !!d.demo
    });
  });

  // 5. Vitals & Smart Escalation Alerts (DB.alerts)
  (DB.alerts || []).filter(a => a.patientId === pid && a.status !== 'recheck').forEach(a => {
    const rd = (DB.vitals || []).find(v => v.id === (a.recheckId || a.readingId)) || {};
    const au = rd.by ? user(rd.by) : null;
    const vals = valuesText(rd);
    const ackLine = a.status === 'acked' ? `\nAcknowledged by ${nameOf(a.ackBy)}: ${a.outcome || 'Reviewed'}${a.cleared ? ' (Cleared to exercise)' : ''}` : '\nStatus: Waiting for clinician acknowledgement.';
    items.push({
      id: 'alert:' + a.id,
      at: a.at,
      type: 'vitals',
      cats: ['vitals'],
      badge: 'Vitals ' + LEVEL_LABEL[a.level] + ' Alert',
      badgeTone: LEVEL_TONE[a.level] || 'b-amber',
      authorId: rd.by || null,
      authorName: au ? au.name : 'Home Vitals Monitor',
      authorTitle: rd.device ? rd.device : 'Home vitals reading',
      authorPrc: '',
      authorIsDoc: false,
      title: vals ? vals + ' · ' + LEVEL_LABEL[a.level] + ' limit triggered' : 'Vitals alert (' + LEVEL_LABEL[a.level] + ')',
      body: (a.reasons && a.reasons.length ? a.reasons.map(x => reasonText(x, rd)).join('; ') : 'Reading outside configured limits.') + ackLine,
      locked: true,
      alertOpen: ['open', 'queued'].includes(a.status),
      sourceKind: 'alert',
      sourceId: a.id,
      demo: !!a.demo
    });
  });

  // 6. Connected e-Prescriptions & Pharmacy Fulfillment (DB.prescriptions, deduplicated against caseUpdates/consults)
  const seenRxNos = new Set(
    updates.map(u => u.rxChange && u.rxChange.rxNo).filter(Boolean)
      .concat((DB.consults || []).filter(cs => cs.patientId === pid && cs.rxNo).map(cs => cs.rxNo))
  );
  (DB.prescriptions || []).filter(rx => rx.patientId === pid && !seenRxNos.has(rx.rxNo)).forEach(rx => {
    const au = user(rx.doctorId);
    const first = (rx.items || [])[0] || {};
    const ord = (DB.pharmacyOrders || []).filter(o => o.rxId === rx.id).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0];
    const ordStatus = ord ? ((typeof RX_ORDER_LABELS !== 'undefined' && RX_ORDER_LABELS[ord.status]) || ord.status) : (rx.status === 'cancelled' ? 'Cancelled' : 'Ready for Connected Online Pharmacy');
    const summary = (rx.items || []).map(it => `${it.generic}${it.strength ? ' ' + it.strength : ''}${it.dose ? ' · ' + it.dose : ''}${it.freq ? ', ' + it.freq : ''}`).join('; ');
    items.push({
      id: 'rx:' + rx.id,
      at: rx.signedAt || rx.createdAt,
      type: 'rx',
      cats: ['rx'],
      badge: rx.status === 'cancelled' ? 'e-Rx Cancelled' : 'Signed e-Rx · Connected Pharmacy',
      badgeTone: rx.status === 'cancelled' ? 'b-grey' : 'b-red',
      authorId: rx.doctorId,
      authorName: au ? au.name : 'Physician',
      authorTitle: au ? (au.title || 'Physician') : 'Physician',
      authorPrc: clinicianPrc(au),
      authorIsDoc: true,
      title: `${first.generic || 'Prescription'}${first.strength ? ' ' + first.strength : ''}${(rx.items || []).length > 1 ? ' + ' + (rx.items.length - 1) + ' more' : ''} · ${rx.rxNo}`,
      body: summary || 'Signed generic-first e-Prescription (RA 6675).',
      rxChange: {
        drug: first.generic || 'Prescription',
        prev: '',
        next: [first.strength, first.dose, first.freq].filter(Boolean).join(' '),
        rxNo: rx.rxNo,
        pharmacyStatus: ordStatus
      },
      locked: true,
      sourceKind: 'rx',
      sourceId: rx.id,
      demo: !!rx.demo
    });
  });

  const dir = S.csSort === 'asc' ? 1 : -1;
  return items.sort((a, b) => dir * String(a.at || '').localeCompare(String(b.at || '')));
}

/* ─── Render helpers: Horizontal Care Team Story Circles, Composer, Social Post Cards ─── */
function careTeamStoriesHTML(pid, sel = 'all') {
  const members = caseTeamMembers(pid);
  const docs = members.filter(m => m.kind === 'doctor');
  const provs = members.filter(m => m.kind === 'provider');
  const canAdd = isPhysicianRole(S.user);
  return `<div class="cs-stories-box">
    <div class="cs-stories-head">
      <span class="cs-team-lbl">Assigned care team (${plural(docs.length, 'doctor')} · ${plural(provs.length, 'provider')})</span>
      ${sel !== 'all' ? `<button type="button" class="btn ghost sm" data-a="csStoryFilter" data-uid="all">Show all clinicians</button>` : ''}
    </div>
    <div class="cs-stories" role="group" aria-label="Filter Case Story by assigned clinician">
      <button type="button" class="cs-story" data-a="csStoryFilter" data-uid="all" aria-pressed="${sel === 'all'}">
        <span class="cs-story-ring"><span class="cs-story-av all">${ic('users')}</span></span>
        <span class="cs-story-name">All team</span>
        <span class="cs-story-sub">${members.length} active</span>
      </button>
      ${members.map(m => `<button type="button" class="cs-story" data-a="csStoryFilter" data-uid="${m.userId}" aria-pressed="${sel === m.userId}" title="${esc(m.name + ' · ' + m.sub)}">
        <span class="cs-story-ring"><span class="cs-story-av ${m.dot}">${esc(initials(m.name))}</span><span class="cs-story-dot ${m.dot}" aria-hidden="true"></span></span>
        <span class="cs-story-name">${esc(m.shortName)}</span>
        <span class="cs-story-sub">${esc(m.shortSub)}</span>
      </button>`).join('')}
      ${canAdd ? `<button type="button" class="cs-story" data-a="modal" data-m="csAddSpec" data-pid="${pid}" aria-label="Add specialist to care team">
        <span class="cs-story-ring"><span class="cs-story-av add">${ic('plus')}</span></span>
        <span class="cs-story-name">Add</span>
        <span class="cs-story-sub">Specialist</span>
      </button>` : ''}
    </div>
  </div>`;
}

function caseComposerHTML(pid) {
  const dr = (S.csDraft && S.csDraft.pid === pid) ? S.csDraft : { pid, type: 'note', title: '', body: '', category: 'Lab Result', drug: '', prevDose: '', nextDose: '' };
  const isDoc = isPhysicianRole(S.user);
  const type = (!isDoc && ['rx', 'release'].includes(dr.type)) ? 'note' : (dr.type || 'note');
  const team = caseTeamMembers(pid).filter(m => m.userId !== S.user.id);
  const opts = [
    { v: 'note', l: 'Progress Note' },
    { v: 'file', l: 'Lab / Imaging' }
  ];
  if (isDoc) {
    opts.push({ v: 'rx', l: 'e-Rx Dosage Update' });
    opts.push({ v: 'release', l: 'Release Note' });
  }
  const showFileRow = type === 'file' || type === 'release';

  const fileFieldsHTML = `<div class="grid2">
        <div class="field">
          <label for="cs-cat">File category</label>
          <select id="cs-cat" class="input" name="category" ${type === 'file' ? 'required' : ''} data-change="csDraftSync" data-pid="${pid}">
            ${CS_FILE_CATS.map(c => `<option value="${esc(c)}" ${(dr.category || (type === 'release' ? 'Release Note' : 'Lab Result')) === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="cs-file">Medical file (PDF, JPG or PNG, up to 10 MB)${type === 'file' ? '' : ' <span class="muted">(optional)</span>'}</label>
          <input id="cs-file" class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" ${type === 'file' ? 'required' : ''} style="padding-top:8px">
          <span class="err" role="alert">Choose a PDF, JPG or PNG file up to 10 MB.</span>
        </div>
      </div>`;

  return `<section class="card pad cs-composer" aria-label="Post to Case Story">
    <div class="cs-comp-head">
      <div class="row" style="gap:10px;min-width:0">
        ${avatar(S.user.name, isDoc ? 'blue sm' : 'sm')}
        <div style="min-width:0">
          <b class="small">Add clinical entry to Case Story</b>
          <div class="small muted">Clinician-only record · ${esc(S.user.name)}</div>
        </div>
      </div>
      <div class="cs-mentions" role="group" aria-label="Mention a care team member">
        ${team.map(m => `<button type="button" class="cs-mchip" data-a="csMention" data-tag="${esc(mentionTagFor(m))}">${esc(mentionTagFor(m))}</button>`).join('')}
      </div>
    </div>
    <form id="cs-post-form" class="stack" style="gap:10px" data-submit="csPost" data-pid="${pid}" novalidate>
      <div class="grid2">
        <div class="field">
          <label for="cs-type">Category</label>
          <select id="cs-type" class="input" name="type" data-change="csPostType" data-pid="${pid}">
            ${opts.map(o => `<option value="${o.v}" ${type === o.v ? 'selected' : ''}>${esc(o.l)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="cs-title">Headline <span class="muted">(optional)</span></label>
          <input id="cs-title" class="input" name="title" value="${esc(dr.title || '')}" placeholder="${type === 'file' ? 'e.g. Outpatient CBC and Creatinine' : type === 'rx' ? 'e.g. Losartan dosage adjustment' : type === 'release' ? 'e.g. Post-op home rehab clearance' : 'e.g. Sternal precaution update'}" data-input="csDraftSync" data-pid="${pid}">
        </div>
      </div>
      ${type === 'rx' ? `<div class="grid3">
        <div class="field"><label for="cs-drug">Generic medicine</label><input id="cs-drug" class="input" name="drug" value="${esc(dr.drug || '')}" placeholder="e.g. Losartan potassium" required data-input="csDraftSync" data-pid="${pid}"><span class="err" role="alert">Enter the generic name.</span></div>
        <div class="field"><label for="cs-prev">Previous dosage <span class="muted">(optional)</span></label><input id="cs-prev" class="input" name="prevDose" value="${esc(dr.prevDose || '')}" placeholder="e.g. 50 mg OD" data-input="csDraftSync" data-pid="${pid}"></div>
        <div class="field"><label for="cs-next">New dosage</label><input id="cs-next" class="input" name="nextDose" value="${esc(dr.nextDose || '')}" placeholder="e.g. 100 mg OD" required data-input="csDraftSync" data-pid="${pid}"><span class="err" role="alert">Enter the new dosage.</span></div>
      </div>` : ''}
      ${showFileRow ? fileFieldsHTML : `<details class="disclose"><summary>Attach medical file (PDF, JPG or PNG)</summary><div style="margin-top:8px">${fileFieldsHTML}</div></details>`}
      <div class="field">
        <label for="cs-post-body">Clinical update</label>
        <textarea id="cs-post-body" class="input" name="body" rows="2" required placeholder="Write a clinical note, lab finding, or @mention a co-managing specialist..." data-input="csDraftSync" data-pid="${pid}">${esc(dr.body || '')}</textarea>
        <span class="err" role="alert">Write a clinical update first.</span>
      </div>
      <div class="cs-comp-foot">
        <span class="small muted">${type === 'rx' ? 'Signed e-Rx updates lock immediately with your PRC license. Controlled S2 medicines are blocked.' : type === 'release' ? 'Signed Release Notes lock with your PRC license for medico-legal integrity.' : type === 'file' ? 'Clinician uploads stay hidden from patients unless explicitly released.' : 'Clinicians & Providers Only · RA 10173 scoped.'}</span>
        <button class="btn cs-post-btn" type="submit">${ic('send')}Post to Case Story</button>
      </div>
    </form>
  </section>`;
}

function caseCardHTML(ev, pid) {
  const comments = (DB.caseComments || []).filter(c => c.patientId === pid && c.targetEventId === ev.id).sort((a, b) => a.at.localeCompare(b.at));
  const acks = (DB.caseAcks || []).filter(a => a.patientId === pid && a.targetEventId === ev.id);
  const revList = acks.filter(a => a.kind === 'reviewed');
  const clrList = acks.filter(a => a.kind === 'cleared');
  const myRev = revList.some(a => a.userId === S.user.id);
  const myClr = clrList.some(a => a.userId === S.user.id);

  const ext = ev.file ? (String(ev.file.name).split('.').pop() || 'FILE').toUpperCase().slice(0, 4) : '';
  const rxBox = ev.rxChange ? `<div class="cs-rx-box">
    <div class="cs-rx-diff">
      <b>${esc(ev.rxChange.drug)}</b>
      ${ev.rxChange.prev ? `<span class="cs-rx-prev num">${esc(ev.rxChange.prev)}</span>` : ''}
      <span aria-hidden="true">→</span>
      <span class="cs-rx-next num">${esc(ev.rxChange.next)}</span>
      ${ev.rxChange.rxNo ? `<span class="badge b-red nodot num">${esc(ev.rxChange.rxNo)}</span>` : ''}
    </div>
    ${ev.rxChange.pharmacyStatus ? `<div class="small muted">${ic('truck')} ${esc(ev.rxChange.pharmacyStatus)}</div>` : ''}
  </div>` : '';

  const fileBox = ev.file ? `<div class="cs-file-row">
    <div class="cs-file-meta">
      <span class="cs-file-tag">${esc(ext)}</span>
      <div style="min-width:0">
        <div class="cs-file-name">${esc(ev.file.name)}</div>
        <div class="cs-file-sub">${esc(ev.file.category || 'Clinical file')}${ev.file.size ? ' · ' + esc(ev.file.size) : ''}</div>
      </div>
    </div>
    <button type="button" class="btn ghost sm" data-a="fakeDownload" data-n="${esc(ev.file.name)}">${ic('download')}Open</button>
  </div>` : '';

  const soapBox = ev.soap ? `<details class="disclose">
    <summary>Structured S/O/A/P conference summary${ev.aiUsed ? ' · AI S/O/P assisted' : ''}</summary>
    <div class="stack" style="gap:8px;margin-top:8px">
      ${[['S', 'Subjective'], ['O', 'Objective'], ['A', 'Assessment (Clinician signed)'], ['P', 'Plan']].filter(([k]) => ev.soap[k]).map(([k, lbl]) => `<div class="note-block"><span class="letter">${k}</span><div><div class="small muted">${lbl}</div><p class="small" style="margin-top:2px">${esc(ev.soap[k])}</p></div></div>`).join('')}
      ${ev.attendees && ev.attendees.length ? `<div class="small muted"><b>Attendees:</b> ${esc(ev.attendees.map(nameOf).join(', '))}</div>` : ''}
      ${ev.transcriptDeleted ? `<div class="lockline">${ic('shield-check')}Raw AI conference transcript deleted automatically on sign (RA 10173).</div>` : ''}
    </div>
  </details>` : '';

  const bodyHTML = ev.sourceKind === 'note'
    ? `<details class="disclose">
        <summary>Show full SOAP details${ev.amendments && ev.amendments.length ? ' · ' + plural(ev.amendments.length, 'amendment') : ''}</summary>
        <p class="cs-card-body" style="margin-top:8px">${esc(ev.body)}</p>
        ${(ev.amendments || []).map(a => `<div class="amend" style="margin-top:8px"><b>${esc(a.reason)}.</b> ${esc(a.text)}<div class="small muted">${esc(nameOf(a.by))} · ${fmtStamp(a.at)}</div></div>`).join('')}
      </details>`
    : `<p class="cs-card-body">${formatWithMentions(ev.body)}</p>`;

  const actions = [];
  if (ev.sourceKind === 'note') actions.push(`<button type="button" class="btn sm" data-a="modal" data-m="note" data-id="${ev.sourceId}">${ic('eye')}Open full note</button>`);
  if (ev.sourceKind === 'consult') {
    actions.push(`<button type="button" class="btn sm" data-a="modal" data-m="consult" data-id="${ev.sourceId}">${ic('file-text')}Open consult note</button>`);
    if (ev.hasRx) actions.push(`<button type="button" class="btn sm" data-a="modal" data-m="rx" data-id="${ev.sourceId}">${ic('pill')}View e-Rx</button>`);
  }
  if (ev.sourceKind === 'rx') actions.push(`<button type="button" class="btn sm" data-a="modal" data-m="rx" data-id="${ev.sourceId}">${ic('pill')}View e-Rx</button>`);
  if (ev.sourceKind === 'caseUpdate' && ev.rxChange && ev.rxChange.rxNo) {
    const linkedRx = (DB.prescriptions || []).find(r => r.rxNo === ev.rxChange.rxNo);
    if (linkedRx) actions.push(`<button type="button" class="btn sm" data-a="modal" data-m="rx" data-id="${linkedRx.id}">${ic('pill')}View e-Rx</button>`);
  }
  if (ev.sourceKind === 'alert' && ev.alertOpen) actions.push(`<button type="button" class="btn sm" data-a="modal" data-m="vAck" data-id="${ev.sourceId}">${ic('check')}Acknowledge</button>`);
  if (ev.pendingCoSign && isPhysicianRole(S.user)) actions.push(`<button type="button" class="btn sm" data-a="csCoSign" data-id="${ev.sourceId}">${ic('lock')}Co-sign & Lock</button>`);

  const ackSummaryParts = [];
  if (revList.length) ackSummaryParts.push('Reviewed by ' + revList.map(a => shortClinicianName(nameOf(a.userId))).join(', '));
  if (clrList.length) ackSummaryParts.push('Cleared by ' + clrList.map(a => shortClinicianName(nameOf(a.userId))).join(', '));

  const ackBarHTML = `<div class="cs-ack-bar" role="group" aria-label="Clinical acknowledgments">
    <button type="button" class="cs-ack-pill reviewed" data-a="csAck" data-kind="reviewed" data-pid="${pid}" data-ev="${esc(ev.id)}" aria-pressed="${myRev}">${ic('check-check')}<span>Reviewed</span>${revList.length ? `<span class="cs-ack-cnt num">${revList.length}</span>` : ''}</button>
    <button type="button" class="cs-ack-pill cleared" data-a="csAck" data-kind="cleared" data-pid="${pid}" data-ev="${esc(ev.id)}" aria-pressed="${myClr}">${ic('shield-check')}<span>Cleared</span>${clrList.length ? `<span class="cs-ack-cnt num">${clrList.length}</span>` : ''}</button>
    <button type="button" class="cs-ack-pill" data-a="csFocusReply" data-ev="${esc(ev.id)}">${ic('message-square')}<span>Comment</span>${comments.length ? `<span class="cs-ack-cnt num">${comments.length}</span>` : ''}</button>
    <button type="button" class="cs-ack-pill discuss" data-a="csDiscussCall" data-pid="${pid}" data-ev="${esc(ev.id)}">${ic('video')}<span>Discuss on Call</span></button>
  </div>${ackSummaryParts.length ? `<div class="cs-ack-who">${esc(ackSummaryParts.join(' · '))}</div>` : ''}`;

  const replyId = 'cs-reply-' + ev.id.replace(/[^a-zA-Z0-9_-]/g, '_');
  const threadHTML = `<div class="cs-thread" aria-label="Clinician comments">
    ${comments.map(c => `<div class="cs-comment">
      <div class="cs-comment-head">
        <b>${esc(nameOf(c.authorId))}</b>
        <span class="muted num">${fmtStamp(c.at)} PHT</span>
      </div>
      <div class="cs-comment-body">${formatWithMentions(c.body)}</div>
    </div>`).join('')}
    <form class="cs-reply-form" data-submit="caseComment" data-pid="${pid}" data-ev="${esc(ev.id)}" novalidate>
      <input id="${replyId}" type="text" name="body" class="input cs-reply-in" placeholder="Add clinical comment or @mention a specialist..." aria-label="Add clinical comment" required>
      <button type="submit" class="btn sm cs-reply-btn">${ic('send')}Reply</button>
    </form>
  </div>`;

  return `<article class="cs-card" data-ev-id="${esc(ev.id)}" data-ev-type="${esc(ev.type)}">
    <div class="cs-author-row">
      <div class="cs-author-left">
        ${avatar(ev.authorName, ev.authorIsDoc ? 'blue' : '')}
        <div class="cs-author-meta">
          <div class="cs-author-name">
            <span>${esc(ev.authorName)}</span>
            ${ev.authorPrc ? `<span class="cs-prc-pill">${ic('badge-check')}${esc(ev.authorPrc)}</span>` : ''}
          </div>
          <div class="cs-author-sub num">${esc(ev.authorTitle)}${ev.authorTitle ? ' · ' : ''}${fmtStamp(ev.at)} PHT${ev.coSignedBy ? ' · Co-signed by ' + esc(nameOf(ev.coSignedBy)) : ''}</div>
        </div>
      </div>
      <div class="cs-card-badges">
        <span class="badge ${ev.badgeTone} nodot">${esc(ev.badge)}</span>
        ${ev.locked ? `<span class="cs-lock" title="Immutable signed clinical record">${ic('lock')}Signed · Locked</span>` : ''}
        ${ev.pendingCoSign ? `<span class="badge b-amber nodot">Pending MD sign-off</span>` : ''}
      </div>
    </div>
    <h3 class="cs-card-title">${esc(ev.title)}</h3>
    ${rxBox}
    ${bodyHTML}
    ${soapBox}
    ${fileBox}
    ${actions.length ? `<div class="row wrap" style="gap:8px">${actions.join('')}</div>` : ''}
    ${ackBarHTML}
    ${threadHTML}
  </article>`;
}

/* ─── Main Case Story Tab Panel ─── */
function caseStoryPanel(pid) {
  if (!canAccessCaseStory(S.user, pid)) {
    audit('Blocked Case Story access attempt', pid);
    saveDB();
    return unauthorized('Case Story is restricted to assigned physicians and allied healthcare providers.');
  }
  if (S._seenCS !== pid + '|' + S.user.id) {
    audit('Viewed Case Story', pid);
    saveDB();
    S._seenCS = pid + '|' + S.user.id;
  }
  const pt = patient(pid), r = referralOf(pid);
  const all = buildCaseStream(pid);
  const flt = S.csFilter || 'all';
  const teamIds = new Set(caseTeamMembers(pid).map(m => m.userId));
  const authorFlt = (S.csAuthor && teamIds.has(S.csAuthor)) ? S.csAuthor : 'all';
  const sort = S.csSort || 'desc';

  const matchesAuthor = ev => {
    if (authorFlt === 'all') return true;
    if (ev.authorId === authorFlt) return true;
    if (ev.attendees && ev.attendees.includes(authorFlt)) return true;
    const cmts = (DB.caseComments || []).filter(c => c.patientId === pid && c.targetEventId === ev.id);
    return cmts.some(c => c.authorId === authorFlt || (c.mentions || []).includes(authorFlt));
  };
  const authorScoped = all.filter(matchesAuthor);
  const list = flt === 'all' ? authorScoped : authorScoped.filter(ev => ev.cats.includes(flt));
  const countFor = k => k === 'all' ? authorScoped.length : authorScoped.filter(ev => ev.cats.includes(k)).length;

  return `<div class="cs-wrap" id="case-story-root" data-case-story="1">
    <section class="cs-hero" aria-label="Case Story overview">
      <div class="cs-hero-top">
        <div class="cs-hero-info">
          <div class="row wrap" style="gap:8px">
            <h2 class="h2">Case Story</h2>
            <span class="cs-privacy-badge">${ic('shield-check')}Clinicians &amp; Providers Only · RA 10173</span>
          </div>
          <p class="small muted">${esc(pt.name)} · ${age(pt.dob)}${pt.sex ? pt.sex[0] : ''} · ${esc(pt.address.brgy)}, ${esc(pt.address.city)}${r && r.precautions && r.precautions !== 'None documented' ? ` · <b style="color:var(--red-deep)">Precaution: ${esc(r.precautions)}</b>` : ''}</p>
        </div>
        <div class="cs-hero-cta">
          <button type="button" class="btn primary" data-a="modal" data-m="caseCall" data-pid="${pid}">${ic('video')}Start Case Conference</button>
        </div>
      </div>
      ${careTeamStoriesHTML(pid, authorFlt)}
    </section>

    <div class="cs-controls">
      <div class="cs-filters" role="group" aria-label="Filter Case Story">
        ${CS_FILTERS.map(([k, l]) => `<button type="button" class="chip" data-a="csFilter" data-k="${k}" aria-pressed="${flt === k}">${esc(l)} <span class="cs-cnt num">${countFor(k)}</span></button>`).join('')}
      </div>
      <button type="button" class="btn sm cs-sort-btn" data-a="csSort" aria-pressed="${sort === 'asc'}">${ic(sort === 'asc' ? 'arrow-up-narrow-wide' : 'arrow-down-wide-narrow')}${sort === 'asc' ? 'Oldest first' : 'Newest first'}</button>
    </div>

    ${caseComposerHTML(pid)}

    <section aria-label="Chronological clinical feed">
      ${list.length ? `<div class="cs-feed">${list.map(ev => caseCardHTML(ev, pid)).join('')}</div>`
        : `<div class="card">${empty('inbox', 'No matching Case Story entries', 'Try another filter or assigned clinician, or add a new clinical entry above.')}</div>`}
    </section>
  </div>`;
}

/* ─── Compact Case Story Preview Card for Overview tabs (non-destructive) ─── */
function caseStoryPreviewCard(pid, viewName) {
  if (!canAccessCaseStory(S.user, pid)) return '';
  const all = buildCaseStream(pid);
  const latest = all.slice(0, 2);
  const team = caseTeamMembers(pid);
  const docsN = team.filter(m => m.kind === 'doctor').length;
  const provsN = team.filter(m => m.kind === 'provider').length;
  const commentN = (DB.caseComments || []).filter(c => c.patientId === pid).length;
  return `<section class="card pad cs-preview" aria-label="Case Story preview">
    <div class="section-head">
      <div style="min-width:0">
        <h2 class="h3">Case Story</h2>
        <p class="small muted">${plural(docsN, 'doctor')} · ${plural(provsN, 'provider')} · ${all.length === 1 ? '1 entry' : all.length + ' entries'} · ${plural(commentN, 'comment')}</p>
      </div>
      <button type="button" class="btn sm" data-a="go" data-v="${viewName}" data-id="${pid}" data-tab="story">${ic('messages-square')}Open Case Story</button>
    </div>
    ${latest.length ? `<div class="stack" style="gap:8px">${latest.map(ev => `<div class="cs-preview-item">
      <div class="row wrap" style="justify-content:space-between;gap:6px"><span class="badge ${ev.badgeTone} nodot">${esc(ev.badge)}</span><span class="small muted num">${fmtStamp(ev.at)}</span></div>
      <div class="small" style="font-weight:600">${esc(ev.title)}</div>
      <div class="small muted">${esc(ev.authorName)}</div>
    </div>`).join('')}</div>` : '<p class="small muted">No Case Story entries yet.</p>'}
  </section>`;
}

/* ─── Filter, Story Circle, Sort, Ack, Composer & Comment Handlers ─── */
A.csFilter = d => { S.csFilter = d.k || 'all'; render(); };
A.csSort = () => { S.csSort = S.csSort === 'asc' ? 'desc' : 'asc'; render(); };
A.csStoryFilter = d => {
  const uid_ = d.uid || 'all';
  S.csAuthor = (uid_ !== 'all' && S.csAuthor === uid_) ? 'all' : uid_;
  render();
};

A.csAck = d => {
  const pid = d.pid, evId = d.ev, kind = d.kind;
  if (!canAccessCaseStory(S.user, pid) || !['reviewed', 'cleared'].includes(kind)) {
    audit('Blocked Case Story acknowledgment attempt', pid); saveDB();
    return toast('You do not have access to acknowledge this post.', 'err');
  }
  DB.caseAcks ||= [];
  const idx = DB.caseAcks.findIndex(a => a.patientId === pid && a.targetEventId === evId && a.userId === S.user.id && a.kind === kind);
  if (idx >= 0) {
    DB.caseAcks.splice(idx, 1);
    audit(`Removed ${kind} acknowledgment on Case Story item`, pid);
    saveDB();
    render();
    toast(kind === 'reviewed' ? 'Reviewed mark removed' : 'Cleared mark removed');
  } else {
    DB.caseAcks.push({ id: uid('ca'), patientId: pid, targetEventId: evId, userId: S.user.id, kind, at: new Date().toISOString(), demo: true });
    audit(`Marked Case Story item as ${kind}`, pid);
    saveDB();
    render();
    toast(kind === 'reviewed' ? 'Marked as Reviewed' : 'Marked as Cleared');
  }
};

A.csFocusReply = d => {
  const id = 'cs-reply-' + String(d.ev || '').replace(/[^a-zA-Z0-9_-]/g, '_');
  const el = document.getElementById(id);
  if (el) { el.focus(); el.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' }); }
};

A.csDiscussCall = d => {
  const pid = d.pid, evId = d.ev;
  if (!canAccessCaseStory(S.user, pid)) return;
  const ev = buildCaseStream(pid).find(x => x.id === evId);
  S.csCall = null;
  const cs = ensureCaseCallState(pid);
  if (ev) {
    cs.topic = 'Case Conference: ' + ev.title;
    cs.S = `Discussing Case Story post by ${ev.authorName}: ${ev.title}.`;
  }
  openModal('caseCall', { pid });
};

function captureComposerDraft(pid) {
  const f = $('#cs-post-form');
  if (!f) return;
  S.csDraft = {
    pid,
    type: f.elements.type ? f.elements.type.value : 'note',
    title: f.elements.title ? f.elements.title.value : '',
    body: f.elements.body ? f.elements.body.value : '',
    category: f.elements.category ? f.elements.category.value : (S.csDraft && S.csDraft.category) || 'Lab Result',
    drug: f.elements.drug ? f.elements.drug.value : (S.csDraft && S.csDraft.drug) || '',
    prevDose: f.elements.prevDose ? f.elements.prevDose.value : (S.csDraft && S.csDraft.prevDose) || '',
    nextDose: f.elements.nextDose ? f.elements.nextDose.value : (S.csDraft && S.csDraft.nextDose) || ''
  };
}
I.csPostType = el => { captureComposerDraft(el.dataset.pid); render(); };
I.csDraftSync = el => { captureComposerDraft(el.dataset.pid); };

A.csMention = d => {
  const ta = $('#cs-post-body');
  if (!ta) return;
  const tag = d.tag + ' ';
  const pos = ta.selectionStart ?? ta.value.length;
  const before = ta.value.slice(0, pos), after = ta.value.slice(ta.selectionEnd ?? pos);
  const sep = before && !/\s$/.test(before) ? ' ' : '';
  ta.value = before + sep + tag + after;
  ta.focus();
  const nextPos = (before + sep + tag).length;
  try { ta.setSelectionRange(nextPos, nextPos); } catch (e) { }
  captureComposerDraft(ta.dataset.pid);
};

F.csPost = f => {
  const pid = f.dataset.pid;
  if (!canAccessCaseStory(S.user, pid)) {
    audit('Blocked Case Story post attempt', pid); saveDB();
    return toast('You do not have access to post on this Case Story.', 'err');
  }
  const rawType = f.elements.type ? f.elements.type.value : 'note';
  if (['rx', 'release'].includes(rawType) && !isPhysicianRole(S.user)) {
    return toast('Only assigned physicians can issue e-Rx updates or Release Notes.', 'err');
  }
  const checks = {};
  if (rawType === 'rx') {
    checks.drug = v => (typeof RX_BLOCK !== 'undefined' && RX_BLOCK.test(v)) ? 'Controlled medicines require a special paper prescription outside AYO.' : '';
  }
  const fd = validate(f, checks);
  if (!fd) return;

  const now = new Date().toISOString();
  const body = (fd.get('body') || '').trim();
  const rawTitle = (fd.get('title') || '').trim();
  let fileObj = null, docId = null;

  const pickedFile = f.elements.file && f.elements.file.files ? f.elements.file.files[0] : null;
  if (rawType === 'file' && !pickedFile) {
    const fl = f.elements.file && f.elements.file.closest('.field');
    if (fl) fl.classList.add('invalid');
    return toast('Choose a medical file (PDF, JPG or PNG up to 10 MB).', 'err');
  }
  if (pickedFile) {
    if (pickedFile.size > 10 * 1048576) return toast('That file is larger than 10 MB.', 'err');
    if (!/\.(pdf|jpe?g|png)$/i.test(pickedFile.name)) return toast('Upload a PDF, JPG or PNG file.', 'err');
    const size = pickedFile.size > 1048576 ? (pickedFile.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(pickedFile.size / 1024)) + ' KB';
    const cat = fd.get('category') || (rawType === 'release' ? 'Release Note' : 'Lab Result');
    fileObj = { name: pickedFile.name, size, category: cat };
    docId = uid('doc');
    DB.documents.push({ id: docId, patientId: pid, name: pickedFile.name, size, by: S.user.id, at: now, vis: 'clinical', kind: cat, demo: true });
    audit('Uploaded clinical file to Case Story: ' + pickedFile.name, pid);
  }

  let type = rawType === 'release' ? 'note' : rawType;
  let rxChange = null, locked = false, prc = '';
  let badgeLabel = 'Progress Note', title = rawTitle || 'Clinical Progress Note', category = 'Progress Note';

  if (rawType === 'release') {
    badgeLabel = 'Release Note';
    category = 'Release Note';
    title = rawTitle || 'Physician Release Note';
    locked = true;
    prc = clinicianPrc(S.user);
  } else if (rawType === 'file') {
    badgeLabel = fileObj ? fileObj.category : 'Lab / Imaging';
    category = fileObj ? fileObj.category : 'Lab Result';
    title = rawTitle || (fileObj ? fileObj.name : 'Uploaded Clinical Document');
  } else if (rawType === 'rx') {
    const drug = (fd.get('drug') || '').trim();
    const prevDose = (fd.get('prevDose') || '').trim();
    const nextDose = (fd.get('nextDose') || '').trim();
    const rxNo = 'RX-' + now.slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    rxChange = { drug, prev: prevDose || '', next: nextDose, rxNo, pharmacyStatus: 'Ready for Connected Online Pharmacy verification' };
    badgeLabel = 'e-Rx Dosage Update';
    category = 'e-Rx Dosage Update';
    title = rawTitle || `${drug} ${nextDose}${prevDose ? ' (Updated from ' + prevDose + ')' : ''}`;
    locked = true;
    prc = clinicianPrc(S.user);
  }

  const upd = {
    id: uid('cu'),
    patientId: pid,
    type,
    category,
    badge: badgeLabel,
    authorId: S.user.id,
    at: now,
    title,
    body,
    file: fileObj,
    docId,
    rxChange,
    locked,
    prc: prc || undefined,
    demo: true
  };
  (DB.caseUpdates ||= []).push(upd);

  const mentions = parseMentions(body, pid).filter(id => id !== S.user.id);
  const ptName = patient(pid).name;
  mentions.forEach(uid_ => notify(uid_, `${S.user.name} mentioned you in ${ptName}’s Case Story: ${title}`, csDest(uid_, pid)));
  audit(`Posted ${badgeLabel.toLowerCase()} to Case Story`, pid);

  S.csDraft = null;
  saveDB();
  render();
  toast('Posted to Case Story');
};

F.caseComment = f => {
  const pid = f.dataset.pid, evId = f.dataset.ev;
  if (!canAccessCaseStory(S.user, pid)) {
    audit('Blocked Case Story comment attempt', pid); saveDB();
    return toast('You do not have access to comment on this Case Story.', 'err');
  }
  const body = (f.elements.body.value || '').trim();
  if (!body) { f.elements.body.focus(); return toast('Write a clinical comment first.', 'err'); }
  const mentions = parseMentions(body, pid);
  const c = {
    id: uid('cc'),
    patientId: pid,
    targetEventId: evId,
    authorId: S.user.id,
    authorRole: S.user.role,
    body,
    mentions,
    attachments: [],
    at: new Date().toISOString(),
    demo: true
  };
  (DB.caseComments ||= []).push(c);
  const ptName = patient(pid).name;
  mentions.filter(id => id !== S.user.id).forEach(uid_ => notify(uid_, `${S.user.name} mentioned you in a clinical comment for ${ptName}`, csDest(uid_, pid)));
  audit('Commented on Case Story item', pid);
  saveDB();
  render();
  toast('Clinical comment added');
};

A.csCoSign = d => {
  const u = (DB.caseUpdates || []).find(x => x.id === d.id);
  if (!u || !isPhysicianRole(S.user) || !canAccessCaseStory(S.user, u.patientId)) return;
  u.locked = true;
  u.pendingCoSign = false;
  u.coSignedBy = S.user.id;
  u.coSignedAt = new Date().toISOString();
  u.prc = clinicianPrc(S.user);
  audit('Co-signed Case Conference summary', u.patientId);
  saveDB();
  render();
  toast('Case Conference summary co-signed and locked');
};

/* ─── Add Specialist Modal (Physicians only) ─── */
MODALS.csAddSpec = m => {
  const pid = m.pid;
  if (!isPhysicianRole(S.user) || !canAccessCaseStory(S.user, pid)) {
    return { title: 'Add specialist', body: unauthorized('Only assigned physicians can add clinicians to the care team.') };
  }
  const have = new Set(caseTeamMembers(pid).map(x => x.userId));
  const availDocs = DB.users.filter(u => isPhysicianRole(u) && !have.has(u.id));
  const availProvs = DB.users.filter(u => u.role === 'provider' && u.prc === 'Verified' && !have.has(u.id));
  const opts = availDocs.map(u => ({ v: 'doc|' + u.id, l: `${u.name} · ${u.title || 'Physician'} (MD)` }))
    .concat(availProvs.map(u => ({ v: 'prov|' + u.id, l: `${u.name} · ${u.title || 'Allied Provider'}` })));
  return {
    title: 'Add specialist or provider',
    sub: esc(patient(pid).name + ' · Multi-specialty care team'),
    body: opts.length
      ? `<form id="cs-add-form" class="stack" data-submit="csAddSpec" data-pid="${pid}" novalidate>
          ${field({ name: 'member', label: 'AYO verified clinician', options: opts, required: true })}
          <div class="grid2">
            ${field({ name: 'role', label: 'Physician role (for MDs)', options: CS_DOC_ROLES, value: 'co-managing' })}
            ${field({ name: 'discipline', label: 'Discipline (for allied providers)', options: CS_DISCIPLINES, value: 'PT' })}
          </div>
          ${field({ name: 'specialty', label: 'Specialty label', placeholder: 'e.g. Cardiology, Pulmonology, Home Nursing' })}
          <p class="small muted">Added clinicians immediately receive RA 10173 scoped access to this patient’s Case Story and care history.</p>
        </form>`
      : empty('users', 'All verified AYO clinicians are already on this team', 'New verified specialists will appear here once approved.'),
    foot: `<button class="btn" data-a="close">Cancel</button>${opts.length ? `<button class="btn primary" type="submit" form="cs-add-form">${ic('user-plus')}Add to care team</button>` : ''}`
  };
};

F.csAddSpec = f => {
  const pid = f.dataset.pid;
  if (!isPhysicianRole(S.user) || !canAccessCaseStory(S.user, pid)) return;
  const fd = validate(f);
  if (!fd) return;
  const [kind, uid_] = String(fd.get('member') || '').split('|');
  const target = user(uid_), pt = patient(pid);
  if (!target || !pt) return;
  if (kind === 'doc') {
    pt.doctors ||= [];
    if (!pt.doctors.some(d => d.userId === uid_)) {
      pt.doctors.push({ userId: uid_, specialty: (fd.get('specialty') || '').trim() || target.title || 'Specialist', role: fd.get('role') || 'co-managing' });
    }
  } else {
    pt.providers ||= [];
    if (!pt.providers.some(pr => pr.userId === uid_)) {
      pt.providers.push({ userId: uid_, discipline: fd.get('discipline') || 'PT' });
    }
  }
  notify(uid_, `${S.user.name} added you to ${pt.name}’s Case Story care team`, csDest(uid_, pid));
  audit('Added care team member: ' + target.name, pid);
  saveDB();
  closeModal();
  toast(target.name + ' added to care team');
};

/* ─── 1-Tap Multi-Doctor Video Case Conference Modal ─── */
function ensureCaseCallState(pid) {
  if (!S.csCall || S.csCall.pid !== pid) {
    const pt = patient(pid);
    const members = caseTeamMembers(pid).map(m => m.userId);
    S.csCall = {
      pid,
      members,
      aiConsent: !!(pt && pt.consent && pt.consent.aiTeam),
      aiDrafted: false,
      transcript: [],
      topic: 'Multi-Specialty Case Conference: ' + (pt ? pt.name : 'Patient Review'),
      S: '',
      O: '',
      A: '',
      P: '',
      startedAt: new Date().toISOString()
    };
    audit('Opened Case Conference room', pid);
    saveDB();
  }
  return S.csCall;
}

function csConferenceTranscript(pid, memberIds) {
  const pt = patient(pid), r = referralOf(pid) || {};
  const lm = signedNotes(pid).slice(-1)[0];
  const latestV = (DB.vitals || []).filter(v => v.patientId === pid).sort((a, b) => a.at.localeCompare(b.at)).pop();
  const latestLab = (DB.caseUpdates || []).filter(u => u.patientId === pid && u.type === 'file').sort((a, b) => b.at.localeCompare(a.at))[0];
  const team = caseTeamMembers(pid).filter(m => memberIds.includes(m.userId));
  const doc = team.find(m => m.kind === 'doctor') || { userId: S.user.id, name: S.user.name };
  const ptProv = team.find(m => m.discipline === 'PT') || team.find(m => m.kind === 'provider');
  const rnProv = team.find(m => m.discipline === 'RN');
  const lines = [
    { who: doc.userId, text: `Reviewing ${pt.name} (${r.diagnosis || pt.history}). Confirming current precautions and home recovery plan.` }
  ];
  if (ptProv) {
    const meas = lm && lm.measures ? Object.entries(lm.measures).filter(([, v]) => v != null).map(([k, v]) => `${MEASURE_DEFS[k]?.label || k} ${v}${MEASURE_DEFS[k]?.unit || ''}`).join(', ') : 'steady progress';
    lines.push({ who: ptProv.userId, text: `Latest therapy session notes ${meas}. Home exercise adherence is ${Math.round(adherence(pid).pct * 100)}% this week.` });
  }
  if (rnProv || latestV) {
    lines.push({ who: rnProv ? rnProv.userId : doc.userId, text: latestV ? `Latest home vitals recorded: ${valuesText(latestV)}. Monitoring orthostatic tolerance before ambulation.` : 'Home vitals reviewed; monitoring tolerance closely.' });
  }
  if (latestLab) {
    lines.push({ who: doc.userId, text: `Reviewed ${latestLab.title}. No contraindications to advancing the plan with close home monitoring.` });
  }
  return lines;
}

MODALS.caseCall = m => {
  const pid = m.pid;
  if (!canAccessCaseStory(S.user, pid)) {
    audit('Blocked Case Conference access attempt', pid); saveDB();
    return { title: 'Case Conference', body: unauthorized('Case Conferences are restricted to assigned physicians and allied healthcare providers.') };
  }
  const pt = patient(pid), cs = ensureCaseCallState(pid);
  const team = caseTeamMembers(pid);
  const active = team.filter(x => cs.members.includes(x.userId));
  const isDoc = isPhysicianRole(S.user);

  return {
    title: 'Live Clinician Case Conference',
    wide: true,
    sub: `${esc(pt.name)} · Clinicians & Providers Only · Demo participants`,
    body: `<div class="stack">
      <div class="callout green">
        ${ic('video')}
        <span class="txt"><b>Clinician-only room active.</b> Patients and family never enter Case Conferences; their history records only that the care team met.</span>
      </div>

      <div class="field">
        <span class="label">Invited care team (${active.length} in room)</span>
        <div class="chips" role="group" aria-label="Toggle conference attendees">
          ${team.map(x => `<button type="button" class="chip ${cs.members.includes(x.userId) ? 'on' : ''}" data-a="csConfToggle" data-pid="${pid}" data-uid="${x.userId}" aria-pressed="${cs.members.includes(x.userId)}">${esc(x.name)} (${esc(x.kind === 'doctor' ? 'MD' : x.discipline)})</button>`).join('')}
        </div>
      </div>

      <div class="cs-conf-grid" aria-label="Video participants">
        ${active.map(x => {
          const isMe = x.userId === S.user.id;
          return `<div class="cs-conf-tile ${isMe ? 'speaking' : ''}">
            ${avatar(x.name, x.kind === 'doctor' ? 'blue' : '')}
            <div class="cs-conf-name">${esc(x.name)}</div>
            <div class="cs-conf-role">${esc(x.sub)}${isMe ? ' · Speaking' : ' · Demo'}</div>
          </div>`;
        }).join('')}
      </div>

      <section class="card pad stack ai-card" style="gap:10px">
        <div class="row wrap" style="justify-content:space-between;gap:8px">
          <span class="badge b-blue nodot">${ic('sparkles')}Consent-First AI S/O/P Helper · Demo</span>
          <button type="button" class="btn sm" data-a="csAiDraft" data-pid="${pid}">${ic('wand-sparkles')}Draft AI S/O/P</button>
        </div>
        <label class="check small">
          <input type="checkbox" id="cs-ai-consent" name="aiConsent" data-change="csConfConsent" data-pid="${pid}" ${cs.aiConsent ? 'checked' : ''}>
          <span>Confirm patient consent for AI note drafting in clinician conferences (RA 10173). Raw transcript deletes automatically on sign.</span>
        </label>
        ${cs.aiDrafted ? `<div class="callout blue">${ic('info')}<span class="txt"><b>AI drafted S, O, and P.</b> Clinical Assessment stays strictly blank for clinician reasoning and sign-off.</span></div>` : ''}
        ${cs.transcript.length ? `<details class="disclose">
          <summary>Live room transcript (${cs.transcript.length} lines · auto-deletes on sign)</summary>
          <ol class="transcript" style="margin-top:8px">${cs.transcript.map(l => `<li><b>${esc(nameOf(l.who))}:</b> ${esc(l.text)}</li>`).join('')}</ol>
        </details>` : ''}
      </section>

      <form id="cscf" class="stack" data-submit="csCallSign" data-pid="${pid}" novalidate>
        <div class="field">
          <label for="cs-call-topic">Conference topic</label>
          <input id="cs-call-topic" class="input" name="topic" value="${esc(cs.topic)}" required data-input="csCallInput" data-pid="${pid}">
          <span class="err" role="alert">Enter a conference topic.</span>
        </div>
        <div class="grid2">
          <div class="field">
            <label for="cs-call-s">Subjective (S) <span class="muted">(optional)</span></label>
            <textarea id="cs-call-s" class="input" name="S" rows="2" data-input="csCallInput" data-pid="${pid}">${esc(cs.S)}</textarea>
          </div>
          <div class="field">
            <label for="cs-call-o">Objective (O) <span class="muted">(optional)</span></label>
            <textarea id="cs-call-o" class="input" name="O" rows="2" data-input="csCallInput" data-pid="${pid}">${esc(cs.O)}</textarea>
          </div>
        </div>
        <div class="field">
          <label for="cs-call-a">Assessment (A) · Required clinician sign-off</label>
          <textarea id="cs-call-a" class="input" name="A" rows="2" required placeholder="Required: enter clinical assessment (AI never fills this field)" data-input="csCallInput" data-pid="${pid}">${esc(cs.A)}</textarea>
          <span class="err" role="alert">Clinical Assessment is required before signing.</span>
        </div>
        <div class="field">
          <label for="cs-call-p">Plan (P)</label>
          <textarea id="cs-call-p" class="input" name="P" rows="2" required placeholder="Agreed next steps, medication changes, and follow-up timeline" data-input="csCallInput" data-pid="${pid}">${esc(cs.P)}</textarea>
          <span class="err" role="alert">Enter the agreed clinical plan.</span>
        </div>
      </form>
    </div>`,
    foot: `<button type="button" class="btn" data-a="csCallCancel">Cancel</button>
      <button type="submit" form="cscf" class="btn primary">${ic(isDoc ? 'lock' : 'pin')}${isDoc ? 'Sign & Pin Summary to Case Story' : 'Pin Summary & Request MD Sign-Off'}</button>`
  };
};

A.csCallCancel = () => { S.csCall = null; dismissModal(); };
A.csConfToggle = d => {
  const cs = ensureCaseCallState(d.pid);
  if (d.uid === S.user.id) return toast('You are hosting this Case Conference.', 'info');
  const i = cs.members.indexOf(d.uid);
  if (i >= 0) cs.members.splice(i, 1); else cs.members.push(d.uid);
  renderModal(false);
};
I.csConfConsent = el => {
  const cs = ensureCaseCallState(el.dataset.pid);
  cs.aiConsent = el.checked;
  const pt = patient(el.dataset.pid);
  if (pt) { pt.consent = pt.consent || {}; pt.consent.aiTeam = el.checked; saveDB(); }
};
I.csCallInput = el => {
  const cs = ensureCaseCallState(el.dataset.pid);
  if (el.name && ['topic', 'S', 'O', 'A', 'P'].includes(el.name)) cs[el.name] = el.value;
};
A.csAiDraft = d => {
  const pid = d.pid;
  if (!canAccessCaseStory(S.user, pid)) return;
  const cs = ensureCaseCallState(pid);
  if (!cs.aiConsent) {
    return toast('Confirm patient consent for AI notes before drafting.', 'err');
  }
  const pt = patient(pid), lm = signedNotes(pid).slice(-1)[0];
  const latestV = (DB.vitals || []).filter(v => v.patientId === pid).sort((a, b) => a.at.localeCompare(b.at)).pop();
  const latestLab = (DB.caseUpdates || []).filter(u => u.patientId === pid && u.type === 'file').sort((a, b) => b.at.localeCompare(a.at))[0];
  cs.transcript = csConferenceTranscript(pid, cs.members);
  cs.S = lm && lm.S ? lm.S : `${pt.name} reports steady progress at home; team reviewed symptoms and adherence.`;
  const oParts = [];
  if (lm && lm.O) oParts.push(lm.O);
  if (latestV) oParts.push('Latest home vitals: ' + valuesText(latestV) + '.');
  if (latestLab) oParts.push('Latest lab: ' + latestLab.title + '.');
  cs.O = oParts.join(' ') || 'Objective findings reviewed by attending team.';
  /* Mandatory guardrail: Assessment MUST stay blank for clinician judgment */
  cs.A = '';
  cs.P = 'Continue coordinated home rehabilitation plan, monitor home vitals prior to sessions, and review progress at next multi-specialty check-in.';
  cs.aiDrafted = true;
  audit('Drafted AI S/O/P in Case Conference', pid);
  saveDB();
  renderModal(false);
  const aBox = $('#cs-call-a');
  if (aBox) aBox.focus();
  toast('AI drafted S, O, and P. Write Assessment to sign.');
};

F.csCallSign = f => {
  const pid = f.dataset.pid;
  if (!canAccessCaseStory(S.user, pid)) {
    audit('Blocked Case Conference sign attempt', pid); saveDB();
    return toast('You do not have access to sign this Case Conference.', 'err');
  }
  const fd = validate(f);
  if (!fd) return;
  const cs = ensureCaseCallState(pid);
  const topic = (fd.get('topic') || '').trim();
  const S_ = (fd.get('S') || '').trim();
  const O_ = (fd.get('O') || '').trim();
  const A_ = (fd.get('A') || '').trim();
  const P_ = (fd.get('P') || '').trim();
  if (!A_) {
    const fl = f.elements.A && f.elements.A.closest('.field');
    if (fl) fl.classList.add('invalid');
    return toast('Clinical Assessment is required before signing.', 'err');
  }

  const now = new Date().toISOString();
  const isDoc = isPhysicianRole(S.user);
  const attendees = [...new Set([S.user.id].concat(cs.members))];
  const callId = uid('cl');
  const consultId = isDoc ? uid('cs') : null;

  /* Auto-delete raw transcript on sign (RA 10173) */
  const hadTranscript = cs.transcript.length > 0 || cs.aiDrafted;
  cs.transcript = [];

  (DB.calls ||= []).push({
    id: callId,
    kind: 'team',
    patientId: pid,
    hostId: S.user.id,
    start: cs.startedAt,
    startedAt: cs.startedAt,
    endedAt: now,
    duration: 15,
    durationMin: 15,
    status: 'done',
    reason: topic,
    invites: attendees.filter(id => id !== S.user.id).map(id => ({ userId: id, role: isPhysicianRole(user(id)) ? 'doctor' : 'therapist', status: 'accepted' })),
    joined: attendees.map(id => ({ userId: id, at: cs.startedAt })),
    shareRecord: true,
    consent: { aiNotes: cs.aiConsent ? 'yes' : 'no' },
    transcript: [],
    transcriptDeletedAt: hadTranscript ? now : null,
    consultId,
    demo: true
  });

  if (consultId) {
    (DB.consults ||= []).push({
      id: consultId,
      callId,
      patientId: pid,
      doctorId: S.user.id,
      kind: 'team',
      signedAt: now,
      note: { discussion: [S_, O_].filter(Boolean).join('\n'), decisions: A_ + '\n' + P_, actions: P_ },
      advice: '',
      follow: 'none',
      weeks: null,
      rx: [],
      rxNo: '',
      aiUsed: !!cs.aiDrafted,
      shareWithPatient: false,
      patientSummary: '',
      attendees,
      demo: true
    });
  }

  (DB.caseUpdates ||= []).push({
    id: uid('cu'),
    patientId: pid,
    type: 'call',
    category: 'Case Conference',
    badge: isDoc ? 'Case Conference Summary' : 'Case Conference (Pending MD Sign-Off)',
    authorId: S.user.id,
    at: now,
    title: topic,
    body: `Attendees: ${attendees.map(nameOf).join(', ')}. Assessment: ${A_}. Plan: ${P_}`,
    soap: { S: S_, O: O_, A: A_, P: P_ },
    attendees,
    aiUsed: !!cs.aiDrafted,
    transcriptDeleted: hadTranscript,
    transcriptDeletedAt: hadTranscript ? now : null,
    callId,
    consultId,
    locked: isDoc,
    pendingCoSign: !isDoc,
    prc: isDoc ? clinicianPrc(S.user) : undefined,
    demo: true
  });

  /* Patient timeline gets ONLY privacy-safe notice (never clinical discussion) */
  logEvent(pid, 'meeting', 'Your care team met about your care', ['patient', 'physician', 'provider'], 'users', 'blue');
  const ptName = patient(pid).name;
  attendees.filter(id => id !== S.user.id).forEach(uid_ => {
    notify(uid_, `${S.user.name} ${isDoc ? 'signed and pinned' : 'pinned (MD sign-off requested)'} a Case Conference summary in ${ptName}’s Case Story`, csDest(uid_, pid));
  });
  audit(isDoc ? 'Signed and pinned Case Conference summary to Case Story (transcript deleted)' : 'Pinned Case Conference summary to Case Story pending MD sign-off', pid);

  S.csCall = null;
  saveDB();
  S.modal = null;
  go(isDoc ? 'd_patient' : 't_patient', { id: pid, tab: 'story' });
  toast(isDoc ? 'Case Conference signed and pinned to Case Story' : 'Summary pinned to Case Story; physicians notified');
};

/* ─── Mount Case Story tab & Overview preview into VIEWS.t_patient and VIEWS.d_patient ─── */
WS_TABS.splice(1, 0, ['story', 'Case Story']);

{
  const r0 = VIEWS.t_patient.render;
  VIEWS.t_patient.render = p => {
    const isStory = p.tab === 'story' || p.tab === 'stream';
    const normP = isStory ? Object.assign({}, p, { tab: 'story' }) : p;
    let html = r0(normP);
    if (!canAccessCaseStory(S.user, p.id)) return html;
    if (isStory) {
      html = html.replace('class="btn primary" data-a="go" data-v="t_note"', 'class="btn" data-a="go" data-v="t_note"');
      return html + caseStoryPanel(p.id);
    }
    if ((p.tab || 'overview') === 'overview') {
      const prev = caseStoryPreviewCard(p.id, 't_patient');
      const marker = '<section class="card pad stack"><h2 class="h3">Recent history</h2>';
      return prev ? (html.includes(marker) ? html.replace(marker, prev + marker) : html + prev) : html;
    }
    return html;
  };
}

{
  const r0 = VIEWS.d_patient.render;
  VIEWS.d_patient.render = p => {
    const isStory = p.tab === 'story' || p.tab === 'stream';
    let html = r0(p);
    if (!canAccessCaseStory(S.user, p.id)) return html;
    const tabBarMarker = '<div class="tabs" role="tablist" aria-label="Patient record">';
    const tabIdx = html.indexOf(tabBarMarker);
    if (tabIdx >= 0) {
      const tabClose = html.indexOf('</div>', tabIdx);
      const storyCount = buildCaseStream(p.id).length;
      const storyBtn = `<button role="tab" aria-selected="${isStory}" data-a="go" data-v="d_patient" data-id="${p.id}" data-tab="story">Case Story <span class="n">${storyCount}</span></button>`;
      let tabsSection = html.slice(tabIdx, tabClose + 6);
      if (isStory) {
        tabsSection = tabsSection.replace('aria-selected="true" data-a="go" data-v="d_patient" data-id="' + p.id + '" data-tab="overview"', 'aria-selected="false" data-a="go" data-v="d_patient" data-id="' + p.id + '" data-tab="overview"');
      }
      const firstBtnEnd = tabsSection.indexOf('</button>');
      tabsSection = tabsSection.slice(0, firstBtnEnd + 9) + storyBtn + tabsSection.slice(firstBtnEnd + 9);

      if (isStory) {
        let head = html.slice(0, tabIdx);
        head = head.replace('class="btn primary" data-a="go" data-v="d_referral"', 'class="btn" data-a="go" data-v="d_referral"');
        return head + tabsSection + caseStoryPanel(p.id);
      }
      html = html.slice(0, tabIdx) + tabsSection + html.slice(tabClose + 6);
    }
    if (!p.tab || p.tab === 'overview') {
      const prev = caseStoryPreviewCard(p.id, 'd_patient');
      const marker = '<div class="grid2" style="grid-template-columns:minmax(0,1.6fr)';
      return prev && html.includes(marker) ? html.replace(marker, prev + marker) : html;
    }
    return html;
  };
}

function resetCaseStoryUI() {
  S.csFilter = 'all';
  S.csAuthor = 'all';
  S.csSort = 'desc';
  S.csDraft = null;
  S.csCall = null;
  S._seenCS = null;
}
{ const l0 = A.logout; A.logout = (...a) => { resetCaseStoryUI(); return l0(...a); }; }
{ const r0 = A.resetDemo; A.resetDemo = (...a) => { resetCaseStoryUI(); return r0(...a); }; }
