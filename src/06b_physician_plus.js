/* ═══════════ PHYSICIAN: weekly digest and referral templates ═══════════ */
function primaryMeasure(pid) { const plan = DB.plans[pid]; return plan ? plan.measures.find(k => k !== 'pain') || 'pain' : null; }
function digestFor(u) {
  const mine = DB.referrals.filter(r => r.physicianId === u.id);
  const pts = [...new Set(mine.map(r => r.patientId))].map(patient).filter(Boolean);
  const shared = pts.filter(p => canSeeProgress(u, p.id)), hidden = pts.length - shared.length;
  const out = { progressing: [], stalled: [], missed: [], flagged: [], discharged: [], review: [], hidden };
  shared.forEach(p => {
    const r = referralOf(p.id), k = primaryMeasure(p.id);
    if (r.status === 'In Progress' && k) {
      const s = measureSeries(p.id, k), d = MEASURE_DEFS[k];
      if (s.length >= 2) { const a = s[s.length - 2].v, b = s[s.length - 1].v, good = d.better === 'up' ? b > a : b < a; (good ? out.progressing : out.stalled).push({ p, why: `${d.label} ${s[0].v}${d.unit.trim()} → ${b}${d.unit.trim()}` }); }
    }
    const miss = apptsOf(p.id).filter(a => a.status === 'no-show' && daysFromToday(a.start) >= -14).length;
    if (miss >= 2) out.missed.push({ p, why: plural(miss, 'missed visit') + ' in 14 days' });
    const f = checkinFlag(p.id); if (f && r.status === 'In Progress') out.flagged.push({ p, why: f.text });
    if (r.status === 'Completed' && daysFromToday(r.updatedAt) >= -7) out.discharged.push({ p, why: 'Discharged ' + fmtDay(r.updatedAt) });
  });
  mine.filter(r => ['New', 'Under Review', 'Awaiting Information'].includes(r.status)).forEach(r => out.review.push({ p: patient(r.patientId), why: r.status, rid: r.id }));
  return out;
}
const DIGEST_ROWS = [['review', 'Waiting for your review', 'inbox', 'b-red'], ['flagged', 'Flagged by patient check-ins', 'activity', 'b-amber'], ['stalled', 'Not improving', 'trending-down', 'b-amber'], ['missed', 'Missed two or more visits', 'calendar-x', 'b-amber'], ['progressing', 'Progressing', 'trending-up', 'b-green'], ['discharged', 'Discharged this week', 'circle-check', 'b-grey']];
function digestCard(u) {
  const d = digestFor(u), rows = DIGEST_ROWS.filter(([k]) => d[k].length);
  return `<section class="card pad stack digest-card"><div class="section-head"><div><h2 class="h3">This week</h2><p class="small muted">Your referred patients at a glance. Sent by email every Monday if you turn it on.</p></div><button class="btn sm" data-a="modal" data-m="digest">${ic('mail')}Open digest</button></div>
    <div class="digest-chips">${rows.length ? rows.map(([k, l, i, tone]) => `<button class="digest-chip" data-a="modal" data-m="digest" data-k="${k}"><span class="badge ${tone} nodot num">${d[k].length}</span><span>${l}</span></button>`).join('') : '<span class="small muted">Nothing new this week.</span>'}${d.hidden ? `<span class="digest-chip static"><span class="badge b-grey nodot num">${d.hidden}</span><span>Progress hidden at patient’s request</span></span>` : ''}</div></section>`;
}
MODALS.digest = m => {
  const u = S.user, d = digestFor(u);
  return { title: 'Weekly digest', wide: true, sub: 'Week of ' + fmtDate(new Date(Date.now() - ((new Date().getDay() + 6) % 7) * 864e5).toISOString(), { month: 'long', day: 'numeric' }),
    body: `<div class="stack">${DIGEST_ROWS.map(([k, l, i, tone]) => `<section class="stack" style="gap:6px"><div class="row" style="gap:8px">${ic(i)}<b>${l}</b><span class="badge ${tone} nodot">${d[k].length}</span></div>${d[k].length ? `<div class="card list">${d[k].map(x => `<button class="li" data-a="go" data-v="${x.rid ? 'd_referral' : 'd_patient'}" data-id="${x.rid || x.p.id}">${avatar(x.p.name, 'sm')}<span class="grow"><span class="t" style="display:block">${esc(x.p.name)}</span><span class="s" style="display:block">${esc(x.why)}</span></span>${ic('chevron-right')}</button>`).join('')}</div>` : '<p class="small muted" style="margin:0 0 4px 26px">None</p>'}</section>`).join('')}
      ${d.hidden ? `<p class="small muted">${plural(d.hidden, 'patient')} turned off progress sharing, so only the count is shown.</p>` : ''}
      ${switchRow({ id: 'dg-email', label: 'Email me this every Monday', hint: 'The email shows first names and initials only, with a link to sign in. Email sending is simulated in this prototype.', checked: !!u.digestEmail, change: 'digestEmail' })}</div>`,
    foot: `<button class="btn primary" data-a="close">Done</button>` };
};
I.digestEmail = el => { const u = DB.users.find(x => x.id === S.user.id); u.digestEmail = el.checked; S.user = u; saveDB(); toast(el.checked ? 'Weekly digest email turned on' : 'Weekly digest email turned off'); };
{ const r = VIEWS.d_overview.render; VIEWS.d_overview.render = p => { const html = r(p), i = html.indexOf('<div class="stats six">'); return i < 0 ? html : html.slice(0, i) + digestCard(S.user) + html.slice(i); }; }

/* ─── Referral templates: clinical fields only, never the patient's identity ─── */
const REF_TEMPLATES = [
  { id: 'tka', name: 'Post knee replacement', f: { reason: 'Post-operative rehabilitation after [left or right] total knee replacement', diagnosis: 'Status post [left or right] total knee arthroplasty, [date of surgery]', precautions: 'Weight bearing as tolerated. Avoid kneeling and deep squatting for 6 weeks.', limitations: 'Needs a walking aid. Difficulty with stairs and getting up from a chair.', objectives: 'Knee flexion of at least 110 to 120 degrees, independent walking, safe stair climbing.', arrangement: 'Home visits twice a week', urgency: 'Routine' }, services: ['Home physical therapy'] },
  { id: 'tha', name: 'Post hip replacement', f: { reason: 'Post-operative rehabilitation after [left or right] total hip replacement', diagnosis: 'Status post [left or right] total hip arthroplasty, [approach], [date of surgery]', precautions: 'Hip precautions per surgeon: [list]. Weight bearing as tolerated unless stated.', limitations: 'Needs a walker. Difficulty with transfers and stairs.', objectives: 'Independent transfers and walking, safe stairs, return to community walking.', arrangement: 'Home visits twice a week', urgency: 'Routine' }, services: ['Home physical therapy'] },
  { id: 'stroke', name: 'Stroke rehabilitation', f: { reason: 'Rehabilitation after stroke with [side] weakness', diagnosis: '[Ischemic or hemorrhagic] stroke, [territory], [date]', precautions: 'Fall risk. Check blood pressure before exercise; hold if above [threshold].', limitations: 'Needs help walking. Reduced use of the [side] arm and hand.', objectives: 'Safe indoor walking, improved balance, independence in daily tasks.', arrangement: 'Home visits three times a week', urgency: 'Priority' }, services: ['Home physical therapy', 'Occupational therapy'] },
  { id: 'lbp', name: 'Low back pain', f: { reason: 'Mechanical low back pain', diagnosis: 'Mechanical low back pain, [duration]. Red flags screened: [none or describe]', precautions: 'None documented', limitations: 'Pain with prolonged sitting and bending.', objectives: 'Reduce pain, improve sitting tolerance, return to work duties.', arrangement: 'Home or clinic, [preferred time]', urgency: 'Routine' }, services: ['Home physical therapy'] },
  { id: 'shoulder', name: 'Frozen shoulder', f: { reason: '[Left or right] shoulder stiffness with limited reach', diagnosis: 'Adhesive capsulitis, [left or right] shoulder', precautions: 'Gentle mobilisation only. Avoid forceful end-range stretching.', limitations: 'Cannot reach overhead or behind the back.', objectives: 'Restore shoulder range of motion and function for daily tasks.', arrangement: 'Home visits twice a week', urgency: 'Routine' }, services: ['Home physical therapy'] },
  { id: 'falls', name: 'Falls prevention', f: { reason: 'Falls prevention and reconditioning', diagnosis: 'Recurrent falls, [contributing conditions]', precautions: 'Fall risk. Monitor oxygen saturation during exercise if [condition].', limitations: 'Walks short distances only. Needs help with transfers.', objectives: 'Reduce fall risk, improve endurance and transfers, home safety review.', arrangement: 'Home visits twice a week', urgency: 'Priority' }, services: ['Home physical therapy'] }
];
const REF_FIELDS = ['reason', 'diagnosis', 'history', 'precautions', 'limitations', 'objectives', 'arrangement', 'urgency'];
function myRefTemplates() { return (DB.refTemplates || []).filter(x => x.by === S.user.id); }
{ const r = VIEWS.d_new.render; VIEWS.d_new.render = p => {
  const html = r(p), mine = myRefTemplates();
  const bar = `<section class="card pad stack template-bar" style="max-width:860px"><div class="row" style="gap:12px;flex-wrap:wrap"><span class="icon-tile blue">${ic('layout-template')}</span><div style="flex:1;min-width:200px"><b>Start from a template</b><div class="small muted">Fills the clinical fields only. Replace any [bracketed] prompt before submitting.</div></div><button type="button" class="btn sm" data-a="modal" data-m="saveRefTpl">${ic('bookmark-plus')}Save as my template</button></div>
    <div class="chips" role="group" aria-label="Referral templates">${REF_TEMPLATES.map(x => `<button type="button" class="chip" data-a="refTpl" data-id="${x.id}">${esc(x.name)}</button>`).join('')}${mine.map(x => `<button type="button" class="chip mine" data-a="refTpl" data-id="${x.id}">${ic('bookmark')}${esc(x.name)}</button>`).join('')}</div></section>`;
  return html.replace('<form id="nrf"', bar + '<form id="nrf"');
}; }
function markPrompts(f) { REF_FIELDS.forEach(k => { const el = f.elements[k]; if (el && el.closest('.field')) el.closest('.field').classList.toggle('has-prompt', /\[[^\]]{2,}\]/.test(el.value)); }); }
document.addEventListener('input', e => { const f = e.target.closest && e.target.closest('#nrf'); if (f) markPrompts(f); });
A.refTpl = d => {
  const tp = REF_TEMPLATES.concat(myRefTemplates()).find(x => x.id === d.id), f = $('#nrf'); if (!tp || !f) return;
  Object.entries(tp.f).forEach(([k, v]) => { const el = f.elements[k]; if (el && v != null) { el.value = v; const fl = el.closest('.field'); if (fl) { fl.classList.remove('invalid'); fl.classList.add('flash'); setTimeout(() => fl.classList.remove('flash'), 900); } } });
  $$('input[name=services]', f).forEach(c => { c.checked = tp.services.includes(c.value); });
  $$('.template-bar .chip').forEach(c => c.classList.toggle('on', c.dataset.id === d.id));
  markPrompts(f); toast(`“${tp.name}” applied. Fields with [prompts] are highlighted. Patient details were not changed.`);
};
MODALS.saveRefTpl = () => ({ title: 'Save as my template', sub: 'Saves the clinical fields as they are now. Patient details are never saved in a template.',
  body: `<form id="srt" class="stack" data-submit="saveRefTpl" novalidate>${field({ name: 'name', label: 'Template name', required: true, placeholder: 'For example: My post-TKA protocol' })}</form>`,
  foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="srt">Save template</button>` });
F.saveRefTpl = f => {
  const fd = validate(f); if (!fd) return; const src = $('#nrf'); if (!src) return closeModal();
  const vals = Object.fromEntries(REF_FIELDS.filter(k => k !== 'history').map(k => [k, src.elements[k] ? src.elements[k].value : '']));
  if (!Object.values(vals).some(v => v && v !== 'Routine')) return toast('Fill in some clinical fields first.', 'err');
  DB.refTemplates = DB.refTemplates || []; DB.refTemplates.push({ id: uid('rtpl'), by: S.user.id, name: fd.get('name').trim(), f: vals, services: $$('input[name=services]:checked', src).map(c => c.value) });
  saveDB(); S.modal = null; renderModal(); const bar = $('.template-bar .chips'); toast('Template saved');
  if (bar) { const x = DB.refTemplates[DB.refTemplates.length - 1]; bar.insertAdjacentHTML('beforeend', `<button type="button" class="chip mine" data-a="refTpl" data-id="${x.id}">${ic('bookmark')}${esc(x.name)}</button>`); if (window.lucide) lucide.createIcons(); }
};
{ const orig = F.newRef; F.newRef = f => {
  const bad = REF_FIELDS.map(k => f.elements[k]).find(el => el && /\[[^\]]{2,}\]/.test(el.value));
  if (bad) { const fl = bad.closest('.field'); fl.classList.add('invalid'); fl.querySelector('.err').textContent = 'Replace the [bracketed] template prompt with the patient’s details.'; const m = /\[[^\]]{2,}\]/.exec(bad.value); bad.focus(); if (m && bad.setSelectionRange) bad.setSelectionRange(m.index, m.index + m[0].length); bad.scrollIntoView({ block: 'center' }); return toast('Selected the template prompt to replace.', 'err'); }
  orig(f);
  const r = DB.referrals[DB.referrals.length - 1]; if (r && r.physicianId === S.user.id && !r.channel) { r.channel = 'Physician'; saveDB(); }
}; }
