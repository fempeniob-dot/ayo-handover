/* ═══════════ AYO NETWORK TEAM (coordinator) ═══════════
   Operational work only: verify therapists, route referral requests to a physician, suggest a therapist,
   watch network health. No clinical content is read here; see opsView() in the data layer. */
const needsRouting = r => r.status === 'New' && !r.physicianId;
const waitingMatch = r => r.status === 'Verified' && !r.providerId;
const providers = () => DB.users.filter(u => u.role === 'provider');
function medianDays(list) { if (!list.length) return null; const s = list.slice().sort((a, b) => a - b), m = Math.floor(s.length / 2); return Math.round((s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) * 10) / 10; }
function daysToAssign() {
  return DB.referrals.filter(r => r.providerId).map(r => { const e = DB.events.filter(x => x.patientId === r.patientId && x.type === 'assign').sort((a, b) => a.at.localeCompare(b.at))[0]; return e ? (new Date(e.at) - new Date(r.createdAt)) / 864e5 : null; }).filter(v => v != null && v >= 0);
}

VIEWS.a_overview = { role: 'admin', render() {
  const refs = DB.referrals, apps = DB.applications.filter(a => a.status === 'Pending review');
  const route = refs.filter(needsRouting), wait = refs.filter(waitingMatch), active = refs.filter(r => ['Assigned', 'In Progress'].includes(r.status));
  const verifiedEver = refs.filter(r => ['Verified', 'Assigned', 'In Progress', 'Completed'].includes(r.status)), matched = verifiedEver.filter(r => r.providerId);
  const dta = daysToAssign(), med = medianDays(dta);
  const stats = [
    ['Verified therapists', providers().filter(u => u.prc === 'Verified').length, 'a_providers', 'network', 'user-check'],
    ['Applications to review', apps.length, 'a_providers', '', 'clipboard-list'],
    ['Requests to route', route.length, 'a_referrals', 'route', 'route'],
    ['Waiting for a therapist', wait.length, 'a_referrals', 'match', 'user-plus'],
    ['Active care episodes', active.length, 'a_referrals', 'active', 'activity'],
    ['Verified referrals matched', verifiedEver.length ? Math.round(matched.length / verifiedEver.length * 100) + '%' : 'None yet', 'a_referrals', 'all', 'git-merge']
  ];
  const todo = [].concat(
    route.map(r => ({ icon: 'route', t: opsView(r).name, s: 'Referral request needs a verifying physician', b: `<span class="btn sm">${ic('route')}Route</span>`, a: `data-a="modal" data-m="aRef" data-id="${r.id}"` })),
    wait.map(r => ({ icon: 'user-plus', t: opsView(r).name, s: `Verified ${ago(r.updatedAt).toLowerCase()}, no therapist yet (${patient(r.patientId).address.brgy})`, b: r.offeredTo ? badge('Offered', 'b-blue') : `<span class="btn sm">${ic('user-plus')}Find</span>`, a: `data-a="modal" data-m="aRef" data-id="${r.id}"` })),
    apps.map(a => ({ icon: 'user-check', t: a.name, s: `${a.title} application, received ${ago(a.at).toLowerCase()}`, b: `<span class="btn sm">${ic('shield-check')}Review</span>`, a: `data-a="modal" data-m="aReview" data-id="${a.id}"` })));
  const stageRows = REF_STATUSES.map(s => ({ label: STATUS_LABEL[s] || s, value: refs.filter(r => r.status === s).length, color: ['Completed', 'Declined'].includes(s) ? 'var(--border-strong)' : PENDING.includes(s) ? 'var(--red)' : 'var(--success)' })).filter(x => x.value);
  const week = a => { const d = daysFromToday(a.start); return d >= 0 && d < 7; };
  return `<div class="page-head"><div><h1 class="h1">Network overview</h1><p class="sub">${todo.length ? plural(todo.length, 'item') + ' need a coordinator.' : 'Nothing is waiting on the network team.'}</p></div></div>
  <div class="stats six">${stats.map(([k, v, view, f, i], idx) => `<button class="stat ${[1, 2, 3].includes(idx) && v ? 'accent' : ''}" data-a="go" data-v="${view}" ${f ? `data-f="${f}"` : ''}><span class="k">${ic(i)}${k}</span><div class="v">${v}</div></button>`).join('')}</div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <section class="card"><div class="section-head" style="padding:16px 16px 8px"><h2 class="h3">Needs a coordinator</h2></div>
      ${todo.length ? `<div class="list">${todo.map(x => `<button class="li" ${x.a}><span class="avatar grey" style="border-radius:12px">${ic(x.icon)}</span><span class="grow"><span class="t" style="display:block">${esc(x.t)}</span><span class="s" style="display:block">${esc(x.s)}</span></span>${x.b}</button>`).join('')}</div>` : empty('circle-check', 'All caught up', 'New applications and referral requests appear here.')}</section>
    <section class="card pad stack"><div class="section-head"><h2 class="h3">Referrals by stage</h2><span class="small muted num">${refs.length} total</span></div>${bars(stageRows)}
      <hr class="divider">
      <dl class="kv"><dt>Referral to therapist</dt><dd>${med != null ? `<b class="num">${med} days</b> median, from ${plural(dta.length, 'matched referral')}` : 'No matched referrals yet'}</dd><dt>Target</dt><dd>Under 1 day once the pilot network is staffed</dd></dl>
      <p class="small muted">Computed from the demo records in this prototype.</p></section>
  </div>
  <section class="card"><div class="section-head" style="padding:16px 16px 8px"><h2 class="h3">Therapist workload</h2><button class="btn ghost sm" data-a="go" data-v="a_providers" data-tab="network">Open network</button></div>
    <div class="table-wrap"><table class="tbl"><thead><tr><th>Therapist</th><th>Service areas</th><th>Active patients</th><th>Visits in next 7 days</th><th>Notes in draft</th></tr></thead><tbody>${providers().map(u => `<tr class="static"><td><div class="who">${avatar(u.name, 'sm')}<div><div style="font-weight:500">${esc(u.name)}</div><div class="small muted">${esc(u.title)}</div></div></div></td><td class="small">${esc((u.areas || []).join(', ') || 'Not set')}</td><td class="num">${activeLoad(u.id)}</td><td class="num">${DB.appointments.filter(a => a.providerId === u.id && week(a) && !['completed', 'cancelled', 'no-show'].includes(a.status)).length}</td><td class="num">${DB.notes.filter(n => n.authorId === u.id && n.status === 'draft').length}</td></tr>`).join('')}</tbody></table></div></section>`;
} };

/* ─── Therapists: applications and the verified network ─── */
const APP_TONE = { 'Pending review': 'b-red', 'More information needed': 'b-amber', 'Approved': 'b-green', 'Declined': 'b-grey' };
VIEWS.a_providers = { role: 'admin', render(p) {
  const tab = p.tab || (p.f === 'network' ? 'network' : 'applications');
  const open = DB.applications.filter(a => ['Pending review', 'More information needed'].includes(a.status)).sort((a, b) => a.at.localeCompare(b.at));
  const closed = DB.applications.filter(a => !open.includes(a));
  const card = a => `<section class="card pad stack"><div class="row" style="align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><div class="row" style="align-items:flex-start">${avatar(a.name, 'lg')}<div><h2 class="h3">${esc(a.name)}</h2><p class="small muted">${esc(a.title)} · ${a.years} years in practice · applied ${ago(a.at).toLowerCase()}</p><div style="margin-top:8px">${badge(a.status, APP_TONE[a.status])}</div></div></div>
      ${['Pending review', 'More information needed'].includes(a.status) ? `<button class="btn primary" data-a="modal" data-m="aReview" data-id="${a.id}">${ic('shield-check')}Review application</button>` : ''}</div>
    <dl class="kv"><dt>Service areas</dt><dd>${esc(a.areas.join(', '))}</dd><dt>Specialties</dt><dd>${esc(a.specialties.join(', '))}</dd><dt>Setting</dt><dd>${esc(a.setting)}</dd><dt>Submitted</dt><dd>${esc(a.docs.join(', '))}</dd></dl>
    ${a.notes.length ? `<div class="amend">${a.notes.map(n => `<div><b>${esc(nameOf(n.by))}, ${fmtDate(n.at, { month: 'short', day: 'numeric' })}.</b> ${esc(n.text)}</div>`).join('')}</div>` : ''}</section>`;
  const net = providers();
  return `<div class="page-head"><div><h1 class="h1">Therapists</h1><p class="sub">Every therapist’s PRC license is checked before patients or physicians can see them.</p></div></div>
  <div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'applications'}" data-a="go" data-v="a_providers" data-tab="applications">Applications <span class="n">${open.length}</span></button><button role="tab" aria-selected="${tab === 'network'}" data-a="go" data-v="a_providers" data-tab="network">Verified network <span class="n">${net.length}</span></button></div>
  ${tab === 'applications' ? (open.length ? open.map(card).join('') : `<div class="card">${empty('user-check', 'No applications waiting', 'New therapist applications appear here for license verification.')}</div>`) + (closed.length ? `<section class="section"><h2 class="h3">Decided</h2><div class="card list">${closed.map(a => `<div class="li static">${avatar(a.name, 'sm')}<span class="grow"><span class="t" style="display:block">${esc(a.name)}</span><span class="s" style="display:block">${esc(a.title)}</span></span>${badge(a.status, APP_TONE[a.status])}</div>`).join('')}</div></section>` : '')
    : `<section class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Therapist</th><th>Service areas</th><th>Specialties</th><th>Active patients</th><th>License</th></tr></thead><tbody>${net.map(u => `<tr class="static"><td><div class="who">${avatar(u.name, 'sm')}<div><div style="font-weight:500">${esc(u.name)}</div><div class="small muted">${esc(u.title)}</div></div></div></td><td class="small">${esc((u.areas || []).join(', ') || 'Not set')}</td><td class="small">${esc((u.specialties || []).join(', ') || 'Not set')}</td><td class="num">${activeLoad(u.id)}</td><td>${badge('PRC ' + (u.prc || 'unverified').toLowerCase(), u.prc === 'Verified' ? 'b-green' : 'b-amber')}</td></tr>`).join('')}</tbody></table></div></section>`}`;
} };
MODALS.aReview = m => {
  const a = DB.applications.find(x => x.id === m.id);
  return { title: 'Verify ' + a.name, sub: esc(a.title) + ' · ' + esc(a.email), wide: true,
    body: `<form id="arf" class="stack" data-submit="aApprove" data-id="${a.id}" novalidate>
      <dl class="kv"><dt>Mobile</dt><dd class="num">${esc(a.phone)}</dd><dt>Service areas</dt><dd>${esc(a.areas.join(', '))}</dd><dt>Specialties</dt><dd>${esc(a.specialties.join(', '))}</dd><dt>Submitted</dt><dd>${esc(a.docs.join(', '))}</dd></dl>
      <hr class="divider"><h3 class="h3">License checks</h3>
      <label class="check field check-wrap"><input type="checkbox" id="ar-c1" name="c1" required><span>The name and license number on the PRC ID match the PRC online verification result.</span></label>
      <label class="check field check-wrap"><input type="checkbox" id="ar-c2" name="c2" required><span>The license is for the stated profession (physical or occupational therapy) and has not expired.</span></label>
      <label class="check field check-wrap"><input type="checkbox" id="ar-c3" name="c3" required><span>The photo on the ID matches the applicant’s profile photo or video call.</span></label>
      <div class="callout blue">${ic('info')}<span class="txt">This prototype has no live connection to PRC. The coordinator does the lookup separately and records the result here. Each decision is logged with your name and the time.</span></div>
    </form>`,
    foot: `<button class="btn danger" data-a="modal" data-m="confirm" data-ttl="Decline this application?" data-msg="The applicant is told their application was not approved and can apply again." data-ok="Decline application" data-act="aDecline" data-id="${a.id}">Decline</button><button class="btn" data-a="modal" data-m="aAppInfo" data-id="${a.id}">Ask for more information</button><button class="btn primary" type="submit" form="arf">${ic('badge-check')}Approve and add to network</button>` };
};
F.aApprove = f => {
  if (S.user.role !== 'admin') return; const fd = validate(f); if (!fd) return;
  const a = DB.applications.find(x => x.id === f.dataset.id); if (!a || a.status === 'Approved') return;
  a.status = 'Approved'; a.notes.push({ by: S.user.id, at: new Date().toISOString(), text: 'License checks completed. Approved.' });
  const u = { id: uid('u_pt'), role: 'provider', name: a.name, title: a.title, email: a.email, prc: 'Verified', areas: a.areas, specialties: a.specialties, plan: 'Provider Free', joinedAt: new Date().toISOString() };
  DB.users.push(u); notify(u.id, 'Welcome to the AYO network. Set your availability to start receiving referrals.', { v: 't_settings' });
  audit('Approved therapist application: ' + a.name); saveDB(); closeModal(); toast(firstName(a.name) + ' is now in the verified network');
};
MODALS.aAppInfo = m => ({ title: 'Ask for more information', sub: 'The applicant gets this message by email and in the app.',
  body: `<form id="aif" class="stack" data-submit="aAppInfo" data-id="${m.id}" novalidate>${field({ name: 'text', label: 'What is missing?', type: 'textarea', required: true, placeholder: 'For example: back of the PRC ID, clearer photo of the expiry date', err: 'Describe what the applicant should send.' })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="aif">Send request</button>` });
F.aAppInfo = f => {
  if (S.user.role !== 'admin') return; const fd = validate(f); if (!fd) return; const a = DB.applications.find(x => x.id === f.dataset.id);
  a.status = 'More information needed'; a.notes.push({ by: S.user.id, at: new Date().toISOString(), text: fd.get('text').trim() });
  audit('Requested more information from applicant: ' + a.name); saveDB(); closeModal(); toast('Request sent to ' + firstName(a.name));
};
A.aDecline = d => {
  if (S.user.role !== 'admin') return; const a = DB.applications.find(x => x.id === d.id); if (!a) return;
  a.status = 'Declined'; a.notes.push({ by: S.user.id, at: new Date().toISOString(), text: 'Application declined.' });
  audit('Declined therapist application: ' + a.name); saveDB(); closeModal(); toast('Application declined');
};

/* ─── Referral routing and matching ─── */
const A_FILTERS = [['all', 'All', () => true], ['route', 'Needs a physician', needsRouting], ['match', 'Needs a therapist', waitingMatch], ['active', 'Active', r => ['Assigned', 'In Progress'].includes(r.status)], ['review', 'With physician', r => PENDING.includes(r.status) && r.physicianId], ['closed', 'Closed', r => ['Completed', 'Declined'].includes(r.status)]];
VIEWS.a_referrals = { role: 'admin', render(p) {
  const f = p.f || 'all', fn = (A_FILTERS.find(x => x[0] === f) || A_FILTERS[0])[2];
  const list = DB.referrals.filter(fn).sort((a, b) => (needsRouting(b) || waitingMatch(b)) - (needsRouting(a) || waitingMatch(a)) || b.updatedAt.localeCompare(a.updatedAt)).map(opsView);
  return `<div class="page-head"><div><h1 class="h1">Referrals</h1><p class="sub">Route requests to a verifying physician and help verified referrals find a therapist.</p></div></div>
  <div class="row wrap" style="justify-content:space-between">
    <div class="seg-ctl" role="group" aria-label="Filter referrals">${A_FILTERS.map(([k, l, g]) => `<button data-a="go" data-v="a_referrals" data-f="${k}" aria-pressed="${f === k}">${l} <span class="muted">${DB.referrals.filter(g).length}</span></button>`).join('')}</div>
    <div style="min-width:220px;flex:1;max-width:320px"><label class="sr" for="ars">Filter by name or area</label><input id="ars" class="input" placeholder="Filter by name or area" data-input="rowfilter" data-target="#areftbl"></div>
  </div>
  <section class="card">${list.length ? `<div class="table-wrap"><table class="tbl" id="areftbl"><thead><tr><th>Patient</th><th>Service</th><th>Status</th><th>Physician</th><th>Therapist</th><th>Updated</th></tr></thead><tbody>${list.map(o => `<tr data-a="modal" data-m="aRef" data-id="${o.id}" data-name="${esc((o.name + ' ' + o.brgy).toLowerCase())}" tabindex="0">
      <td><div class="who">${avatar(o.name, 'sm')}<div><div style="font-weight:500">${esc(o.name)}</div><div class="small muted">${esc(o.brgy)}</div></div></div></td>
      <td class="small">${esc(o.services.join(', '))}</td>
      <td>${badge(o.status)}${needsRouting(o) ? `<span class="btn sm row-action">${ic('route')}Route to a physician</span>` : waitingMatch(o) ? (o.offeredTo ? `<div class="small muted">Offered to ${esc(firstName(nameOf(o.offeredTo)))}</div>` : `<span class="btn sm row-action">${ic('user-plus')}Find a therapist</span>`) : ''}</td>
      <td class="small">${o.physicianId ? esc(nameOf(o.physicianId)) : '<span class="muted">Not routed</span>'}</td><td class="small">${o.providerId ? esc(nameOf(o.providerId)) : '<span class="muted">Not assigned</span>'}</td>
      <td class="small muted" style="white-space:nowrap">${ago(o.updatedAt)}</td></tr>`).join('')}</tbody></table><p class="small muted" id="areftbl-none" hidden style="padding:16px">No referrals match that filter.</p></div>` : empty('inbox', 'No referrals in this view', 'Try a different filter.')}</section>`;
} };
MODALS.aRef = m => {
  const r = DB.referrals.find(x => x.id === m.id); if (!r || S.user.role !== 'admin') return { title: 'Referral', body: unauthorized() };
  const o = opsView(r); let action = '';
  if (needsRouting(r)) action = `<hr class="divider"><form id="artf" class="stack" data-submit="aRoute" data-id="${r.id}" novalidate><h3 class="h3">Route to a verifying physician</h3>
      ${field({ name: 'doc', label: 'Physician', required: true, options: DB.users.filter(u => u.role === 'physician').map(u => ({ v: u.id, l: u.name + ', ' + u.title })), hint: 'The physician reviews the uploaded letter and decides. AYO does not pay physicians for referrals or verification of specific patients.' })}
      <div class="row" style="justify-content:flex-end"><button class="btn primary">${ic('send')}Send for review</button></div></form>`;
  if (waitingMatch(r)) {
    const ms = matchProviders(r);
    action = `<hr class="divider"><div class="stack" style="gap:8px"><div class="section-head"><h3 class="h3">Suggested therapists</h3><span class="small muted">By area, discipline, specialty and caseload</span></div>
      ${ms.length ? `<div class="card list">${ms.map((x, i) => `<div class="li static" style="flex-wrap:wrap">${avatar(x.u.name)}<span class="grow"><span class="t" style="display:block">${esc(x.u.name)}${i === 0 && x.inArea ? ' <span class="badge b-green nodot">Best fit</span>' : ''}</span><span class="s" style="display:block;white-space:normal">${esc(x.why.join(' · '))}</span></span>${r.offeredTo === x.u.id ? badge('Offered, waiting for reply', 'b-blue') : `<button class="btn sm ${i === 0 && !r.offeredTo ? 'primary' : ''}" data-a="aOffer" data-id="${r.id}" data-u="${x.u.id}">Offer referral</button>`}</div>`).join('')}</div>` : empty('users', 'No verified therapists yet')}
      <p class="small muted">Suggestions follow fixed rules, not AI. The therapist decides whether to accept, and the referral stays visible to other therapists in the area.</p></div>`;
  }
  return { title: o.name, sub: badge(o.status) + ' <span class="small muted">' + esc(o.brgy) + ', ' + esc(o.city) + '</span>', wide: true,
    body: `<div class="stack"><div class="grid2" style="align-items:start"><dl class="kv"><dt>Service</dt><dd>${esc(o.services.join(', '))}</dd><dt>Preferred visits</dt><dd>${esc(o.arrangement || 'Not stated')}</dd><dt>Urgency</dt><dd>${esc(o.urgency || 'Routine')}</dd><dt>Source</dt><dd>${esc(o.source)}</dd>${o.doctorName ? `<dt>Patient’s doctor</dt><dd>${esc(o.doctorName)}</dd>` : ''}<dt>Received</dt><dd>${fmtStamp(o.createdAt)}</dd><dt>Physician</dt><dd>${o.physicianId ? esc(nameOf(o.physicianId)) : 'Not routed yet'}</dd></dl>${lifecycle(r)}</div>
      <div class="lockline">${ic('lock')}Diagnosis, history, notes, measurements and documents are visible only to the care team.</div>${action}</div>`,
    foot: action ? '' : `<button class="btn primary" data-a="close">Done</button>` };
};
F.aRoute = f => {
  if (S.user.role !== 'admin') return; const fd = validate(f); if (!fd) return; const r = DB.referrals.find(x => x.id === f.dataset.id); if (!r || r.physicianId) return;
  r.physicianId = fd.get('doc'); r.updatedAt = new Date().toISOString();
  logEvent(r.patientId, 'route', 'Referral request sent to ' + nameOf(r.physicianId) + ' for review', ['patient', 'physician', 'provider'], 'send', 'blue');
  notify(r.physicianId, `New referral request to review: ${patient(r.patientId).name}`, { v: 'd_referral', id: r.id });
  const pu = patientUser(r.patientId); if (pu) notify(pu.id, `${nameOf(r.physicianId)} will review your referral letter.`, { v: 'p_home' });
  audit('Routed referral request to ' + nameOf(r.physicianId), r.patientId); saveDB(); closeModal(); toast('Sent to ' + nameOf(r.physicianId));
};
A.aOffer = d => {
  if (S.user.role !== 'admin') return; const r = DB.referrals.find(x => x.id === d.id); if (!r || !waitingMatch(r)) return;
  r.offeredTo = d.u; r.updatedAt = new Date().toISOString();
  notify(d.u, `AYO suggests a verified referral in ${patient(r.patientId).address.brgy} for you`, { v: 't_referrals' });
  audit('Offered referral to ' + nameOf(d.u), r.patientId); saveDB(); renderModal(); render(); toast('Offered to ' + firstName(nameOf(d.u)));
};

/* ─── Plans (no prices: pricing is still being validated with pilot therapists) ─── */
const PLAN_TIERS = [['Provider Free', 'Verified profile, network listing, referral inbox.'], ['AYO Professional', 'Scheduling, clinical documentation, progress reports, reminders, home exercise programs.'], ['AYO Practice', 'Several therapists, staff access, clinic schedule and team reporting.']];
VIEWS.a_plans = { role: 'admin', render() {
  const net = providers();
  return `<div class="page-head"><div><h1 class="h1">Plans</h1><p class="sub">Who is on which plan during the Cebu pilot. Nobody is billed yet.</p></div></div>
  <div class="stats">${PLAN_TIERS.map(([n, d]) => `<div class="stat" style="cursor:default"><span class="k">${esc(n)}</span><div class="v">${net.filter(u => (u.plan || 'Provider Free') === n).length}</div><p class="small muted" style="margin-top:6px">${esc(d)}</p></div>`).join('')}</div>
  <section class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Therapist</th><th>Plan</th><th>Billing</th><th>Active patients</th></tr></thead><tbody>${net.map(u => `<tr class="static"><td><div class="who">${avatar(u.name, 'sm')}<div><div style="font-weight:500">${esc(u.name)}</div><div class="small muted">${esc(u.email)}</div></div></div></td>
    <td><label class="sr" for="pl-${u.id}">Plan for ${esc(u.name)}</label><select class="input" id="pl-${u.id}" style="height:36px;min-width:180px" data-change="aPlan" data-id="${u.id}">${PLAN_TIERS.map(([n]) => `<option ${(u.plan || 'Provider Free') === n ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
    <td>${badge('Pilot, not billed', 'b-grey')}</td><td class="num">${activeLoad(u.id)}</td></tr>`).join('')}</tbody></table></div></section>
  <div class="callout amber">${ic('triangle-alert')}<span class="txt">Prices are not shown anywhere in the app until paid pilots confirm what therapists and clinics will pay. Physicians use AYO free of charge and are never paid per referral.</span></div>`;
} };
I.aPlan = el => { if (S.user.role !== 'admin') return; const u = user(el.dataset.id); if (!u) return; u.plan = el.value; audit(`Changed plan for ${u.name} to ${el.value}`); saveDB(); render(); toast(firstName(u.name) + ' moved to ' + el.value); };

/* ─── Activity log across the network ─── */
VIEWS.a_audit = { role: 'admin', render() {
  const rows = DB.audit.slice().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200);
  const roleName = { patient: 'Patient', physician: 'Physician', provider: 'Therapist', admin: 'Network team' };
  return `<div class="page-head"><div><h1 class="h1">Activity log</h1><p class="sub">Every sign-in, record view and change, across all roles. Entries cannot be edited.</p></div>
    <div style="min-width:220px;max-width:320px;flex:1"><label class="sr" for="aus">Filter the log</label><input id="aus" class="input" placeholder="Filter by person or action" data-input="rowfilter" data-target="#audtbl"></div></div>
  <section class="card">${rows.length ? `<div class="table-wrap"><table class="tbl" id="audtbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Record</th></tr></thead><tbody>${rows.map(a => { const u = user(a.userId); return `<tr class="static"><td class="small muted" style="white-space:nowrap">${fmtStamp(a.at)}</td><td><div style="font-weight:500">${esc(u ? u.name : 'Unknown')}</div><div class="small muted">${esc(u ? roleName[u.role] : '')}</div></td><td class="small">${esc(a.action)}${/blocked/i.test(a.action) ? ' <span class="badge b-red nodot">Blocked</span>' : ''}</td><td class="small">${a.patientId && patient(a.patientId) ? esc(patient(a.patientId).name) : '<span class="muted">Account</span>'}</td></tr>`; }).join('')}</tbody></table><p class="small muted" id="audtbl-none" hidden style="padding:16px">Nothing in the log matches that filter.</p></div>` : empty('scroll-text', 'No activity yet')}</section>`;
} };

/* ─── Quality: visit ratings, visible to the AYO team only ─── */
VIEWS.a_quality = { role: 'admin', render() {
  const since = Date.now() - 90 * 864e5, recent = DB.ratings.filter(r => new Date(r.at) >= since);
  const open = DB.ratings.filter(r => r.followUp && r.followUp.status === 'open').sort((a, b) => a.at.localeCompare(b.at));
  const rows = providers().map(u => { const rs = recent.filter(r => r.providerId === u.id), avg = rs.length ? rs.reduce((s, r) => s + r.score, 0) / rs.length : null; return { u, rs, avg, dist: [5, 4, 3, 2, 1].map(n => rs.filter(r => r.score === n).length) }; });
  const stars = v => `<span class="stars-static" aria-label="${v.toFixed(1)} out of 5">${[1, 2, 3, 4, 5].map(n => `<span class="${v >= n - .25 ? 'on' : ''}">${ic('star')}</span>`).join('')}</span>`;
  return `<div class="page-head"><div><h1 class="h1">Quality</h1><p class="sub">Patient ratings after each visit, last 90 days. Therapists and patients do not see these.</p></div></div>
  ${open.length ? `<section class="section"><h2 class="h3">Needs follow-up</h2><div class="stack" style="gap:10px">${open.map(r => `<div class="card pad quote-card low"><div class="row" style="justify-content:space-between;gap:12px;flex-wrap:wrap"><div class="row" style="gap:10px">${avatar(nameOf(r.providerId), 'sm')}<div><b>${esc(nameOf(r.providerId))}</b><div class="small muted">${esc(opsView(DB.referrals.find(x => x.patientId === r.patientId)).name)} · ${fmtDate(r.at)}</div></div></div><span class="badge b-red nodot">${r.score} of 5</span></div>${r.comment ? `<blockquote>“${esc(r.comment)}”</blockquote>` : ''}<div class="row" style="justify-content:flex-end"><button class="btn sm primary" data-a="modal" data-m="aFollow" data-id="${r.id}">${ic('check')}Mark followed up</button></div></div>`).join('')}</div></section>` : ''}
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));align-items:start">${rows.map(({ u, rs, avg, dist }) => `<section class="card pad stack quality-card"><div class="row" style="gap:12px">${avatar(u.name)}<div style="flex:1;min-width:0"><b>${esc(u.name)}</b><div class="small muted">${plural(rs.length, 'rating')}</div></div>${avg != null ? `<div style="text-align:right"><div class="h2 num">${avg.toFixed(1)}</div>${stars(avg)}</div>` : '<span class="small muted">No ratings yet</span>'}</div>
    ${rs.length ? `<div class="bars">${dist.map((n, i) => `<div class="bar-row"><span class="muted">${5 - i} ${ic('star')}</span><div class="bar-track"><div class="bar-fill" style="width:${rs.length ? n / rs.length * 100 : 0}%;background:${5 - i <= 2 ? 'var(--warning)' : 'var(--success)'}"></div></div><b class="num" style="text-align:right">${n}</b></div>`).join('')}</div>
    ${rs.filter(r => r.comment).slice(-2).reverse().map(r => `<blockquote class="small">“${esc(r.comment)}”</blockquote>`).join('')}` : ''}</section>`).join('')}</div>
  <div class="callout amber">${ic('info')}<span class="txt">Public ratings are not shown in this release. If they are added, they need at least 20 ratings per therapist and a way to dispute an unfair review.</span></div>`;
} };
MODALS.aFollow = m => ({ title: 'Mark followed up', body: `<form id="aff" class="stack" data-submit="aFollow" data-id="${m.id}" novalidate>${field({ name: 'note', label: 'What was done?', type: 'textarea', required: true, placeholder: 'For example: called the family, apologised, reminded the therapist to message when late' })}</form>`, foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="aff">Save</button>` });
F.aFollow = f => { if (S.user.role !== 'admin') return; const fd = validate(f); if (!fd) return; const r = DB.ratings.find(x => x.id === f.dataset.id); r.followUp = { status: 'done', note: fd.get('note').trim(), by: S.user.id, at: new Date().toISOString() }; audit('Followed up on a low rating for ' + nameOf(r.providerId)); saveDB(); closeModal(); toast('Follow-up recorded'); };

/* ─── Growth: where referrals come from. Aggregated only; no incentive is tied to a physician's referral count. ─── */
VIEWS.a_growth = { role: 'admin', render() {
  const refs = DB.referrals, stage = r => ({ verified: ['Verified', 'Assigned', 'In Progress', 'Completed'].includes(r.status), started: ['In Progress', 'Completed'].includes(r.status), done: r.status === 'Completed' });
  const by = CHANNELS.map(c => { const rs = refs.filter(r => (r.channel || 'Other') === c); return { c, n: rs.length, v: rs.filter(r => stage(r).verified).length, s: rs.filter(r => stage(r).started).length, d: rs.filter(r => stage(r).done).length }; }).filter(x => x.n);
  const docs = DB.users.filter(u => u.role === 'physician').map(u => ({ u, n: refs.filter(r => r.physicianId === u.id && (r.channel === 'Physician')).length })).filter(x => x.n).sort((a, b) => b.n - a.n);
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : 'None';
  return `<div class="page-head"><div><h1 class="h1">Growth</h1><p class="sub">Where referral requests come from and how many become care. ${plural(refs.length, 'referral')} in total.</p></div></div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <section class="card pad stack"><h2 class="h3">Referrals by source</h2>${bars(by.map((x, i) => ({ label: x.c, value: x.n, color: ['var(--red)', 'var(--info)', 'var(--success)', 'var(--warning)', 'var(--coral)', 'var(--border-strong)'][i % 6] })))}<p class="small muted">From “How did you hear about AYO?” at sign-up, and the source of physician referrals.</p></section>
    <section class="card pad stack"><h2 class="h3">Referring physicians</h2>${docs.length ? `<div class="list">${docs.map(x => `<div class="li static">${avatar(x.u.name, 'sm')}<span class="grow"><span class="t" style="display:block">${esc(x.u.name)}</span><span class="s" style="display:block">${esc(x.u.title)}</span></span><b class="num">${x.n}</b></div>`).join('')}</div>` : empty('stethoscope', 'No physician referrals yet')}<p class="small muted">For relationship management only. Physicians are never paid or ranked for referrals.</p></section>
  </div>
  <section class="card"><div class="section-head" style="padding:16px 16px 8px"><h2 class="h3">From request to care</h2></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Source</th><th>Requests</th><th>Verified</th><th>Treatment started</th><th>Completed</th></tr></thead><tbody>${by.map(x => `<tr class="static"><td><b style="font-weight:500">${esc(x.c)}</b></td><td class="num">${x.n}</td><td class="num">${x.v} <span class="muted small">${pct(x.v, x.n)}</span></td><td class="num">${x.s} <span class="muted small">${pct(x.s, x.n)}</span></td><td class="num">${x.d} <span class="muted small">${pct(x.d, x.n)}</span></td></tr>`).join('')}</tbody></table></div></section>
  <div class="callout blue">${ic('info')}<span class="txt">Campaign links can carry a source code (for example a Facebook post) so new sign-ups are counted automatically. Not connected in this prototype.</span></div>`;
} };
