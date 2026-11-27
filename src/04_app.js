/* ═══════════ App state & rendering ═══════════ */
const S = { user: null, view: 'login', p: {}, modal: null, navOpen: false, lastKey: '', hooks: [], loginRole: 'patient', reg: { step: 0, data: {} } };
const VIEWS = {};   // name -> { role, render(p) }
const MODALS = {};  // type -> (m) => { title, sub, body, foot, wide, drawer }
const A = {};       // click actions: data-a="name"
const F = {};       // form submit handlers: data-submit="name"
const I = {};       // input handlers: data-input="name"
const PARENT = { d_referral: 'd_referrals', d_new: 'd_referrals', d_patient: 'd_patients', t_patient: 't_patients', t_note: 't_patients' };

function go(view, p = {}) { if (view !== S.view) S.justRated = null; S.view = view; S.p = p; S.navOpen = false; S.modal = null; render(); window.scrollTo(0, 0); }
function openModal(type, data = {}) { S.modal = Object.assign({ type }, data); S._ret = document.activeElement; renderModal(true); }
function closeModal() { S.modal = null; render(); }
function dismissModal() { S.modal = null; renderModal(); if (S._ret && document.contains(S._ret)) S._ret.focus({ preventScroll: true }); }
function renderModal(focus) {
  const root = $('#modal-root'); if (!root) return;
  root.innerHTML = S.modal ? modalHTML() : ''; labelTables(root);
  if (window.lucide && S.modal) lucide.createIcons();
  runHooks();
  if (S.modal && focus) { const f = $('#modal-root [autofocus]') || $('#modal-root .modal input:not([type=hidden]), #modal-root .modal select, #modal-root .modal textarea') || $('#modal-root .modal-head button'); if (f) f.focus({ preventScroll: true }); }
}
function runHooks() { const hooks = S.hooks; S.hooks = []; hooks.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
function onNext(fn) { S.hooks.push(fn); }

function render() {
  const app = $('#app'); if (!app) return;
  const key = (S.user ? S.user.id : 'anon') + '|' + S.view + '|' + (S.p.id || '') + '|' + (S.p.tab || '') + '|' + (S.view === 'register' ? S.reg.step : '');
  const animate = key !== S.lastKey; S.lastKey = key;
  const y = window.scrollY;
  let html;
  if (!S.user) html = S.view === 'register' ? viewRegister() : viewLogin();
  else html = S.user.role === 'patient' ? patientShell(animate) : clinicianShell(animate);
  app.innerHTML = html; labelTables(app);
  if (window.lucide) lucide.createIcons();
  if (!animate) window.scrollTo(0, y);
  animateIndicators(app);
  renderModal(false);
  renderNetBanner();
}
function viewHTML() {
  const v = VIEWS[S.view];
  if (!v || v.role !== S.user.role) return unauthorized('This page belongs to a different workspace.');
  return v.render(S.p);
}
function unauthorized(why = 'This record is outside your care relationship.') {
  return `<div class="card">${empty('lock', t('You don’t have access to this'), t(why) + ' ' + t('Access is limited to people directly involved in a patient’s care, and every attempt is recorded.'), `<button class="btn" data-a="home">${ic('home')}${t('Back to home')}</button>`)}</div>`;
}
function homeView() { return { patient: 'p_home', physician: 'd_overview', provider: 't_overview', admin: 'a_overview', clinic: 'c_overview' }[S.user.role]; }
A.home = () => go(homeView());
A.go = d => go(d.v, { id: d.id, tab: d.tab, f: d.f });
A.close = () => dismissModal();
A.modal = d => openModal(d.m, Object.assign({}, d));
A.nav = () => { S.navOpen = !S.navOpen; render(); };

/* ═══════════ Clinician shell (physician + therapist) ═══════════ */
const NAVS = {
  physician: [
    ['d_overview', 'Overview', 'layout-dashboard'],
    ['d_referrals', 'Referrals', 'inbox', () => DB.referrals.filter(r => r.physicianId === S.user.id && ['New', 'Under Review'].includes(r.status)).length],
    ['d_patients', 'Patients', 'users'],
    ['d_messages', 'Messages', 'message-circle']
  ],
  provider: [
    ['t_overview', 'Overview', 'layout-dashboard'],
    ['t_patients', 'My Patients', 'users'],
    ['t_referrals', 'Referrals', 'inbox', () => DB.referrals.filter(r => r.status === 'Verified' && !r.providerId).length],
    ['t_schedule', 'Schedule', 'calendar-days'],
    ['t_records', 'Clinical Records', 'file-text', () => DB.notes.filter(n => n.authorId === S.user.id && n.status === 'draft').length],
    ['t_programs', 'Treatment Programs', 'dumbbell'],
    ['t_messages', 'Messages', 'message-circle'],
    ['t_reports', 'Reports', 'bar-chart-3'],
    ['t_earnings', 'Earnings', 'wallet'],
    ['t_settings', 'Settings', 'settings']
  ],
  admin: [
    ['a_overview', 'Overview', 'layout-dashboard'],
    ['a_providers', 'Therapists', 'user-check', () => DB.applications.filter(a => a.status === 'Pending review').length],
    ['a_referrals', 'Referrals', 'route', () => DB.referrals.filter(r => needsRouting(r) || waitingMatch(r)).length],
    ['a_quality', 'Quality', 'star', () => DB.ratings.filter(r => r.followUp && r.followUp.status === 'open').length],
    ['a_growth', 'Growth', 'trending-up'],
    ['a_plans', 'Plans', 'layers'],
    ['a_audit', 'Activity log', 'scroll-text']
  ],
  clinic: [
    ['c_overview', 'Today', 'layout-dashboard'],
    ['c_schedule', 'Schedule', 'calendar-days', () => clinicVisits().filter(a => a.status === 'scheduled' && daysFromToday(a.start) >= 0 && daysFromToday(a.start) <= 2).length],
    ['c_payments', 'Payments', 'wallet'],
    ['c_team', 'Team', 'users']
  ]
};
const SHORT_NAV = { 'My Patients': 'Patients', 'Clinical Records': 'Records', 'Treatment Programs': 'Programs', 'Activity log': 'Log', 'AYO network team': 'Network' };
const ROLE_LABEL = { physician: 'Referring physician', provider: 'Care provider', admin: 'Network team', clinic: 'Clinic front desk' };
function unreadCount() { return DB.notifications.filter(n => n.userId === S.user.id && !n.read).length; }
function bellBtn() {
  const n = unreadCount();
  return `<button class="btn ghost icon bell" data-a="modal" data-m="notifs" aria-label="${esc(t('Notifications'))}${n ? ', ' + n : ''}">${ic('bell')}${n ? `<span class="dot">${n}</span>` : ''}</button>`;
}
function clinicianShell(animate) {
  const u = S.user, active = PARENT[S.view] || S.view;
  const nav = NAVS[u.role].map(([v, label, icon, cnt]) => {
    const c = cnt ? cnt() : 0;
    return `<button data-a="go" data-v="${v}" title="${label}" ${active === v ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}</span><span class="short" aria-hidden="true">${SHORT_NAV[label] || label}</span>${c ? `<span class="count" aria-label="${c} pending">${c}</span>` : ''}</button>`;
  }).join('');
  return `<div class="shell">
  ${S.navOpen ? '<div class="scrim" data-a="nav"></div>' : ''}
  <aside class="sidebar ${S.navOpen ? 'open' : ''}" aria-label="Main navigation">
    <div class="brand">${wordmark(22)}<span class="small muted" style="margin-left:4px">${ROLE_LABEL[u.role]}</span></div>
    ${u.role === 'physician' ? `<button class="btn primary block" data-a="go" data-v="d_new" title="New referral" aria-label="New referral" style="margin:0 0 16px">${ic('file-plus')}New referral</button>` : ''}
    <nav class="nav">${nav}</nav>
    <div class="foot">
      <button class="li" data-a="modal" data-m="account" style="border-radius:12px;border:1px solid var(--border)">${avatar(u.name, 'sm')}<span class="grow"><span class="t" style="display:block;font-size:14px">${esc(u.name)}</span><span class="s" style="display:block">${esc(u.title)}</span></span>${ic('chevron-right')}</button>
    </div>
  </aside>
  <div class="main">
    <header class="topbar">
      <button class="btn ghost icon mobile-only" data-a="nav" aria-label="Open navigation">${ic('menu')}</button>
      ${['admin', 'clinic'].includes(u.role) ? `<span class="small muted lockline">${ic('lock')}Operational access. Clinical records stay with the care team.</span>` : `<div class="search">${ic('search')}<label class="sr" for="gsearch">Search your patients</label><input id="gsearch" class="input" placeholder="Search" autocomplete="off" data-input="gsearch"><div id="gs-results"></div></div>`}
      <span class="spacer"></span>
      <span class="demo-pill" title="All records in this prototype are synthetic">${ic('flask-conical')}Demo data</span>
      ${bellBtn()}
    </header>
    <main class="content ${animate ? 'view' : ''}" id="main">${viewHTML()}</main>
  </div></div>`;
}
I.gsearch = el => {
  const q = el.value.trim().toLowerCase(); const box = $('#gs-results');
  if (!q) { box.innerHTML = ''; return; }
  const list = myPatients(S.user).filter(p => p.name.toLowerCase().includes(q)).slice(0, 6);
  const v = S.user.role === 'physician' ? 'd_patient' : 't_patient';
  box.innerHTML = `<div class="card" style="position:absolute;left:0;right:0;top:44px;z-index:50;box-shadow:var(--shadow-lg);overflow:hidden">${list.length ? `<div class="list">${list.map(p => `<button class="li" data-a="go" data-v="${v}" data-id="${p.id}">${avatar(p.name, 'sm')}<span class="grow"><span class="t" style="display:block">${esc(p.name)}</span><span class="s" style="display:block">${esc(referralOf(p.id)?.diagnosis || '')}</span></span></button>`).join('')}</div>` : `<p class="small muted" style="padding:14px 16px">No patients in your care match “${esc(el.value)}”. Search covers only patients you’re authorized to see.</p>`}</div>`;
  if (window.lucide) lucide.createIcons();
};
document.addEventListener('click', e => { if (!e.target.closest('.search')) { const b = $('#gs-results'); if (b) b.innerHTML = ''; } });

/* ═══════════ Patient shell ═══════════ */
const PNAV = [['p_home', 'Home', 'home'], ['p_appts', 'Appointments', 'calendar'], ['p_care', 'My Care', 'heart-pulse'], ['p_records', 'My Records', 'folder'], ['p_profile', 'Profile', 'user']];
/* Short navigation labels per language so the bottom bar stays on one line */
function navLabel(l) { const k = 'nav:' + l, v = t(k); return v === k ? t(l) : v; }
function patientShell(animate) {
  const active = { p_messages: 'p_home' }[S.view] || S.view;
  return `<div class="pshell">
    <nav class="bottomnav" aria-label="${esc(t('Main navigation'))}">${PNAV.map(([v, l, i]) => `<button data-a="go" data-v="${v}" ${active === v ? 'aria-current="page"' : ''}>${ic(i)}<span>${navLabel(isFamily() ? ({ 'My Care': 'Care', 'My Records': 'Records' }[l] || l) : l)}</span></button>`).join('')}</nav>
    <div class="pmain">
      <header class="ptop">${wordmark(20)}<span class="spacer"></span>
        <button class="btn sm sos-btn" data-a="modal" data-m="emergency">${ic('siren')}<span>${t('Emergency')}</span></button>
        ${can('message') ? `<button class="btn ghost icon" data-a="go" data-v="p_messages" aria-label="${esc(t('Messages with your care team'))}">${ic('message-circle')}</button>` : ''}${bellBtn()}
      </header>
      <main class="pcontent ${animate ? 'view' : ''}" id="main">${viewHTML()}</main>
    </div></div>`;
}

/* ═══════════ Modal frame ═══════════ */
function modalHTML() {
  const m = S.modal, fn = MODALS[m.type]; if (!fn) return '';
  const c = fn(m);
  return `<div class="overlay ${c.drawer ? 'drawer' : ''}" role="presentation">
    <div class="modal ${c.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mtitle">
      <div class="modal-head"><div style="flex:1;min-width:0"><h2 class="h2" id="mtitle">${esc(c.title)}</h2>${c.sub ? `<p class="small muted" style="margin-top:4px">${c.sub}</p>` : ''}</div>
      <button class="btn ghost icon sm" data-a="close" aria-label="Close">${ic('x')}</button></div>
      ${c.body ? `<div class="modal-body">${c.body}</div>` : ''}
      ${c.foot ? `<div class="modal-foot">${c.foot}</div>` : ''}
    </div></div>`;
}
document.addEventListener('click', e => {
  if (e.target.classList && e.target.classList.contains('overlay')) { dismissModal(); return; }
  const t = e.target.closest('[data-a]'); if (!t) return;
  const fn = A[t.dataset.a]; if (!fn) return;
  e.preventDefault(); fn(t.dataset, t, e);
});
document.addEventListener('submit', e => { const f = e.target; if (f.dataset.submit && F[f.dataset.submit]) { e.preventDefault(); F[f.dataset.submit](f); } });
document.addEventListener('input', e => { const t = e.target; if (t.dataset && t.dataset.input && I[t.dataset.input]) I[t.dataset.input](t); });
document.addEventListener('change', e => { const t = e.target; if (t.dataset && t.dataset.change && I[t.dataset.change]) I[t.dataset.change](t); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && S.modal) { dismissModal(); return; }
  if (e.key === 'Tab' && S.modal) {
    const m = $('.modal'); if (!m) return;
    const f = $$('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', m).filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) return; const a = f[0], b = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
  }
});

/* ═══════════ Shared modals ═══════════ */
MODALS.notifs = () => {
  const list = DB.notifications.filter(n => n.userId === S.user.id).sort((a, b) => b.at.localeCompare(a.at));
  return { title: t('Notifications'), drawer: true, sub: esc(t('{n} unread', { n: list.filter(n => !n.read).length })),
    body: list.length ? `<div style="margin:0 -20px">${list.map(n => `<button class="notif ${n.read ? '' : 'unread'}" data-a="openNotif" data-id="${n.id}"><span class="u"></span><span><span style="display:block;font-size:14px">${esc(n.text)}</span><span class="small muted">${ago(n.at)}</span></span></button>`).join('')}</div>` : empty('bell', t('You’re all caught up'), t('New updates about your care will appear here.')),
    foot: list.some(n => !n.read) ? `<button class="btn" data-a="readAll">${ic('check')}${t('Mark all as read')}</button>` : '' };
};
A.openNotif = d => { const n = DB.notifications.find(x => x.id === d.id); if (!n) return; n.read = true; saveDB(); if (n.go) go(n.go.v, { id: n.go.id, tab: n.go.tab, f: n.go.f }); else closeModal(); };
A.readAll = () => { DB.notifications.forEach(n => { if (n.userId === S.user.id) n.read = true; }); saveDB(); render(); toast(t('All notifications marked as read')); };

MODALS.account = () => {
  const u = S.user, theme = document.documentElement.dataset.theme || 'system';
  const pr = PREFS();
  return { title: t('Account'), drawer: true,
    body: `<div class="stack">
      <div class="row">${avatar(u.name, 'lg')}<div style="min-width:0"><div class="h3">${esc(u.name)}</div><div class="small muted" style="overflow-wrap:anywhere">${esc(t(u.title || 'Patient'))} · ${esc(u.email)}</div></div></div>
      ${u.prc ? `<div class="callout green">${ic('shield-check')}<span class="txt">PRC license ${esc(u.prc.toLowerCase())}. Your profile is visible to the AYO network.</span></div>` : ''}
      <div class="field"><span class="label" id="ap-l">${t('Appearance')}</span><div class="seg-ctl full" role="group" aria-labelledby="ap-l">${[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button data-a="theme" data-t="${k}" aria-pressed="${theme === k}">${t(l)}</button>`).join('')}</div></div>
      ${switchRow({ id: 'ac-contrast', label: t('High contrast'), hint: t('Darker text and stronger borders.'), checked: pr.contrast === 'high', change: 'prefSwitch', data: 'data-k="contrast" data-on="high"' })}
      ${switchRow({ id: 'ac-data', label: t('Save mobile data'), hint: t('Turns off animations and stops demos from playing on their own.'), checked: pr.saver === 'on', change: 'prefSwitch', data: 'data-k="saver" data-on="on"' })}
      ${u.role === 'provider' ? switchRow({ id: 'ac-offline', label: 'Simulate no signal', hint: 'Demo of offline mode: notes save on this device and send when you switch this off.', checked: NET.simulated, change: 'simOffline' }) : ''}
      <div class="lockline">${ic(DEVICE === 'mobile' ? 'smartphone' : DEVICE === 'tablet' ? 'tablet' : 'monitor')}${esc(t({ mobile: 'Phone layout, chosen automatically for this device.', tablet: 'Tablet layout, chosen automatically for this device.', desktop: 'Desktop layout, chosen automatically for this device.' }[DEVICE]))}</div>
      <hr class="divider">
      <div class="stack" style="gap:8px">
        <button class="btn block" data-a="replayIntro">${ic('refresh-cw')}${t('Replay opening animation')}</button>
        <button class="btn block" data-a="modal" data-m="confirm" data-ttl="${esc(t('Reset demo data?'))}" data-msg="${esc(t('All demo records return to their starting state. Changes you made in this browser will be lost.'))}" data-ok="${esc(t('Reset demo data'))}" data-act="resetDemo">${ic('history')}${t('Reset demo data')}</button>
        <button class="btn block danger" data-a="logout">${ic('log-out')}${t('Sign out and switch account')}</button>
      </div>
      <p class="small muted">${t('Prototype with synthetic records only. Demo changes are kept in this browser.')}</p></div>` };
};
A.theme = d => { const t = d.t; if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; try { localStorage.setItem('ayo-theme', t); } catch (e) { } render(); };
A.logout = () => { clearToasts(); if (S.user && S.user.role === 'provider' && (DB.outbox || []).length && !NET.online) return toast('You have notes waiting to send. Reconnect before signing out so nothing is lost.', 'err'); audit('Signed out'); saveDB(); S.user = null; S.modal = null; setLang(PREFS().lang || LANG); go('login'); toast(t('Signed out')); };
A.resetDemo = () => { const id = S.user && S.user.id; resetDB(); S.user = id ? user(id) : null; S.modal = null; go(homeView()); toast(t('Demo data reset')); };

MODALS.confirm = m => ({ title: m.ttl, body: `<p>${esc(m.msg)}</p>`,
  foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" data-a="${m.act}" data-id="${m.id || ''}" autofocus>${esc(m.ok)}</button>` });

/* Secure messages — care channel (patient + team) and clinical channel (clinicians only) */
function threadHTML(pid, channel) {
  if (channel === 'clinical' && S.user.role === 'patient') return unauthorized();
  const msgs = DB.messages.filter(m => m.patientId === pid && m.channel === channel).sort((a, b) => a.at.localeCompare(b.at));
  return `<div class="msgs" id="msgs">${msgs.length ? msgs.map(m => { const me = m.from === S.user.id; return `<div class="msg ${me ? 'me' : 'them'}">${me ? '' : `<div class="by">${esc(nameOf(m.from))}${user(m.from) && user(m.from).caregiver ? ' · ' + esc(t(user(m.from).relation || 'Family member')) : ''}</div>`}${esc(m.text)}<div class="at">${fmtStamp(m.at)}</div></div>`; }).join('') : `<p class="small muted" style="text-align:center;padding:24px">${channel === 'care' ? t('No messages yet. Messages here are visible only to the patient, family members they allow, and the care team.') : 'No messages yet. Messages here are visible only to the referring physician and treating therapist.'}</p>`}</div>
  <form class="composer" data-submit="sendMsg" data-pid="${pid}" data-ch="${channel}"><label class="sr" for="msgbox">${t('Message')}</label><input id="msgbox" class="input" name="text" placeholder="${esc(t('Write a message'))}" autocomplete="off" required><button class="btn primary icon" aria-label="${esc(t('Send'))}">${ic('send')}</button></form>`;
}
F.sendMsg = f => {
  const text = f.elements.text.value.trim(); if (!text) return;
  const pid = f.dataset.pid, ch = f.dataset.ch;
  if (!['self', 'full'].includes(accessLevel(S.user, pid)) || (S.user.role === 'patient' && !can('message'))) { toast(t('You can’t message about this patient.'), 'err'); return; }
  DB.messages.push({ id: uid('m'), patientId: pid, channel: ch, from: S.user.id, text, at: new Date().toISOString() });
  const r = referralOf(pid); const pu = patientUser(pid);
  const recips = ch === 'care' ? [r && r.providerId, pu && pu.id] : [r && r.providerId, r && r.physicianId];
  recips.filter(x => x && x !== S.user.id).forEach(x => notify(x, `New message from ${S.user.name}${ch === 'clinical' ? ' about ' + patient(pid).name : ''}`, { v: user(x).role === 'patient' ? 'p_messages' : user(x).role === 'physician' ? 'd_messages' : 't_messages', id: pid }));
  saveDB(); onNext(() => { const b = $('#msgs'); if (b) b.scrollTop = b.scrollHeight; const i = $('#msgbox'); if (i) i.focus(); }); render();
};

/* Exercise demonstration — the AYO character performs it */
const DEMOS = {
  sts: [{ at: 0, pose: POSE.SEAT }, { at: 500, pose: POSE.SEAT }, { at: 900, pose: POSE.LEAN, ease: 'sine' }, { at: 1250, pose: POSE.MID, ease: 'in' }, { at: 1650, pose: POSE.STAND_C, ease: 'out' }, { at: 2300, pose: POSE.STAND_C }, { at: 2800, pose: POSE.MID, ease: 'io' }, { at: 3300, pose: POSE.SEAT, ease: 'out' }],
  squat: [{ at: 0, pose: POSE.STAND_C }, { at: 400, pose: POSE.STAND_C }, { at: 1300, pose: POSE.SQUAT, ease: 'io' }, { at: 1700, pose: POSE.SQUAT }, { at: 2600, pose: POSE.STAND_C, ease: 'io' }],
  march: [{ at: 0, pose: POSE.STAND_C }, { at: 700, pose: POSE.MARCH, ease: 'io' }, { at: 1100, pose: POSE.MARCH }, { at: 1800, pose: POSE.STAND_C, ease: 'io' }],
  reach: [{ at: 0, pose: POSE.STAND_C }, { at: 300, pose: POSE.STAND_C }, { at: 1500, pose: POSE.REACH, ease: 'io' }, { at: 1900, pose: POSE.REACH }, { at: 3000, pose: POSE.STAND_C, ease: 'io' }],
  heel: [{ at: 0, pose: POSE.LIE }, { at: 400, pose: POSE.LIE }, { at: 1500, pose: POSE.LIE_HEEL, ease: 'io' }, { at: 2300, pose: POSE.LIE_HEEL }, { at: 3400, pose: POSE.LIE, ease: 'io' }],
  slr: [{ at: 0, pose: POSE.LIE_SLR0 }, { at: 400, pose: POSE.LIE_SLR0 }, { at: 1400, pose: POSE.LIE_SLR1, ease: 'io' }, { at: 1900, pose: POSE.LIE_SLR1 }, { at: 3100, pose: POSE.LIE_SLR0, ease: 'io' }],
  bridge: [{ at: 0, pose: POSE.LIE_BR0 }, { at: 400, pose: POSE.LIE_BR0 }, { at: 1300, pose: POSE.LIE_BR1, ease: 'io' }, { at: 2200, pose: POSE.LIE_BR1 }, { at: 3200, pose: POSE.LIE_BR0, ease: 'io' }],
  quad: [{ at: 0, pose: POSE.LIE }, { at: 500, pose: POSE.LIE }, { at: 1000, pose: POSE.LIE_QUAD, ease: 'out' }, { at: 2600, pose: POSE.LIE_QUAD }, { at: 3200, pose: POSE.LIE, ease: 'io' }],
  ptilt: [{ at: 0, pose: POSE.LIE_BR0 }, { at: 500, pose: POSE.LIE_BR0 }, { at: 1300, pose: POSE.LIE_PT1, ease: 'io' }, { at: 2600, pose: POSE.LIE_PT1 }, { at: 3400, pose: POSE.LIE_BR0, ease: 'io' }],
  ankle: [{ at: 0, pose: POSE.LIE_ANK0 }, { at: 700, pose: POSE.LIE_ANK1, ease: 'io' }, { at: 1000, pose: POSE.LIE_ANK1 }, { at: 1700, pose: POSE.LIE_ANK0, ease: 'io' }, { at: 2000, pose: POSE.LIE_ANK0 }],
  tandem: [{ at: 0, pose: POSE.STAND_C }, { at: 900, pose: POSE.TANDEM, ease: 'io' }, { at: 1800, pose: POSE.TANDEM_L, ease: 'sine' }, { at: 2900, pose: POSE.TANDEM_R, ease: 'sine' }, { at: 3800, pose: POSE.TANDEM, ease: 'sine' }, { at: 4300, pose: POSE.TANDEM }, { at: 5200, pose: POSE.STAND_C, ease: 'io' }],
  pend: [{ at: 0, pose: POSE.PEND_A }, { at: 900, pose: POSE.PEND_B, ease: 'sine' }, { at: 1800, pose: POSE.PEND_A, ease: 'sine' }],
  kext: [{ at: 0, pose: POSE.SEAT }, { at: 400, pose: POSE.SEAT }, { at: 1400, pose: POSE.KEXT, ease: 'io' }, { at: 2400, pose: POSE.KEXT }, { at: 3400, pose: POSE.SEAT, ease: 'io' }],
  heelr: [{ at: 0, pose: POSE.HOLD }, { at: 400, pose: POSE.HOLD }, { at: 1200, pose: POSE.RISE, ease: 'io' }, { at: 2000, pose: POSE.RISE }, { at: 2900, pose: POSE.HOLD, ease: 'io' }],
  smarch: [{ at: 0, pose: POSE.SEAT }, { at: 600, pose: POSE.SMARCH, ease: 'io' }, { at: 900, pose: POSE.SMARCH }, { at: 1500, pose: POSE.SEAT, ease: 'io' }, { at: 1800, pose: POSE.SEAT }],
  wpu: [{ at: 0, pose: POSE.WPU0 }, { at: 400, pose: POSE.WPU0 }, { at: 1400, pose: POSE.WPU1, ease: 'io' }, { at: 1900, pose: POSE.WPU1 }, { at: 2900, pose: POSE.WPU0, ease: 'io' }]
};
const CHAIR_DEMOS = ['sts', 'kext', 'smarch'];
function playDemo(svgId, key) {
  const track = DEMOS[key]; const len = track[track.length - 1].at; const t0 = performance.now();
  const svg = document.getElementById(svgId); if (!svg) return;
  if (REDUCED || (document.documentElement.dataset.saver === 'on' && !S.demoPlay)) { setPose(svg, track[Math.floor(track.length / 2)].pose); return; }
  const frame = now => { const s = document.getElementById(svgId); if (!s) return; setPose(s, poseAt(track, (now - t0) % (len + 300), 40)); requestAnimationFrame(frame); };
  requestAnimationFrame(frame);
}
MODALS.exercise = m => {
  const ex = exercise(m.ex); const h = m.hid ? DB.hep.find(x => x.id === m.hid) : null;
  if (ex.demo) onNext(() => playDemo('demo-fig', ex.demo));
  const saver = document.documentElement.dataset.saver === 'on' && !S.demoPlay;
  return { title: ex.name, sub: esc(ex.area) + ' · ' + esc(h ? h.dose : ex.dose),
    body: `<div class="stack">
      <div class="demo-stage">
        ${ex.demo ? `<div style="width:min(100%,320px)">${figureMarkup('demo-fig', { label: ex.name, shadow: true, chair: CHAIR_DEMOS.includes(ex.demo), wall: ex.demo === 'wpu', table: ex.demo === 'pend' })}</div>${saver ? `<button class="btn sm" data-a="playDemo" data-ex="${ex.id}" data-hid="${h ? h.id : ''}">${ic('play')}${t('Play demonstration')}</button>` : ''}` : `<div class="empty" style="padding:20px"><div class="ic">${ic('dumbbell')}</div><b>${t('Demonstration not added yet')}</b><p class="small">${t('Your therapist will show you this exercise during your visit.')}</p></div>`}
      </div>
      ${LANG !== 'en' && S.user.role === 'patient' ? `<p class="small muted">${t('Steps are shown in English until a reviewed translation is ready.')}</p>` : ''}
      <ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px">${ex.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="callout amber">${ic('triangle-alert')}<span class="txt">${t('Stop and tell your therapist if you feel sharp pain, dizziness, or shortness of breath.')}</span></div></div>`,
    foot: h && S.user.role === 'patient' && can('exercises') ? `<button class="btn primary" data-a="toggleEx" data-id="${h.id}">${ic('check')}${doneToday(h.id) ? t('Mark as not done') : t('Mark as done today')}</button>` : `<button class="btn" data-a="close">${t('Close')}</button>` };
};
function doneToday(hid) { const h = DB.hep.find(x => x.id === hid); return DB.hepLog.some(l => l.hepId === hid && l.patientId === h.patientId && l.day === dayKey(new Date().toISOString())); }
A.toggleEx = d => {
  const h = DB.hep.find(x => x.id === d.id); if (!h || accessLevel(S.user, h.patientId) !== 'self' || !can('exercises')) return;
  const k = dayKey(new Date().toISOString()); const i = DB.hepLog.findIndex(l => l.hepId === h.id && l.patientId === h.patientId && l.day === k);
  if (i >= 0) { DB.hepLog.splice(i, 1); toast(t('Marked as not done')); } else { DB.hepLog.push({ patientId: h.patientId, hepId: h.id, day: k, by: S.user.id }); toast(t('{name} done. Nice work.', { name: exercise(h.exId).name })); }
  saveDB(); S.modal = null; render();
};

/* Reports */
MODALS.report = m => {
  const r = DB.reports.find(x => x.id === m.id); const p = patient(r.patientId);
  const lvl = accessLevel(S.user, r.patientId);
  if (lvl === 'none' || (lvl === 'self' && !r.released)) return { title: t('Not available'), body: unauthorized() };
  audit('Viewed report: ' + r.title, r.patientId);
  const plan = DB.plans[r.patientId];
  const rows = plan ? plan.measures.map(k => { const s = measureSeries(r.patientId, k); if (!s.length) return ''; const d = MEASURE_DEFS[k]; return `<tr><td>${esc(S.user.role === 'patient' ? t(d.friendly) : d.label)}</td><td class="num">${s[0].v}${d.unit}</td><td class="num"><b>${s[s.length - 1].v}${d.unit}</b></td><td class="num">${plan.targets[k] != null ? plan.targets[k] + d.unit : t('Not set')}</td></tr>`; }).join('') : '';
  return { title: r.title, wide: true, sub: esc(p.name) + ' · ' + esc(t('Prepared by {name}', { name: nameOf(r.by) })) + ' · ' + fmtDate(r.at),
    body: `<div class="stack"><p>${esc(r.summary)}</p>${rows ? `<div class="card table-wrap"><table class="tbl"><thead><tr><th>${t('Measure')}</th><th>${t('Start')}</th><th>${t('Latest')}</th><th>${t('Goal')}</th></tr></thead><tbody>${rows}</tbody></table></div>` : ''}
      <p class="small muted">${t('Measurements were recorded by the treating therapist during visits. Synthetic demo record.')}</p></div>`,
    foot: `<button class="btn" data-a="copyReport" data-id="${r.id}">${ic('copy')}${t('Copy summary')}</button><button class="btn primary" data-a="close">${t('Done')}</button>` };
};
/* Copies a plain-text version. Printing is left to the device's own share or print menu. */
A.copyReport = d => {
  const r = DB.reports.find(x => x.id === d.id); if (!r) return; const lvl = accessLevel(S.user, r.patientId); if (lvl === 'none' || (lvl === 'self' && !r.released)) return;
  const plan = DB.plans[r.patientId];
  const lines = [r.title, patient(r.patientId).name + ', prepared by ' + nameOf(r.by) + ', ' + fmtDate(r.at), '', r.summary, ''].concat(plan ? plan.measures.map(k => { const s = measureSeries(r.patientId, k); if (!s.length) return null; const m = MEASURE_DEFS[k]; return `${m.label}: start ${s[0].v}${m.unit}, latest ${s[s.length - 1].v}${m.unit}${plan.targets[k] != null ? ', goal ' + plan.targets[k] + m.unit : ''}`; }).filter(Boolean) : []);
  const done = () => toast(t('Summary copied')); const fail = () => toast(t('Copying is blocked here. Select the text to copy it.'), 'err');
  try { navigator.clipboard.writeText(lines.join('\n')).then(done, fail); } catch (e) { fail(); }
  audit('Copied report: ' + r.title, r.patientId); saveDB();
};

/* Access history: who opened this record */
MODALS.access = m => {
  const lvl = accessLevel(S.user, m.id); if (lvl === 'none' || lvl === 'preview') return { title: t('Access history'), body: unauthorized() };
  const list = DB.audit.filter(a => a.patientId === m.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  return { title: t('Access history'), drawer: true, sub: esc(t('Every view and change to this record is logged.')),
    body: list.length ? `<div class="list" style="margin:0 -20px">${list.map(a => `<div class="li static">${avatar(nameOf(a.userId), 'sm')}<span class="grow"><span class="t" style="display:block;white-space:normal">${esc(nameOf(a.userId))}</span><span class="s" style="display:block;white-space:normal">${esc(a.action)} · ${fmtStamp(a.at)}</span></span></div>`).join('')}</div>` : empty('history', t('No access recorded yet')) };
};

/* Document upload (metadata only in the prototype) */
MODALS.upload = m => ({ title: t('Upload a document'), sub: esc(t('Lab results, referral letters, imaging reports or PhilHealth forms.')),
  body: `<form id="upf" class="stack" data-submit="upload" data-pid="${m.pid}" novalidate>
    <div class="field"><label for="upfile">${t('File')}</label><input id="upfile" class="input" type="file" name="file" accept=".pdf,.jpg,.jpeg,.png" required style="padding-top:8px"><span class="hint">${t('PDF, JPG or PNG up to 10 MB. In this prototype only the file name is saved; nothing leaves your device.')}</span><span class="err">${t('Choose a file to upload.')}</span></div>
    ${S.user.role !== 'patient' ? field({ name: 'vis', label: 'Who can see it', options: [{ v: 'shared', l: 'Patient and care team' }, { v: 'clinical', l: 'Clinicians only' }], value: 'shared', required: true }) : ''}
  </form>`,
  foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="upf">${ic('upload')}${t('Upload')}</button>` });
F.upload = f => {
  const fd = validate(f); if (!fd) return; const file = fd.get('file'); const pid = f.dataset.pid;
  if (!['self', 'full'].includes(accessLevel(S.user, pid))) return toast(t('You can’t add documents to this record.'), 'err');
  if (file.size > 10 * 1048576) return toast(t('That file is larger than 10 MB.'), 'err');
  const size = file.size > 1048576 ? (file.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(file.size / 1024)) + ' KB';
  DB.documents.push({ id: uid('doc'), patientId: pid, name: file.name, size, by: S.user.id, at: new Date().toISOString(), vis: fd.get('vis') || 'shared' });
  logEvent(pid, 'doc', `${S.user.name} uploaded ${file.name}`, ['patient', 'physician', 'provider'], 'paperclip', 'blue');
  audit('Uploaded document ' + file.name, pid);
  const r = referralOf(pid); if (r && S.user.role === 'patient') [r.providerId, r.physicianId].forEach(x => x && notify(x, `${S.user.name} uploaded ${file.name}`, null));
  saveDB(); closeModal(); toast(t('Uploaded {name}', { name: file.name }));
};
function docList(pid) {
  const lvl = accessLevel(S.user, pid);
  const docs = DB.documents.filter(d => d.patientId === pid && (lvl === 'self' ? d.vis === 'shared' : true)).sort((a, b) => b.at.localeCompare(a.at));
  if (!docs.length) return empty('paperclip', t('No documents yet'), t('Uploaded files will be listed here.'));
  return `<div class="list">${docs.map(d => `<div class="li static"><span class="avatar grey sm">${ic('file-text')}</span><span class="grow"><span class="t" style="display:block">${esc(d.name)}</span><span class="s" style="display:block">${esc(d.size)} · ${esc(nameOf(d.by))} · ${fmtDate(d.at)}</span></span>${lvl !== 'self' ? badge(d.vis === 'shared' ? 'Shared with patient' : 'Clinicians only', d.vis === 'shared' ? 'b-blue' : 'b-grey') : ''}<button class="btn ghost icon sm" data-a="fakeDownload" data-n="${esc(d.name)}" aria-label="${esc(t('Download') + ' ' + d.name)}">${ic('download')}</button></div>`).join('')}</div>`;
}
A.fakeDownload = d => toast(t('Demo file. Nothing to download for “{name}”', { name: d.n }), 'info');

function timelineHTML(pid, limit = 50) {
  const ev = visibleEvents(S.user, pid).slice(0, limit);
  if (!ev.length) return empty('history', t('Nothing here yet'), t('Referral, visits and updates will appear in order.'));
  return `<ol class="timeline">${ev.map(e => `<li><span class="ic ${e.tone || ''}">${ic(e.icon || 'circle-dot')}</span><div><div style="font-size:14px">${esc(eventT(e.text))}</div><div class="meta">${fmtStamp(e.at)}</div></div></li>`).join('')}</ol>`;
}
function progressChart(pid, key, friendly = false) {
  const s = measureSeries(pid, key); const d = MEASURE_DEFS[key]; const plan = DB.plans[pid];
  if (!s.length) return empty('trending-up', t('No measurements yet'), t('They appear after the therapist records a session.'));
  return lineChart({ labels: s.map(x => x.label), series: [{ values: s.map(x => x.v) }], unit: d.unit.trim() === '°' ? '°' : d.unit, target: plan && plan.targets[key] != null ? plan.targets[key] : null, title: (friendly ? t(d.friendly) : d.label), min: key === 'pain' ? 0 : null, max: key === 'pain' ? 10 : null });
}
function trendText(pid, key) {
  const s = measureSeries(pid, key); if (s.length < 2) return '';
  const d = MEASURE_DEFS[key], a = s[0].v, b = s[s.length - 1].v, diff = Math.round((b - a) * 10) / 10;
  const good = d.better === 'up' ? diff > 0 : diff < 0;
  return `<span class="badge ${good ? 'b-green' : diff === 0 ? 'b-grey' : 'b-amber'} nodot">${esc(t('{v} since start', { v: (diff > 0 ? '+' : '') + diff + d.unit.trim() }))}</span>`;
}

A.playDemo = d => { S.demoPlay = true; openModal('exercise', { ex: d.ex, hid: d.hid || null }); setTimeout(() => { S.demoPlay = false; }, 50); };
