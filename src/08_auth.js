/* ═══════════ AUTHENTICATION ═══════════
   People sign in with email and password; the app routes by account type. Demo accounts are one-tap shortcuts. */
const DEMO_LOGINS = { patient: 'ramon@demo.ayo', family: 'joy@demo.ayo', physician: 'pybanez@demo.ayo', provider: 'krosales@demo.ayo', clinic: 'frontdesk@demo.ayo', admin: 'admin@demo.ayo' };
const ROLE_OPTS = [
  ['patient', 'Patient', 'heart-pulse'],
  ['family', 'Family member', 'users'],
  ['physician', 'Physician', 'stethoscope'],
  ['provider', 'Therapist', 'activity'],
  ['clinic', 'Clinic front desk', 'building-2'],
  ['admin', 'AYO network team', 'network']
];
function langControl() {
  return `<div class="seg-ctl lang-ctl" role="group" aria-label="${esc(t('Language'))}">${LANGS.map(([k, l]) => `<button data-a="setLang" data-l="${k}" aria-pressed="${LANG === k}" lang="${k === 'en' ? 'en' : k === 'fil' ? 'fil' : 'ceb'}">${l}</button>`).join('')}</div>`;
}
function viewLogin() {
  const role = S.loginRole;
  return `<div class="auth"><div class="auth-card glass view stack-lg">
    <div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">${brandTile(60)}${langControl()}</div>
    <div><h1 class="h2">${t('Sign in to AYO')}</h1><p class="muted small" style="margin-top:4px">${t('Home rehab and care in Cebu City')}</p></div>
    <form class="stack" data-submit="login" novalidate>
      ${field({ name: 'email', label: t('Email'), type: 'email', value: S.loginEmail || DEMO_LOGINS[role] || '', required: true, err: t('This field is required.'), attrs: 'autocomplete="username"' })}
      ${field({ name: 'password', label: t('Password'), type: 'password', value: 'demo1234', required: true, attrs: 'autocomplete="current-password"', err: t('Enter your password.') })}
      <button class="btn primary lg block">${ic('log-in')}${t('Sign in')}</button>
    </form>
    <button class="btn ghost block" data-a="startReg">${ic('user-plus')}${t('New patient? Create an account')}</button>
    <div class="stack" style="gap:10px">
      <span class="label">${t('Try a demo account')}</span>
      <div class="demo-grid" role="group" aria-label="${esc(t('Try a demo account'))}">${ROLE_OPTS.map(([k, l, i]) => `<button class="role-opt" aria-pressed="${role === k}" data-a="pickRole" data-r="${k}">${ic(i)}<span>${t(l)}</span></button>`).join('')}</div>
      <p class="small muted">${t('Prototype with synthetic records. No real patient data.')}</p>
      <div class="row small muted" style="justify-content:space-between;flex-wrap:wrap"><button class="btn ghost sm" data-a="replayIntro">${ic('refresh-cw')}${t('Replay intro')}</button><span class="num">${ic('phone')} 0949 166 8104</span></div>
    </div></div></div>`;
}
A.pickRole = d => { S.loginRole = d.r; S.loginEmail = DEMO_LOGINS[d.r]; render(); const b = $(`.role-opt[data-r="${d.r}"]`); if (b) b.focus(); };
I.setLangDummy = () => { };
F.login = f => {
  const fd = validate(f, { email: isEmail, password: v => v.length < 6 ? t('Passwords have at least 6 characters.') : '' }); if (!fd) return;
  const u = DB.users.find(x => x.email.toLowerCase() === fd.get('email').trim().toLowerCase());
  if (!u) { const fl = f.elements.email.closest('.field'); fl.classList.add('invalid'); fl.querySelector('.err').textContent = t('No AYO account uses this email.'); return toast(t('Check your email address.'), 'err'); }
  if (u.caregiver && !careGrant(u)) return toast(t('Your access to this patient’s care has ended. Ask them to invite you again.'), 'err');
  clearToasts(); S.user = u; S.loginEmail = ''; S.editCheckin = false; S.justRated = null;
  if (u.role === 'patient') setLang(u.lang || LANG, false); else setLang('en', false);
  audit('Signed in'); saveDB(); runReminders(); go(homeView()); toast(t('Welcome, {name}', { name: firstName(u.name) }));
};

/* ─── Patient onboarding: account → verify → about you → emergency contact → health → consent ─── */
const REG_STEPS = ['Create your account', 'Verify your number', 'About you', 'Emergency contact', 'Health and goals', 'Consent'];
A.startReg = () => { S.reg = { step: 0, data: {} }; go('register'); };
A.regBack = () => { if (S.reg.step === 0) go('login'); else { S.reg.step--; render(); } };
function viewRegister() {
  const st = S.reg.step, d = S.reg.data; let body = '';
  const req = { required: true, err: t('This field is required.') };
  if (st === 0) body = `${field(Object.assign({ name: 'name', label: t('Full name'), value: d.name, attrs: 'autocomplete="name"' }, req))}
    ${field(Object.assign({ name: 'phone', label: t('Mobile number'), type: 'tel', value: d.phone, placeholder: '0917 123 4567', hint: t('We’ll text a verification code.') }, req))}
    ${field(Object.assign({ name: 'email', label: t('Email'), type: 'email', value: d.email }, req))}
    ${field(Object.assign({ name: 'password', label: t('Create a password'), type: 'password', hint: t('At least 8 characters.') }, req))}`;
  if (st === 1) body = `<p>${t('Enter the 6-digit code sent to')} <b class="num">${esc(d.phone)}</b>.</p><div class="otp" role="group" aria-label="${esc(t('Verification code'))}">${[0, 1, 2, 3, 4, 5].map(i => `<input inputmode="numeric" maxlength="1" aria-label="${i + 1}" data-input="otp" name="o${i}" ${i === 0 ? 'autofocus' : ''}>`).join('')}</div><p class="small muted">${t('Demo: any six digits work.')} <button type="button" class="btn ghost sm" data-a="resend">${t('Resend code')}</button></p>`;
  if (st === 2) body = `<div class="grid2">${field(Object.assign({ name: 'dob', label: t('Date of birth'), type: 'date', value: d.dob, attrs: `max="${new Date().toISOString().slice(0, 10)}"` }, req))}${field(Object.assign({ name: 'sex', label: t('Sex'), options: [{ v: 'Female', l: t('Female') }, { v: 'Male', l: t('Male') }], value: d.sex }, req))}</div>
    ${field(Object.assign({ name: 'line', label: t('House number and street'), value: d.line, hint: t('Where your therapist will visit.') }, req))}
    <div class="grid2">${field(Object.assign({ name: 'brgy', label: t('Barangay'), value: d.brgy }, req))}${field(Object.assign({ name: 'city', label: t('City'), value: d.city || 'Cebu City' }, req))}</div>`;
  if (st === 3) body = `<p class="muted small">${t('Someone we can call if we can’t reach you or there’s an emergency during a visit.')}</p>${field(Object.assign({ name: 'ename', label: t('Name'), value: d.ename }, req))}<div class="grid2">${field(Object.assign({ name: 'erel', label: t('Relationship'), options: ['Spouse', 'Son', 'Daughter', 'Parent', 'Sibling', 'Caregiver', 'Friend', 'Other'].map(v => ({ v, l: t(v) })), value: d.erel }, req))}${field(Object.assign({ name: 'ephone', label: t('Mobile number'), type: 'tel', value: d.ephone }, req))}</div>`;
  if (st === 4) body = `${field({ name: 'history', label: t('Health conditions'), type: 'textarea', rows: 2, value: d.history, placeholder: t('For example: knee surgery last month, high blood pressure'), required: true, err: t('Tell us briefly why you need care, or write “none”.') })}
    <div class="grid2">${field({ name: 'meds', label: t('Medicines you take'), value: d.meds })}${field({ name: 'allergies', label: t('Allergies'), value: d.allergies })}</div>
    <div class="field"><span class="label">${t('What would you like to be able to do again?')}</span><div class="chips">${['Walk without help', 'Climb stairs', 'Get up from a chair', 'Go back to work', 'Play sports', 'Take care of myself'].map(g => `<label class="chip"><input type="checkbox" name="gl" value="${g}" ${(d.gl || []).includes(g) ? 'checked' : ''}>${t(g)}</label>`).join('')}</div></div>
    ${field(Object.assign({ name: 'referral', label: t('Do you have a doctor’s referral?'), options: ['Yes, I’ll upload it', 'My doctor will send it to AYO', 'Not yet'].map(v => ({ v, l: t(v) })), value: d.referral }, req))}
    ${field({ name: 'heard', label: t('How did you hear about AYO?'), options: CHANNELS.map(v => ({ v, l: t(v === 'Physician' ? 'My doctor' : v) })), value: d.heard })}`;
  if (st === 5) body = `<div class="stack">
    <label class="check field check-wrap"><input type="checkbox" name="privacy" required ${d.privacy ? 'checked' : ''}><span><b>${t('I agree to AYO’s privacy notice.')}</b> ${t('AYO collects my health information to coordinate my care, shares it only with the doctors and therapists involved, and protects it under the Data Privacy Act of 2012.')}</span></label>
    <label class="check"><input type="checkbox" name="share" ${d.share !== false ? 'checked' : ''}><span>${t('Share my progress with my referring doctor.')} <span class="muted">${t('You can change this anytime.')}</span></span></label>
    <label class="check field check-wrap"><input type="checkbox" name="terms" required><span>${t('I agree to the terms of use and understand AYO is not for emergencies.')}</span></label></div>`;
  return `<div class="auth"><div class="auth-card glass view stack-lg">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><button class="btn ghost sm" data-a="regBack" style="margin-left:-8px">${ic('chevron-left')}${st === 0 ? t('Sign in') : t('Back')}</button><span class="small muted num">${esc(t('Step {n} of {total}', { n: st + 1, total: REG_STEPS.length }))}</span></div>
    <div class="steps-dots" aria-hidden="true">${REG_STEPS.map((_, i) => `<span class="${i <= st ? 'on' : ''}"></span>`).join('')}</div>
    ${st === 0 ? langControl() : ''}
    <div><h1 class="h2">${t(REG_STEPS[st])}</h1></div>
    <form class="stack reg-step" data-submit="regStep" novalidate>${body}<button class="btn primary lg block">${st === REG_STEPS.length - 1 ? t('Create account') : t('Continue')}</button></form>
  </div></div>`;
}
I.otp = el => { el.value = el.value.replace(/\D/g, '').slice(0, 1); if (el.value) { const n = el.nextElementSibling; if (n) n.focus(); } };
document.addEventListener('keydown', e => { if (e.key === 'Backspace' && e.target.dataset && e.target.dataset.input === 'otp' && !e.target.value) { const p = e.target.previousElementSibling; if (p) { p.focus(); p.value = ''; } } });
document.addEventListener('paste', e => { if (e.target.dataset && e.target.dataset.input === 'otp') { const v = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (v.length > 1) { e.preventDefault(); $$('.otp input').forEach((i, k) => i.value = v[k] || ''); } } });
A.resend = () => toast(t('A new code was sent (demo)'));
F.regStep = f => {
  const st = S.reg.step, d = S.reg.data;
  if (st === 1) { const code = $$('.otp input', f).map(i => i.value).join(''); if (code.length !== 6) return toast(t('Enter all 6 digits.'), 'err'); S.reg.step++; return render(); }
  const checks = st === 0 ? { phone: isPHMobile, email: v => isEmail(v) || (DB.users.some(u => u.email.toLowerCase() === v.toLowerCase()) ? t('An account with this email already exists.') : ''), password: v => v.length < 8 ? t('Use at least 8 characters.') : '' }
    : st === 2 ? { dob: v => new Date(v) > new Date() ? t('Date of birth can’t be in the future.') : '' } : st === 3 ? { ephone: isPHMobile } : {};
  if (st === 5) { $$('.check-wrap', f).forEach(w => { const i = $('input', w); w.classList.toggle('invalid', !i.checked); }); if (!f.elements.privacy.checked || !f.elements.terms.checked) return toast(t('Please agree to the privacy notice and terms to continue.'), 'err'); }
  const fd = validate(f, checks); if (!fd) return;
  for (const [k, v] of fd.entries()) if (k !== 'gl' && k !== 'password') d[k] = v;
  if (st === 4) d.gl = fd.getAll('gl');
  if (st === 5) { d.privacy = true; d.share = !!fd.get('share'); return finishReg(); }
  S.reg.step++; render();
};
function finishReg() {
  const d = S.reg.data, now = new Date().toISOString(), pid = uid('p'), id = uid('u');
  DB.patients.push({ id: pid, name: d.name.trim(), dob: d.dob, sex: d.sex, phone: d.phone, address: { line: d.line, brgy: d.brgy, city: d.city }, emergency: { name: d.ename, relation: d.erel, phone: d.ephone }, history: d.history, meds: d.meds || 'None listed', allergies: d.allergies || 'None listed', goals: (d.gl || []).join(', ') || 'To be discussed', consent: { privacy: true, share: d.share, at: now }, heardFrom: d.heard || 'Other', careCircle: [], demo: true, createdAt: now });
  const u = { id, role: 'patient', name: d.name.trim(), email: d.email.trim(), patientId: pid, lang: LANG };
  DB.users.push(u);
  DB.events.push({ id: uid('e'), patientId: pid, type: 'join', at: now, text: 'Joined AYO and gave privacy consent', vis: ['patient', 'physician', 'provider'], icon: 'user-plus', tone: 'blue' });
  notify(id, 'Welcome to AYO. Add your referral to get started.', { v: 'p_home' });
  S.user = u; audit('Created account', pid); saveDB(); S.reg = { step: 0, data: {} }; go('p_home'); toast(t('Account created'));
}

/* ═══════════ OPENING ANIMATION ═══════════
   The AYO logo becomes a person in a wheelchair (A legs, y torso and arm, O head; the A's dot is the front caster),
   who leans forward, pushes up to standing and reaches out for balance, then settles back into the logo.
   Frame-driven composition: every frame is a pure function of elapsed time, like a Remotion <Composition>. */
const K = 0.9;
const INTRO = [
  { at: 0, pose: POSE.LOGO }, { at: 420 * K, pose: POSE.LOGO },
  { at: 1100 * K, pose: POSE.W_SEAT, ease: 'io' },
  { at: 1280 * K, pose: POSE.W_SEAT },
  { at: 1540 * K, pose: POSE.W_LEAN, ease: 'sine' },
  { at: 1780 * K, pose: POSE.W_MID, ease: 'in' },
  { at: 2100 * K, pose: POSE.W_STAND, ease: 'back' },
  { at: 2380 * K, pose: POSE.W_BALANCE, ease: 'io' },
  { at: 2540 * K, pose: POSE.W_BALANCE },
  { at: 3080 * K, pose: POSE.LOGO, ease: 'io' }
];
function runSplash(done = () => { }) {
  const el = document.createElement('div');
  el.className = 'splash'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'AYO. Move better. Live better.');
  el.innerHTML = `<div class="stage">${figureMarkup('intro', { sheen: true, label: 'AYO', tone: 'white', chair: false, wheelchair: true, shadow: true })}<div class="tag" aria-hidden="true"><p class="tag-words"><span style="--i:0">Move</span> <span style="--i:1">better.</span> <span class="live" style="--i:2">Live</span> <span class="live" style="--i:3">better.</span></p><svg class="tag-curve" viewBox="0 0 300 40" preserveAspectRatio="none"><path d="M4 34 C 60 34, 70 30, 104 26 S 160 24, 186 16 S 250 6, 292 6" pathLength="1"/><circle cx="292" cy="6" r="6.5"/></svg></div></div><button class="btn sm skip" type="button">Skip</button>`;
  document.body.appendChild(el);
  const svg = $('#intro', el), tag = $('.tag', el), sheen = svg.querySelector('#intro-s');
  const groups = [['.f-A', '.f-dot'], ['.f-Y'], ['.f-head']];
  let finished = false, raf = 0;
  const finish = () => { if (finished) return; finished = true; cancelAnimationFrame(raf); el.classList.add('out'); setTimeout(() => { el.remove(); done(); }, 360); document.removeEventListener('keydown', finish); };
  $('.skip', el).addEventListener('click', finish); el.addEventListener('click', e => { if (e.target === el) finish(); }); document.addEventListener('keydown', finish);
  setPose(svg, POSE.LOGO);
  if (REDUCED) { tag.classList.add('on'); setTimeout(finish, 1100); return; }
  const END = INTRO[INTRO.length - 1].at, SHEEN0 = END - 80, SHEEN1 = SHEEN0 + 520, OUT = SHEEN1 + 240;
  const t0 = performance.now();
  const frame = now => {
    const ms = now - t0;
    setPose(svg, poseAt(INTRO, ms, 55));
    // letters arrive one by one: A, then y, then O
    if (ms < 520 * K) groups.forEach((sel, i) => { const p = EASE.out(clamp((ms - i * 90) / 300, 0, 1)); sel.forEach(c => { const e = svg.querySelector(c); e.style.opacity = p; e.style.transform = `translateY(${(1 - p) * 10}px)`; }); });
    else if (ms < 620 * K) groups.flat().forEach(c => { const e = svg.querySelector(c); e.style.opacity = ''; e.style.transform = ''; });
    if (ms > SHEEN0) { const p = EASE.io(clamp((ms - SHEEN0) / (SHEEN1 - SHEEN0), 0, 1)); const x = -80 + p * 460; sheen.setAttribute('x1', x); sheen.setAttribute('x2', x + 70); }
    if (ms > END - 40) tag.classList.add('on');
    if (ms > OUT + 1250) return finish();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}
A.replayIntro = () => { if (S.modal) dismissModal(); runSplash(); };

/* ═══════════ BOOT ═══════════ */
(function boot() {
  try { const t = localStorage.getItem('ayo-theme'); if (t && t !== 'system') document.documentElement.dataset.theme = t; } catch (e) { }
  loadDB();
  if (!DB.applications || !DB.payments || !DB.watchDays || !DB.alerts || !DB.calls || !DB.consults || !DB.sites || !DB.pharmacies || !DB.prescriptions || !DB.pharmacyOrders || !DB.deliveries || !DB.caseUpdates || !DB.caseComments || !DB.caseAcks || !DB.geoTelemetry) resetDB();
  applyPrefs();
  applyDevice();
  initNet();
  /* Installed as a phone app: register the service worker when served over the web (not from a local file) */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
  render();
  let rz = 0; const onSize = () => { clearTimeout(rz); rz = setTimeout(() => { if (applyDevice()) { S.navOpen = false; render(); } }, 150); };
  window.addEventListener('resize', onSize); window.addEventListener('orientationchange', onSize);
  let seen = false; try { seen = sessionStorage.getItem('ayo-intro') === '1'; sessionStorage.setItem('ayo-intro', '1'); } catch (e) { }
  if (!seen) runSplash();
  if (!window.lucide) console.warn('Icons failed to load');
})();
