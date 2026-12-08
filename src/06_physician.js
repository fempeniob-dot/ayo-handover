/* ═══════════ REFERRING PHYSICIAN EXPERIENCE ═══════════ */
const PENDING = ['New', 'Under Review', 'Awaiting Information'];
const ACTIVE = ['Assigned', 'In Progress'];
function canSeeProgress(u, pid) {
  if (u.role !== 'physician') return true;
  const p = patient(pid); return !p.consent || p.consent.share !== false;
}
function refRow(r) {
  const p = patient(r.patientId);
  return `<tr data-a="go" data-v="d_referral" data-id="${r.id}" data-name="${esc(p.name.toLowerCase())} ${esc((r.reason || '').toLowerCase())}" tabindex="0">
    <td><div class="who">${avatar(p.name, 'sm')}<div><div style="font-weight:500">${esc(p.name)}</div><div class="small muted">${age(p.dob)} · ${esc(p.address.brgy)}</div></div></div></td>
    <td style="max-width:280px"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.reason)}</div><div class="small muted">${esc(r.source)}</div></td>
    <td>${badge(r.status)}${r.urgency === 'Priority' ? ' <span class="badge b-amber nodot">Priority</span>' : ''}</td>
    <td class="small">${r.providerId ? esc(nameOf(r.providerId)) : '<span class="muted">Not assigned</span>'}</td>
    <td class="small muted" style="white-space:nowrap">${ago(r.updatedAt)}</td></tr>`;
}
VIEWS.d_overview = { role: 'physician', render() {
  const refs = myReferrals(S.user);
  const c = s => refs.filter(r => (Array.isArray(s) ? s : [s]).includes(r.status)).length;
  const stats = [
    ['Total referrals', refs.length, 'all', 'inbox'], ['Pending verification', c(['New', 'Under Review']), 'pending', 'clock'], ['New', c('New'), 'New', 'file-plus'],
    ['Awaiting information', c('Awaiting Information'), 'Awaiting Information', 'circle-alert'], ['Passed verification', refs.filter(r => !PENDING.includes(r.status) && r.status !== 'Declined').length, 'verified', 'badge-check'], ['Active cases', c(ACTIVE), 'active', 'activity']
  ];
  const review = refs.filter(r => PENDING.includes(r.status)).sort((a, b) => (a.urgency === 'Priority' ? -1 : 0) - (b.urgency === 'Priority' ? -1 : 0) || a.createdAt.localeCompare(b.createdAt));
  const recent = refs.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const statusRows = REF_STATUSES.map(s => ({ label: STATUS_LABEL[s] || s, value: c(s), color: s === 'Declined' || s === 'Completed' ? 'var(--border-strong)' : PENDING.includes(s) ? 'var(--red)' : 'var(--success)' })).filter(x => x.value);
  // referrals per week (last 8 weeks) — computed from created dates
  const weeks = [...Array(8)].map((_, i) => 7 - i).map(w => refs.filter(r => { const d = -daysFromToday(r.createdAt); return d >= w * 7 && d < (w + 1) * 7; }).length);
  return `<div class="page-head"><div><h1 class="h1">${greet()}, ${esc(S.user.name.replace(/^Dr\.\s*\S+\s*/, 'Dr. '))}</h1><p class="sub">${review.length ? plural(review.length, 'referral') + ' need your attention.' : 'No referrals waiting for you.'}</p></div></div>
  <div class="stats six">${stats.map(([k, v, f, i], idx) => `<button class="stat ${idx === 1 && v ? 'accent' : ''}" data-a="go" data-v="d_referrals" data-f="${f}"><span class="k">${ic(i)}${k}</span><div class="v">${v}</div></button>`).join('')}</div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <section class="card"><div class="section-head" style="padding:16px 16px 8px"><h2 class="h3">Needs your review</h2><button class="btn ghost sm" data-a="go" data-v="d_referrals" data-f="pending">Open inbox</button></div>
      ${review.length ? `<div class="list">${review.map(r => { const p = patient(r.patientId); return `<button class="li" data-a="go" data-v="d_referral" data-id="${r.id}">${avatar(p.name)}<span class="grow"><span class="t" style="display:block">${esc(p.name)}</span><span class="s" style="display:block">${esc(r.reason)}</span></span>${badge(r.status)}</button>`; }).join('')}</div>` : empty('circle-check', 'You’re all caught up', 'New referral requests will appear here.')}</section>
    <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">Referrals by status</span><span class="fold-meta num">${refs.length} total</span></summary><div class="fold-body pad stack">${bars(statusRows)}
      <hr class="divider"><div class="section-head"><h2 class="h3">New referrals per week</h2><span class="small muted">Last 8 weeks</span></div>
      ${lineChart({ labels: weeks.map((_, i) => i === 7 ? 'This wk' : (7 - i) + 'w'), series: [{ values: weeks }], min: 0, max: Math.max(3, ...weeks), height: 150, title: 'New referrals per week' })}</div></details>
  </div>
  <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">Recently updated</span><span class="fold-meta num">${recent.length}</span></summary>
    <div class="fold-body table-wrap"><table class="tbl"><thead><tr><th>Patient</th><th>Reason</th><th>Status</th><th>Therapist</th><th>Updated</th></tr></thead><tbody>${recent.map(refRow).join('')}</tbody></table></div></details>`;
} };

VIEWS.d_referrals = { role: 'physician', render(p) {
  const f = p.f || 'all'; const refs = myReferrals(S.user);
  const filters = [['all', 'All'], ['pending', 'Pending'], ['New', 'New'], ['Under Review', 'Under review'], ['Awaiting Information', 'Awaiting information'], ['verified', 'Passed verification'], ['active', 'Active'], ['Completed', 'Completed'], ['Declined', 'Declined']];
  const match = r => f === 'all' ? true : f === 'pending' ? ['New', 'Under Review'].includes(r.status) : f === 'active' ? ACTIVE.includes(r.status) : f === 'verified' ? !PENDING.includes(r.status) && r.status !== 'Declined' : r.status === f;
  const list = refs.filter(match).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return `<div class="page-head"><div><h1 class="h1">Referrals</h1><p class="sub">Review, verify and follow every referral you’re part of.</p></div></div>
  <div class="row wrap" style="justify-content:space-between">
    <div class="seg-ctl" role="group" aria-label="Filter by status">${filters.map(([k, l]) => `<button data-a="go" data-v="d_referrals" data-f="${k}" aria-pressed="${f === k}">${l} <span class="muted">${refs.filter(r => k === 'all' || (k === 'pending' ? ['New', 'Under Review'].includes(r.status) : k === 'active' ? ACTIVE.includes(r.status) : k === 'verified' ? !PENDING.includes(r.status) && r.status !== 'Declined' : r.status === k)).length}</span></button>`).join('')}</div>
    <div class="topbar-search" style="position:relative;min-width:220px;flex:1;max-width:320px"><label class="sr" for="rs">Filter referrals</label><input id="rs" class="input" placeholder="Filter by patient or reason" data-input="rowfilter" data-target="#reftbl"></div>
  </div>
  <section class="card">${list.length ? `<div class="table-wrap"><table class="tbl" id="reftbl"><thead><tr><th>Patient</th><th>Reason</th><th>Status</th><th>Therapist</th><th>Updated</th></tr></thead><tbody>${list.map(refRow).join('')}</tbody></table><p class="small muted" id="reftbl-none" hidden style="padding:16px">No referrals match that filter.</p></div>` : empty('inbox', 'No referrals in this view', 'Try a different status filter.')}</section>`;
} };
I.rowfilter = el => {
  const q = el.value.trim().toLowerCase(); const t = $(el.dataset.target); if (!t) return; let n = 0;
  $$('tbody tr', t).forEach(tr => { const show = !q || (tr.dataset.name || tr.textContent.toLowerCase()).includes(q); tr.hidden = !show; if (show) n++; });
  const none = $(el.dataset.target + '-none'); if (none) none.hidden = n > 0;
};
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('tr[data-a]')) e.target.click(); });

function lifecycle(r) {
  const flow = ['New', 'Under Review', 'Verified', 'Assigned', 'In Progress', 'Completed'];
  let cur = flow.indexOf(r.status); if (r.status === 'Awaiting Information') cur = 1; if (r.status === 'Declined') cur = 1;
  return `<ol class="vsteps">${flow.map((s, i) => { const st = i < cur || (r.status === 'Completed' && i === cur) ? 'done' : i === cur ? 'now' : ''; const lbl = i === 1 && r.status === 'Awaiting Information' ? 'Awaiting information' : i === 1 && r.status === 'Declined' ? 'Declined' : s; return `<li class="${st}"><span class="dot">${st === 'done' ? ic('check') : ''}</span><div><div style="font-weight:${st === 'now' ? 600 : 500};font-size:14px">${esc(lbl)}</div>${i === 3 && r.providerId ? `<div class="small muted">${esc(nameOf(r.providerId))}</div>` : ''}</div></li>`; }).join('')}</ol>`;
}
function commentsHTML(r) {
  const list = DB.comments.filter(c => c.referralId === r.id).sort((a, b) => a.at.localeCompare(b.at));
  return `<div class="stack">${list.length ? list.map(c => `<div class="comment">${avatar(nameOf(c.by), 'sm ' + (user(c.by).role === 'provider' ? 'blue' : ''))}<div><div class="small"><b>${esc(nameOf(c.by))}</b> <span class="muted">${ago(c.at)}</span></div><div class="bubble" style="margin-top:4px">${esc(c.text)}</div></div></div>`).join('') : '<p class="small muted">No comments yet. Comments are visible to the referring physician and the treating therapist only.</p>'}
  <form class="stack" style="gap:8px" data-submit="comment" data-id="${r.id}" novalidate><div class="field"><label for="cbox" class="sr">Add a comment</label><textarea id="cbox" class="input" name="text" rows="2" placeholder="Add a clinical comment" required></textarea><span class="err">Write a comment first.</span></div><div class="row" style="justify-content:flex-end"><button class="btn sm primary">${ic('send')}Post comment</button></div></form></div>`;
}
F.comment = f => {
  const fd = validate(f); if (!fd) return; const r = DB.referrals.find(x => x.id === f.dataset.id);
  if (accessLevel(S.user, r.patientId) !== 'full') return toast('You can’t comment on this referral.', 'err');
  DB.comments.push({ id: uid('c'), referralId: r.id, by: S.user.id, text: fd.get('text').trim(), at: new Date().toISOString() });
  r.updatedAt = new Date().toISOString(); audit('Commented on referral', r.patientId);
  const other = S.user.role === 'physician' ? r.providerId : r.physicianId; notify(other, `${S.user.name} commented on ${patient(r.patientId).name}’s referral`, { v: user(other || S.user.id).role === 'physician' ? 'd_referral' : 't_patient', id: user(other || S.user.id).role === 'physician' ? r.id : r.patientId, tab: 'team' });
  saveDB(); render(); toast('Comment posted');
};
function measuresPanel(pid) {
  const plan = DB.plans[pid]; const sn = signedNotes(pid);
  if (!canSeeProgress(S.user, pid)) return `<div class="callout amber">${ic('lock')}<span class="txt">The patient has turned off sharing progress with their referring physician. Contact the treating therapist if clinically necessary.</span></div>`;
  if (!plan || !sn.length) return empty('trending-up', 'No measurements yet', 'Progress appears after the therapist completes the initial assessment.');
  return `<div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">${plan.measures.map(k => `<div><div class="row" style="justify-content:space-between;margin-bottom:4px"><b class="small">${esc(MEASURE_DEFS[k].label)}</b>${trendText(pid, k)}</div>${progressChart(pid, k)}</div>`).join('')}</div>`;
}
function notesList(pid, opts = {}) {
  const own = S.user.role === 'provider';
  const list = notesOf(pid).filter(n => n.status === 'signed' || (own && n.authorId === S.user.id)).reverse();
  if (!list.length) return empty('file-text', 'No clinical records yet', opts.emptyBody || 'Assessments and session notes will appear here.');
  return `<div class="list">${list.map(n => `<button class="li" data-a="modal" data-m="note" data-id="${n.id}"><span class="avatar ${n.status === 'draft' ? 'grey' : n.type === 'session' ? 'blue' : ''}" style="border-radius:10px">${ic(n.type === 'assessment' ? 'clipboard-check' : n.type === 'discharge' ? 'circle-check' : 'notebook-pen')}</span>
    <span class="grow"><span class="t" style="display:block">${noteTitle(n)}</span><span class="s" style="display:block">${esc(nameOf(n.authorId))} · ${fmtStamp(n.createdAt)}</span></span>${n.status === 'draft' ? badge('Draft', 'b-amber') : n.amendments.length ? badge('Amended', 'b-blue') : badge('Signed', 'b-green')}</button>`).join('')}</div>`;
}
function noteTitle(n) { return n.type === 'assessment' ? 'Initial assessment' : n.type === 'discharge' ? 'Discharge summary' : 'Session note' + (n.sessionNo ? ' · session ' + n.sessionNo : ''); }
MODALS.note = m => {
  const n = DB.notes.find(x => x.id === m.id); const lvl = accessLevel(S.user, n.patientId);
  if (lvl !== 'full' || (n.status === 'draft' && n.authorId !== S.user.id) || !canSeeProgress(S.user, n.patientId)) return { title: 'Clinical record', body: unauthorized() };
  audit('Viewed ' + noteTitle(n).toLowerCase(), n.patientId); saveDB();
  const meas = Object.entries(n.measures || {}).filter(([, v]) => v != null);
  const blk = (l, t) => t ? `<div class="note-block"><span class="letter">${l}</span><div><div class="small muted">${{ S: 'Subjective', O: 'Objective', A: 'Assessment', P: 'Plan' }[l]}</div><p style="margin-top:2px">${esc(t)}</p></div></div>` : '';
  const canAmend = n.status === 'signed' && n.authorId === S.user.id;
  return { title: noteTitle(n), wide: true, sub: `${esc(patient(n.patientId).name)} · ${esc(nameOf(n.authorId))} · ${fmtStamp(n.createdAt)}`,
    body: `<div class="stack">
      ${n.status === 'draft' ? `<div class="callout amber">${ic('pencil')}<span class="txt">Draft. Not yet part of the clinical record. Only you can see it.</span></div>` : ''}
      ${meas.length ? `<div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${meas.map(([k, v]) => `<div class="stat" style="cursor:default"><span class="k">${esc(MEASURE_DEFS[k]?.label || k)}</span><div class="v" style="font-size:22px">${v}<span class="muted" style="font-size:14px;font-weight:500">${esc(MEASURE_DEFS[k]?.unit || '')}</span></div></div>`).join('')}</div>` : ''}
      ${blk('S', n.S)}${blk('O', n.O)}${blk('A', n.A)}${blk('P', n.P)}
      ${n.interventions ? `<div><div class="small muted">Interventions</div><p>${esc(n.interventions)}</p></div>` : ''}
      ${n.amendments.length ? `<div class="stack" style="gap:8px"><div class="small muted">Amendment history</div>${n.amendments.map(a => `<div class="amend"><b>${esc(a.reason)}.</b> ${esc(a.text)}<div class="small muted">${esc(nameOf(a.by))} · ${fmtStamp(a.at)}</div></div>`).join('')}</div>` : ''}
      ${n.signedAt ? `<div class="lockline">${ic('lock')}Signed by ${esc(nameOf(n.authorId))} on ${fmtStamp(n.signedAt)}. Signed records can’t be edited; changes are added as amendments.</div>` : ''}</div>`,
    foot: (n.status === 'draft' && n.authorId === S.user.id ? `<button class="btn primary" data-a="go" data-v="t_note" data-id="${n.patientId}" data-tab="${n.id}">${ic('pencil')}Continue draft</button>` : '') + (canAmend ? `<button class="btn" data-a="modal" data-m="amend" data-id="${n.id}">${ic('pencil')}Add amendment</button>` : '') + `<button class="btn primary" data-a="close">Close</button>` };
};

VIEWS.d_referral = { role: 'physician', render(p) {
  const r = DB.referrals.find(x => x.id === p.id);
  if (!r || (r.physicianId !== S.user.id && accessLevel(S.user, r.patientId) !== 'full')) { if (r) { audit('Blocked access attempt', r.patientId); saveDB(); } return unauthorized(); }
  const pt = patient(r.patientId);
  if (r.status === 'New' && r.physicianId === S.user.id) { r.status = 'Under Review'; r.updatedAt = new Date().toISOString(); logEvent(pt.id, 'review', 'Referral under review', ['patient', 'physician', 'provider'], 'eye', 'blue'); saveDB(); }
  if (!S._seen || S._seen !== r.id) { audit('Opened referral', pt.id); saveDB(); S._seen = r.id; }
  const canDecide = PENDING.includes(r.status) && r.physicianId === S.user.id;
  const docs = (r.docs || []).concat(DB.documents.filter(d => d.patientId === pt.id));
  return `<div><button class="btn ghost sm" data-a="go" data-v="d_referrals" style="margin-left:-8px">${ic('chevron-left')}Referrals</button></div>
  <div class="page-head"><div class="row" style="align-items:flex-start">${avatar(pt.name, 'lg')}<div><h1 class="h1">${esc(pt.name)}</h1><p class="sub">${age(pt.dob)} years · ${esc(pt.sex)} · ${esc(pt.address.brgy)}, ${esc(pt.address.city)}</p><div class="row wrap" style="margin-top:8px;gap:8px">${badge(r.status)}${r.urgency === 'Priority' ? '<span class="badge b-amber nodot">Priority</span>' : ''}<span class="small muted">Received ${fmtDate(r.createdAt)} · ${esc(r.source)}</span></div></div></div>
    ${canDecide ? `<div class="row wrap"><button class="btn danger" data-a="modal" data-m="decline" data-id="${r.id}">Decline</button><button class="btn" data-a="modal" data-m="reqInfo" data-id="${r.id}">${ic('circle-alert')}Request information</button><button class="btn primary" data-a="modal" data-m="confirm" data-ttl="Verify this referral?" data-msg="You confirm the clinical information is accurate and home rehabilitation is appropriate. The referral is released to verified AYO therapists." data-ok="Verify referral" data-act="verify" data-id="${r.id}">${ic('badge-check')}Verify referral</button></div>` : `<button class="btn" data-a="go" data-v="d_patient" data-id="${pt.id}">${ic('activity')}Clinical profile</button>`}
  </div>
  ${r.status === 'Awaiting Information' ? `<div class="callout amber">${ic('clock')}<span class="txt">Waiting for the requested information. You’ll be notified when new documents are uploaded.</span></div>` : ''}
  <div class="grid2" style="grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr);align-items:start">
    <div class="stack">
      <section class="card pad stack"><h2 class="h3">Referral</h2><dl class="kv">
        <dt>Reason</dt><dd>${esc(r.reason)}</dd><dt>Diagnosis as documented</dt><dd>${esc(r.diagnosis)}</dd><dt>Relevant history</dt><dd>${esc(r.history)}</dd>
        <dt>Precautions</dt><dd>${esc(r.precautions)}</dd><dt>Functional limitations</dt><dd>${esc(r.limitations)}</dd><dt>Requested services</dt><dd>${esc((r.services || []).join(', '))}</dd>
        <dt>Treatment objectives</dt><dd>${esc(r.objectives)}</dd><dt>Care arrangement</dt><dd>${esc(r.arrangement)}</dd></dl></section>
      <section class="card pad stack"><h2 class="h3">Patient-reported information</h2><dl class="kv"><dt>Conditions</dt><dd>${esc(pt.history)}</dd><dt>Medicines</dt><dd>${esc(pt.meds)}</dd><dt>Allergies</dt><dd>${esc(pt.allergies)}</dd><dt>Patient’s goals</dt><dd>${esc(pt.goals)}</dd><dt>Mobile</dt><dd class="num">${esc(pt.phone)}</dd><dt>Emergency contact</dt><dd>${esc(pt.emergency?.name)} (${esc(pt.emergency?.relation)}) · <span class="num">${esc(pt.emergency?.phone)}</span></dd></dl></section>
      <section class="card pad stack"><h2 class="h3">Clinical progress</h2>${measuresPanel(pt.id)}</section>
      <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Assessments and notes</h2></div>${canSeeProgress(S.user, pt.id) ? notesList(pt.id) : ''}</section>
      <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Documents</h2><button class="btn ghost sm" data-a="modal" data-m="upload" data-pid="${pt.id}">${ic('upload')}Add</button></div>${docs.length ? `<div class="list">${docs.map(d => `<div class="li static"><span class="avatar grey sm">${ic('file-text')}</span><span class="grow"><span class="t" style="display:block">${esc(d.name)}</span><span class="s" style="display:block">${esc(d.size)} · ${esc(nameOf(d.by))} · ${fmtDate(d.at)}</span></span><button class="btn ghost icon sm" data-a="fakeDownload" data-n="${esc(d.name)}" aria-label="Download">${ic('download')}</button></div>`).join('')}</div>` : empty('paperclip', 'No documents attached')}</section>
    </div>
    <div class="stack">
      <section class="card pad stack"><h2 class="h3">Lifecycle</h2>${lifecycle(r)}</section>
      <section class="card pad stack"><h2 class="h3">Comments</h2>${commentsHTML(r)}</section>
      <section class="card pad stack"><div class="section-head"><h2 class="h3">Timeline</h2><button class="btn ghost sm" data-a="modal" data-m="access" data-id="${pt.id}">Access history</button></div>${timelineHTML(pt.id, 12)}</section>
    </div>
  </div>`;
} };
function refDecision(r, status, text, icon, tone) {
  r.status = status; r.updatedAt = new Date().toISOString();
  logEvent(r.patientId, status.toLowerCase(), text, ['patient', 'physician', 'provider'], icon, tone);
  audit(text, r.patientId);
  const pu = patientUser(r.patientId); if (pu) notify(pu.id, text, { v: 'p_home' });
}
A.verify = d => {
  const r = DB.referrals.find(x => x.id === d.id); if (!r || r.physicianId !== S.user.id) return;
  refDecision(r, 'Verified', 'Referral verified by ' + S.user.name, 'badge-check', 'green');
  DB.users.filter(u => u.role === 'provider').forEach(u => notify(u.id, `New verified referral: ${patient(r.patientId).name} (${patient(r.patientId).address.brgy})`, { v: 't_referrals' }));
  saveDB(); S.modal = null; render(); toast('Referral verified and sent to available therapists');
};
MODALS.reqInfo = m => ({ title: 'Request more information', sub: 'The patient (or their family) and AYO intake are notified.',
  body: `<form id="rif" class="stack" data-submit="reqInfo" data-id="${m.id}" novalidate>${field({ name: 'items', label: 'What do you need?', type: 'textarea', required: true, placeholder: 'For example: latest discharge summary, current medication list, X-ray reading', err: 'Describe what’s needed.' })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="rif">Send request</button>` });
F.reqInfo = f => {
  const fd = validate(f); if (!fd) return; const r = DB.referrals.find(x => x.id === f.dataset.id); if (r.physicianId !== S.user.id) return;
  DB.comments.push({ id: uid('c'), referralId: r.id, by: S.user.id, text: 'Information requested: ' + fd.get('items').trim(), at: new Date().toISOString() });
  refDecision(r, 'Awaiting Information', 'Additional information requested: ' + fd.get('items').trim(), 'circle-alert', 'amber');
  saveDB(); closeModal(); toast('Request sent');
};
MODALS.decline = m => ({ title: 'Decline referral', sub: 'The reason is shared with the patient and AYO intake.',
  body: `<form id="dcf" class="stack" data-submit="decline" data-id="${m.id}" novalidate>${field({ name: 'why', label: 'Reason', options: ['Home rehabilitation not appropriate at this time', 'Needs in-person specialist evaluation first', 'Medically unstable', 'Duplicate referral', 'Other'], required: true })}${field({ name: 'note', label: 'Note to patient', type: 'textarea', rows: 2 })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="dcf">Decline referral</button>` });
F.decline = f => {
  const fd = validate(f); if (!fd) return; const r = DB.referrals.find(x => x.id === f.dataset.id); if (r.physicianId !== S.user.id) return;
  refDecision(r, 'Declined', 'Referral declined: ' + fd.get('why') + (fd.get('note') ? '. ' + fd.get('note') : ''), 'circle-x', '');
  saveDB(); closeModal(); toast('Referral declined');
};

VIEWS.d_new = { role: 'physician', render() {
  const svc = ['Home physical therapy', 'Clinic physical therapy', 'Occupational therapy', 'Tele-rehabilitation consult'];
  return `<div><button class="btn ghost sm" data-a="go" data-v="d_referrals" style="margin-left:-8px">${ic('chevron-left')}Referrals</button></div>
  <div class="page-head"><div><h1 class="h1">New referral</h1><p class="sub">Referrals you create are verified on submission and released to available AYO therapists.</p></div></div>
  <form id="nrf" class="stack-lg" data-submit="newRef" novalidate style="max-width:860px">
    <section class="card pad stack"><h2 class="h3">Patient</h2>
      <div class="grid2">${field({ name: 'name', label: 'Full name', required: true })}${field({ name: 'dob', label: 'Date of birth', type: 'date', required: true, attrs: `max="${new Date().toISOString().slice(0, 10)}"` })}</div>
      <div class="grid3">${field({ name: 'sex', label: 'Sex', options: ['Female', 'Male'], required: true })}${field({ name: 'phone', label: 'Mobile number', type: 'tel', required: true, placeholder: '0917 123 4567' })}${field({ name: 'brgy', label: 'Barangay', required: true, placeholder: 'e.g. Lahug' })}</div>
      ${field({ name: 'address', label: 'House and street', required: true })}
    </section>
    <section class="card pad stack"><h2 class="h3">Clinical information</h2>
      ${field({ name: 'reason', label: 'Reason for referral', type: 'textarea', rows: 2, required: true, placeholder: 'e.g. Post-operative rehabilitation after right total hip replacement' })}
      <div class="grid2">${field({ name: 'diagnosis', label: 'Diagnosis or clinical indication', type: 'textarea', rows: 2, required: true })}${field({ name: 'urgency', label: 'Urgency', options: ['Routine', 'Priority'], value: 'Routine', required: true })}</div>
      ${field({ name: 'history', label: 'Relevant history', type: 'textarea', required: true, rows: 2 })}
      <div class="grid2">${field({ name: 'precautions', label: 'Precautions and contraindications', type: 'textarea', required: true, rows: 2, placeholder: 'Write “None” if there are none' })}${field({ name: 'limitations', label: 'Functional limitations', type: 'textarea', required: true, rows: 2 })}</div>
      <div class="field check-wrap"><span class="label">Requested services</span><div class="chips" id="svc">${svc.map((s, i) => `<label class="chip"><input type="checkbox" name="services" value="${s}" ${i === 0 ? 'checked' : ''}>${s}</label>`).join('')}</div><span class="err">Choose at least one service.</span></div>
      ${field({ name: 'objectives', label: 'Treatment objectives', type: 'textarea', required: true, rows: 2 })}
      ${field({ name: 'arrangement', label: 'Preferred care arrangement', placeholder: 'e.g. Home visits twice a week, mornings', required: true })}
      <div class="field"><label for="nrdocs">Supporting documents <span class="muted">(optional)</span></label><input id="nrdocs" class="input" type="file" name="docs" multiple accept=".pdf,.jpg,.jpeg,.png" style="padding-top:8px"><span class="hint">Only file names are saved in this prototype.</span></div>
    </section>
    <section class="card pad stack"><label class="check check-wrap field"><input type="checkbox" name="attest" required><span>I confirm the patient consented to sharing this information with AYO and that the clinical details are accurate to the best of my knowledge.</span></label>
      <div class="row" style="justify-content:flex-end;gap:8px"><button type="button" class="btn" data-a="go" data-v="d_referrals">Cancel</button><button class="btn primary lg">${ic('send')}Submit referral</button></div></section>
  </form>`;
} };
F.newRef = f => {
  const svcOk = $$('input[name=services]:checked', f).length > 0; const svcF = $('#svc').closest('.field');
  const fd = validate(f, { phone: isPHMobile, dob: v => new Date(v) > new Date() ? 'Date of birth can’t be in the future.' : '' });
  svcF.classList.toggle('invalid', !svcOk); const attest = f.elements.attest.closest('.field'); attest.classList.toggle('invalid', !f.elements.attest.checked);
  if (!fd || !svcOk) { if (fd && !svcOk) toast('Choose at least one service.', 'err'); return; }
  const pid = uid('p'), rid = uid('r'), now = new Date().toISOString();
  DB.patients.push({ id: pid, name: fd.get('name').trim(), dob: fd.get('dob'), sex: fd.get('sex'), phone: fd.get('phone'), address: { line: fd.get('address'), brgy: fd.get('brgy'), city: 'Cebu City' }, emergency: null, history: fd.get('history'), meds: 'Not yet provided', allergies: 'Not yet provided', goals: 'To be discussed', consent: { privacy: true, share: true, at: now, via: 'physician attestation' }, demo: true, createdAt: now });
  const docs = Array.from(f.elements.docs.files || []).map(fl => ({ id: uid('d'), name: fl.name, size: Math.max(1, Math.round(fl.size / 1024)) + ' KB', by: S.user.id, at: now, vis: 'clinical' }));
  DB.referrals.push({ id: rid, patientId: pid, physicianId: S.user.id, status: 'Verified', source: 'Physician referral', createdAt: now, updatedAt: now, providerId: null, services: fd.getAll('services'), docs,
    reason: fd.get('reason'), diagnosis: fd.get('diagnosis'), history: fd.get('history'), precautions: fd.get('precautions'), limitations: fd.get('limitations'), objectives: fd.get('objectives'), arrangement: fd.get('arrangement'), urgency: fd.get('urgency') });
  logEvent(pid, 'referral', 'Referral created and verified by ' + S.user.name, ['patient', 'physician', 'provider'], 'file-plus', 'red');
  audit('Created referral', pid);
  DB.users.filter(u => u.role === 'provider').forEach(u => notify(u.id, `New verified referral: ${fd.get('name')} (${fd.get('brgy')})`, { v: 't_referrals' }));
  saveDB(); go('d_referral', { id: rid }); toast('Referral submitted and verified');
};

VIEWS.d_patients = { role: 'physician', render() {
  const list = myPatients(S.user).map(p => ({ p, r: referralOf(p.id) })).sort((a, b) => b.r.updatedAt.localeCompare(a.r.updatedAt));
  return `<div class="page-head"><div><h1 class="h1">Patients</h1><p class="sub">Everyone you’ve referred to AYO.</p></div><input class="input" style="max-width:280px" placeholder="Filter patients" aria-label="Filter patients" data-input="rowfilter" data-target="#pttbl"></div>
  <section class="card"><div class="table-wrap"><table class="tbl" id="pttbl"><thead><tr><th>Patient</th><th>Referral</th><th>Status</th><th>Therapist</th><th>Sessions</th></tr></thead><tbody>
  ${list.map(({ p, r }) => `<tr data-a="go" data-v="d_patient" data-id="${p.id}" data-name="${esc(p.name.toLowerCase())}" tabindex="0"><td><div class="who">${avatar(p.name, 'sm')}<div><div style="font-weight:500">${esc(p.name)}</div><div class="small muted">${age(p.dob)} · ${esc(p.address.brgy)}</div></div></div></td><td class="small">${esc(r.diagnosis)}</td><td>${badge(r.status)}</td><td class="small">${r.providerId ? esc(nameOf(r.providerId)) : '<span class="muted">Not assigned</span>'}</td><td class="num small">${signedNotes(p.id).filter(n => n.type === 'session').length}${DB.plans[p.id] ? ' / ' + DB.plans[p.id].total : ''}</td></tr>`).join('')}
  </tbody></table><p class="small muted" id="pttbl-none" hidden style="padding:16px">No patients match.</p></div></section>`;
} };

VIEWS.d_patient = { role: 'physician', render(p) {
  const pt = patient(p.id);
  if (!pt || accessLevel(S.user, p.id) !== 'full') { if (pt) { audit('Blocked access attempt', p.id); saveDB(); } return unauthorized(); }
  if (S._seenP !== p.id) { audit('Viewed clinical profile', p.id); saveDB(); S._seenP = p.id; }
  const r = DB.referrals.filter(x => x.patientId === p.id && x.physicianId === S.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || referralOf(p.id);
  const plan = DB.plans[p.id];
  return `<div><button class="btn ghost sm" data-a="go" data-v="d_patients" style="margin-left:-8px">${ic('chevron-left')}Patients</button></div>
  <div class="page-head"><div class="row">${avatar(pt.name, 'lg')}<div><h1 class="h1">${esc(pt.name)}</h1><p class="sub">${age(pt.dob)} years · ${esc(pt.sex)} · ${esc(r.diagnosis)}</p></div></div>
    <div class="row wrap"><button class="btn" data-a="go" data-v="d_messages" data-id="${pt.id}">${ic('message-circle')}Message therapist</button><button class="btn primary" data-a="go" data-v="d_referral" data-id="${r.id}">${ic('file-text')}Open referral</button></div></div>
  <div class="stats four">
    <div class="stat" style="cursor:default"><span class="k">Status</span><div style="margin-top:10px">${badge(r.status)}</div></div>
    <div class="stat" style="cursor:default"><span class="k">Therapist</span><div class="h3" style="margin-top:8px">${r.providerId ? esc(nameOf(r.providerId)) : 'Not assigned'}</div></div>
    <div class="stat" style="cursor:default"><span class="k">Sessions completed</span><div class="v">${signedNotes(p.id).filter(n => n.type === 'session').length}${plan ? `<span class="muted" style="font-size:15px"> / ${plan.total}</span>` : ''}</div></div>
    <div class="stat" style="cursor:default"><span class="k">Next visit</span><div class="h3" style="margin-top:8px">${upcomingOf(p.id)[0] ? fmtStamp(upcomingOf(p.id)[0].start) : 'None scheduled'}</div></div>
  </div>
  <div class="grid2" style="grid-template-columns:minmax(0,1.6fr) minmax(280px,1fr);align-items:start">
    <div class="stack"><section class="card pad stack"><h2 class="h3">Progress</h2>${measuresPanel(p.id)}${plan && canSeeProgress(S.user, p.id) ? `<hr class="divider"><div><div class="small muted" style="margin-bottom:8px">Treatment goals</div>${plan.goals.map(g => `<div class="row" style="padding:6px 0">${ic(g.status === 'Met' ? 'circle-check' : 'target')}<span style="flex:1">${esc(g.text)}</span>${badge(g.status, g.status === 'Met' ? 'b-green' : 'b-blue')}</div>`).join('')}</div>` : ''}</section>
      <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Clinical records</h2></div>${canSeeProgress(S.user, p.id) ? notesList(p.id) : ''}</section>
      <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Documents</h2></div>${docList(p.id)}</section></div>
    <div class="stack"><section class="card pad stack"><h2 class="h3">Medical history</h2><dl class="kv" style="grid-template-columns:1fr"><dt>Conditions</dt><dd>${esc(pt.history)}</dd><dt>Medicines</dt><dd>${esc(pt.meds)}</dd><dt>Allergies</dt><dd>${esc(pt.allergies)}</dd><dt>Precautions</dt><dd>${esc(r.precautions)}</dd></dl></section>
      <section class="card pad stack"><div class="section-head"><h2 class="h3">Patient history</h2><button class="btn ghost sm" data-a="modal" data-m="access" data-id="${pt.id}">Access history</button></div>${timelineHTML(p.id, 15)}</section></div>
  </div>`;
} };

function messagesView(role) {
  const pts = myPatients(S.user).filter(p => { const r = referralOf(p.id); return r && r.providerId && r.physicianId; });
  const pid = S.p.id && pts.some(p => p.id === S.p.id) ? S.p.id : null;
  const channel = role === 'provider' ? (S.p.tab || 'care') : 'clinical';
  const v = role === 'provider' ? 't_messages' : 'd_messages';
  const last = id => DB.messages.filter(m => m.patientId === id && (role === 'provider' || m.channel === 'clinical')).sort((a, b) => b.at.localeCompare(a.at))[0];
  if (pid) onNext(() => { const b = $('#msgs'); if (b) b.scrollTop = b.scrollHeight; });
  return `<div class="page-head"><div><h1 class="h1">Messages</h1><p class="sub">${role === 'provider' ? 'Care-team messages with patients, and clinical messages with referring physicians.' : 'Clinical messages with treating therapists. Patients can’t see these.'}</p></div></div>
  <div class="grid2" style="grid-template-columns:minmax(240px,320px) minmax(0,1fr);align-items:start">
    <section class="card list" aria-label="Conversations">${pts.length ? pts.map(p => { const m = last(p.id); return `<button class="li" data-a="go" data-v="${v}" data-id="${p.id}" data-tab="${channel}" ${pid === p.id ? 'style="background:var(--red-soft)"' : ''}>${avatar(p.name, 'sm')}<span class="grow"><span class="t" style="display:block">${esc(p.name)}</span><span class="s" style="display:block">${m ? esc(m.text) : 'No messages yet'}</span></span></button>`; }).join('') : empty('message-circle', 'No conversations yet')}</section>
    <section class="card" style="overflow:hidden">${pid ? `<div class="row" style="padding:14px 16px;border-bottom:1px solid var(--border);justify-content:space-between;flex-wrap:wrap"><div><b>${esc(patient(pid).name)}</b><div class="small muted">${channel === 'care' ? 'Care team, visible to the patient' : 'Clinical, physician and therapist only'}</div></div>
      ${role === 'provider' ? `<div class="seg-ctl"><button data-a="go" data-v="t_messages" data-id="${pid}" data-tab="care" aria-pressed="${channel === 'care'}">Patient</button><button data-a="go" data-v="t_messages" data-id="${pid}" data-tab="clinical" aria-pressed="${channel === 'clinical'}">Physician</button></div>` : ''}</div>${threadHTML(pid, channel)}` : empty('message-circle', 'Select a conversation', 'Every message is kept in the patient’s history.')}</section>
  </div>`;
}
VIEWS.d_messages = { role: 'physician', render: () => messagesView('physician') };
