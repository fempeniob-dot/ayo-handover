// Release 2: every new feature, every role. Run from tests/: node e2e_release2.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const ok = [], bad = []; const check = (n, c, extra = '') => (c ? ok : bad).push((c ? 'PASS ' : 'FAIL ') + n + (c || !extra ? '' : ' :: ' + extra));
const b = await chromium.launch();
const ctx = await b.newContext(devices['Pixel 7']); const page = await ctx.newPage();
page.on('pageerror', e => bad.push('PAGEERR ' + e.message));
const w = ms => page.waitForTimeout(ms), ev = s => page.evaluate(s);
const shot = (n, full = true) => page.screenshot({ path: path.join(shots, 'r2_' + n + '.png'), fullPage: full });
const noOverflow = async n => { const o = await ev('document.documentElement.scrollWidth - document.documentElement.clientWidth'); check(n + ': no sideways scroll', o <= 1, 'overflow ' + o + 'px'); };
const signIn = async email => { await ev("S.user && A.logout()"); await w(150); await page.fill('form[data-submit=login] input[name=email]', email); await page.click('form[data-submit=login] button'); await w(400); };
await page.goto('file://' + path.join(here, '../app/ayo-app.html')); await page.click('.splash .skip'); await w(500);
await ev("resetDB(); localStorage.removeItem('ayo-prefs'); applyPrefs(); render()"); await w(200);

// ── A1 language on sign-in
await page.click('.lang-ctl button[data-l=ceb]'); await w(200);
check('sign-in switches to Bisaya', (await page.innerText('.auth-card')).includes('Mo-sign in sa AYO'));
await shot('login_ceb', false);
await page.click('.lang-ctl button[data-l=en]'); await w(200);
check('sign-in back to English', (await page.innerText('.auth-card')).includes('Sign in to AYO'));
await noOverflow('sign-in');

// ── Patient: check-in, payment, rating, emergency, family, language, display
await signIn('ramon@demo.ayo');
check('patient lands on home', await ev('S.view') === 'p_home');
check('check-in card shown', await page.isVisible('form[data-submit=checkin]'));
check('balance due shown', (await page.innerText('#main')).includes('₱1,200'));
check('rating prompt shown', await page.isVisible('.rating-card'));
await shot('p_home');
await noOverflow('patient home');
await page.fill('#ck-pain', '8'); await ev("I.ckPain(document.querySelector('#ck-pain'))"); await page.click('button[data-a=ckTrend][data-k=worse]'); await page.click('form[data-submit=checkin] button:not([type=button])'); await w(300);
check('high pain shows safety message', (await page.innerText('#modal-root')).includes('911'));
check('therapist notified of check-in flag', await ev("DB.notifications.some(n => n.userId === 'u_pt1' && /Check-in flag for Ramon/.test(n.text))"));
await page.keyboard.press('Escape'); await w(150);
await page.click('.stars button[data-n="4"]'); await w(100); await page.click('#rate-send'); await w(250);
check('rating saved for AYO only', await ev("DB.ratings.some(r => r.patientId === 'p1' && r.score === 4 && r.by === 'u_pat1' && r.apptId === 'a5')"));
await page.click('button[data-m=pay]'); await w(250); await shot('p_pay', false);
await page.click('#payf label.choice:has(input[value=Maya])'); await page.click('#modal-root button[type=submit]'); await w(2000);
check('payment creates receipt', (await page.innerText('#modal-root')).includes('AYO-DEMO'));
check('balance cleared', await ev("balanceOf('p1').total") === 0);
await shot('p_receipt', false); await page.keyboard.press('Escape'); await w(150);
await page.click('.sos-btn'); await w(250);
check('emergency sheet shows 911 and contact', (await page.innerText('#modal-root')).includes('911') && (await page.innerText('#modal-root')).includes('Elena Cabahug'));
await shot('p_emergency', false); await page.keyboard.press('Escape');
await ev("go('p_care')"); await w(250);
check('week summary shown', /You did \d of 7 days/.test(await page.innerText('#main')));
check('exercise thumbnails show the AYO figure', await ev("document.querySelectorAll('.ex .thumb svg.figure').length") >= 2);
await shot('p_care'); await noOverflow('my care');
await ev("go('p_records',{tab:'payments'})"); await w(200); await noOverflow('payments tab');
check('payments tab lists receipts', await ev("document.querySelectorAll('#main .li').length") >= 4);
await ev("go('p_profile')"); await w(250);
check('family access lists Joy and Elena', (await page.innerText('#main')).includes('Joy Cabahug') && (await page.innerText('#main')).includes('Elena Cabahug'));
await shot('p_profile'); await noOverflow('profile');
await page.click('button[data-m=famInvite]'); await w(250);
await page.fill('#fif input[name=name]', 'Paolo Cabahug'); await page.selectOption('#fif select[name=relation]', 'Son'); await page.fill('#fif input[name=contact]', '0917 555 0188'); await page.click('#modal-root button[type=submit]'); await w(250);
check('family invite created', await ev("patient('p1').careCircle.some(c => c.name === 'Paolo Cabahug' && c.status === 'invited')"));
// switch: remove Joy's payment permission
await page.click('button[data-m=famEdit][data-i="0"]'); await w(250);
await page.uncheck('#fp-pay'); await page.click('#modal-root button[type=submit]'); await w(250);
check('family permission updated', await ev("patient('p1').careCircle[0].perms.pay") === false);
await page.click('.lang-pick button[data-l=fil]'); await w(250);
check('profile switch to Tagalog changes navigation', (await page.innerText('.bottomnav')).includes('Pangangalaga'));
await ev("go('p_home')"); await w(250); await shot('p_home_fil'); await noOverflow('home in Tagalog');
await ev("go('p_profile')"); await w(200);
await page.click('button[data-a=setPref][data-v=xl]'); await w(250);
for (const v of ['p_home', 'p_appts', 'p_care', 'p_records', 'p_profile']) { await ev(`go('${v}')`); await w(200); await noOverflow('extra large text ' + v); }
await ev("go('p_home')"); await w(200); await shot('p_home_xl');
await ev("go('p_profile')"); await w(200); await page.click('button[data-a=setPref][data-v=""]'); await page.click('.lang-pick button[data-l=en]'); await w(200);
await page.check('#pf-contrast'); await w(400); check('high contrast applied', await ev("document.documentElement.dataset.contrast") === 'high');
await shot('p_profile_contrast'); await page.uncheck('#pf-contrast'); await w(300);

// ── Family member
await signIn('joy@demo.ayo');
check('family member sees banner', (await page.innerText('#main')).includes('helping with Ramon'));
check('family without pay permission has no Pay button', !(await page.isVisible('button[data-m=pay]')));
await ev("go('p_profile')"); await w(200);
check('family profile shows permissions, not consent controls', (await page.innerText('#main')).includes('allows you to do') && !(await page.isVisible('#pf-share')));
await shot('f_profile'); await noOverflow('family profile');
check('family cannot change consent', await ev("(I.consentShare({checked:false}), patient('p1').consent.share)") === true);

// ── Therapist: trip, template, offline sign, earnings, route, flags
await page.setViewportSize({ width: 1024, height: 1300 });
await signIn('krosales@demo.ayo');
check('therapist overview shows check-in flag', (await page.innerText('#main')).includes('Lourdes Abellana') && await page.isVisible('.alert-card'));
await shot('t_overview'); await noOverflow('therapist overview');
const visit = await ev("myAppts().find(a => sameDay(a.start, new Date().toISOString()) && a.patientId === 'p1' && a.status !== 'completed').id");
await ev(`openModal('appt',{id:'${visit}'})`); await w(250);
await page.click('#modal-root button[data-m=tripStart]'); await w(250); await page.click('#tsf label.choice:has(input[value="10"])'); await page.click('#modal-root button[type=submit]'); await w(250);
check('trip started', await ev(`DB.appointments.find(a => a.id === '${visit}').trip.state`) === 'en-route');
await ev(`openModal('appt',{id:'${visit}'})`); await w(200); await page.click('#modal-root button[data-a=tripArrive]'); await w(250);
check('checked in', await ev(`!!DB.appointments.find(a => a.id === '${visit}').trip.arrivedAt`));
await ev(`openModal('appt',{id:'${visit}'})`); await w(200); await page.click('#modal-root button[data-a=tripCheckout]'); await w(400);
check('check out opens linked note', await ev('S.view') === 't_note' && await ev('S.p.f') === visit);
await page.selectOption('#tpl', 'tka'); await w(300);
check('template fills empty fields with prompts', /\[/.test(await page.inputValue('textarea[name=S]')));
check('dictation buttons added', await ev("document.querySelectorAll('#notef .mic').length") >= 4);
await page.click('#notef button.primary'); await w(250);
check('signing blocked while prompts remain', await ev('S.view') === 't_note' && !(await page.isVisible('#modal-root .modal')));
await shot('t_note_template');
for (const k of ['S', 'O', 'A', 'P', 'interventions']) await page.fill(`textarea[name=${k}]`, 'Walked to the gate with cane. Flexion 108.');
await page.fill('input[name=m_kneeFlex]', '108'); await w(1500);
check('autosave on device', (await page.innerText('#autosave')).includes('Saved on this device'));
await ev("openModal('account')"); await w(200); await page.check('#ac-offline'); await w(200); await page.keyboard.press('Escape'); await w(150);
check('offline banner shown', await page.isVisible('#netbar.off'));
await page.click('#notef button.primary'); await w(250); await page.click('#modal-root button[data-a=doSign]'); await w(400);
check('offline sign goes to outbox', await ev('DB.outbox.length') === 1 && await ev('S.view') === 't_records');
await shot('t_outbox');
await ev("openModal('account')"); await w(200); await page.uncheck('#ac-offline'); await w(400);
check('outbox sent on reconnect', await ev('DB.outbox.length') === 0 && await ev(`DB.appointments.find(a => a.id === '${visit}').status`) === 'completed');
await page.keyboard.press('Escape');
await ev("go('t_schedule')"); await w(300);
check('route card on schedule', await page.isVisible('.route-card'));
await shot('t_route'); await noOverflow('schedule with route');
await ev("go('t_earnings')"); await w(250);
check('earnings shows received amount', (await page.innerText('#main')).includes('₱'));
await shot('t_earnings'); await noOverflow('earnings');
await ev("go('t_patient',{id:'p2'})"); await w(250);
check('patient workspace shows check-in chart', (await page.innerText('#main')).includes('Daily check-ins'));
await ev("go('t_settings')"); await w(200); check('fees in settings', await page.isVisible('input[name=fee]'));

// ── Physician: digest and templates
await signIn('pybanez@demo.ayo');
check('digest card on overview', await page.isVisible('.digest-card'));
await page.click('.digest-card button[data-m=digest]'); await w(250); await shot('d_digest', false); await page.keyboard.press('Escape');
await ev("go('d_new')"); await w(250); await page.fill('input[name=name]', 'Rosario Tan');
await page.click('.template-bar .chip[data-id=tka]'); await w(200);
check('template fills clinical fields only', (await page.inputValue('[name=reason]')).includes('knee') && await page.inputValue('input[name=name]') === 'Rosario Tan');
await page.click('form#nrf button.primary'); await w(250);
check('template prompts block submit', await ev('S.view') === 'd_new');
await shot('d_new_template'); await noOverflow('new referral');

// ── Clinic front desk
await signIn('frontdesk@demo.ayo');
check('front desk lands on clinic today', await ev('S.view') === 'c_overview');
check('front desk has no clinical access', await ev("accessLevel(S.user,'p1')") === 'none');
await shot('c_overview'); await noOverflow('clinic today');
await ev("go('c_schedule')"); await w(200); await shot('c_schedule'); await noOverflow('clinic schedule');
await ev("go('c_payments')"); await w(200); await noOverflow('clinic payments');
await ev("go('c_team')"); await w(200); await shot('c_team'); await noOverflow('clinic team');
await ev("go('t_patient',{id:'p1'})"); await w(200); check('front desk blocked from clinical page', (await page.innerText('#main')).includes('don’t have access'));

// ── Network team: quality and growth
await signIn('admin@demo.ayo');
await ev("go('a_quality')"); await w(250);
check('quality shows follow-up queue', (await page.innerText('#main')).includes('Needs follow-up'));
await shot('a_quality'); await noOverflow('quality');
await ev("go('a_growth')"); await w(250);
check('growth shows sources', (await page.innerText('#main')).includes('Facebook'));
await shot('a_growth'); await noOverflow('growth');

// ── Phone width sweep for the new clinician pages
await page.setViewportSize({ width: 412, height: 915 });
await signIn('krosales@demo.ayo');
for (const v of ['t_overview', 't_schedule', 't_earnings', 't_records']) { await ev(`go('${v}')`); await w(250); await noOverflow('phone ' + v); }
await shot('t_schedule_phone');
await signIn('admin@demo.ayo'); for (const v of ['a_quality', 'a_growth']) { await ev(`go('${v}')`); await w(200); await noOverflow('phone ' + v); }
await signIn('frontdesk@demo.ayo'); for (const v of ['c_overview', 'c_schedule', 'c_payments', 'c_team']) { await ev(`go('${v}')`); await w(200); await noOverflow('phone ' + v); }

await b.close();
console.log(ok.length + ' passed'); if (bad.length) console.log(bad.join('\n')); else console.log('ALL PASSED');
process.exit(bad.length ? 1 : 0);
