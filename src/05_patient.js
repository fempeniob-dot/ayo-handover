/* ═══════════ PATIENT AND FAMILY EXPERIENCE ═══════════
   Every patient-facing string goes through t() (02b_i18n.js). Family members use the same screens,
   limited by can(perm) from the patient's grant. */
function me() { return patient(S.user.patientId); }
function isFamily() { return !!(S.user && S.user.caregiver); }
function greet() { const h = new Date().getHours(); return t(h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'); }
/* Locked control: shown to family members without the needed permission */
function lockedNote(what) { return `<div class="lockline">${ic('lock')}${esc(t('{who} has not given you access to {what}.', { who: firstName(me().name), what: t(what) }))}</div>`; }
function journey(r) {
  const idx = r ? stageIndex(r) : -1;
  return `<div class="journey" aria-label="${esc(t('Care status'))}: ${esc(r ? t(STAGES[idx]) : t('No referral yet'))}">
    <div class="track">${STAGES.map((s, i) => `<span class="seg ${i < idx || (idx === 4) ? 'done' : i === idx ? 'now' : ''}"></span>`).join('')}</div>
    <div class="labels">${STAGES.map((s, i) => `<span class="${i === idx ? 'cur' : ''}">${esc(t(s))}</span>`).join('')}</div></div>`;
}
function nextAction(p, r) {
  const up = upcomingOf(p.id);
  const needsConfirm = up.find(a => a.status === 'scheduled');
  const hep = DB.hep.filter(h => h.patientId === p.id); const left = hep.filter(h => !doneToday(h.id)).length;
  if (!r) return isFamily() ? { icon: 'file-plus', title: t('No referral yet'), body: t('{name} can send the referral letter from their own account.', { name: firstName(p.name) }), btn: '' }
    : { icon: 'file-plus', title: t('Add your referral'), body: t('Send us the referral letter from your doctor. A physician checks it before a therapist is assigned.'), btn: `<button class="btn primary" data-a="modal" data-m="refRequest">${ic('upload')}${t('Send my referral letter')}</button>` };
  if (r.status === 'New' && !r.physicianId) return { icon: 'clock', title: t('We received your referral letter'), body: t('AYO is finding a physician to check it. We’ll notify you as soon as it is under review.'), btn: '' };
  if (r.status === 'Awaiting Information') return { icon: 'circle-alert', title: t('Your doctor needs more information'), body: t('Upload the requested documents so your referral can be verified.'), btn: isFamily() ? '' : `<button class="btn primary" data-a="modal" data-m="upload" data-pid="${p.id}">${ic('upload')}${t('Upload documents')}</button>` };
  if (['New', 'Under Review'].includes(r.status)) return { icon: 'clock', title: t('Your referral is being reviewed'), body: t('{doctor} is reviewing it. We’ll notify you when a therapist is assigned.', { doctor: nameOf(r.physicianId) }), btn: '' };
  if (r.status === 'Verified') return { icon: 'user-plus', title: t('Finding your therapist'), body: t('Your referral is verified. We’re matching you with an available therapist near you.'), btn: '' };
  if (needsConfirm && can('visits')) return { icon: 'calendar-clock', title: isFamily() ? t('Confirm {name}’s visit on {day}', { name: firstName(p.name), day: fmtDay(needsConfirm.start) }) : fmtDay(needsConfirm.start) === t('Today') ? t('Confirm your visit today') : t('Confirm your visit on {day}', { day: fmtDay(needsConfirm.start) }), body: isFamily() ? t('{time} with {name} at {patient}’s home.', { time: fmtTime(needsConfirm.start), name: firstName(nameOf(needsConfirm.providerId)), patient: firstName(p.name) }) : t('{time} with {name} at your home.', { time: fmtTime(needsConfirm.start), name: firstName(nameOf(needsConfirm.providerId)) }), btn: `<button class="btn primary" data-a="confirmAppt" data-id="${needsConfirm.id}">${ic('check')}${t('Confirm visit')}</button><button class="btn ghost" data-a="modal" data-m="resched" data-id="${needsConfirm.id}">${t('Request a new time')}</button>` };
  if (left && can('exercises')) return { icon: 'dumbbell', title: t('Do today’s exercises'), body: t('{left} of {total} left today. About 15 minutes.', { left, total: hep.length }), btn: `<button class="btn primary" data-a="go" data-v="p_care">${ic('dumbbell')}${t('Start exercises')}</button>` };
  if (r.status === 'Completed') return { icon: 'circle-check', title: t('You’ve completed your therapy'), body: t('Keep doing your maintenance exercises. Your discharge summary is in My Records.'), btn: `<button class="btn primary" data-a="go" data-v="p_records">${ic('file-text')}${t('View summary')}</button>` };
  if (up[0]) return { icon: 'calendar', title: t('You’re all set for today'), body: t('Next visit: {when}.', { when: fmtDay(up[0].start) + ', ' + fmtTime(up[0].start) }), btn: '' };
  return { icon: 'circle-check', title: t('You’re all set'), body: t('Nothing needs your attention right now.'), btn: '' };
}

/* ─── Live visit card: therapist on the way, arrived ─── */
function liveTrip(pid) { return apptsOf(pid).find(a => a.trip && ['en-route', 'arrived'].includes(a.trip.state) && sameDay(a.start, new Date().toISOString())); }
function etaText(a) {
  const left = Math.round((new Date(a.trip.etaAt) - Date.now()) / 60e3);
  return left > 1 ? t('About {n} minutes', { n: left }) : t('Arriving soon');
}
function liveTripCard(a) {
  const name = firstName(nameOf(a.providerId)), arrived = a.trip.state === 'arrived';
  const steps = [t('On the way'), t('Arrived'), t('Visit done')], cur = arrived ? 1 : 0;
  return `<section class="card-live" aria-live="polite">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px">
      <div class="stack" style="gap:4px"><span class="live-pill"><span class="pulse"></span>${t('Live')}</span>
        <h2 class="h2">${esc(arrived ? t('{name} has arrived', { name }) : t('{name} is on her way', { name }))}</h2>
        <p>${esc(arrived ? t('Checked in at {time}.', { time: fmtTime(a.trip.arrivedAt) }) : etaText(a) + ' · ' + t('Started {time}', { time: fmtTime(a.trip.startedAt) }))}</p></div>
      ${avatar(nameOf(a.providerId), 'lg on-brand')}</div>
    <ol class="live-steps">${steps.map((s, i) => `<li class="${i < cur ? 'done' : i === cur ? 'now' : ''}"><span></span>${esc(s)}</li>`).join('')}</ol>
    <div class="row wrap" style="gap:8px"><span class="small" style="opacity:.92">${ic('badge-check')}${t('PRC license verified')}</span>${can('message') ? `<button class="btn sm on-brand" data-a="go" data-v="p_messages">${ic('message-circle')}${t('Message')}</button>` : ''}</div>
  </section>`;
}

/* ─── Daily check-in ─── */
function checkinCard(p) {
  const c = checkinToday(p.id);
  if (c) return `<section class="card pad row" style="gap:14px"><span class="icon-tile green">${ic('circle-check')}</span><div style="flex:1;min-width:0"><b>${t('Checked in today')}</b><div class="small muted">${t('Pain {n} of 10', { n: c.pain })} · ${esc(t(c.trend === 'better' ? 'Better' : c.trend === 'worse' ? 'Worse' : 'Same'))}</div></div><button class="btn ghost sm" data-a="editCheckin">${t('Change')}</button></section>`;
  return checkinForm(p, null);
}
function checkinForm(p, c) {
  const v = c ? c.pain : 3;
  return `<section class="card pad stack checkin" aria-label="${esc(t('Daily check-in'))}">
    <h2 class="h3">${isFamily() ? esc(t('How is {name} feeling today?', { name: firstName(p.name) })) : t('How are you feeling today?')}</h2>
    <form class="stack" data-submit="checkin" novalidate>
      <div class="field"><label for="ck-pain">${t('Pain right now')}</label>
        <div class="slider"><input id="ck-pain" type="range" name="pain" min="0" max="10" step="1" value="${v}" data-input="ckPain" style="--v:${v * 10}%" aria-valuetext="${v} / 10"><output id="ck-out" class="num">${v}</output></div>
        <div class="slider-ticks" aria-hidden="true"><span>${t('No pain')}</span><span>${t('Worst pain')}</span></div></div>
      <div class="field"><span class="label" id="ck-tl">${t('Compared to yesterday')}</span>
        <div class="seg-ctl full" role="radiogroup" aria-labelledby="ck-tl">${[['better', 'Better'], ['same', 'Same'], ['worse', 'Worse']].map(([k, l]) => `<button type="button" role="radio" data-a="ckTrend" data-k="${k}" aria-pressed="${(c ? c.trend : 'same') === k}" aria-checked="${(c ? c.trend : 'same') === k}">${t(l)}</button>`).join('')}</div>
        <input type="hidden" name="trend" value="${c ? c.trend : 'same'}"></div>
      <div class="checkin-foot">
        <details class="disclose"><summary>${t('Add a note')}</summary>${field({ name: 'note', label: t('Note for your therapist'), type: 'textarea', rows: 2, value: c ? c.note : '' })}</details>
        <button class="btn sm">${ic('check')}${t('Save check-in')}</button>
      </div>
    </form></section>`;
}
I.ckPain = el => { el.style.setProperty('--v', el.value * 10 + '%'); el.setAttribute('aria-valuetext', el.value + ' / 10'); const o = $('#ck-out'); if (o) o.textContent = el.value; };
A.ckTrend = (d, el) => { const g = el.closest('.seg-ctl'); $$('button', g).forEach(b => { b.setAttribute('aria-pressed', b === el); b.setAttribute('aria-checked', b === el); }); el.closest('form').elements.trend.value = d.k; slideIndicator(g); };
A.editCheckin = () => { S.editCheckin = true; render(); };
F.checkin = f => {
  if (!can('exercises')) return; const p = me(), fd = new FormData(f), k = dayKey(new Date().toISOString());
  let c = checkinToday(p.id); const data = { pain: Number(fd.get('pain')), trend: fd.get('trend'), note: (fd.get('note') || '').trim(), by: S.user.id, at: new Date().toISOString() };
  if (c) Object.assign(c, data); else { c = Object.assign({ id: uid('ck'), patientId: p.id, day: k }, data); DB.checkins.push(c); }
  S.editCheckin = false; audit('Saved daily check-in', p.id);
  const flag = checkinFlag(p.id), r = referralOf(p.id);
  if (flag && r && r.providerId) notify(r.providerId, `Check-in flag for ${p.name}: ${flag.text}`, { v: 't_patient', id: p.id });
  saveDB(); render(); toast(t('Check-in saved'));
  if (c.pain >= 8) openModal('painHigh');
};
MODALS.painHigh = () => ({ title: t('We’ve told your therapist'), body: `<div class="stack"><p>${t('Your therapist will look at this and contact you.')}</p><div class="callout red">${ic('siren')}<span class="txt">${t('If the pain is sudden or severe, or you have chest pain, trouble breathing or new weakness, call 911.')}</span></div></div>`,
  foot: `<button class="btn" data-a="modal" data-m="emergency">${t('Emergency numbers')}</button><button class="btn primary" data-a="close">${t('OK')}</button>` });

/* ─── Visit rating (seen by the AYO network team only) ─── */
function pendingRating(pid) {
  if (isFamily()) return null;
  const dismissed = S.rateSkip || [];
  return apptsOf(pid).filter(a => a.status === 'completed' && daysFromToday(a.start) >= -7 && !ratingFor(a.id) && !dismissed.includes(a.id)).slice(-1)[0];
}
function ratingCard(a) {
  return `<section class="card pad stack rating-card"><div class="row" style="gap:12px;align-items:flex-start">${avatar(nameOf(a.providerId))}<div style="flex:1;min-width:0"><h2 class="h3">${esc(t('How was your visit with {name}?', { name: firstName(nameOf(a.providerId)) }))}</h2><p class="small muted">${esc(fmtDay(a.start))} · ${esc(apptTitle(a))}</p></div></div>
    <form class="stack" data-submit="rate" data-id="${a.id}" novalidate>
      <div class="stars" role="radiogroup" aria-label="${esc(t('Rating from 1 to 5'))}">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="false" aria-label="${n}" data-a="rateStar" data-n="${n}">${ic('star')}</button>`).join('')}</div><input type="hidden" name="score" value="">
      <div id="rate-more" hidden>${field({ name: 'comment', label: t('Anything to add?'), type: 'textarea', rows: 2 })}</div>
      <div class="row" style="justify-content:space-between"><button type="button" class="btn ghost sm" data-a="rateSkip" data-id="${a.id}">${t('Not now')}</button><button class="btn" id="rate-send" disabled>${t('Send')}</button></div>
      <p class="small muted">${t('Only the AYO team sees your rating. Your therapist does not.')}</p></form></section>`;
}
A.rateStar = (d, el) => { const f = el.closest('form'), n = Number(d.n); $$('.stars button', f).forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', i === n - 1); }); f.elements.score.value = n; $('#rate-more', f).hidden = false; $('#rate-send', f).disabled = false; };
A.rateSkip = d => { S.rateSkip = (S.rateSkip || []).concat(d.id); render(); };
F.rate = f => {
  const a = DB.appointments.find(x => x.id === f.dataset.id); const score = Number(f.elements.score.value); if (!a || !score || accessLevel(S.user, a.patientId) !== 'self') return;
  const r = { id: uid('rt'), apptId: a.id, patientId: a.patientId, providerId: a.providerId, by: S.user.id, score, comment: (f.elements.comment.value || '').trim(), at: new Date().toISOString() };
  if (score <= 2) { r.followUp = { status: 'open' }; DB.users.filter(u => u.role === 'admin').forEach(u => notify(u.id, `Low visit rating (${score}/5) for ${nameOf(a.providerId)}`, { v: 'a_quality' })); }
  DB.ratings.push(r); audit('Rated a visit', a.patientId); S.justRated = a.id; saveDB(); render();
};

/* ─── Balance due ─── */
function balanceCard(p) {
  const b = balanceOf(p.id); if (!b.total) return '';
  return `<section class="card pad balance-card"><div class="balance-row"><div class="row" style="gap:12px;min-width:0;flex:1"><span class="icon-tile amber">${ic('wallet')}</span><div style="min-width:0"><div class="h3 num">${peso(b.total)}</div><div class="small muted">${t('Balance due')} · ${esc(t(b.items.length === 1 ? '1 completed visit' : '{n} completed visits', { n: b.items.length }))}</div></div></div>
    ${can('pay') ? `<button class="btn sm" data-a="modal" data-m="pay">${ic('credit-card')}${t('Pay now')}</button>` : `<span class="small muted">${esc(t('{name} or a family member with payment access can pay.', { name: firstName(p.name) }))}</span>`}</div></section>`;
}

VIEWS.p_home = { role: 'patient', render() {
  const p = me(), r = referralOf(p.id), up = upcomingOf(p.id)[0], plan = DB.plans[p.id];
  const na = nextAction(p, r), trip = liveTrip(p.id), rate = pendingRating(p.id);
  const done = signedNotes(p.id).filter(n => n.type === 'session').length;
  const prov = r && r.providerId ? user(r.providerId) : null;
  const ev = visibleEvents(S.user, p.id).slice(0, DEVICE === 'mobile' ? 2 : 4);
  const firstM = plan ? plan.measures[0] : null;
  const ckOn = plan && r && r.status === 'In Progress' && can('exercises');
  const metN = plan ? plan.goals.filter(g => g.status === 'Met').length : 0;
  return `
  <div class="stack" style="gap:2px"><p class="small muted">${fmtDate(new Date().toISOString(), { weekday: 'long', month: 'long', day: 'numeric' })}</p><h1 class="h1">${greet()}, ${esc(firstName(S.user.name))}</h1>
    ${isFamily() ? `<p class="family-banner">${ic('users')}${esc(t('You’re helping with {name}’s care', { name: firstName(p.name) }))}</p>` : ''}</div>
  ${trip ? liveTripCard(trip) : ''}
  <section class="card glass hero-glow hero-card" aria-label="${esc(t('Care status'))}">
    <div class="stack">
      <div class="row" style="justify-content:space-between"><span class="small muted">${isFamily() ? esc(t('{name}’s care status', { name: firstName(p.name) })) : t('Your care status')}</span>${r ? badge(t(STAGES[stageIndex(r)]), 'b-red') : badge(t('No referral yet'), 'b-grey')}</div>
      ${journey(r)}
      <hr class="divider">
      <div class="row" style="align-items:flex-start;gap:12px"><span class="icon-tile red">${ic(na.icon)}</span><div class="stack" style="gap:3px;flex:1"><h2 class="h3">${esc(na.title)}</h2><p class="muted small">${esc(na.body)}</p></div></div>
      ${na.btn ? `<div class="hero-actions">${na.btn}</div>` : ''}
    </div>
  </section>
  ${ckOn ? (S.editCheckin ? checkinForm(p, checkinToday(p.id)) : checkinCard(p)) : ''}
  ${vitalsCard(p)}
  ${rate ? ratingCard(rate) : S.justRated ? `<section class="card pad thanks-card"><span class="icon-tile green">${ic('heart-handshake')}</span><div><b>${t('Thank you for your feedback')}</b><div class="small muted">${t('Only the AYO team sees your rating. Your therapist does not.')}</div></div></section>` : ''}
  ${can('progress') || can('pay') ? balanceCard(p) : ''}
  <div class="p-cols">
    <div class="stack">
      <section class="section"><div class="section-head"><h2 class="h3">${t('Next appointment')}</h2><button class="btn ghost sm" data-a="go" data-v="p_appts">${t('See all')}</button></div>
        ${up ? `<button class="card li appt-card" data-a="modal" data-m="appt" data-id="${up.id}">
          <span class="date-tile"><span>${fmtDate(up.start, { month: 'short' })}</span><b>${new Date(up.start).getDate()}</b></span>
          <span class="grow"><span class="t" style="display:block">${esc(fmtDay(up.start))}, ${fmtTime(up.start)}</span><span class="s" style="display:block">${esc(apptTitle(up))} · ${t('Home visit')}</span><span class="when-badge">${badge(apptLabel(up.status), apptTone(up.status))}</span></span>${ic('chevron-right')}</button>`
        : `<div class="card">${empty('calendar', t('No upcoming appointments'), r && r.providerId ? t('Your therapist will schedule your next visit.') : t('Appointments appear once a therapist is assigned.'))}</div>`}
      </section>
      ${plan && can('progress') ? `<section class="section"><div class="section-head"><h2 class="h3">${isFamily() ? esc(t('{name}’s progress', { name: firstName(p.name) })) : t('Your progress')}</h2><button class="btn ghost sm" data-a="go" data-v="p_care">${t('Details')}</button></div>
        <div class="card pad"><div class="home-prog-row">${ring(done / plan.total, 64, 6, t('{done} of {total} sessions', { done, total: plan.total }))}<div style="flex:1;min-width:0"><div class="h3 num">${done} <span class="muted" style="font-size:14px;font-weight:500">${esc(t('of {total} sessions', { total: plan.total }))}</span></div><p class="small muted">${esc(t(plan.frequency))}</p>${firstM ? `<div style="margin-top:4px">${trendText(p.id, firstM)}</div>` : ''}</div></div>
        ${firstM ? `<details class="disclose home-chart" ${DEVICE === 'mobile' ? '' : 'open'}><summary>${esc(t(MEASURE_DEFS[firstM].friendly))}</summary><div style="margin-top:8px">${progressChart(p.id, firstM, true)}</div></details>` : ''}</div></section>` : ''}
    </div>
    <div class="stack">
      ${prov ? `<section class="section"><h2 class="h3">${isFamily() ? t('Therapist') : t('Your therapist')}</h2><div class="card pad person-card"><div class="person-row">${avatar(prov.name)}<div style="flex:1;min-width:0"><div style="font-weight:600">${esc(prov.name)}</div><div class="small muted">${esc(t(prov.title))}</div><div class="verified">${ic('badge-check')}${t('PRC license verified')}</div></div>${can('message') ? `<button class="btn sm" data-a="go" data-v="p_messages">${ic('message-circle')}${t('Message')}</button>` : ''}</div>
        <div class="person-quiet"><span class="small muted">${t('AYO line')}</span><button class="btn ghost sm num" data-a="copyText" data-t="0949 166 8104" style="padding:0 6px">${ic('phone')}0949 166 8104</button></div></div></section>` : ''}
      ${plan && can('progress') ? `<details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">${isFamily() ? t('Goals') : t('Your goals')}</span><span class="fold-meta num">${esc(t('{done} of {total} met', { done: metN, total: plan.goals.length }))}</span></summary><div class="fold-body list">${plan.goals.map(g => `<div class="li static"><span class="avatar sm ${g.status === 'Met' ? '' : 'grey'}">${ic(g.status === 'Met' ? 'check' : 'target')}</span><span class="grow" style="white-space:normal">${esc(g.text)}</span>${badge(t(g.status), g.status === 'Met' ? 'b-green' : 'b-blue')}</div>`).join('')}</div></details>` : ''}
      <section class="section"><div class="section-head"><h2 class="h3">${t('Recent updates')}</h2><button class="btn ghost sm" data-a="go" data-v="p_records" data-tab="timeline">${t('History')}</button></div>
        <div class="card pad">${ev.length ? `<ol class="timeline">${ev.map(e => `<li><span class="ic ${e.tone || ''}">${ic(e.icon || 'circle-dot')}</span><div><div style="font-size:14px">${esc(eventT(e.text))}</div><div class="meta">${ago(e.at)}</div></div></li>`).join('')}</ol>` : empty('history', t('No updates yet'))}</div></section>
    </div>
  </div>`;
} };
/* System-made visit titles and exercise doses are translated; names of exercises stay in their clinical form. */
function apptTitle(a) { const m = String(a.title).match(/^(Treatment session|Initial assessment|Discharge session|Reassessment)(.*)$/); return m ? t(m[1]) + m[2] : a.title; }
function doseT(s) {
  if (LANG === 'en') return s;
  return String(s).replace(/(\d+) sets of (\d+)/g, (m, a, b) => t('{a} sets of {b}', { a, b })).replace(/(\d+) rounds of (\d+) seconds/g, (m, a, b) => t('{a} rounds of {b} seconds', { a, b })).replace(/(\d+) holds of (\d+) ?(s|seconds)\b/g, (m, a, b) => t('{a} holds of {b} seconds', { a, b }))
    .replace(/twice a day/g, t('twice a day')).replace(/(\d+)-second hold/g, (m, a) => t('{a}-second hold', { a })).replace(/1 minute each direction/g, t('1 minute each direction')).replace(/with supervision/g, t('with supervision')).replace(/at the counter/g, t('at the counter'));
}
function apptLabel(s) { return t({ scheduled: 'Needs confirmation', confirmed: 'Confirmed', completed: 'Completed', 'no-show': 'Missed', cancelled: 'Cancelled', 'reschedule-requested': 'New time requested' }[s] || s); }
function apptTone(s) { return { scheduled: 'b-amber', confirmed: 'b-green', completed: 'b-grey', 'no-show': 'b-red', cancelled: 'b-grey', 'reschedule-requested': 'b-blue' }[s]; }
A.copyText = d => { const done = () => toast(t('Copied {text}', { text: d.t })); try { navigator.clipboard.writeText(d.t).then(done, () => toast(d.t, 'info')); } catch (e) { toast(d.t, 'info'); } };

VIEWS.p_appts = { role: 'patient', render(p) {
  const pid = S.user.patientId, tab = p.tab || 'upcoming';
  const all = apptsOf(pid);
  const up = all.filter(a => new Date(a.start) > new Date(Date.now() - 3600e3) && !['completed', 'cancelled', 'no-show'].includes(a.status));
  const past = all.filter(a => !up.includes(a)).reverse();
  const list = tab === 'upcoming' ? up : past;
  return `<div class="page-head"><div><h1 class="h1">${t('Appointments')}</h1><p class="sub">${isFamily() ? esc(t('{name}’s home visits. Times are in Philippine time.', { name: firstName(me().name) })) : t('Home visits with your therapist.')}</p></div></div>
  <div class="seg-ctl full" role="group" aria-label="${esc(t('Show'))}"><button data-a="go" data-v="p_appts" data-tab="upcoming" aria-pressed="${tab === 'upcoming'}">${t('Upcoming')} <span class="muted">${up.length}</span></button><button data-a="go" data-v="p_appts" data-tab="past" aria-pressed="${tab === 'past'}">${t('Past')} <span class="muted">${past.length}</span></button></div>
  <div class="card list">${list.length ? list.map(a => `<button class="li appt-card" data-a="modal" data-m="appt" data-id="${a.id}">
    <span class="date-tile grey"><span>${fmtDate(a.start, { month: 'short' })}</span><b>${new Date(a.start).getDate()}</b></span>
    <span class="grow"><span class="t" style="display:block">${fmtDay(a.start)}, ${fmtTime(a.start)}</span><span class="s" style="display:block">${esc(apptTitle(a))} · ${esc(firstName(nameOf(a.providerId)))}${a.trip && a.trip.arrivedAt ? ' · ' + t('Checked in {time}', { time: fmtTime(a.trip.arrivedAt) }) : ''}</span><span class="when-badge">${badge(apptLabel(a.status), apptTone(a.status))}</span></span>${ic('chevron-right')}</button>`).join('')
    : empty('calendar', tab === 'upcoming' ? t('No upcoming appointments') : t('No past appointments'), tab === 'upcoming' ? t('Your therapist will schedule your next visit.') : '')}</div>`;
} };

/* Appointment details: shared by patients, family and therapists. Therapists get the trip and check-in controls. */
MODALS.appt = m => {
  const a = DB.appointments.find(x => x.id === m.id); const lvl = accessLevel(S.user, a.patientId);
  if (lvl === 'none' || lvl === 'preview') return { title: t('Appointment'), body: unauthorized() };
  const p = patient(a.patientId); const isPat = S.user.role === 'patient'; const future = new Date(a.start) > new Date(Date.now() - 3600e3);
  const addr = [p.address.line, p.address.brgy, p.address.city].filter(Boolean).join(', ');
  const today = sameDay(a.start, new Date().toISOString()), tr = a.trip || {};
  let foot = '';
  if (isPat && future && a.status === 'scheduled' && can('visits')) foot = `<button class="btn" data-a="modal" data-m="resched" data-id="${a.id}">${t('Request a new time')}</button><button class="btn primary" data-a="confirmAppt" data-id="${a.id}" autofocus>${ic('check')}${t('Confirm visit')}</button>`;
  else if (isPat && future && a.status === 'confirmed' && can('visits')) foot = `<button class="btn" data-a="modal" data-m="resched" data-id="${a.id}">${t('Request a new time')}</button><button class="btn primary" data-a="close">${t('Done')}</button>`;
  else if (S.user.role === 'provider' && a.providerId === S.user.id && !['completed', 'cancelled', 'no-show'].includes(a.status)) {
    if (today && !tr.state) foot = `<button class="btn danger" data-a="modal" data-m="confirm" data-ttl="Mark as missed?" data-msg="The visit is recorded as a no-show and added to the patient’s history." data-ok="Mark as missed" data-act="noShow" data-id="${a.id}">Mark as missed</button><button class="btn primary" data-a="modal" data-m="tripStart" data-id="${a.id}" autofocus>${ic('car')}Start trip</button>`;
    else if (tr.state === 'en-route') foot = `<button class="btn" data-a="modal" data-m="tripStart" data-id="${a.id}" data-late="1">${ic('clock')}Running late</button><button class="btn primary" data-a="tripArrive" data-id="${a.id}" autofocus>${ic('map-pin')}I’ve arrived</button>`;
    else if (tr.state === 'arrived') foot = `<button class="btn primary" data-a="tripCheckout" data-id="${a.id}" autofocus>${ic('log-out')}Check out and document</button>`;
    else foot = `<button class="btn danger" data-a="modal" data-m="confirm" data-ttl="Mark as missed?" data-msg="The visit is recorded as a no-show and added to the patient’s history." data-ok="Mark as missed" data-act="noShow" data-id="${a.id}">Mark as missed</button>${a.status === 'reschedule-requested' ? `<button class="btn" data-a="modal" data-m="moveAppt" data-id="${a.id}">Set new time</button>` : ''}<button class="btn primary" data-a="go" data-v="t_note" data-id="${a.patientId}" data-f="${a.id}" autofocus>${ic('notebook-pen')}Document this visit</button>`;
  }
  else foot = `<button class="btn primary" data-a="close">${t('Done')}</button>`;
  const paid = apptPaid(a), pk = a.packageId;
  const st = tr.state === 'en-route' ? badge(t('On the way'), 'b-blue') : tr.state === 'arrived' ? badge(t('Arrived'), 'b-green') : badge(apptLabel(a.status), apptTone(a.status));
  return { title: apptTitle(a), sub: st,
    body: `<dl class="kv"><dt>${t('When')}</dt><dd>${fmtDate(a.start, { weekday: 'long', month: 'long', day: 'numeric' })}, ${fmtTime(a.start)} (${a.duration} min)</dd>
      <dt>${isPat ? t('Therapist') : 'Patient'}</dt><dd>${esc(isPat ? nameOf(a.providerId) : p.name)}</dd><dt>${t('Where')}</dt><dd>${t('Home visit')} · ${esc(addr)}</dd>
      ${tr.startedAt ? `<dt>${t('Trip')}</dt><dd>${t('Started {time}', { time: fmtTime(tr.startedAt) })}${tr.state === 'en-route' ? ' · ' + esc(etaText(a)) : ''}</dd>` : ''}
      ${tr.arrivedAt ? `<dt>${t('Check-in')}</dt><dd class="num">${fmtTime(tr.arrivedAt)}${tr.checkOutAt ? ' – ' + fmtTime(tr.checkOutAt) : ''}</dd>` : ''}
      ${a.status === 'completed' && feeOf(a.providerId) ? `<dt>${t('Payment')}</dt><dd>${pk ? t('Covered by package') : paid ? t('Paid') : peso(feeOf(a.providerId)) + ' · ' + t('Not paid yet')}</dd>` : ''}
      ${a.request ? `<dt>${t('Requested change')}</dt><dd>${esc(a.request)}</dd>` : ''}${a.note ? `<dt>${t('Note')}</dt><dd>${esc(a.note)}</dd>` : ''}</dl>
      ${isPat && future ? `<div class="callout blue" style="margin-top:16px">${ic('info')}<span class="txt">${t('Please have a chair, some space to walk, and your current medicines ready. You’ll get a reminder the day before.')}</span></div>` : ''}
      ${isPat && future && !can('visits') ? lockedNote('confirm or change visits') : ''}`, foot };
};
A.confirmAppt = d => {
  const a = DB.appointments.find(x => x.id === d.id); if (!a || accessLevel(S.user, a.patientId) !== 'self' || !can('visits')) return;
  a.status = 'confirmed'; notify(a.providerId, `${S.user.name}${isFamily() ? ' (family)' : ''} confirmed ${fmtDate(a.start, { weekday: 'short', month: 'short', day: 'numeric' })}, ${fmtTime(a.start)}`, { v: 't_schedule' });
  logEvent(a.patientId, 'appt', `Visit on ${fmtDate(a.start, { month: 'short', day: 'numeric' })} confirmed${isFamily() ? ' by ' + S.user.name : ''}`, ['patient', 'provider'], 'calendar', 'green');
  saveDB(); S.modal = null; render(); toast(t('Visit confirmed'));
};
MODALS.resched = m => {
  const a = DB.appointments.find(x => x.id === m.id);
  return { title: t('Request a new time'), sub: esc(t('Currently {when}. Your therapist will confirm the change.', { when: fmtDay(a.start) + ', ' + fmtTime(a.start) })),
    body: `<form id="rsf" class="stack" data-submit="resched" data-id="${a.id}" novalidate>
      <div class="grid2">${field({ name: 'date', label: t('Preferred date'), type: 'date', required: true, err: t('This field is required.'), attrs: `min="${new Date().toISOString().slice(0, 10)}"` })}
      ${field({ name: 'window', label: t('Time of day'), options: [{ v: 'Morning (8 AM to 12 PM)', l: t('Morning (8 AM to 12 PM)') }, { v: 'Afternoon (12 to 5 PM)', l: t('Afternoon (12 to 5 PM)') }, { v: 'Evening (5 to 7 PM)', l: t('Evening (5 to 7 PM)') }], required: true, err: t('This field is required.') })}</div>
      ${field({ name: 'reason', label: t('Reason'), type: 'textarea', rows: 2, placeholder: t('For example: family event, not feeling well') })}</form>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="rsf">${t('Send request')}</button>` };
};
F.resched = f => {
  if (!can('visits')) return; const fd = validate(f); if (!fd) return; const a = DB.appointments.find(x => x.id === f.dataset.id);
  a.status = 'reschedule-requested'; a.request = `${fmtDate(fd.get('date'), { weekday: 'short', month: 'short', day: 'numeric' })}, ${fd.get('window')}${fd.get('reason') ? '. Reason: ' + fd.get('reason') : ''}`;
  notify(a.providerId, `${S.user.name} asked to move the visit on ${fmtDate(a.start, { month: 'short', day: 'numeric' })}`, { v: 't_schedule' });
  logEvent(a.patientId, 'appt', 'New visit time requested', ['patient', 'provider'], 'calendar-clock', 'blue');
  saveDB(); closeModal(); toast(t('Request sent to your therapist'));
};

/* ─── My Care: exercises, weekly summary, plan, progress ─── */
const DEMO_POSE = { sts: 'MID', squat: 'SQUAT', march: 'MARCH', reach: 'REACH', heel: 'LIE_HEEL', slr: 'LIE_SLR1', bridge: 'LIE_BR1', quad: 'LIE_QUAD', ptilt: 'LIE_PT1', ankle: 'LIE_ANK1', tandem: 'TANDEM', pend: 'PEND_B', kext: 'KEXT', heelr: 'RISE', smarch: 'SMARCH', wpu: 'WPU1' };
/* Small still of the AYO figure in the exercise's key pose */
function exThumb(ex) {
  if (!ex.demo) return ic('dumbbell');
  const id = 'th-' + ex.id + '-' + Math.random().toString(36).slice(2, 6), lying = ['heel', 'slr', 'bridge', 'quad', 'ptilt', 'ankle'].includes(ex.demo);
  onNext(() => setPose(document.getElementById(id), POSE[DEMO_POSE[ex.demo]]));
  return figureMarkup(id, { chair: CHAIR_DEMOS.includes(ex.demo), wall: ex.demo === 'wpu', table: ex.demo === 'pend', shadow: false, label: ex.name, vb: lying ? '84 112 172 72' : ['pend', 'wpu'].includes(ex.demo) ? '130 14 150 186' : '96 14 128 186' });
}
function weekSummary(pid) {
  const adh = adherence(pid), full = adh.days.filter(d => d.c >= d.n).length;
  const msg = full >= 6 ? 'Great consistency. Keep it up.' : full >= 3 ? 'Good effort. Try to fit in one more day.' : full >= 1 ? 'Every session helps. Try a short set today.' : 'Let’s start again today. Even one exercise counts.';
  return `<section class="card pad stack week-card"><div class="row" style="justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><div><div class="small muted">${t('This week')}</div><div class="h3">${esc(isFamily() ? t('{name} did {n} of 7 days', { name: firstName(me().name), n: full }) : t('You did {n} of 7 days', { n: full }))}</div></div><p class="small muted">${esc(t(msg))}</p></div>
    <div class="week">${adh.days.map((d, i) => `<div><div style="margin-bottom:4px">${d.d.toLocaleDateString(LOCALE(), { weekday: 'narrow' })}</div><div class="d ${d.c >= d.n ? 'full' : d.c ? 'part' : ''} ${i === adh.days.length - 1 ? 'today' : ''}" title="${d.c} / ${d.n}">${d.c >= d.n ? ic('check') : d.c || ''}</div></div>`).join('')}</div>
    <div class="row small muted week-legend" style="gap:16px;flex-wrap:wrap"><span class="legend full"></span>${t('All done')}<span class="legend part"></span>${t('Some done')}<span class="legend"></span>${t('Not done')}</div></section>`;
}
A.toggleAllEx = () => { S.allEx = !S.allEx; render(); };
VIEWS.p_care = { role: 'patient', render() {
  const p = me(), plan = DB.plans[p.id], r = referralOf(p.id);
  if (!plan) return `<div class="page-head"><div><h1 class="h1">${t('My Care')}</h1></div></div><div class="card">${empty('heart-pulse', t('Your care plan will appear here'), t('After your first visit, your therapist will add your treatment plan, goals and home exercises.'))}</div>`;
  const hep = DB.hep.filter(h => h.patientId === p.id);
  const doneN = hep.filter(h => doneToday(h.id)).length;
  const limit = DEVICE === 'mobile' && !S.allEx && hep.length > 4 ? 4 : hep.length;
  const shown = hep.slice(0, limit), more = hep.length - shown.length;
  return `<div class="page-head"><div><h1 class="h1">${isFamily() ? esc(t('{name}’s care', { name: firstName(p.name) })) : t('My Care')}</h1><p class="sub">${esc(t('From {name}:', { name: firstName(nameOf(r.providerId)) }))} ${esc(plan.patientSummary)}</p></div></div>
  <div class="p-cols"><div class="stack">
    <section class="section"><div class="section-head"><h2 class="h3">${t('Today’s exercises')}</h2><span class="small muted num">${esc(t('{done} of {total} done', { done: doneN, total: hep.length }))}</span></div>
      <div class="card">${shown.map(h => { const ex = exercise(h.exId), d = doneToday(h.id); return `<div class="ex"><button class="thumb" data-a="modal" data-m="exercise" data-ex="${ex.id}" data-hid="${h.id}" aria-label="${esc(t('How to do {name}', { name: ex.name }))}">${exThumb(ex)}${ex.demo ? `<span class="play">${ic('play')}</span>` : ''}</button>
        <button class="ex-text" data-a="modal" data-m="exercise" data-ex="${ex.id}" data-hid="${h.id}"><div style="font-weight:500">${esc(ex.name)}</div><div class="small muted">${esc(doseT(h.dose))}</div></button>
        ${can('exercises') ? `<button class="donebtn" data-a="toggleEx" data-id="${h.id}" aria-pressed="${d}" aria-label="${esc((d ? t('Done') : isFamily() ? t('Mark done for {name}', { name: firstName(p.name) }) : t('Mark done')) + ': ' + ex.name)}">${ic('check')}</button>` : `<span class="small muted">${d ? t('Done') : ''}</span>`}</div>`; }).join('')}${hep.length > 4 && DEVICE === 'mobile' ? `<button class="ex-more" data-a="toggleAllEx">${ic(more ? 'chevron-down' : 'chevron-up')}${more ? esc(t('Show {n} more', { n: more })) : t('Show fewer')}</button>` : ''}</div></section>
    ${weekSummary(p.id)}
    ${can('exercises') ? '' : `<div class="card pad">${lockedNote('mark exercises and daily check-ins')}</div>`}
  </div><div class="stack">
    <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">${isFamily() ? esc(t('{name}’s plan', { name: firstName(p.name) })) : t('Your plan')}</span><span class="fold-meta">${esc(t(plan.frequency))}</span></summary><div class="fold-body pad"><dl class="kv kv-compact"><dt>${t('Therapist')}</dt><dd>${esc(nameOf(r.providerId))}</dd><dt>${t('Visits')}</dt><dd>${esc(t('{freq}, {total} in total', { freq: t(plan.frequency), total: plan.total }))}</dd><dt>${t('Started')}</dt><dd>${fmtDate(plan.start)}</dd><dt>${t('Referred by')}</dt><dd>${esc(nameOf(r.physicianId))}</dd></dl></div></details>
    ${can('progress') ? `<section class="section"><h2 class="h3">${t('How you’re doing')}</h2><div class="card pad stack">${plan.measures.slice(0, 2).map(k => `<div><div class="row" style="justify-content:space-between;margin-bottom:4px"><b class="small">${esc(t(MEASURE_DEFS[k].friendly))}</b>${trendText(p.id, k)}</div>${progressChart(p.id, k, true)}</div>`).join('<hr class="divider">')}
      <p class="small muted">${t('Recorded by your therapist at each visit.')}</p></div></section>` : `<div class="card pad">${lockedNote('progress and reports')}</div>`}
  </div></div>`;
} };

/* ─── My Records: reports, documents, payments, history ─── */
VIEWS.p_records = { role: 'patient', render(p) {
  const pid = S.user.patientId, tab = p.tab || (can('progress') ? 'reports' : can('pay') ? 'payments' : 'timeline');
  audit('Viewed own records', pid);
  const reps = DB.reports.filter(r => r.patientId === pid && r.released).sort((a, b) => b.at.localeCompare(a.at));
  const pays = DB.payments.filter(x => x.patientId === pid).sort((a, b) => b.at.localeCompare(a.at));
  const tabs = [['reports', t('Reports'), reps.length], ['documents', t('Documents'), DB.documents.filter(d => d.patientId === pid && d.vis === 'shared').length], ['payments', t('Payments'), pays.length], ['timeline', t('History'), '']];
  let body = '';
  if (tab === 'reports') body = !can('progress') ? `<div class="card pad">${lockedNote('progress and reports')}</div>` : `<div class="card list">${reps.length ? reps.map(r => `<button class="li" data-a="modal" data-m="report" data-id="${r.id}"><span class="icon-tile red">${ic('file-text')}</span><span class="grow"><span class="t" style="display:block">${esc(r.title)}</span><span class="s" style="display:block">${esc(nameOf(r.by))} · ${fmtDate(r.at)}</span></span>${ic('chevron-right')}</button>`).join('') : empty('file-text', t('No reports yet'), t('Your therapist shares progress reports here.'))}</div>`;
  if (tab === 'documents') body = !can('progress') ? `<div class="card pad">${lockedNote('progress and reports')}</div>` : `${isFamily() ? '' : `<div class="row" style="justify-content:flex-end"><button class="btn primary" data-a="modal" data-m="upload" data-pid="${pid}">${ic('upload')}${t('Upload')}</button></div>`}<div class="card">${docList(pid)}</div>`;
  if (tab === 'payments') body = `${balanceCard(me())}<section class="card">${pays.length ? `<div class="list">${pays.map(x => `<button class="li" data-a="modal" data-m="receipt" data-id="${x.id}"><span class="icon-tile green">${ic('receipt')}</span><span class="grow"><span class="t" style="display:block">${peso(x.total)} · ${esc(x.items.map(i => i.label).join(', '))}</span><span class="s" style="display:block">${fmtDate(x.at)} · ${esc(x.method)} · ${esc(x.payerId ? nameOf(x.payerId) : t('Paid at the clinic'))}</span></span>${ic('chevron-right')}</button>`).join('')}</div>` : empty('receipt', t('No payments yet'), t('Receipts appear here after you pay.'))}</section>`;
  if (tab === 'timeline') body = `<div class="card pad">${timelineHTML(pid)}</div>`;
  return `<div class="page-head"><div><h1 class="h1">${isFamily() ? esc(t('{name}’s records', { name: firstName(me().name) })) : t('My Records')}</h1><p class="sub">${t('Reports, documents and payments shared with you.')}</p></div>${isFamily() ? '' : `<button class="btn ghost sm" data-a="modal" data-m="access" data-id="${pid}">${ic('eye')}${t('Who viewed my record')}</button>`}</div>
  <div class="tabs" role="tablist">${tabs.map(([k, l, n]) => `<button role="tab" aria-selected="${tab === k}" data-a="go" data-v="p_records" data-tab="${k}">${l}${n !== '' ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>${body}`;
} };

/* ─── Payments (simulated gateway: no money moves, no card details are collected) ─── */
const PAY_METHODS = [['GCash', 'wallet', 'Approve in the GCash app'], ['Maya', 'smartphone', 'Approve in the Maya app'], ['Card', 'credit-card', 'Enter card details on the payment provider’s secure page']];
MODALS.pay = () => {
  const p = me(), b = balanceOf(p.id), r = referralOf(p.id), prov = r && r.providerId ? user(r.providerId) : null, pkg = prov && (prov.packages || [])[0];
  if (!can('pay')) return { title: t('Pay now'), body: lockedNote('pay for sessions') };
  const opts = [];
  if (b.total) opts.push({ k: 'balance', title: t('Pay balance'), sub: t(b.items.length === 1 ? '1 completed visit' : '{n} completed visits', { n: b.items.length }), amt: b.total });
  if (pkg && !activePackage(p.id, prov.id)) opts.push({ k: 'package', title: t('Buy a {n}-visit package', { n: pkg.visits }), sub: t('Covers your next {n} visits. You save {save}.', { n: pkg.visits, save: peso(pkg.visits * prov.fee - pkg.price) }), amt: pkg.price });
  if (!opts.length) return { title: t('Pay now'), body: empty('circle-check', t('Nothing to pay'), t('You have no balance due.')) };
  return { title: t('Pay now'), sub: esc(t('To {name}', { name: prov ? prov.name : '' })),
    body: `<form id="payf" class="stack" data-submit="pay" novalidate>
      <fieldset class="choice-group"><legend class="label">${t('What to pay')}</legend>${opts.map((o, i) => `<label class="choice"><input type="radio" name="what" value="${o.k}" ${i === 0 ? 'checked' : ''}><span class="choice-body"><span class="choice-title">${esc(o.title)}</span><span class="small muted">${esc(o.sub)}</span></span><b class="num">${peso(o.amt)}</b></label>`).join('')}</fieldset>
      <fieldset class="choice-group methods"><legend class="label">${t('Pay with')}</legend>${PAY_METHODS.map(([m, icon, hint], i) => `<label class="choice"><input type="radio" name="method" value="${m}" ${i === 0 ? 'checked' : ''}><span class="icon-tile ${i === 0 ? 'blue' : i === 1 ? 'green' : 'grey'}">${ic(icon)}</span><span class="choice-body"><span class="choice-title">${m}</span><span class="small muted">${esc(t(hint))}</span></span></label>`).join('')}</fieldset>
      <div class="callout blue small">${ic('shield-check')}<span class="txt">${t('AYO never sees your card number or wallet PIN. Demo: no money moves in this prototype.')}</span></div></form>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="payf">${ic('lock')}${t('Continue to pay')}</button>` };
};
F.pay = f => {
  if (!can('pay')) return; const fd = new FormData(f), what = fd.get('what'), method = fd.get('method');
  S.payPending = { what, method }; openModal('paying');
  setTimeout(() => { if (S.modal && S.modal.type === 'paying') finishPay(); }, REDUCED ? 300 : 1500);
};
MODALS.paying = () => !S.payPending ? { title: t('Pay now'), body: '' } : ({ title: t('Waiting for {method}', { method: S.payPending.method }), body: `<div class="empty"><div class="spinner" aria-hidden="true"></div><b>${esc(t(PAY_METHODS.find(m => m[0] === S.payPending.method)[2]))}</b><p class="small">${t('Demo: approving automatically.')}</p></div>`, foot: `<button class="btn" data-a="close">${t('Cancel')}</button>` });
function finishPay() {
  const p = me(), { what, method } = S.payPending, r = referralOf(p.id), prov = user(r.providerId), now = new Date().toISOString(), id = uid('pay');
  let items;
  if (what === 'package') { const pkg = prov.packages[0], kid = uid('pk'); DB.packages.push({ id: kid, patientId: p.id, providerId: prov.id, visits: pkg.visits, used: 0, price: pkg.price, at: now, paymentId: id }); items = [{ packageId: kid, label: t('{n}-visit package', { n: pkg.visits }), amount: pkg.price }]; }
  else items = balanceOf(p.id).items.map(a => ({ apptId: a.id, label: a.title + ', ' + fmtDate(a.start, { month: 'short', day: 'numeric' }), amount: feeOf(a.providerId) }));
  const pay = { id, patientId: p.id, payerId: S.user.id, providerId: prov.id, items, total: items.reduce((s, i) => s + i.amount, 0), method, status: 'paid', receiptNo: 'AYO-DEMO-' + String(DB.payments.length + 106).padStart(5, '0'), at: now, demo: true };
  DB.payments.push(pay); S.payPending = null; S.modal = null;
  notify(prov.id, `Payment received: ${peso(pay.total)} from ${S.user.name} for ${p.name}`, { v: 't_earnings' });
  logEvent(p.id, 'payment', `Payment of ${peso(pay.total)} received (${method})`, ['patient', 'provider'], 'receipt', 'green'); audit('Paid ' + peso(pay.total), p.id);
  saveDB(); render(); openModal('receipt', { id }); toast(t('Payment successful'));
}
MODALS.receipt = m => {
  const x = DB.payments.find(y => y.id === m.id); if (!x || !['self', 'full'].includes(accessLevel(S.user, x.patientId)) && !(S.user.role === 'provider' && x.providerId === S.user.id)) return { title: t('Receipt'), body: unauthorized() };
  return { title: t('Receipt'), sub: esc(x.receiptNo),
    body: `<div class="receipt"><div class="row" style="justify-content:space-between;align-items:center">${wordmark(20)}<span class="badge b-green">${t('Paid')}</span></div>
      <div class="receipt-amt num">${peso(x.total)}</div>
      <dl class="kv"><dt>${t('Date')}</dt><dd>${fmtStamp(x.at)}</dd><dt>${t('Patient')}</dt><dd>${esc(patient(x.patientId).name)}</dd><dt>${t('Paid by')}</dt><dd>${esc(x.payerId ? nameOf(x.payerId) : t('Paid at the clinic'))}</dd><dt>${t('Therapist')}</dt><dd>${esc(nameOf(x.providerId))}</dd><dt>${t('Method')}</dt><dd>${esc(x.method)}</dd></dl>
      <div class="receipt-items">${x.items.map(i => `<div class="row" style="justify-content:space-between"><span>${esc(i.label)}</span><span class="num">${peso(i.amount)}</span></div>`).join('')}</div>
      <p class="small muted">${t('Demo receipt. Not a tax invoice. The therapist or clinic issues the official invoice for the service.')}</p></div>`,
    foot: `<button class="btn" data-a="copyText" data-t="${esc(x.receiptNo + ' · ' + peso(x.total) + ' · ' + fmtDate(x.at))}">${ic('copy')}${t('Copy details')}</button><button class="btn primary" data-a="close">${t('Done')}</button>` };
};

VIEWS.p_messages = { role: 'patient', render() {
  const pid = S.user.patientId, r = referralOf(pid);
  if (!can('message')) return `<h1 class="h1">${t('Care team')}</h1><div class="card pad">${lockedNote('message the care team')}</div>`;
  if (!r || !r.providerId) return `<h1 class="h1">${t('Messages')}</h1><div class="card">${empty('message-circle', t('Messaging opens once a therapist is assigned'), t('For urgent concerns, call AYO at 0949 166 8104. In an emergency, call 911.'))}</div>`;
  onNext(() => { const b = $('#msgs'); if (b) b.scrollTop = b.scrollHeight; });
  return `<div class="page-head"><div><h1 class="h1">${t('Care team')}</h1><p class="sub">${esc(t('{name} and AYO coordinators. Replies usually within the day.', { name: nameOf(r.providerId) }))}</p></div></div>
  <div class="card" style="overflow:hidden">${threadHTML(pid, 'care')}</div>
  <div class="callout amber">${ic('triangle-alert')}<span class="txt">${t('Messages aren’t monitored around the clock. For emergencies, call 911.')}</span></div>`;
} };

/* ─── Emergency sheet ─── */
MODALS.emergency = () => {
  const p = me(), e = p.emergency, addr = [p.address.line, p.address.brgy, p.address.city].filter(Boolean).join(', ');
  const num = (n, label) => `<div class="row" style="gap:8px"><a class="btn primary" href="tel:${n.replace(/\s/g, '')}">${ic('phone')}${t('Call')}</a><button class="btn" data-a="copyText" data-t="${esc(n)}" aria-label="${esc(t('Copy') + ' ' + label)}">${ic('copy')}${t('Copy')}</button></div>`;
  return { title: t('Emergency'), sub: esc(t('AYO is not an emergency service.')),
    body: `<div class="stack">
      <section class="sos-card"><div><div class="small">${t('Philippine emergency hotline')}</div><div class="sos-num num">911</div><div class="small">${t('Police, fire and ambulance')}</div></div>${num('911', '911')}</section>
      ${e && e.phone ? `<section class="card pad row" style="justify-content:space-between;gap:12px;flex-wrap:wrap"><div><div class="small muted">${t('Emergency contact')}</div><b>${esc(e.name)}</b> <span class="small muted">${esc(t(e.relation))}</span><div class="num">${esc(e.phone)}</div></div>${num(e.phone, e.name)}</section>` : ''}
      <section class="card pad"><div class="small muted">${t('Home address to read out')}</div><b>${esc(addr)}</b></section>
      <p class="small muted">${t('For non-urgent questions about visits, call the AYO line: 0949 166 8104.')}</p></div>`,
    foot: `<button class="btn" data-a="close">${t('Close')}</button>` };
};

/* ─── Profile, family access, language and display ─── */
function switchRow({ id, label, hint = '', checked, change, data = '', disabled = false }) {
  return `<div class="switch-row"><label for="${id}"><b>${label}</b>${hint ? `<span class="small muted">${hint}</span>` : ''}</label><input type="checkbox" role="switch" class="switch" id="${id}" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} data-change="${change}" ${data}></div>`;
}
function prefsSection() {
  const pr = PREFS();
  return `<section class="section"><h2 class="h3">${t('Language')}</h2><div class="card pad"><div class="lang-pick" role="radiogroup" aria-label="${esc(t('Language'))}">${LANGS.map(([k, l, s]) => `<button role="radio" aria-checked="${LANG === k}" data-a="setLang" data-l="${k}"><b>${l}</b><span class="small muted">${s}</span></button>`).join('')}</div><p class="small muted" style="margin-top:8px">${t('Translations are being reviewed by native speakers.')}</p></div></section>
  <section class="section"><h2 class="h3">${t('Display')}</h2><div class="card pad switch-list">
    <div class="field" style="padding-bottom:12px;border-bottom:1px solid var(--border)"><span class="label" id="ts-l">${t('Text size')}</span><div class="seg-ctl full" role="group" aria-labelledby="ts-l">${[['', 'Standard'], ['large', 'Large'], ['xl', 'Extra large']].map(([k, l]) => `<button data-a="setPref" data-k="text" data-v="${k}" aria-pressed="${(pr.text || '') === k}">${t(l)}</button>`).join('')}</div></div>
    ${switchRow({ id: 'pf-contrast', label: t('High contrast'), hint: t('Darker text and stronger borders.'), checked: pr.contrast === 'high', change: 'prefSwitch', data: 'data-k="contrast" data-on="high"' })}
    ${switchRow({ id: 'pf-data', label: t('Save mobile data'), hint: t('Turns off animations and stops demos from playing on their own.'), checked: pr.saver === 'on', change: 'prefSwitch', data: 'data-k="saver" data-on="on"' })}
  </div></section>`;
}
VIEWS.p_profile = { role: 'patient', render() {
  const p = me(); const c = p.consent || {}; const rem = Object.assign({ visits: true, exercises: true }, p.reminders);
  if (isFamily()) { const g = careGrant(S.user) || { perms: {} };
    return `<div class="page-head"><div class="row">${avatar(S.user.name, 'lg')}<div><h1 class="h1">${esc(S.user.name)}</h1><p class="sub">${esc(t(S.user.relation || 'Family member'))} · ${esc(S.user.location || '')}</p></div></div></div>
    <div class="p-cols"><div class="stack">${prefsSection()}</div><div class="stack">
      <section class="section"><h2 class="h3">${esc(t('What {name} allows you to do', { name: firstName(p.name) }))}</h2><div class="card list">${CARE_PERMS.map(([k, l]) => `<div class="li static"><span class="icon-tile ${g.perms[k] ? 'green' : 'grey'}">${ic(g.perms[k] ? 'check' : 'minus')}</span><span class="grow" style="white-space:normal">${esc(t(l))}</span></div>`).join('')}</div><p class="small muted">${esc(t('Only {name} can change these.', { name: firstName(p.name) }))}</p></section>
      <section class="section"><h2 class="h3">${t('Account')}</h2><div class="card list"><button class="li" data-a="modal" data-m="account">${ic('settings')}<span class="grow">${t('Settings and appearance')}</span>${ic('chevron-right')}</button><button class="li" data-a="logout">${ic('log-out')}<span class="grow">${t('Sign out')}</span></button></div></section>
    </div><div class="stack"></div></div>`; }
  const fam = (p.careCircle || []).filter(x => x.status !== 'removed');
  return `<div class="page-head"><div class="row" style="min-width:0;flex:1">${avatar(p.name, DEVICE === 'mobile' ? '' : 'lg')}<div style="min-width:0"><h1 class="h1">${esc(p.name)}</h1><p class="sub">${esc(t('{age} years', { age: age(p.dob) }))} · ${esc(p.address.brgy)}, ${esc(p.address.city)}</p></div></div><button class="btn ghost sm" data-a="modal" data-m="editProfile">${ic('pencil')}${t('Edit')}</button></div>
  <div class="p-cols"><div class="stack">
    ${prefsSection()}
    <section class="section"><div class="section-head"><h2 class="h3">${t('Family access')}</h2>${fam.length < 4 ? `<button class="btn ghost sm" data-a="modal" data-m="famInvite">${ic('user-plus')}${t('Invite')}</button>` : ''}</div>
      <div class="card">${fam.length ? fam.map((cm, i) => { const nP = CARE_PERMS.filter(([k]) => cm.perms[k]).length;
        return `<div class="family-item"><div class="row" style="gap:10px">${avatar(cm.name, 'sm blue')}<div style="flex:1;min-width:0"><b>${esc(cm.name)}</b><div class="small muted">${esc(t(cm.relation))} · ${esc(nP === 0 ? t('No access yet') : nP === 1 ? t('1 permission') : t('{n} permissions', { n: nP }))}${cm.status === 'invited' && cm.code ? ' · ' + esc(t('Invite code {code}. Waiting for them to accept.', { code: cm.code })) : ''}</div></div>${cm.status === 'active' ? badge(t('Active'), 'b-green') : badge(t('Invited'), 'b-amber')}</div>
        <div class="family-actions"><button class="btn sm" data-a="modal" data-m="famEdit" data-i="${i}">${ic('sliders-horizontal')}${t('Change access')}</button><button class="btn sm ghost danger" data-a="modal" data-m="confirm" data-ttl="${esc(t('Remove {name}?', { name: cm.name }))}" data-msg="${esc(t('They will lose access to your care straight away.'))}" data-ok="${esc(t('Remove'))}" data-act="famRemove" data-id="${i}">${t('Remove')}</button></div></div>`; }).join('') : empty('users', t('No family members yet'), t('Invite a son, daughter or caregiver to follow your care and help with visits.'))}</div></section>
    <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">${t('Contact')}</span><span class="fold-meta num">${esc(p.phone)}</span></summary><div class="fold-body pad"><dl class="kv kv-compact"><dt>${t('Mobile')}</dt><dd class="num">${esc(p.phone)}</dd><dt>${t('Email')}</dt><dd>${esc(S.user.email)}</dd><dt>${t('Home address')}</dt><dd>${esc([p.address.line, p.address.brgy, p.address.city].filter(Boolean).join(', '))}</dd></dl></div></details>
    <section class="section"><h2 class="h3">${t('Emergency contact')}</h2><div class="card pad"><dl class="kv kv-compact"><dt>${t('Name')}</dt><dd>${esc(p.emergency?.name || t('Not provided'))}</dd><dt>${t('Relationship')}</dt><dd>${esc(t(p.emergency?.relation || 'Not provided'))}</dd><dt>${t('Mobile')}</dt><dd class="num">${esc(p.emergency?.phone || t('Not provided'))}</dd></dl></div></section>
    <details class="fold-card" ${DEVICE === 'mobile' ? '' : 'open'}><summary><span class="fold-t">${t('Health information you shared')}</span><span class="fold-meta">${t('Details')}</span></summary><div class="fold-body pad"><dl class="kv kv-compact"><dt>${t('Conditions')}</dt><dd>${esc(p.history || t('Not provided'))}</dd><dt>${t('Medicines')}</dt><dd>${esc(p.meds || t('Not provided'))}</dd><dt>${t('Allergies')}</dt><dd>${esc(p.allergies || t('Not provided'))}</dd><dt>${t('Your goals')}</dt><dd>${esc(p.goals || t('Not provided'))}</dd></dl></div></details>
  </div><div class="stack">
    <section class="section"><h2 class="h3">${t('Privacy and consent')}</h2><div class="card pad switch-list">
      ${switchRow({ id: 'pf-dpa', label: t('Data privacy consent'), hint: esc(t('Required to receive care through AYO. Given {date}.', { date: c.at ? fmtDate(c.at) : '' })), checked: true, change: 'noop', disabled: true })}
      ${switchRow({ id: 'pf-share', label: t('Share progress with my referring doctor'), hint: t('Your doctor sees visit summaries and progress measurements.'), checked: c.share, change: 'consentShare' })}
      <div class="row wrap"><button class="btn sm" data-a="modal" data-m="access" data-id="${p.id}">${ic('eye')}${t('Who viewed my record')}</button><button class="btn sm" data-a="dataRequest">${ic('download')}${t('Request a copy of my data')}</button></div>
    </div></section>
    <section class="section"><h2 class="h3">${t('Reminders')}</h2><div class="card pad switch-list">
      ${switchRow({ id: 'rem-visits', label: t('Visit reminders'), hint: t('The day before each home visit, and again that morning.'), checked: rem.visits, change: 'remPref', data: 'data-k="visits"' })}
      ${switchRow({ id: 'rem-ex', label: t('Exercise reminders'), hint: t('In the late afternoon if you still have exercises left.'), checked: rem.exercises, change: 'remPref', data: 'data-k="exercises"' })}
      <p class="small muted switch-foot">${t('In this prototype reminders arrive as notifications in the app. Text messages are not sent yet.')}</p>
    </div></section>
    <section class="section"><h2 class="h3">${t('Account')}</h2><div class="card list"><button class="li" data-a="modal" data-m="account">${ic('settings')}<span class="grow">${t('Settings and appearance')}</span>${ic('chevron-right')}</button><button class="li" data-a="logout">${ic('log-out')}<span class="grow">${t('Sign out')}</span></button></div></section>
  </div></div>`;
} };
I.noop = () => { };
I.consentShare = el => { if (isFamily()) return; const p = me(); p.consent.share = el.checked; logEvent(p.id, 'consent', el.checked ? 'Patient allowed sharing progress with referring physician' : 'Patient stopped sharing progress with referring physician', ['patient', 'physician', 'provider'], 'shield-check', 'blue'); audit('Changed consent', p.id); saveDB(); toast(el.checked ? t('Your doctor can see your progress') : t('Your doctor will no longer see new progress updates')); };
I.remPref = el => { const p = me(); p.reminders = Object.assign({ visits: true, exercises: true }, p.reminders, { [el.dataset.k]: el.checked }); audit('Changed reminder settings', p.id); saveDB(); toast(el.checked ? t('Reminders on') : t('Reminders off')); };

/* Family access management (patient only) */
function famForm(c) {
  const perms = c ? c.perms : { progress: true, visits: true, exercises: true, message: true, pay: false };
  return `${c ? '' : `${field({ name: 'name', label: t('Full name'), required: true, err: t('This field is required.') })}
    <div class="grid2">${field({ name: 'relation', label: t('Relationship'), options: ['Son', 'Daughter', 'Spouse', 'Sibling', 'Grandchild', 'Caregiver', 'Other'].map(v => ({ v, l: t(v) })), required: true, err: t('This field is required.') })}${field({ name: 'contact', label: t('Mobile number or email'), required: true, err: t('This field is required.'), hint: t('Numbers abroad are fine, for example +971 50 123 4567.') })}</div>`}
    <div class="stack" style="gap:2px"><span class="label">${t('What they can do')}</span>${CARE_PERMS.map(([k, l]) => switchRow({ id: 'fp-' + k, label: t(l), checked: perms[k], change: 'noop', data: `name="perm" value="${k}"` })).join('')}</div>`;
}
MODALS.famInvite = () => ({ title: t('Invite a family member'), sub: esc(t('They get a code by text or email. You can change or remove their access anytime.')),
  body: `<form id="fif" class="stack" data-submit="famInvite" novalidate>${famForm(null)}</form>`, foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="fif">${ic('send')}${t('Send invite')}</button>` });
F.famInvite = f => {
  if (isFamily()) return; const fd = validate(f); if (!fd) return; const p = me(); p.careCircle = p.careCircle || [];
  const perms = Object.fromEntries(CARE_PERMS.map(([k]) => [k, fd.getAll('perm').includes(k)])), code = String(Math.floor(100000 + Math.random() * 899999)).replace(/(\d{3})(\d{3})/, '$1 $2');
  p.careCircle.push({ userId: null, name: fd.get('name').trim(), relation: fd.get('relation'), contact: fd.get('contact').trim(), perms, status: 'invited', invitedAt: new Date().toISOString(), code });
  logEvent(p.id, 'family', `Invited ${fd.get('name').trim()} (${fd.get('relation').toLowerCase()}) to follow care`, ['patient'], 'user-plus', 'blue'); audit('Invited family member', p.id); saveDB(); closeModal(); toast(t('Invite sent. Code {code}', { code }));
};
MODALS.famEdit = m => { const c = me().careCircle[Number(m.i)];
  return { title: t('Change access for {name}', { name: c.name }), body: `<form id="fef" class="stack" data-submit="famEdit" data-i="${m.i}" novalidate>${famForm(c)}</form>`, foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="fef">${t('Save')}</button>` }; };
F.famEdit = f => { if (isFamily()) return; const c = me().careCircle[Number(f.dataset.i)], fd = new FormData(f); c.perms = Object.fromEntries(CARE_PERMS.map(([k]) => [k, fd.getAll('perm').includes(k)])); audit('Changed family access for ' + c.name, me().id); saveDB(); closeModal(); toast(t('Access updated')); };
A.famRemove = d => { if (isFamily()) return; const p = me(), c = p.careCircle[Number(d.id)]; c.status = 'removed'; logEvent(p.id, 'family', `Removed ${c.name}’s access`, ['patient'], 'user-minus', ''); audit('Removed family member ' + c.name, p.id); saveDB(); closeModal(); toast(t('{name} no longer has access', { name: c.name })); };

/* A patient's own referral letter becomes a referral request. A physician must verify it before any therapist sees it. */
MODALS.refRequest = () => {
  const docs = DB.users.filter(u => u.role === 'physician');
  return { title: t('Send your referral letter'), sub: t('A physician checks every request before a therapist is assigned.'),
    body: `<form id="rrf" class="stack" data-submit="refRequest" novalidate>
      <div class="field"><label for="rr-file">${t('Referral letter or prescription')}</label><input id="rr-file" class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required style="padding-top:8px"><span class="hint">${t('Photo or PDF, up to 10 MB. In this prototype only the file name is saved.')}</span><span class="err" role="alert">${t('Choose the letter to send.')}</span></div>
      ${field({ name: 'reason', label: t('What do you need help with?'), type: 'textarea', rows: 2, required: true, placeholder: t('For example: therapy after knee surgery'), err: t('Tell us briefly what the referral is for.') })}
      ${field({ name: 'doc', label: t('Who is your doctor?'), required: true, err: t('This field is required.'), options: docs.map(u => ({ v: u.id, l: u.name + ', ' + u.title })).concat([{ v: 'other', l: t('My doctor is not listed') }]), attrs: 'data-change="rrDoc"' })}
      <div id="rr-other" hidden>${field({ name: 'doctorName', label: t('Doctor’s name'), placeholder: 'Dr. Juan Dela Cruz', hint: t('AYO will ask a partner physician to check your letter.') })}</div>
      ${field({ name: 'arrangement', label: t('When are home visits best for you?'), options: [['Mornings', 'Mornings'], ['Afternoons', 'Afternoons'], ['Evenings', 'Evenings'], ['Any time', 'Any time']].map(([v, l]) => ({ v, l: t(l) })), required: true, err: t('This field is required.') })}
    </form>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="rrf">${ic('send')}${t('Send request')}</button>` };
};
I.rrDoc = el => { const o = $('#rr-other'); if (o) o.hidden = el.value !== 'other'; };
F.refRequest = f => {
  if (isFamily()) return; const fd = validate(f); if (!fd) return; const p = me(); const file = fd.get('file');
  if (referralOf(p.id) && !['Declined', 'Completed'].includes(referralOf(p.id).status)) return toast(t('You already have a referral in progress.'), 'err');
  if (file.size > 10 * 1048576) return toast(t('That file is larger than 10 MB.'), 'err');
  const other = fd.get('doc') === 'other'; const dn = (fd.get('doctorName') || '').trim();
  if (other && !dn) { const fl = f.elements.doctorName.closest('.field'); fl.classList.add('invalid'); fl.querySelector('.err').textContent = t('Enter your doctor’s name.'); return toast(t('Check the highlighted fields.'), 'err'); }
  const now = new Date().toISOString(), rid = uid('r'), size = file.size > 1048576 ? (file.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(file.size / 1024)) + ' KB';
  const doc = { id: uid('doc'), patientId: p.id, name: file.name, size, by: S.user.id, at: now, vis: 'shared' };
  DB.documents.push(doc);
  DB.referrals.push({ id: rid, patientId: p.id, physicianId: other ? null : fd.get('doc'), doctorName: other ? dn + ' (not yet on AYO)' : null, status: 'New', source: 'Patient request with referral letter', channel: p.heardFrom || 'Other', createdAt: now, updatedAt: now, providerId: null, services: ['Home physical therapy'], docs: [{ id: doc.id, name: doc.name, size, by: S.user.id, at: now, vis: 'shared' }],
    reason: fd.get('reason').trim(), diagnosis: 'As stated in the uploaded referral letter', history: 'Reported by patient: ' + (p.history || 'not provided'), precautions: 'Not yet documented', limitations: 'Not yet documented', objectives: 'Reported by patient: ' + (p.goals || 'to be discussed'), arrangement: 'Home visits, ' + fd.get('arrangement').toLowerCase(), urgency: 'Routine' });
  logEvent(p.id, 'referral', other ? 'Referral request and letter received. AYO is finding a physician to verify it' : 'Referral request and letter sent to ' + nameOf(fd.get('doc')), ['patient', 'physician', 'provider'], 'file-plus', 'red');
  audit('Sent referral request with letter', p.id);
  if (other) DB.users.filter(u => u.role === 'admin').forEach(u => notify(u.id, `Referral request from ${p.name} needs a verifying physician`, { v: 'a_referrals', f: 'route' }));
  else notify(fd.get('doc'), `New referral request to review: ${p.name}`, { v: 'd_referral', id: rid });
  saveDB(); closeModal(); toast(t('Request sent. We’ll notify you when it is reviewed.'));
};
A.dataRequest = () => { if (isFamily()) return; audit('Requested data copy', S.user.patientId); saveDB(); toast(t('Request received. AYO will email your data within 15 days.')); };
MODALS.editProfile = () => {
  const p = me();
  return { title: t('Edit profile'), body: `<form id="epf" class="stack" data-submit="editProfile" novalidate>
    ${field({ name: 'phone', label: t('Mobile number'), value: p.phone, required: true, type: 'tel', err: t('This field is required.') })}
    ${field({ name: 'line', label: t('House and street'), value: p.address.line, required: true, err: t('This field is required.') })}
    <div class="grid2">${field({ name: 'brgy', label: t('Barangay'), value: p.address.brgy, required: true, err: t('This field is required.') })}${field({ name: 'city', label: t('City'), value: p.address.city, required: true, err: t('This field is required.') })}</div>
    <hr class="divider"><h3 class="h3">${t('Emergency contact')}</h3>
    <div class="grid2">${field({ name: 'ename', label: t('Name'), value: p.emergency?.name, required: true, err: t('This field is required.') })}${field({ name: 'erel', label: t('Relationship'), value: p.emergency?.relation, required: true, err: t('This field is required.') })}</div>
    ${field({ name: 'ephone', label: t('Mobile number'), value: p.emergency?.phone, required: true, type: 'tel', err: t('This field is required.') })}</form>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="epf">${t('Save changes')}</button>` };
};
F.editProfile = f => {
  if (isFamily()) return; const fd = validate(f, { phone: isPHMobile, ephone: isPHMobile }); if (!fd) return; const p = me();
  p.phone = fd.get('phone'); p.address = { line: fd.get('line'), brgy: fd.get('brgy'), city: fd.get('city') };
  p.emergency = { name: fd.get('ename'), relation: fd.get('erel'), phone: fd.get('ephone') };
  audit('Updated profile', p.id); saveDB(); closeModal(); toast(t('Changes saved'));
};

/* History entries are written by the system in English; common ones are translated for patients and family. */
const EVENT_PATTERNS = [[/^Referral sent by (.+)$/, 'Referral sent by {x}'], [/^Referral verified by (.+)$/, 'Referral verified by {x}'], [/^Referral verified$/, 'Referral verified'], [/^Referral under review$/, 'Referral under review'],
  [/^(.+) assigned as therapist$/, '{x} assigned as therapist'], [/^(.+) assigned$/, '{x} assigned as therapist'], [/^Initial assessment completed(\. Treatment is active)?$/, 'Initial assessment completed'],
  [/^Treatment session (\d+) completed$/, 'Treatment session {x} completed'], [/^Week (\d+) progress report shared with patient$/, 'Week {x} progress report shared'], [/^Session (\d+) missed, patient unwell$/, 'Session {x} missed, patient unwell'],
  [/^(.+) shared with patient$/, '{x} shared with you'], [/^New visit time requested$/, 'New visit time requested'], [/^Therapist started the trip, estimated (\d+) minutes$/, 'Therapist on the way, about {x} minutes'],
  [/^Therapist checked in at (.+)$/, 'Therapist arrived at {x}'], [/^Therapist checked out at (.+)$/, 'Visit ended at {x}'], [/^Payment of (.+) received \((.+)\)$/, 'Payment of {x} received'],
  [/^Joined AYO and gave privacy consent$/, 'Joined AYO and gave privacy consent'], [/^Home exercise added: (.+)$/, 'Home exercise added: {x}'], [/^Goal met: (.+)$/, 'Goal met: {x}'],
  [/^Discharged(\.|,).*$/, 'Discharged. Therapy completed'], [/^Visit on (.+) confirmed( by .+)?$/, 'Visit on {x} confirmed'], [/^(.+) uploaded (.+)$/, '{x} uploaded a document']];
function eventT(text) {
  if (LANG === 'en' || !S.user || S.user.role !== 'patient') return text;
  for (const [re, key] of EVENT_PATTERNS) { const m = re.exec(text); if (m) return t(key, { x: m[1] }); }
  return text;
}
