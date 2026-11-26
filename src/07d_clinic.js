/* ═══════════ CLINIC FRONT DESK ═══════════
   Schedules, confirmations, contact details and payments for the clinic's therapists.
   No clinical notes, measurements, documents or clinical messages. */
function myClinic() { return clinicOf(S.user); }
function clinicVisits() { const c = myClinic(), ids = clinicTherapists(c).map(u => u.id); return DB.appointments.filter(a => ids.includes(a.providerId)).sort((a, b) => a.start.localeCompare(b.start)); }
function frontDeskOK(pid) { const c = myClinic(); return !!c && clinicPatients(c).some(p => p.id === pid); }
function tripBadge(a) { const s = a.trip && a.trip.state; return s === 'en-route' ? badge('On the way', 'b-blue') : s === 'arrived' ? badge('Checked in', 'b-green') : badge(apptLabel(a.status), apptTone(a.status)); }
function deskRow(a) {
  const p = patient(a.patientId);
  return `<button class="li" data-a="modal" data-m="cAppt" data-id="${a.id}"><span class="date-tile grey"><span>${fmtDate(a.start, { month: 'short' })}</span><b>${new Date(a.start).getDate()}</b></span><span class="grow"><span class="t" style="display:block">${fmtTime(a.start)} · ${esc(p.name)}</span><span class="s" style="display:block">${esc(firstName(nameOf(a.providerId)))} · ${esc(p.address.brgy)} · ${esc(a.title)}</span></span>${tripBadge(a)}</button>`;
}
VIEWS.c_overview = { role: 'clinic', render() {
  const c = myClinic(), all = clinicVisits(), today = all.filter(a => sameDay(a.start, new Date().toISOString()));
  const unconf = all.filter(a => a.status === 'scheduled' && daysFromToday(a.start) >= 0 && daysFromToday(a.start) <= 2);
  const resq = all.filter(a => a.status === 'reschedule-requested');
  const owed = clinicPatients(c).map(p => ({ p, b: balanceOf(p.id) })).filter(x => x.b.total);
  return `<div class="page-head"><div><h1 class="h1">${esc(c.name)}</h1><p class="sub">${fmtDate(new Date().toISOString(), { weekday: 'long', month: 'long', day: 'numeric' })} · ${plural(clinicTherapists(c).length, 'therapist')}</p></div><button class="btn primary" data-a="modal" data-m="cNewAppt">${ic('plus')}Schedule visit</button></div>
  <div class="stats four">
    <button class="stat" data-a="go" data-v="c_schedule"><span class="k">${ic('calendar')}Visits today</span><div class="v">${today.length}</div></button>
    <button class="stat ${unconf.length ? 'accent' : ''}" data-a="go" data-v="c_schedule"><span class="k">${ic('phone')}To confirm by phone</span><div class="v">${unconf.length}</div></button>
    <button class="stat ${resq.length ? 'accent' : ''}" data-a="go" data-v="c_schedule"><span class="k">${ic('calendar-clock')}New time requested</span><div class="v">${resq.length}</div></button>
    <button class="stat" data-a="go" data-v="c_payments"><span class="k">${ic('wallet')}Unpaid balances</span><div class="v">${peso(owed.reduce((s, x) => s + x.b.total, 0))}</div></button>
  </div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <section class="section"><h2 class="h3">Today across the clinic</h2><div class="card list">${today.length ? today.map(deskRow).join('') : empty('calendar', 'No visits today')}</div></section>
    <section class="section"><h2 class="h3">Calls to make</h2><div class="card list">${unconf.concat(resq).length ? unconf.concat(resq).map(deskRow).join('') : empty('phone', 'No calls needed', 'Unconfirmed visits in the next two days appear here.')}</div></section>
  </div>
  <div class="callout blue">${ic('lock')}<span class="txt">Front desk access covers schedules, contact details and payments. Clinical notes, measurements and documents stay with the treating therapist.</span></div>`;
} };
VIEWS.c_schedule = { role: 'clinic', render(p) {
  const c = myClinic(), th = clinicTherapists(c), sel = p.f ? Number(p.f) : 0, base = new Date(); base.setHours(0, 0, 0, 0);
  const days = [...Array(7)].map((_, i) => { const d = new Date(base); d.setDate(d.getDate() + i); return d; }), day = days[sel] || days[0];
  const list = clinicVisits().filter(a => sameDay(a.start, day.toISOString()));
  return `<div class="page-head"><div><h1 class="h1">Clinic schedule</h1><p class="sub">${fmtDate(day.toISOString(), { weekday: 'long', month: 'long', day: 'numeric' })}</p></div><button class="btn primary" data-a="modal" data-m="cNewAppt" data-date="${day.toISOString().slice(0, 10)}">${ic('plus')}Schedule visit</button></div>
  <div class="week-strip" role="group" aria-label="Choose a day">${days.map((d, i) => `<button data-a="go" data-v="c_schedule" data-f="${i}" aria-pressed="${i === sel}">${d.toLocaleDateString('en-PH', { weekday: 'short' })}<b>${d.getDate()}</b>${clinicVisits().some(a => sameDay(a.start, d.toISOString())) ? '<span class="has"></span>' : '<span style="height:5px"></span>'}</button>`).join('')}</div>
  <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));align-items:start">${th.map(u => { const mine = list.filter(a => a.providerId === u.id); return `<section class="section"><div class="row" style="gap:10px">${avatar(u.name, 'sm')}<h2 class="h3">${esc(u.name)}</h2><span class="small muted">${plural(mine.length, 'visit')}</span></div><div class="card list">${mine.length ? mine.map(deskRow).join('') : empty('calendar', 'Free all day')}</div></section>`; }).join('')}</div>`;
} };
MODALS.cAppt = m => {
  const a = DB.appointments.find(x => x.id === m.id); if (!a || !frontDeskOK(a.patientId)) return { title: 'Visit', body: unauthorized() };
  const p = patient(a.patientId), future = new Date(a.start) > new Date(Date.now() - 3600e3);
  audit('Front desk viewed visit', p.id);
  return { title: p.name, sub: tripBadge(a),
    body: `<dl class="kv"><dt>When</dt><dd>${fmtDate(a.start, { weekday: 'long', month: 'long', day: 'numeric' })}, ${fmtTime(a.start)}</dd><dt>Therapist</dt><dd>${esc(nameOf(a.providerId))}</dd><dt>Visit</dt><dd>${esc(a.title)}</dd><dt>Address</dt><dd>${esc([p.address.line, p.address.brgy, p.address.city].filter(Boolean).join(', '))}</dd><dt>Mobile</dt><dd class="num">${esc(p.phone)}</dd>${p.emergency ? `<dt>Emergency contact</dt><dd>${esc(p.emergency.name)} · <span class="num">${esc(p.emergency.phone)}</span></dd>` : ''}${a.request ? `<dt>Patient asked for</dt><dd>${esc(a.request)}</dd>` : ''}${a.status === 'completed' ? `<dt>Payment</dt><dd>${a.packageId ? 'Covered by package' : apptPaid(a) ? 'Paid' : peso(feeOf(a.providerId)) + ' · not paid yet'}</dd>` : ''}</dl>`,
    foot: future && a.status === 'scheduled' ? `<button class="btn" data-a="copyText" data-t="${esc(p.phone)}">${ic('copy')}Copy number</button><button class="btn primary" data-a="cConfirm" data-id="${a.id}">${ic('phone')}Confirmed by phone</button>`
      : future && a.status === 'reschedule-requested' ? `<button class="btn primary" data-a="modal" data-m="moveAppt" data-id="${a.id}">Set new time</button>`
      : a.status === 'completed' && !a.packageId && !apptPaid(a) ? `<button class="btn primary" data-a="modal" data-m="cCash" data-id="${a.id}">${ic('banknote')}Record cash payment</button>` : `<button class="btn primary" data-a="close">Done</button>` };
};
A.cConfirm = d => {
  const a = DB.appointments.find(x => x.id === d.id); if (!a || !frontDeskOK(a.patientId)) return;
  a.status = 'confirmed'; a.note = 'Confirmed by phone by ' + S.user.name;
  notify(a.providerId, `Front desk confirmed ${patient(a.patientId).name} for ${fmtDay(a.start)}, ${fmtTime(a.start)}`, { v: 't_schedule' });
  logEvent(a.patientId, 'appt', `Visit on ${fmtDate(a.start, { month: 'short', day: 'numeric' })} confirmed by phone`, ['patient', 'provider'], 'phone', 'green'); audit('Confirmed visit by phone', a.patientId);
  saveDB(); S.modal = null; render(); toast('Visit confirmed');
};
{ const orig = F.moveAppt; F.moveAppt = f => { if (S.user.role !== 'clinic') return orig(f); const a = DB.appointments.find(x => x.id === f.dataset.id); if (!a || !frontDeskOK(a.patientId)) return; const fd = validate(f); if (!fd) return; const start = new Date(fd.get('date') + 'T' + fd.get('time')); if (start < new Date()) return toast('Choose a time in the future.', 'err'); a.start = start.toISOString(); a.status = 'confirmed'; delete a.request; const pu = patientUser(a.patientId); if (pu) notify(pu.id, `Your visit moved to ${fmtDay(a.start)}, ${fmtTime(a.start)}`, { v: 'p_appts' }); notify(a.providerId, `Front desk moved ${patient(a.patientId).name} to ${fmtDay(a.start)}, ${fmtTime(a.start)}`, { v: 't_schedule' }); audit('Moved visit', a.patientId); saveDB(); closeModal(); toast('Visit moved and patient notified'); }; }
MODALS.cCash = m => { const a = DB.appointments.find(x => x.id === m.id);
  return { title: 'Record cash payment', sub: esc(patient(a.patientId).name) + ' · ' + esc(a.title), body: `<form id="ccf" class="stack" data-submit="cCash" data-id="${a.id}" novalidate>${field({ name: 'amount', label: 'Amount received (₱)', type: 'number', value: feeOf(a.providerId), required: true, attrs: 'min="1"' })}<p class="small muted">A receipt is added to the patient’s records.</p></form>`, foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="ccf">Record payment</button>` }; };
F.cCash = f => {
  const a = DB.appointments.find(x => x.id === f.dataset.id); if (!a || !frontDeskOK(a.patientId)) return; const fd = validate(f); if (!fd) return;
  const amt = Number(fd.get('amount')), id = uid('pay');
  DB.payments.push({ id, patientId: a.patientId, payerId: null, providerId: a.providerId, items: [{ apptId: a.id, label: a.title + ', ' + fmtDate(a.start, { month: 'short', day: 'numeric' }), amount: amt }], total: amt, method: 'Cash at clinic', status: 'paid', receiptNo: 'AYO-DEMO-' + String(DB.payments.length + 106).padStart(5, '0'), at: new Date().toISOString(), recordedBy: S.user.id, demo: true });
  logEvent(a.patientId, 'payment', `Cash payment of ${peso(amt)} recorded at the clinic`, ['patient', 'provider'], 'receipt', 'green'); audit('Recorded cash payment ' + peso(amt), a.patientId);
  saveDB(); closeModal(); toast('Payment recorded');
};
MODALS.cNewAppt = m => { const c = myClinic(), pts = clinicPatients(c).filter(p => ['Assigned', 'In Progress'].includes(referralOf(p.id).status));
  return { title: 'Schedule a visit', body: `<form id="cnf" class="stack" data-submit="cNewAppt" novalidate>${field({ name: 'pid', label: 'Patient', options: pts.map(p => ({ v: p.id, l: p.name + ', ' + p.address.brgy })), required: true })}
    <div class="grid2">${field({ name: 'date', label: 'Date', type: 'date', value: m.date || new Date().toISOString().slice(0, 10), required: true, attrs: `min="${new Date().toISOString().slice(0, 10)}"` })}${field({ name: 'time', label: 'Time', type: 'time', value: '09:00', required: true })}</div>
    ${field({ name: 'title', label: 'Visit type', options: ['Treatment session', 'Reassessment', 'Discharge session'], value: 'Treatment session', required: true })}<p class="small muted">The visit is booked with the patient’s treating therapist.</p></form>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="cnf">Schedule visit</button>` }; };
F.cNewAppt = f => {
  const fd = validate(f); if (!fd) return; const pid = fd.get('pid'); if (!frontDeskOK(pid)) return; const r = referralOf(pid);
  const start = new Date(fd.get('date') + 'T' + fd.get('time')); if (start < new Date()) return toast('Choose a time in the future.', 'err');
  const clash = DB.appointments.find(a => a.providerId === r.providerId && a.status !== 'cancelled' && Math.abs(new Date(a.start) - start) < 60 * 60e3);
  if (clash) return toast(`${firstName(nameOf(r.providerId))} already has ${patient(clash.patientId).name} at ${fmtTime(clash.start)}.`, 'err');
  DB.appointments.push({ id: uid('a'), patientId: pid, providerId: r.providerId, start: start.toISOString(), duration: 60, status: 'scheduled', title: fd.get('title'), demo: true });
  const pu = patientUser(pid); if (pu) notify(pu.id, `New visit: ${fmtDay(start.toISOString())}, ${fmtTime(start.toISOString())}. Please confirm.`, { v: 'p_appts' });
  notify(r.providerId, `Front desk booked ${patient(pid).name} for ${fmtDay(start.toISOString())}, ${fmtTime(start.toISOString())}`, { v: 't_schedule' });
  audit('Front desk scheduled visit', pid); saveDB(); closeModal(); toast('Visit scheduled. The patient will be asked to confirm.');
};
VIEWS.c_payments = { role: 'clinic', render() {
  const c = myClinic(), ids = clinicTherapists(c).map(u => u.id), owed = clinicPatients(c).map(p => ({ p, b: balanceOf(p.id) })).filter(x => x.b.total);
  const pays = DB.payments.filter(x => ids.includes(x.providerId)).sort((a, b) => b.at.localeCompare(a.at));
  return `<div class="page-head"><div><h1 class="h1">Payments</h1><p class="sub">Balances and receipts for ${esc(c.name)}.</p></div></div>
  <section class="section"><h2 class="h3">Unpaid balances</h2><div class="card list">${owed.length ? owed.map(({ p, b }) => `<div class="li static" style="flex-wrap:wrap">${avatar(p.name, 'sm')}<span class="grow"><span class="t" style="display:block">${esc(p.name)}</span><span class="s" style="display:block">${plural(b.items.length, 'completed visit')} · ${esc(p.phone)}</span></span><b class="num">${peso(b.total)}</b>${b.items.map(a => `<button class="btn sm" data-a="modal" data-m="cCash" data-id="${a.id}">${ic('banknote')}${fmtDate(a.start, { month: 'short', day: 'numeric' })}</button>`).join('')}</div>`).join('') : empty('circle-check', 'No unpaid balances')}</div></section>
  <section class="section"><h2 class="h3">Recent receipts</h2><div class="card list">${pays.length ? pays.slice(0, 12).map(x => `<div class="li static"><span class="icon-tile green">${ic('receipt')}</span><span class="grow"><span class="t" style="display:block">${esc(patient(x.patientId).name)} · ${peso(x.total)}</span><span class="s" style="display:block">${fmtDate(x.at)} · ${esc(x.method)} · ${esc(nameOf(x.providerId))}</span></span><span class="small muted num">${esc(x.receiptNo)}</span></div>`).join('') : empty('receipt', 'No payments yet')}</div></section>`;
} };
VIEWS.c_team = { role: 'clinic', render() {
  const c = myClinic();
  return `<div class="page-head"><div><h1 class="h1">Team</h1><p class="sub">People who work through ${esc(c.name)} on AYO.</p></div><button class="btn primary" data-a="modal" data-m="cInvite">${ic('user-plus')}Invite</button></div>
  <section class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Name</th><th>Role</th><th>Access</th><th>Active patients</th></tr></thead><tbody>${c.members.map(m => { const u = user(m.userId); return `<tr class="static"><td><div class="who">${avatar(u.name, 'sm')}<div><div style="font-weight:500">${esc(u.name)}</div><div class="small muted">${esc(u.email)}</div></div></div></td><td>${badge(m.role, m.role === 'Therapist' ? 'b-blue' : 'b-grey')}</td><td class="small">${m.role === 'Therapist' ? 'Own patients, full clinical access' : 'Schedules, contacts and payments'}</td><td class="num">${m.role === 'Therapist' ? activeLoad(u.id) : ''}</td></tr>`; }).join('')}</tbody></table></div></section>
  ${c.invites.length ? `<section class="section"><h2 class="h3">Invitations sent</h2><div class="card list">${c.invites.map(i => `<div class="li static"><span class="icon-tile amber">${ic('mail')}</span><span class="grow"><span class="t" style="display:block">${esc(i.email)}</span><span class="s" style="display:block">${esc(i.role)} · sent ${ago(i.at).toLowerCase()}</span></span>${badge('Waiting', 'b-amber')}</div>`).join('')}</div></section>` : ''}
  <div class="callout amber">${ic('info')}<span class="txt">New therapists still go through AYO’s PRC license check before they can see patients.</span></div>`;
} };
MODALS.cInvite = () => ({ title: 'Invite to the clinic', body: `<form id="cif" class="stack" data-submit="cInvite" novalidate>${field({ name: 'email', label: 'Email', type: 'email', required: true })}${field({ name: 'role', label: 'Role', options: ['Therapist', 'Front desk'], value: 'Therapist', required: true })}</form>`, foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="cif">${ic('send')}Send invite</button>` });
F.cInvite = f => { const fd = validate(f, { email: isEmail }); if (!fd) return; myClinic().invites.push({ email: fd.get('email').trim(), role: fd.get('role'), at: new Date().toISOString() }); audit('Invited ' + fd.get('email').trim() + ' to the clinic as ' + fd.get('role')); saveDB(); closeModal(); toast('Invite sent'); };
