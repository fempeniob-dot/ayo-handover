/* ═══════════ PHYSICAL THERAPIST / CARE PROVIDER EXPERIENCE ═══════════ */
const myAppts = () => DB.appointments.filter(a => a.providerId === S.user.id).sort((a, b) => a.start.localeCompare(b.start));
const pendingAssessment = () => myPatients(S.user).filter(p => { const r = referralOf(p.id); return r && r.providerId === S.user.id && r.status === 'Assigned' && !signedNotes(p.id).some(n => n.type === 'assessment'); });
function slotHTML(a) {
  const p = patient(a.patientId), done = ['completed', 'no-show', 'cancelled'].includes(a.status);
  return `<button class="slot ${done ? 'done' : ''}" data-a="modal" data-m="appt" data-id="${a.id}"><span class="tm">${fmtTime(a.start)}</span><span style="min-width:0"><span style="display:block;font-weight:500">${esc(p.name)}</span><span class="small muted" style="display:block">${esc(a.title)} · ${esc(p.address.brgy)}</span></span>${badge(apptLabel(a.status), apptTone(a.status))}</button>`;
}
VIEWS.t_overview = { role: 'provider', render() {
  const today = myAppts().filter(a => sameDay(a.start, new Date().toISOString()));
  const drafts = DB.notes.filter(n => n.authorId === S.user.id && n.status === 'draft');
  const avail = DB.referrals.filter(r => r.status === 'Verified' && !r.providerId).sort((a, b) => (b.offeredTo === S.user.id) - (a.offeredTo === S.user.id));
  const pend = pendingAssessment();
  const resq = myAppts().filter(a => a.status === 'reschedule-requested');
  const recent = DB.notes.filter(n => n.authorId === S.user.id && n.status === 'signed').sort((a, b) => b.signedAt.localeCompare(a.signedAt)).slice(0, 4);
  const week = myAppts().filter(a => { const d = daysFromToday(a.start); return d >= 1 && d <= 7 && !['cancelled'].includes(a.status); });
  const tasks = [
    ...drafts.map(n => ({ icon: 'pencil', tone: 'b-amber', t: 'Finish ' + noteTitle(n).toLowerCase(), s: patient(n.patientId).name + ' · started ' + ago(n.createdAt), go: `data-a="go" data-v="t_note" data-id="${n.patientId}" data-tab="${n.id}"` })),
    ...pend.map(p => ({ icon: 'clipboard-check', tone: 'b-red', t: 'Initial assessment due', s: p.name, go: `data-a="go" data-v="t_patient" data-id="${p.id}" data-tab="assessment"` })),
    ...resq.map(a => ({ icon: 'calendar-clock', tone: 'b-blue', t: 'New time requested', s: patient(a.patientId).name + ' · ' + (a.request || ''), go: `data-a="modal" data-m="appt" data-id="${a.id}"` })),
    ...avail.map(r => ({ icon: 'inbox', tone: 'b-green', t: 'New referral available', s: patient(r.patientId).address.brgy + ' · ' + r.reason, go: `data-a="go" data-v="t_referrals"` }))
  ];
  return `<div class="page-head"><div><h1 class="h1">${greet()}, ${esc(firstName(S.user.name))}</h1><p class="sub">${today.length ? `${plural(today.length, 'visit')} today${today[0] ? ', first at ' + fmtTime(today.find(a => !['completed'].includes(a.status))?.start || today[0].start) : ''}.` : 'No visits scheduled today.'}</p></div><button class="btn primary" data-a="modal" data-m="newAppt">${ic('plus')}Schedule visit</button></div>
  <div class="stats four">
    <button class="stat" data-a="go" data-v="t_schedule"><span class="k">${ic('calendar')}Visits today</span><div class="v">${today.length}</div></button>
    <button class="stat" data-a="go" data-v="t_patients"><span class="k">${ic('users')}Active patients</span><div class="v">${myPatients(S.user).filter(p => ['Assigned', 'In Progress'].includes(referralOf(p.id).status)).length}</div></button>
    <button class="stat ${avail.length ? 'accent' : ''}" data-a="go" data-v="t_referrals"><span class="k">${ic('inbox')}New referrals</span><div class="v">${avail.length}</div></button>
    <button class="stat ${drafts.length + pend.length ? 'accent' : ''}" data-a="go" data-v="t_records" data-f="draft"><span class="k">${ic('notebook-pen')}Documentation due</span><div class="v">${drafts.length + pend.length}</div></button>
  </div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <section class="section"><div class="section-head"><h2 class="h3">Today</h2><button class="btn ghost sm" data-a="go" data-v="t_schedule">Full schedule</button></div>
      <div class="day-col">${today.length ? today.map(slotHTML).join('') : `<div class="card">${empty('calendar', 'No visits today', 'Use the time for documentation or follow-ups.')}</div>`}</div></section>
    <section class="section"><div class="section-head"><h2 class="h3">Needs your attention</h2><span class="small muted">${tasks.length}</span></div>
      <div class="card list">${tasks.length ? tasks.map(t => `<button class="li" ${t.go}><span class="badge ${t.tone} nodot" style="width:32px;height:32px;padding:0;justify-content:center;border-radius:10px">${ic(t.icon)}</span><span class="grow"><span class="t" style="display:block">${esc(t.t)}</span><span class="s" style="display:block">${esc(t.s)}</span></span>${ic('chevron-right')}</button>`).join('') : empty('circle-check', 'Nothing pending', 'Documentation and requests are up to date.')}</div></section>
  </div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">Coming up this week</span><span class="fold-meta num">${week.length}</span></summary><div class="fold-body list">${week.length ? week.slice(0, 6).map(a => `<button class="li" data-a="modal" data-m="appt" data-id="${a.id}"><span class="grow"><span class="t" style="display:block">${esc(patient(a.patientId).name)}</span><span class="s" style="display:block">${fmtDay(a.start)}, ${fmtTime(a.start)} · ${esc(a.title)}</span></span>${badge(apptLabel(a.status), apptTone(a.status))}</button>`).join('') : empty('calendar', 'No visits in the next 7 days')}</div></details>
    <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">Recently completed</span><span class="fold-meta num">${recent.length}</span></summary><div class="fold-body list">${recent.length ? recent.map(n => `<button class="li" data-a="modal" data-m="note" data-id="${n.id}"><span class="grow"><span class="t" style="display:block">${esc(patient(n.patientId).name)}</span><span class="s" style="display:block">${noteTitle(n)} · ${fmtDay(n.signedAt)}</span></span>${badge('Signed', 'b-green')}</button>`).join('') : empty('file-text', 'No signed notes yet')}</div></details>
  </div>`;
} };

VIEWS.t_patients = { role: 'provider', render() {
  const list = myPatients(S.user).map(p => ({ p, r: referralOf(p.id), next: upcomingOf(p.id)[0], plan: DB.plans[p.id] }));
  return `<div class="page-head"><div><h1 class="h1">My Patients</h1><p class="sub">${plural(list.length, 'patient')} in your care.</p></div><input class="input" style="max-width:280px" placeholder="Filter patients" aria-label="Filter patients" data-input="rowfilter" data-target="#mypt"></div>
  <section class="card"><div class="table-wrap"><table class="tbl" id="mypt"><thead><tr><th>Patient</th><th>Condition</th><th>Status</th><th>Next visit</th><th>Progress</th></tr></thead><tbody>
  ${list.map(({ p, r, next, plan }) => { const done = signedNotes(p.id).filter(n => n.type === 'session').length; return `<tr data-a="go" data-v="t_patient" data-id="${p.id}" data-name="${esc(p.name.toLowerCase())}" tabindex="0"><td><div class="who">${avatar(p.name, 'sm')}<div><div style="font-weight:500">${esc(p.name)}</div><div class="small muted">${age(p.dob)} · ${esc(p.address.brgy)}</div></div></div></td><td class="small" style="max-width:260px">${esc(r.diagnosis)}</td><td>${badge(r.status)}</td><td class="small">${next ? fmtStamp(next.start) : '<span class="muted">None</span>'}</td><td style="min-width:140px">${plan ? `<div class="bar-track" title="${done} of ${plan.total} sessions"><div class="bar-fill" style="width:${Math.min(100, done / plan.total * 100)}%;background:var(--red)"></div></div><div class="small muted num" style="margin-top:4px">${done} of ${plan.total}</div>` : '<span class="small muted">Assessment due</span>'}</td></tr>`; }).join('')}
  </tbody></table><p class="small muted" id="mypt-none" hidden style="padding:16px">No patients match.</p></div>${list.length ? '' : empty('users', 'No patients yet', 'Accept a referral to start.', `<button class="btn primary" data-a="go" data-v="t_referrals">See referrals</button>`)}</section>`;
} };

const WS_TABS = [['overview', 'Patient Overview'], ['history', 'Medical History'], ['assessment', 'Initial Assessment'], ['records', 'Clinical Records'], ['plan', 'Treatment Plan'], ['sessions', 'Session Reports'], ['progress', 'Progress Tracking'], ['attachments', 'Attachments'], ['team', 'Care Team']];
VIEWS.t_patient = { role: 'provider', render(p) {
  const pt = patient(p.id); const lvl = accessLevel(S.user, p.id);
  if (!pt || lvl !== 'full') { if (pt) { audit('Blocked access attempt', p.id); saveDB(); } return unauthorized(lvl === 'preview' ? 'Accept this referral to open the full record.' : undefined); }
  if (S._seenT !== p.id) { audit('Opened patient workspace', p.id); saveDB(); S._seenT = p.id; }
  const tab = p.tab || 'overview', r = referralOf(p.id), plan = DB.plans[p.id];
  const next = upcomingOf(p.id)[0];
  let body = '';
  if (tab === 'overview') {
    const latest = signedNotes(p.id).slice(-1)[0];
    body = `${r.precautions && r.precautions !== 'None documented' ? `<div class="callout red">${ic('triangle-alert')}<span class="txt"><b>Precautions:</b> ${esc(r.precautions)}</span></div>` : ''}
    <div class="stats four">
      <div class="stat" style="cursor:default"><span class="k">Status</span><div style="margin-top:10px">${badge(r.status)}</div></div>
      <div class="stat" style="cursor:default"><span class="k">Sessions</span><div class="v">${signedNotes(p.id).filter(n => n.type === 'session').length}${plan ? `<span class="muted" style="font-size:15px"> / ${plan.total}</span>` : ''}</div></div>
      <div class="stat" style="cursor:default"><span class="k">Home exercises this week</span><div class="v">${Math.round(adherence(p.id).pct * 100)}%</div></div>
      <button class="stat" ${next ? `data-a="modal" data-m="appt" data-id="${next.id}"` : 'data-a="modal" data-m="newAppt" data-pid="' + p.id + '"'}><span class="k">Next visit</span><div class="h3" style="margin-top:8px">${next ? fmtStamp(next.start) : 'Schedule one'}</div></button>
    </div>
    <div class="grid2" style="align-items:start">
      <section class="card pad stack"><div class="section-head"><h2 class="h3">Latest measurements</h2><button class="btn ghost sm" data-a="go" data-v="t_patient" data-id="${p.id}" data-tab="progress">Progress</button></div>
        ${latest && latest.measures ? `<dl class="kv">${Object.entries(latest.measures).filter(([, v]) => v != null).map(([k, v]) => `<dt>${esc(MEASURE_DEFS[k].label)}</dt><dd><b class="num">${v}${esc(MEASURE_DEFS[k].unit)}</b> ${trendText(p.id, k)}</dd>`).join('')}</dl><p class="small muted">From ${noteTitle(latest).toLowerCase()}, ${fmtDate(latest.createdAt)}</p>` : empty('activity', 'No measurements yet', 'Complete the initial assessment to set baselines.')}</section>
      <section class="card pad stack"><h2 class="h3">Goals</h2>${plan ? plan.goals.map(g => `<div class="row">${ic(g.status === 'Met' ? 'circle-check' : 'target')}<span style="flex:1">${esc(g.text)}</span>${badge(g.status, g.status === 'Met' ? 'b-green' : 'b-blue')}</div>`).join('') : `<p class="small muted">Goals are set during the initial assessment.</p>`}<p class="small muted">Patient’s own words: “${esc(pt.goals)}”</p></section>
    </div>
    <section class="card pad stack"><h2 class="h3">Recent history</h2>${timelineHTML(p.id, 6)}</section>`;
  }
  if (tab === 'history') body = `<div class="grid2" style="align-items:start"><section class="card pad stack"><h2 class="h3">Referral from ${esc(nameOf(r.physicianId))}</h2><dl class="kv" style="grid-template-columns:1fr"><dt>Reason</dt><dd>${esc(r.reason)}</dd><dt>Diagnosis as documented</dt><dd>${esc(r.diagnosis)}</dd><dt>Relevant history</dt><dd>${esc(r.history)}</dd><dt>Functional limitations</dt><dd>${esc(r.limitations)}</dd><dt>Objectives</dt><dd>${esc(r.objectives)}</dd><dt>Care arrangement</dt><dd>${esc(r.arrangement)}</dd></dl></section>
    <section class="card pad stack"><h2 class="h3">Patient-reported</h2><dl class="kv" style="grid-template-columns:1fr"><dt>Conditions</dt><dd>${esc(pt.history)}</dd><dt>Medicines</dt><dd>${esc(pt.meds)}</dd><dt>Allergies</dt><dd>${esc(pt.allergies)}</dd><dt>Home address</dt><dd>${esc([pt.address.line, pt.address.brgy, pt.address.city].filter(Boolean).join(', '))}</dd><dt>Mobile</dt><dd class="num">${esc(pt.phone)}</dd><dt>Emergency contact</dt><dd>${pt.emergency ? `${esc(pt.emergency.name)} (${esc(pt.emergency.relation)}) · <span class="num">${esc(pt.emergency.phone)}</span>` : 'Not provided'}</dd></dl></section></div>`;
  if (tab === 'assessment') { const a = signedNotes(p.id).find(n => n.type === 'assessment'); const draft = notesOf(p.id).find(n => n.type === 'assessment' && n.status === 'draft');
    body = a ? `<section class="card pad stack"><div class="section-head"><div><h2 class="h3">Initial assessment</h2><p class="small muted">${esc(nameOf(a.authorId))} · ${fmtStamp(a.createdAt)}</p></div><button class="btn" data-a="modal" data-m="note" data-id="${a.id}">${ic('eye')}Open full note</button></div>
      <dl class="kv">${Object.entries(a.measures).filter(([, v]) => v != null).map(([k, v]) => `<dt>Baseline ${esc(MEASURE_DEFS[k].label.toLowerCase())}</dt><dd class="num"><b>${v}${esc(MEASURE_DEFS[k].unit)}</b></dd>`).join('')}<dt>Findings</dt><dd>${esc(a.O)}</dd><dt>Assessment</dt><dd>${esc(a.A)}</dd><dt>Plan</dt><dd>${esc(a.P)}</dd></dl></section>`
      : `<section class="card">${empty('clipboard-check', draft ? 'Assessment draft in progress' : 'Initial assessment not done yet', 'Record baselines, findings, goals and the plan of care. Signing it starts active treatment.', `<button class="btn primary" data-a="go" data-v="t_note" data-id="${p.id}" ${draft ? `data-tab="${draft.id}"` : ''}>${ic('notebook-pen')}${draft ? 'Continue assessment' : 'Start initial assessment'}</button>`)}</section>`; }
  if (tab === 'records') body = `<div class="grid2" style="grid-template-columns:minmax(0,1.5fr) minmax(260px,1fr);align-items:start"><section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">All clinical records</h2><button class="btn sm primary" data-a="go" data-v="t_note" data-id="${p.id}">${ic('plus')}New note</button></div>${notesList(p.id)}</section><section class="card pad stack"><div class="section-head"><h2 class="h3">Patient history</h2><button class="btn ghost sm" data-a="modal" data-m="access" data-id="${p.id}">Access history</button></div>${timelineHTML(p.id)}</section></div>`;
  if (tab === 'plan') { const hep = DB.hep.filter(h => h.patientId === p.id);
    body = plan ? `<div class="grid2" style="align-items:start"><section class="card pad stack"><div class="section-head"><h2 class="h3">Plan of care</h2></div><dl class="kv"><dt>Frequency</dt><dd>${esc(plan.frequency)}</dd><dt>Planned visits</dt><dd>${plan.total}</dd><dt>Started</dt><dd>${fmtDate(plan.start)}</dd><dt>Patient summary</dt><dd>${esc(plan.patientSummary)}</dd></dl>
      <hr class="divider"><div class="section-head"><h3 class="h3">Goals</h3><button class="btn ghost sm" data-a="modal" data-m="addGoal" data-id="${p.id}">${ic('plus')}Add goal</button></div>
      ${plan.goals.map(g => `<div class="row"><span style="flex:1">${esc(g.text)}</span><button class="btn sm ${g.status === 'Met' ? '' : 'ghost'}" data-a="toggleGoal" data-id="${p.id}" data-g="${g.id}" aria-pressed="${g.status === 'Met'}">${ic(g.status === 'Met' ? 'circle-check' : 'target')}${g.status === 'Met' ? 'Met' : 'Mark met'}</button></div>`).join('')}
      <hr class="divider"><h3 class="h3">Outcome targets</h3><dl class="kv">${plan.measures.map(k => `<dt>${esc(MEASURE_DEFS[k].label)}</dt><dd class="num">${plan.targets[k] != null ? plan.targets[k] + esc(MEASURE_DEFS[k].unit) : '<span class="muted">Not set</span>'}</dd>`).join('')}</dl></section>
      <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Home exercise program</h2><button class="btn sm primary" data-a="modal" data-m="assignEx" data-pid="${p.id}">${ic('plus')}Assign</button></div>
        ${hep.length ? hep.map(h => { const ex = exercise(h.exId); return `<div class="ex"><span class="thumb">${ic('dumbbell')}</span><button style="all:unset;cursor:pointer" data-a="modal" data-m="exercise" data-ex="${ex.id}"><div style="font-weight:500">${esc(ex.name)}</div><div class="small muted">${esc(h.dose)} · since ${fmtDate(h.at, { month: 'short', day: 'numeric' })}</div></button><button class="btn ghost icon sm" data-a="modal" data-m="confirm" data-ttl="Remove ${esc(ex.name)}?" data-msg="The exercise is removed from the patient’s program. Past completion records are kept." data-ok="Remove exercise" data-act="unassignEx" data-id="${h.id}" aria-label="Remove ${esc(ex.name)}">${ic('x')}</button></div>`; }).join('') : empty('dumbbell', 'No exercises assigned')}
        <div style="padding:12px 16px;border-top:1px solid var(--border)" class="small muted">Adherence this week: <b>${Math.round(adherence(p.id).pct * 100)}%</b></div></section></div>`
      : `<section class="card">${empty('list-checks', 'No plan of care yet', 'The plan is created when you sign the initial assessment.', `<button class="btn primary" data-a="go" data-v="t_patient" data-id="${p.id}" data-tab="assessment">Go to assessment</button>`)}</section>`; }
  if (tab === 'sessions') { const reps = DB.reports.filter(x => x.patientId === p.id).sort((a, b) => b.at.localeCompare(a.at));
    body = `<div class="grid2" style="align-items:start"><section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Session notes</h2><button class="btn sm primary" data-a="go" data-v="t_note" data-id="${p.id}">${ic('plus')}Document session</button></div>${notesList(p.id)}</section>
      <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Progress reports</h2><button class="btn sm" data-a="modal" data-m="newReport" data-pid="${p.id}" ${signedNotes(p.id).length ? '' : 'disabled'}>${ic('file-plus')}Create report</button></div>
        ${reps.length ? `<div class="list">${reps.map(x => `<div class="li static"><span class="avatar sm">${ic('file-text')}</span><button style="all:unset;cursor:pointer;flex:1;min-width:0" data-a="modal" data-m="report" data-id="${x.id}"><span class="t" style="display:block">${esc(x.title)}</span><span class="s" style="display:block">${fmtDate(x.at)}</span></button><label class="check small" style="align-items:center"><input type="checkbox" data-change="releaseRep" data-id="${x.id}" ${x.released ? 'checked' : ''}>Shared with patient</label></div>`).join('')}</div>` : empty('file-text', 'No reports yet', 'Create a report from recorded measurements and share it with the patient.')}</section></div>`; }
  if (tab === 'progress') { const done = apptsOf(p.id).filter(a => a.status === 'completed').length, miss = apptsOf(p.id).filter(a => a.status === 'no-show').length; const adh = adherence(p.id, 14);
    body = plan ? `<div class="stats four"><div class="stat" style="cursor:default"><span class="k">Visits completed</span><div class="v">${done}</div></div><div class="stat" style="cursor:default"><span class="k">Missed visits</span><div class="v">${miss}</div></div><div class="stat" style="cursor:default"><span class="k">Upcoming</span><div class="v">${upcomingOf(p.id).length}</div></div><div class="stat" style="cursor:default"><span class="k">Exercise adherence, 14 days</span><div class="v">${Math.round(adh.pct * 100)}%</div></div></div>
      <section class="card pad stack"><h2 class="h3">Outcome measures</h2><div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">${plan.measures.map(k => `<div><div class="row" style="justify-content:space-between;margin-bottom:4px"><b class="small">${esc(MEASURE_DEFS[k].label)}</b>${trendText(p.id, k)}</div>${progressChart(p.id, k)}</div>`).join('')}</div><p class="small muted">Only measurements from signed notes are plotted. Drafts are excluded.</p></section>
      <section class="card pad stack"><h2 class="h3">Home exercise adherence</h2><div class="week" style="grid-template-columns:repeat(14,1fr)">${adh.days.map(d => `<div><div style="margin-bottom:6px">${d.d.getDate()}</div><div class="d ${d.c >= d.n ? 'full' : d.c ? 'part' : ''}" title="${d.c} of ${d.n}">${d.c}</div></div>`).join('')}</div><p class="small muted">Exercises marked done by the patient each day.</p></section>`
      : `<section class="card">${empty('trending-up', 'No progress data yet', 'Baselines are set in the initial assessment.')}</section>`; }
  if (tab === 'attachments') body = `<section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Attachments</h2><button class="btn sm primary" data-a="modal" data-m="upload" data-pid="${p.id}">${ic('upload')}Upload</button></div>${docList(p.id)}${(r.docs || []).length ? `<div class="small muted" style="padding:8px 16px 0">Attached to referral</div><div class="list">${r.docs.map(d => `<div class="li static"><span class="avatar grey sm">${ic('file-text')}</span><span class="grow"><span class="t" style="display:block">${esc(d.name)}</span><span class="s" style="display:block">${esc(d.size)} · ${esc(nameOf(d.by))}</span></span></div>`).join('')}</div>` : ''}</section>`;
  if (tab === 'team') { const pu = patientUser(p.id);
    body = `<div class="grid2" style="align-items:start"><section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Care team</h2><button class="btn ghost sm" data-a="modal" data-m="access" data-id="${p.id}">Access history</button></div><div class="list">
      ${[[r.physicianId, 'Referring physician'], [r.providerId, 'Treating therapist']].map(([id, role]) => `<div class="li static">${avatar(nameOf(id), user(id).role === 'provider' ? 'blue' : '')}<span class="grow"><span class="t" style="display:block">${esc(nameOf(id))}</span><span class="s" style="display:block">${role} · ${esc(user(id).title)}</span></span>${badge('PRC verified', 'b-green')}</div>`).join('')}
      <div class="li static">${avatar(pt.name, 'grey')}<span class="grow"><span class="t" style="display:block">${esc(pt.name)}</span><span class="s" style="display:block">Patient${pu ? ' · has an AYO account' : ' · no app account yet'}</span></span></div>
      ${pt.emergency ? `<div class="li static">${avatar(pt.emergency.name, 'grey')}<span class="grow"><span class="t" style="display:block">${esc(pt.emergency.name)}</span><span class="s" style="display:block">${esc(pt.emergency.relation)} · emergency contact · <span class="num">${esc(pt.emergency.phone)}</span></span></span></div>` : ''}</div>
      <div class="row wrap" style="padding:12px 16px;border-top:1px solid var(--border)"><button class="btn sm" data-a="go" data-v="t_messages" data-id="${p.id}" data-tab="care">${ic('message-circle')}Message patient</button><button class="btn sm" data-a="go" data-v="t_messages" data-id="${p.id}" data-tab="clinical">${ic('stethoscope')}Message physician</button></div></section>
      <section class="card pad stack"><h2 class="h3">Referral comments</h2>${commentsHTML(r)}</section></div>`; }
  return `<div><button class="btn ghost sm" data-a="go" data-v="t_patients" style="margin-left:-8px">${ic('chevron-left')}My Patients</button></div>
  <div class="page-head"><div class="row">${avatar(pt.name, 'lg')}<div><h1 class="h1">${esc(pt.name)}</h1><p class="sub">${age(pt.dob)} years · ${esc(pt.sex)} · ${esc(r.diagnosis)}</p></div></div>
    <div class="row wrap"><button class="btn" data-a="modal" data-m="newAppt" data-pid="${p.id}">${ic('calendar')}Schedule</button><button class="btn primary" data-a="go" data-v="t_note" data-id="${p.id}">${ic('notebook-pen')}Document visit</button></div></div>
  <div class="tabs" role="tablist" aria-label="Patient workspace">${WS_TABS.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-a="go" data-v="t_patient" data-id="${p.id}" data-tab="${k}">${l}</button>`).join('')}</div>
  ${body}`;
} };
A.toggleGoal = d => { const plan = DB.plans[d.id]; const g = plan.goals.find(x => x.id === d.g); g.status = g.status === 'Met' ? 'In progress' : 'Met'; if (g.status === 'Met') logEvent(d.id, 'goal', 'Goal met: ' + g.text, ['patient', 'physician', 'provider'], 'target', 'green'); audit('Updated goal', d.id); saveDB(); render(); toast(g.status === 'Met' ? 'Goal marked as met' : 'Goal reopened'); };
MODALS.addGoal = m => ({ title: 'Add a goal', body: `<form id="agf" data-submit="addGoal" data-id="${m.id}" novalidate>${field({ name: 'text', label: 'Goal', required: true, placeholder: 'Write it so the patient understands it, e.g. “Walk to the market without a cane”' })}</form>`, foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="agf">Add goal</button>` });
F.addGoal = f => { const fd = validate(f); if (!fd) return; DB.plans[f.dataset.id].goals.push({ id: uid('g'), text: fd.get('text').trim(), status: 'In progress' }); audit('Added goal', f.dataset.id); saveDB(); closeModal(); toast('Goal added'); };
I.releaseRep = el => { const x = DB.reports.find(r => r.id === el.dataset.id); x.released = el.checked; if (el.checked) { const pu = patientUser(x.patientId); if (pu) notify(pu.id, `${S.user.name} shared “${x.title}” with you`, { v: 'p_records' }); logEvent(x.patientId, 'report', x.title + ' shared with patient', ['patient', 'physician', 'provider'], 'file-text', 'blue'); } audit((el.checked ? 'Shared ' : 'Unshared ') + x.title, x.patientId); saveDB(); toast(el.checked ? 'Shared with the patient' : 'No longer visible to the patient'); };
MODALS.newReport = m => {
  const pid = m.pid, plan = DB.plans[pid];
  const auto = plan ? plan.measures.map(k => { const s = measureSeries(pid, k); if (s.length < 1) return ''; const d = MEASURE_DEFS[k]; return `${d.friendly}: ${s[0].v}${d.unit.trim()} at the start, ${s[s.length - 1].v}${d.unit.trim()} now.`; }).filter(Boolean).join(' ') : '';
  return { title: 'Create progress report', sub: 'Measurements are copied from signed notes. Write the summary in plain language for the patient.',
    body: `<form id="nrp" class="stack" data-submit="newReport" data-pid="${pid}" novalidate>${field({ name: 'title', label: 'Title', required: true, value: 'Progress report, ' + fmtDate(new Date().toISOString(), { month: 'long', day: 'numeric' }) })}
      ${field({ name: 'summary', label: 'Summary for the patient', type: 'textarea', rows: 5, required: true, value: auto + ' ' })}
      <label class="check"><input type="checkbox" name="release" checked><span>Share with the patient now</span></label></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="nrp">Create report</button>` };
};
F.newReport = f => {
  const fd = validate(f); if (!fd) return; const pid = f.dataset.pid;
  const rep = { id: uid('rep'), patientId: pid, title: fd.get('title').trim(), by: S.user.id, at: new Date().toISOString(), released: !!fd.get('release'), summary: fd.get('summary').trim() };
  DB.reports.push(rep); audit('Created ' + rep.title, pid);
  if (rep.released) { const pu = patientUser(pid); if (pu) notify(pu.id, `${S.user.name} shared “${rep.title}” with you`, { v: 'p_records' }); logEvent(pid, 'report', rep.title + ' shared with patient', ['patient', 'physician', 'provider'], 'file-text', 'blue'); }
  const r = referralOf(pid); notify(r.physicianId, `${S.user.name} created a progress report for ${patient(pid).name}`, { v: 'd_patient', id: pid });
  saveDB(); closeModal(); toast('Report created');
};
MODALS.assignEx = m => ({ title: 'Assign a home exercise', sub: esc(patient(m.pid).name),
  body: `<form id="aef" class="stack" data-submit="assignEx" data-pid="${m.pid}" novalidate>${field({ name: 'ex', label: 'Exercise', required: true, options: HEP_LIBRARY.filter(e => !DB.hep.some(h => h.patientId === m.pid && h.exId === e.id)).map(e => ({ v: e.id, l: e.name + ', ' + e.area })), value: m.ex || '' })}${field({ name: 'dose', label: 'Dose and frequency', required: true, placeholder: 'e.g. 2 sets of 10, twice a day' })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="aef">Assign exercise</button>` });
F.assignEx = f => {
  const fd = validate(f); if (!fd) return; const pid = f.dataset.pid; if (accessLevel(S.user, pid) !== 'full') return;
  DB.hep.push({ id: uid('h'), patientId: pid, exId: fd.get('ex'), dose: fd.get('dose'), by: S.user.id, at: new Date().toISOString() });
  const pu = patientUser(pid); if (pu) notify(pu.id, `New home exercise: ${exercise(fd.get('ex')).name}`, { v: 'p_care' });
  logEvent(pid, 'hep', 'Home exercise added: ' + exercise(fd.get('ex')).name, ['patient', 'provider'], 'dumbbell', 'blue'); audit('Assigned exercise', pid);
  saveDB(); closeModal(); toast('Exercise assigned');
};
A.unassignEx = d => { const i = DB.hep.findIndex(h => h.id === d.id); if (i < 0) return; const h = DB.hep[i]; DB.hep.splice(i, 1); audit('Removed exercise', h.patientId); saveDB(); S.modal = null; render(); toast('Exercise removed'); };

/* ─── Clinical documentation: assessment, session and discharge notes (SOAP) ─── */
VIEWS.t_note = { role: 'provider', render(p) {
  const pt = patient(p.id); if (!pt || accessLevel(S.user, p.id) !== 'full') return unauthorized();
  const draft = p.tab ? DB.notes.find(n => n.id === p.tab && n.authorId === S.user.id && n.status === 'draft') : null;
  const hasAssess = signedNotes(p.id).some(n => n.type === 'assessment');
  const type = draft ? draft.type : hasAssess ? 'session' : 'assessment';
  const plan = DB.plans[p.id]; const r = referralOf(p.id);
  const keys = plan ? plan.measures : ['pain'];
  const mv = k => draft && draft.measures && draft.measures[k] != null ? draft.measures[k] : '';
  const appt = p.f ? DB.appointments.find(a => a.id === p.f) : upcomingOf(p.id).find(a => sameDay(a.start, new Date().toISOString()));
  const nextNo = signedNotes(p.id).filter(n => n.type === 'session').length + 1;
  const painV = mv('pain') === '' ? 0 : mv('pain');
  return `<div><button class="btn ghost sm" data-a="go" data-v="t_patient" data-id="${p.id}" data-tab="records" style="margin-left:-8px">${ic('chevron-left')}${esc(pt.name)}</button></div>
  <div class="page-head"><div><h1 class="h1">${type === 'assessment' ? 'Initial assessment' : draft && draft.type === 'discharge' ? 'Discharge summary' : 'Session note'}</h1><p class="sub">${esc(pt.name)} · ${esc(r.diagnosis)}${appt ? ' · ' + esc(appt.title) + ', ' + fmtStamp(appt.start) : ''}</p></div>${draft ? badge('Draft saved ' + ago(draft.createdAt), 'b-amber') : ''}</div>
  ${r.precautions && r.precautions !== 'None documented' ? `<div class="callout red">${ic('triangle-alert')}<span class="txt"><b>Precautions:</b> ${esc(r.precautions)}</span></div>` : ''}
  <section class="card pad row template-bar" style="gap:12px;flex-wrap:wrap;max-width:920px"><span class="icon-tile blue">${ic('layout-template')}</span><div style="flex:1;min-width:200px"><b>Start from a template</b><div class="small muted">Fills empty fields with prompts in [brackets]. Replace every prompt before signing.</div></div>
    <label class="sr" for="tpl">Template</label><select id="tpl" class="input" style="max-width:240px" data-change="applyTemplate"><option value="">Choose a condition</option>${Object.entries(NOTE_TEMPLATES).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></section>
  <form id="notef" class="stack-lg" data-submit="signNote" data-pid="${p.id}" data-draft="${draft ? draft.id : ''}" data-appt="${appt ? appt.id : ''}" novalidate style="max-width:920px">
    ${type !== 'assessment' ? `<section class="card pad stack"><div class="grid2">${field({ name: 'type', label: 'Note type', options: [{ v: 'session', l: 'Treatment session' }, { v: 'discharge', l: 'Discharge summary' }], value: draft ? draft.type : 'session', required: true })}${field({ name: 'sessionNo', label: 'Session number', type: 'number', value: draft ? draft.sessionNo : nextNo, required: true, attrs: 'min="1"' })}</div></section>` : '<input type="hidden" name="type" value="assessment"><input type="hidden" name="sessionNo" value="0">'}
    <section class="card pad stack"><div class="note-block"><span class="letter">S</span><div class="stack" style="gap:8px"><h2 class="h3">Subjective</h2>${field({ name: 'S', label: 'What the patient reports', type: 'textarea', value: draft?.S || '', required: true, placeholder: 'Symptoms, pain behaviour, function, adherence, concerns' })}</div></div></section>
    <section class="card pad stack"><div class="note-block"><span class="letter">O</span><div class="stack" style="gap:16px"><h2 class="h3">Objective</h2>
      <div class="field"><label for="pain">Pain now (0–10)</label><div class="slider"><input id="pain" type="range" name="pain" min="0" max="10" step="1" value="${painV}" data-input="painOut" style="--v:${painV * 10}%"><output id="painOut" class="num">${painV}</output></div></div>
      ${type === 'assessment' && !plan ? `<div class="field check-wrap"><span class="label">Outcome measures to track</span><div class="chips">${Object.keys(MEASURE_DEFS).filter(k => k !== 'pain').map(k => `<label class="chip"><input type="checkbox" name="track" value="${k}" data-change="trackToggle">${esc(MEASURE_DEFS[k].label)}</label>`).join('')}</div><span class="err">Choose at least one measure to track progress.</span></div><div class="grid3" id="trackInputs"></div>`
        : `<div class="grid3">${keys.filter(k => k !== 'pain').map(k => field({ name: 'm_' + k, label: MEASURE_DEFS[k].label + ' (' + MEASURE_DEFS[k].unit.trim() + ')', type: 'number', value: mv(k), attrs: 'step="0.1" inputmode="decimal"', hint: lastValHint(p.id, k) })).join('')}</div>`}
      ${field({ name: 'O', label: 'Findings and measurements', type: 'textarea', value: draft?.O || '', required: true, placeholder: 'Observation, range of motion, strength, special tests, functional tests' })}</div></div></section>
    <section class="card pad stack"><div class="note-block"><span class="letter">A</span><div class="stack" style="gap:8px"><h2 class="h3">Assessment</h2>${field({ name: 'A', label: 'Clinical reasoning', type: 'textarea', value: draft?.A || '', required: true, placeholder: 'Interpretation, progress toward goals, prognosis' })}</div></div></section>
    <section class="card pad stack"><div class="note-block"><span class="letter">P</span><div class="stack" style="gap:12px"><h2 class="h3">Plan</h2>
      ${field({ name: 'interventions', label: 'Interventions provided', type: 'textarea', value: draft?.interventions || '', rows: 2, required: type !== 'assessment' })}
      ${field({ name: 'P', label: 'Plan', type: 'textarea', value: draft?.P || '', required: true, placeholder: 'Next steps, frequency, progression, referrals' })}
      ${type === 'assessment' && !plan ? `<div class="grid2">${field({ name: 'frequency', label: 'Visit frequency', options: ['Once a week', 'Twice a week', 'Three times a week'], required: true, value: 'Twice a week' })}${field({ name: 'total', label: 'Planned visits', type: 'number', value: 12, required: true, attrs: 'min="1" max="60"' })}</div>
        ${field({ name: 'goals', label: 'Goals (one per line, in words the patient understands)', type: 'textarea', rows: 3, required: true, placeholder: 'Walk to the market without a cane\nClimb the stairs at home safely' })}
        ${field({ name: 'summary', label: 'Plan summary for the patient', required: true, placeholder: 'e.g. We’ll work on your shoulder movement so you can reach overhead again.' })}` : ''}
      <div class="field"><span class="label">Add home exercises <span class="muted">(optional)</span></span><div class="chips">${HEP_LIBRARY.filter(e => !DB.hep.some(h => h.patientId === p.id && h.exId === e.id)).map(e => `<label class="chip"><input type="checkbox" name="hep" value="${e.id}">${esc(e.name)}</label>`).join('')}</div><span class="hint">Added with the library’s default dose. Adjust doses in Treatment Plan.</span></div>
    </div></div></section>
    <div class="callout blue">${ic('info')}<span class="txt">Signing locks this note with your name and the time. Later corrections are added as amendments; the original stays visible.</span></div>
    <div class="row wrap" style="justify-content:flex-end;gap:8px;position:sticky;bottom:12px;z-index:5"><div class="glass row note-actions" style="padding:8px;border-radius:16px;gap:8px;flex-wrap:wrap"><span id="autosave" class="small muted">${draft && draft.savedAt ? 'Saved on this device, ' + fmtTime(draft.savedAt) : 'Autosaves on this device as you type'}</span><button type="button" class="btn" data-a="saveDraft">${ic('pencil')}Save draft</button><button class="btn primary">${ic('lock')}Sign and complete</button></div></div>
  </form>`;
} };
function lastValHint(pid, k) { const s = measureSeries(pid, k); const tg = DB.plans[pid] && DB.plans[pid].targets[k]; return s.length ? `Last: ${s[s.length - 1].v}${MEASURE_DEFS[k].unit.trim()}${tg != null ? ' · goal ' + tg + MEASURE_DEFS[k].unit.trim() : ''}` : ''; }
I.painOut = el => { $('#painOut').textContent = el.value; el.style.setProperty('--v', el.value * 10 + '%'); };
I.trackToggle = () => {
  const box = $('#trackInputs'); const keep = {}; $$('input', box).forEach(i => keep[i.name] = i.value);
  box.innerHTML = $$('input[name=track]:checked').map(c => { const k = c.value; return field({ name: 'm_' + k, label: 'Baseline ' + MEASURE_DEFS[k].label.toLowerCase() + ' (' + MEASURE_DEFS[k].unit.trim() + ')', type: 'number', value: keep['m_' + k] || '', required: true, attrs: 'step="0.1" inputmode="decimal"' }) + field({ name: 't_' + k, label: 'Target (' + MEASURE_DEFS[k].unit.trim() + ')', type: 'number', value: keep['t_' + k] || '', required: true, attrs: 'step="0.1" inputmode="decimal"' }); }).join('');
};
function collectNote(f) {
  const fd = new FormData(f); const measures = { pain: Number(fd.get('pain')) };
  $$('input[name^="m_"]', f).forEach(i => { if (i.value !== '') measures[i.name.slice(2)] = Number(i.value); });
  return { fd, measures, data: { type: fd.get('type'), sessionNo: Number(fd.get('sessionNo')) || 0, S: fd.get('S').trim(), O: fd.get('O').trim(), A: fd.get('A').trim(), P: fd.get('P').trim(), interventions: (fd.get('interventions') || '').trim(), measures } };
}
A.saveDraft = () => {
  const f = $('#notef'); const pid = f.dataset.pid; const { data } = collectNote(f);
  let n = f.dataset.draft ? DB.notes.find(x => x.id === f.dataset.draft) : null;
  if (n) Object.assign(n, data, { createdAt: new Date().toISOString() });
  else { n = Object.assign({ id: uid('n'), patientId: pid, status: 'draft', authorId: S.user.id, createdAt: new Date().toISOString(), signedAt: null, amendments: [], demo: true }, data); DB.notes.push(n); }
  audit('Saved draft ' + noteTitle(n).toLowerCase(), pid); saveDB();
  S.p.tab = n.id; f.dataset.draft = n.id; toast('Draft saved. Only you can see it.');
};
F.signNote = f => {
  const pid = f.dataset.pid; const isAssessNew = f.elements.type.value === 'assessment' && !DB.plans[pid];
  if (isAssessNew) { const tf = $('input[name=track]', f).closest('.field'); const ok = $$('input[name=track]:checked', f).length > 0; tf.classList.toggle('invalid', !ok); if (!ok) { toast('Choose at least one measure to track.', 'err'); tf.scrollIntoView({ block: 'center' }); return; } }
  const fdv = validate(f); if (!fdv) return;
  const prompt = $$('textarea, input[type=text]', f).find(el => /\[[^\]]{2,}\]/.test(el.value));
  if (prompt) { const fl = prompt.closest('.field'); if (fl) { fl.classList.add('invalid'); fl.querySelector('.err').textContent = 'Replace or delete the [bracketed] template prompts before signing.'; } const mm = /\[[^\]]{2,}\]/.exec(prompt.value); prompt.focus(); if (mm) prompt.setSelectionRange(mm.index, mm.index + mm[0].length); prompt.scrollIntoView({ block: 'center' }); return toast('Template prompts are still in “' + (fl ? fl.querySelector('label').textContent : 'a field') + '”.', 'err'); }
  const v = collectNote(f), fd = v.fd;
  S._pendingSign = { pid, draft: f.dataset.draft, appt: f.dataset.appt, data: v.data, form: { frequency: fd.get('frequency'), total: fd.get('total'), goals: fd.get('goals'), summary: fd.get('summary') }, tracks: $$('input[name=track]:checked', f).map(c => c.value), targets: Object.fromEntries($$('input[name^="t_"]', f).map(i => [i.name.slice(2), Number(i.value)])), hep: $$('input[name=hep]:checked', f).map(c => c.value), template: f.dataset.template || null };
  openModal('confirm', { ttl: 'Sign and complete this note?', msg: NET.online ? 'The note becomes part of the clinical record with your name and the current time. You can add amendments later, but you can’t edit the signed text.' : 'You are offline. The note is locked with your name and the current time now, and is added to the record as soon as you reconnect.', ok: 'Sign note', act: 'doSign' });
};
A.doSign = () => {
  const ps = S._pendingSign; if (!ps) return; S._pendingSign = null;
  if (!NET.online) { queueSign(ps); S.modal = null; go('t_records', { f: 'all' }); toast('Signed on this device. It will send when you reconnect.'); return; }
  finalizeSign(ps); go('t_patient', { id: ps.pid, tab: ps.data.type === 'assessment' ? 'plan' : 'progress' }); toast('Note signed and added to the record');
};
/* Applies a signed note to the record. Runs at once when online, or later from the offline outbox with the original sign time. */
function finalizeSign(ps, signedAt) {
  const { pid, data } = ps; const fd = { get: k => ps.form[k] }; const now = signedAt || new Date().toISOString();
  let n = ps.draft ? DB.notes.find(x => x.id === ps.draft) : null;
  if (n) Object.assign(n, data, { status: 'signed', signedAt: now, createdAt: n.createdAt });
  else { n = Object.assign({ id: uid('n'), patientId: pid, authorId: S.user.id, createdAt: now, amendments: [], demo: true }, data, { status: 'signed', signedAt: now }); DB.notes.push(n); }
  const r = referralOf(pid); const pu = patientUser(pid);
  if (data.type === 'assessment' && !DB.plans[pid]) {
    DB.plans[pid] = { frequency: fd.get('frequency'), total: Number(fd.get('total')), start: now, measures: ['pain', ...ps.tracks], targets: Object.assign({}, ps.targets), goals: String(fd.get('goals')).split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ id: uid('g'), text: t, status: 'In progress' })), patientSummary: fd.get('summary') };
  }
  ps.hep.forEach(exId => DB.hep.push({ id: uid('h'), patientId: pid, exId, dose: exercise(exId).dose, by: S.user.id, at: now }));
  if (ps.appt) { const a = DB.appointments.find(x => x.id === ps.appt); if (a && !['completed'].includes(a.status)) { a.status = 'completed'; if (a.trip) a.trip.state = 'done'; applyPackage(a); } }
  const ALL = ['patient', 'physician', 'provider'];
  if (data.type === 'assessment') { r.status = 'In Progress'; logEvent(pid, 'assessment', 'Initial assessment completed. Treatment is active', ALL, 'clipboard-check', 'green'); notify(r.physicianId, `Initial assessment completed for ${patient(pid).name}`, { v: 'd_patient', id: pid }); if (pu) notify(pu.id, 'Your treatment plan is ready in My Care', { v: 'p_care' }); }
  else if (data.type === 'discharge') { r.status = 'Completed'; logEvent(pid, 'discharge', 'Discharged. Care episode completed', ALL, 'circle-check', 'green'); notify(r.physicianId, `${patient(pid).name} was discharged`, { v: 'd_patient', id: pid }); if (pu) notify(pu.id, 'You’ve completed your therapy program', { v: 'p_home' }); }
  else logEvent(pid, 'session', `Treatment session ${data.sessionNo} completed`, ALL, 'activity', '');
  r.updatedAt = now; if (ps.template) n.template = ps.template; audit('Signed ' + noteTitle(n).toLowerCase() + (signedAt ? ' (sent after reconnecting)' : ''), pid);
  saveDB();
}
MODALS.amend = m => ({ title: 'Add an amendment', sub: 'The original note stays unchanged. Your amendment is added with your name and the time.',
  body: `<form id="amf" class="stack" data-submit="amend" data-id="${m.id}" novalidate>${field({ name: 'reason', label: 'Reason', options: ['Correction of error', 'Late entry', 'Clarification', 'Additional information'], required: true })}${field({ name: 'text', label: 'Amendment', type: 'textarea', required: true })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="amf">${ic('lock')}Add amendment</button>` });
F.amend = f => {
  const fd = validate(f); if (!fd) return; const n = DB.notes.find(x => x.id === f.dataset.id); if (n.authorId !== S.user.id) return;
  n.amendments.push({ at: new Date().toISOString(), by: S.user.id, reason: fd.get('reason'), text: fd.get('text').trim() });
  logEvent(n.patientId, 'amend', noteTitle(n) + ' amended (' + fd.get('reason').toLowerCase() + ')', ['physician', 'provider'], 'pencil', 'amber'); audit('Amended ' + noteTitle(n).toLowerCase(), n.patientId);
  saveDB(); openModal('note', { id: n.id }); toast('Amendment added');
};

/* ─── Referrals: accept verified referrals ─── */
VIEWS.t_referrals = { role: 'provider', render(p) {
  const tab = p.tab || 'available';
  const avail = DB.referrals.filter(r => r.status === 'Verified' && !r.providerId).sort((a, b) => (b.offeredTo === S.user.id) - (a.offeredTo === S.user.id));
  const mine = DB.referrals.filter(r => r.providerId === S.user.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const card = r => { const pt = patient(r.patientId); return `<section class="card pad stack"><div class="row" style="align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><div><div class="row wrap" style="gap:8px">${badge('Verified')}${r.offeredTo === S.user.id ? '<span class="badge b-red nodot">Offered to you by AYO</span>' : ''}${r.urgency === 'Priority' ? '<span class="badge b-amber nodot">Priority</span>' : ''}<span class="small muted">Verified by ${esc(nameOf(r.physicianId))} · ${ago(r.updatedAt)}</span></div><h2 class="h3" style="margin-top:10px">${esc(r.reason)}</h2><p class="small muted">${pt.sex} · ${age(pt.dob)} years · ${esc(pt.address.brgy)}, ${esc(pt.address.city)}</p></div>
    <button class="btn primary" data-a="modal" data-m="accept" data-id="${r.id}">${ic('check')}Accept referral</button></div>
    <dl class="kv"><dt>Diagnosis</dt><dd>${esc(r.diagnosis)}</dd><dt>Services</dt><dd>${esc(r.services.join(', '))}</dd><dt>Precautions</dt><dd>${esc(r.precautions)}</dd><dt>Arrangement</dt><dd>${esc(r.arrangement)}</dd></dl>
    <div class="lockline">${ic('lock')}Name, contact details and full history open after you accept.</div></section>`; };
  return `<div class="page-head"><div><h1 class="h1">Referrals</h1><p class="sub">Verified referrals near your service areas: ${esc((S.user.areas || []).join(', '))}.</p></div></div>
  <div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'available'}" data-a="go" data-v="t_referrals" data-tab="available">Available <span class="n">${avail.length}</span></button><button role="tab" aria-selected="${tab === 'mine'}" data-a="go" data-v="t_referrals" data-tab="mine">Accepted by me <span class="n">${mine.length}</span></button></div>
  ${tab === 'available' ? (avail.length ? avail.map(card).join('') : `<div class="card">${empty('inbox', 'No referrals available right now', 'You’ll be notified when a physician verifies a new referral.')}</div>`)
    : `<section class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Patient</th><th>Reason</th><th>Status</th><th>Referred by</th><th>Updated</th></tr></thead><tbody>${mine.map(r => { const pt = patient(r.patientId); return `<tr data-a="go" data-v="t_patient" data-id="${pt.id}" tabindex="0"><td><div class="who">${avatar(pt.name, 'sm')}<b style="font-weight:500">${esc(pt.name)}</b></div></td><td class="small">${esc(r.reason)}</td><td>${badge(r.status)}</td><td class="small">${esc(nameOf(r.physicianId))}</td><td class="small muted">${ago(r.updatedAt)}</td></tr>`; }).join('')}</tbody></table></div></section>`}`;
} };
const localYmd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
MODALS.accept = m => {
  const r = DB.referrals.find(x => x.id === m.id); const d = new Date(); d.setDate(d.getDate() + 1);
  return { title: 'Accept referral', sub: 'Schedule the initial assessment. The patient confirms the visit in their app.',
    body: `<form id="acf" class="stack" data-submit="accept" data-id="${r.id}" novalidate><div class="grid2">${field({ name: 'date', label: 'Assessment date', type: 'date', value: localYmd(d), required: true, attrs: `min="${localYmd()}"` })}${field({ name: 'time', label: 'Time', type: 'time', value: '09:00', required: true })}</div>
      <label class="check"><input type="checkbox" name="cap" required><span class="small">I have capacity to take this patient and can travel to ${esc(patient(r.patientId).address.brgy)}.</span></label></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="acf">${ic('check')}Accept and schedule</button>` };
};
F.accept = f => {
  const fd = validate(f); if (!fd) return; if (!f.elements.cap.checked) return toast('Confirm you have capacity for this patient.', 'err');
  const r = DB.referrals.find(x => x.id === f.dataset.id); if (r.providerId) return toast('Another therapist already accepted this referral.', 'err');
  const start = new Date(fd.get('date') + 'T' + fd.get('time')); if (start < new Date()) return toast('Choose a time in the future.', 'err');
  r.providerId = S.user.id; r.status = 'Assigned'; r.updatedAt = new Date().toISOString();
  DB.appointments.push({ id: uid('a'), patientId: r.patientId, providerId: S.user.id, start: start.toISOString(), duration: 75, status: 'scheduled', title: 'Initial assessment', demo: true });
  logEvent(r.patientId, 'assign', S.user.name + ' assigned as therapist', ['patient', 'physician', 'provider'], 'user-plus', 'blue');
  audit('Accepted referral', r.patientId);
  notify(r.physicianId, `${S.user.name} accepted ${patient(r.patientId).name}’s referral`, { v: 'd_referral', id: r.id });
  const pu = patientUser(r.patientId); if (pu) notify(pu.id, `${S.user.name} is your therapist. Please confirm your first visit.`, { v: 'p_home' });
  saveDB(); go('t_patient', { id: r.patientId }); toast('Referral accepted. Initial assessment scheduled.');
};

/* ─── Schedule ─── */
VIEWS.t_schedule = { role: 'provider', render(p) {
  const base = new Date(); base.setHours(0, 0, 0, 0);
  const sel = p.f ? Number(p.f) : 0;
  const days = [...Array(14)].map((_, i) => { const d = new Date(base); d.setDate(d.getDate() + i - 3); return d; });
  const selDate = new Date(base); selDate.setDate(selDate.getDate() + sel);
  const list = myAppts().filter(a => sameDay(a.start, selDate.toISOString()));
  const resq = myAppts().filter(a => a.status === 'reschedule-requested');
  return `<div class="page-head"><div><h1 class="h1">Schedule</h1><p class="sub">${fmtDate(selDate.toISOString(), { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><button class="btn primary" data-a="modal" data-m="newAppt" data-date="${localYmd(selDate)}">${ic('plus')}Schedule visit</button></div>
  ${resq.length ? `<div class="callout blue">${ic('calendar-clock')}<span class="txt">${plural(resq.length, 'patient')} asked for a new time: ${resq.map(a => `<button class="btn ghost sm" data-a="modal" data-m="appt" data-id="${a.id}">${esc(patient(a.patientId).name)}</button>`).join('')}</span></div>` : ''}
  <div class="week-strip" role="group" aria-label="Choose a day">${days.map((d, i) => { const off = i - 3; const has = myAppts().some(a => sameDay(a.start, d.toISOString()) && a.status !== 'cancelled'); return `<button data-a="go" data-v="t_schedule" data-f="${off}" aria-pressed="${off === sel}">${d.toLocaleDateString('en-PH', { weekday: 'short' })}<b>${d.getDate()}</b>${has ? '<span class="has"></span>' : '<span style="height:5px"></span>'}</button>`; }).join('')}</div>
  <div class="day-col">${list.length ? list.map(slotHTML).join('') : `<div class="card">${empty('calendar', 'No visits on this day', 'Schedule a home visit for one of your patients.', `<button class="btn" data-a="modal" data-m="newAppt" data-date="${localYmd(selDate)}">${ic('plus')}Schedule visit</button>`)}</div>`}</div>`;
} };
MODALS.newAppt = m => {
  const pts = myPatients(S.user).filter(p => ['Assigned', 'In Progress'].includes(referralOf(p.id).status));
  return { title: 'Schedule a visit', body: `<form id="naf" class="stack" data-submit="newAppt" novalidate>${field({ name: 'pid', label: 'Patient', options: pts.map(p => ({ v: p.id, l: p.name + ', ' + p.address.brgy })), value: m.pid || '', required: true })}
    <div class="grid2">${field({ name: 'date', label: 'Date', type: 'date', value: m.date || localYmd(), required: true, attrs: `min="${localYmd()}"` })}${field({ name: 'time', label: 'Time', type: 'time', value: '09:00', required: true })}</div>
    ${field({ name: 'title', label: 'Visit type', options: ['Treatment session', 'Reassessment', 'Discharge session'], value: 'Treatment session', required: true })}</form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="naf">Schedule visit</button>` };
};
F.newAppt = f => {
  const fd = validate(f); if (!fd) return; const pid = fd.get('pid'); if (accessLevel(S.user, pid) !== 'full') return;
  const start = new Date(fd.get('date') + 'T' + fd.get('time')); if (start < new Date()) return toast('Choose a time in the future.', 'err');
  const clash = myAppts().find(a => a.status !== 'cancelled' && Math.abs(new Date(a.start) - start) < 60 * 60e3);
  if (clash) return toast(`That overlaps with ${patient(clash.patientId).name} at ${fmtTime(clash.start)}.`, 'err');
  DB.appointments.push({ id: uid('a'), patientId: pid, providerId: S.user.id, start: start.toISOString(), duration: 60, status: 'scheduled', title: fd.get('title'), demo: true });
  const pu = patientUser(pid); if (pu) notify(pu.id, `New visit: ${fmtDay(start.toISOString())}, ${fmtTime(start.toISOString())}. Please confirm.`, { v: 'p_appts' });
  audit('Scheduled visit', pid); saveDB(); closeModal(); toast('Visit scheduled. The patient will be asked to confirm.');
};
MODALS.moveAppt = m => { const a = DB.appointments.find(x => x.id === m.id); return { title: 'Set a new time', sub: a.request ? 'Patient asked for: ' + esc(a.request) : '',
  body: `<form id="maf" class="grid2" data-submit="moveAppt" data-id="${a.id}" novalidate>${field({ name: 'date', label: 'Date', type: 'date', required: true, attrs: `min="${localYmd()}"` })}${field({ name: 'time', label: 'Time', type: 'time', value: '09:00', required: true })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="maf">Move visit</button>` }; };
F.moveAppt = f => {
  const fd = validate(f); if (!fd) return; const a = DB.appointments.find(x => x.id === f.dataset.id);
  const start = new Date(fd.get('date') + 'T' + fd.get('time')); if (start < new Date()) return toast('Choose a time in the future.', 'err');
  a.start = start.toISOString(); a.status = 'confirmed'; delete a.request;
  const pu = patientUser(a.patientId); if (pu) notify(pu.id, `Your visit moved to ${fmtDay(a.start)}, ${fmtTime(a.start)}`, { v: 'p_appts' });
  logEvent(a.patientId, 'appt', 'Visit moved to ' + fmtDate(a.start, { month: 'short', day: 'numeric' }), ['patient', 'provider'], 'calendar', 'blue'); audit('Moved visit', a.patientId);
  saveDB(); closeModal(); toast('Visit moved and patient notified');
};
A.noShow = d => {
  const a = DB.appointments.find(x => x.id === d.id); if (!a || a.providerId !== S.user.id) return;
  a.status = 'no-show'; logEvent(a.patientId, 'noshow', a.title + ' missed', ['patient', 'physician', 'provider'], 'circle-x', 'amber'); audit('Marked visit as missed', a.patientId);
  saveDB(); S.modal = null; render(); toast('Marked as missed');
};

/* ─── Clinical Records (all notes) ─── */
VIEWS.t_records = { role: 'provider', render(p) {
  const f = p.f || 'all';
  const all = DB.notes.filter(n => accessLevel(S.user, n.patientId) === 'full' && (n.status === 'signed' || n.authorId === S.user.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const fl = { all: () => true, draft: n => n.status === 'draft', signed: n => n.status === 'signed', amended: n => n.amendments.length > 0 };
  const list = all.filter(fl[f]); const pend = pendingAssessment();
  return `<div class="page-head"><div><h1 class="h1">Clinical Records</h1><p class="sub">Assessments, session notes and discharge summaries across your caseload.</p></div></div>
  ${f === 'draft' && pend.length ? `<div class="callout red">${ic('clipboard-check')}<span class="txt">Initial assessment due: ${pend.map(x => `<button class="btn ghost sm" data-a="go" data-v="t_note" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</span></div>` : ''}
  <div class="row wrap" style="justify-content:space-between"><div class="seg-ctl" role="group" aria-label="Filter">${[['all', 'All'], ['draft', 'Drafts'], ['signed', 'Signed'], ['amended', 'Amended']].map(([k, l]) => `<button data-a="go" data-v="t_records" data-f="${k}" aria-pressed="${f === k}">${l} <span class="muted">${all.filter(fl[k]).length}</span></button>`).join('')}</div><input class="input" style="max-width:280px" placeholder="Filter by patient" aria-label="Filter by patient" data-input="rowfilter" data-target="#rectbl"></div>
  <section class="card">${list.length ? `<div class="table-wrap"><table class="tbl" id="rectbl"><thead><tr><th>Patient</th><th>Record</th><th>Author</th><th>Date</th><th>Status</th></tr></thead><tbody>${list.map(n => `<tr ${n.status === 'draft' && n.authorId === S.user.id ? `data-a="go" data-v="t_note" data-id="${n.patientId}" data-tab="${n.id}"` : `data-a="modal" data-m="note" data-id="${n.id}"`} data-name="${esc(patient(n.patientId).name.toLowerCase())}" tabindex="0"><td><div class="who">${avatar(patient(n.patientId).name, 'sm')}${esc(patient(n.patientId).name)}</div></td><td>${noteTitle(n)}</td><td class="small">${esc(nameOf(n.authorId))}</td><td class="small muted">${fmtStamp(n.createdAt)}</td><td>${n.status === 'draft' ? badge('Draft', 'b-amber') : n.amendments.length ? badge('Amended', 'b-blue') : badge('Signed', 'b-green')}</td></tr>`).join('')}</tbody></table><p class="small muted" id="rectbl-none" hidden style="padding:16px">No records match.</p></div>` : empty('file-text', f === 'draft' ? 'No drafts' : 'No records', f === 'draft' ? 'All your documentation is signed.' : '')}</section>`;
} };

/* ─── Treatment Programs (home exercise library) ─── */
VIEWS.t_programs = { role: 'provider', render(p) {
  const area = p.f || 'All'; const areas = ['All', ...new Set(HEP_LIBRARY.map(e => e.area))];
  const list = HEP_LIBRARY.filter(e => area === 'All' || e.area === area);
  return `<div class="page-head"><div><h1 class="h1">Treatment Programs</h1><p class="sub">Home exercise library. Exercises with an animated demonstration are marked.</p></div></div>
  <div class="seg-ctl" role="group" aria-label="Body area">${areas.map(a => `<button data-a="go" data-v="t_programs" data-f="${a}" aria-pressed="${area === a}">${a}</button>`).join('')}</div>
  <section class="card">${list.map(e => { const n = DB.hep.filter(h => h.exId === e.id && accessLevel(S.user, h.patientId) === 'full').length; return `<div class="ex"><button class="thumb" style="border:0;cursor:pointer" data-a="modal" data-m="exercise" data-ex="${e.id}" aria-label="Preview ${esc(e.name)}">${ic(e.demo ? 'play' : 'dumbbell')}</button><button style="all:unset;cursor:pointer;min-width:0" data-a="modal" data-m="exercise" data-ex="${e.id}"><div style="font-weight:500">${esc(e.name)} ${e.demo ? '<span class="badge b-red nodot" style="margin-left:4px">Demo</span>' : ''}</div><div class="small muted">${esc(e.area)} · ${esc(e.dose)}${n ? ' · assigned to ' + plural(n, 'patient') : ''}</div></button><button class="btn sm" data-a="modal" data-m="assignPick" data-ex="${e.id}">${ic('plus')}Assign</button></div>`; }).join('')}</section>`;
} };
MODALS.assignPick = m => { const pts = myPatients(S.user).filter(p => ['Assigned', 'In Progress'].includes(referralOf(p.id).status) && !DB.hep.some(h => h.patientId === p.id && h.exId === m.ex)); const ex = exercise(m.ex);
  return { title: 'Assign ' + ex.name, body: pts.length ? `<form id="apf" class="stack" data-submit="assignPick" data-ex="${ex.id}" novalidate>${field({ name: 'pid', label: 'Patient', options: pts.map(p => ({ v: p.id, l: p.name })), required: true })}${field({ name: 'dose', label: 'Dose and frequency', value: ex.dose, required: true })}</form>` : empty('users', 'Everyone already has this exercise', 'Or there are no active patients in your care.'),
    foot: pts.length ? `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="apf">Assign exercise</button>` : `<button class="btn" data-a="close">Close</button>` }; };
F.assignPick = f => { const fd = validate(f); if (!fd) return; const fake = document.createElement('form'); fake.dataset.pid = fd.get('pid'); fake.innerHTML = `<input name="ex" value="${f.dataset.ex}"><input name="dose" value="${esc(fd.get('dose'))}">`; F.assignEx(fake); };

VIEWS.t_messages = { role: 'provider', render: () => messagesView('provider') };

/* ─── Reports & caseload analytics ─── */
VIEWS.t_reports = { role: 'provider', render() {
  const mine = myPatients(S.user); const appts = myAppts();
  const done = appts.filter(a => a.status === 'completed'), miss = appts.filter(a => a.status === 'no-show');
  const month = done.filter(a => daysFromToday(a.start) > -30).length;
  const weeks = [...Array(8)].map((_, i) => 7 - i).map(w => done.filter(a => { const d = -daysFromToday(a.start); return d >= w * 7 && d < (w + 1) * 7; }).length);
  const adh = mine.filter(p => DB.hep.some(h => h.patientId === p.id)).map(p => adherence(p.id).pct);
  const reps = DB.reports.filter(r => r.by === S.user.id).sort((a, b) => b.at.localeCompare(a.at));
  return `<div class="page-head"><div><h1 class="h1">Reports</h1><p class="sub">Your caseload, outcomes and patient reports.</p></div></div>
  <div class="stats four"><div class="stat" style="cursor:default"><span class="k">Sessions, last 30 days</span><div class="v">${month}</div></div><div class="stat" style="cursor:default"><span class="k">Active patients</span><div class="v">${mine.filter(p => ['Assigned', 'In Progress'].includes(referralOf(p.id).status)).length}</div></div><div class="stat" style="cursor:default"><span class="k">Missed-visit rate</span><div class="v">${done.length + miss.length ? Math.round(miss.length / (done.length + miss.length) * 100) : 0}%</div></div><div class="stat" style="cursor:default"><span class="k">Average exercise adherence</span><div class="v">${adh.length ? Math.round(adh.reduce((a, b) => a + b, 0) / adh.length * 100) : 0}%</div></div></div>
  <div class="grid2" style="align-items:start"><section class="card pad stack"><h2 class="h3">Completed visits per week</h2>${lineChart({ labels: weeks.map((_, i) => i === 7 ? 'This wk' : (7 - i) + 'w'), series: [{ values: weeks }], min: 0, max: Math.max(4, ...weeks), height: 170, title: 'Completed visits per week' })}</section>
  <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Outcomes by patient</h2></div><div class="list">${mine.filter(p => DB.plans[p.id]).map(p => { const k = DB.plans[p.id].measures.find(x => x !== 'pain') || 'pain'; const s = measureSeries(p.id, k); const d = MEASURE_DEFS[k]; return `<button class="li" data-a="go" data-v="t_patient" data-id="${p.id}" data-tab="progress"><span class="grow"><span class="t" style="display:block">${esc(p.name)}</span><span class="s" style="display:block">${esc(d.label)}: ${s.length ? s[0].v + d.unit.trim() + ' → ' + s[s.length - 1].v + d.unit.trim() : 'no data'}</span></span>${trendText(p.id, k)}</button>`; }).join('') || empty('trending-up', 'No outcomes yet')}</div></section></div>
  <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Patient reports</h2></div>${reps.length ? `<div class="list">${reps.map(r => `<button class="li" data-a="modal" data-m="report" data-id="${r.id}"><span class="avatar sm">${ic('file-text')}</span><span class="grow"><span class="t" style="display:block">${esc(r.title)}</span><span class="s" style="display:block">${esc(patient(r.patientId).name)} · ${fmtDate(r.at)}</span></span>${badge(r.released ? 'Shared' : 'Not shared', r.released ? 'b-green' : 'b-grey')}</button>`).join('')}</div>` : empty('file-text', 'No reports yet', 'Create one from a patient’s Session Reports section.')}</section>`;
} };

VIEWS.t_settings = { role: 'provider', render() {
  const u = S.user; const days = u.days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  return `<div class="page-head"><div><h1 class="h1">Settings</h1><p class="sub">Your professional profile, availability and plan.</p></div></div>
  <form id="setf" class="stack-lg" data-submit="settings" novalidate style="max-width:820px">
    <section class="card pad stack"><div class="section-head"><h2 class="h3">Professional profile</h2>${badge('PRC license verified', 'b-green')}</div>
      <div class="grid2">${field({ name: 'name', label: 'Display name', value: u.name, required: true })}${field({ name: 'title', label: 'Title', value: u.title, required: true })}</div>
      <div class="field"><span class="label">Specialties</span><div class="chips">${['Orthopedic', 'Post-operative', 'Neurologic', 'Geriatric', 'Sports', 'Pediatric', 'Cardiopulmonary'].map(s => `<label class="chip"><input type="checkbox" name="spec" value="${s}" ${(u.specialties || []).includes(s) ? 'checked' : ''}>${s}</label>`).join('')}</div></div>
      <div class="field"><span class="label">Service areas in Cebu City</span><div class="chips">${['Lahug', 'Talamban', 'Banilad', 'Mabolo', 'Guadalupe', 'Capitol Site', 'Labangon', 'Pardo'].map(s => `<label class="chip"><input type="checkbox" name="area" value="${s}" ${(u.areas || []).includes(s) ? 'checked' : ''}>${s}</label>`).join('')}</div><span class="hint">You’re notified of verified referrals in these areas.</span></div></section>
    <section class="card pad stack"><h2 class="h3">Availability for home visits</h2><div class="chips">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<label class="chip"><input type="checkbox" name="day" value="${d}" ${days.includes(d) ? 'checked' : ''}>${d}</label>`).join('')}</div>
      <div class="grid2">${field({ name: 'from', label: 'From', type: 'time', value: u.from || '08:00', required: true })}${field({ name: 'to', label: 'To', type: 'time', value: u.to || '17:00', required: true })}</div></section>
    <section class="card pad stack"><div class="section-head"><h2 class="h3">Plan</h2><span class="badge b-red nodot">Pilot</span></div><p><b>${esc(u.plan || 'AYO Professional')}</b>: ${esc((PLAN_TIERS.find(t => t[0] === (u.plan || 'AYO Professional')) || PLAN_TIERS[1])[1])}</p><p class="small muted">Pricing is still being validated with pilot therapists in Cebu. You won’t be charged during the pilot.</p></section>
    <div class="row" style="justify-content:flex-end"><button class="btn primary">Save settings</button></div>
  </form>`;
} };
F.settings = f => {
  const fd = validate(f); if (!fd) return; const u = DB.users.find(x => x.id === S.user.id);
  Object.assign(u, { name: fd.get('name').trim(), title: fd.get('title').trim(), specialties: fd.getAll('spec'), areas: fd.getAll('area'), days: fd.getAll('day'), from: fd.get('from'), to: fd.get('to') });
  S.user = u; saveDB(); render(); toast('Settings saved');
};
