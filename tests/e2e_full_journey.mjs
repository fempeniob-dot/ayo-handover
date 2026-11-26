// End-to-end: one referral travels through all four roles.
// Run from tests/:  node e2e_full_journey.mjs   (needs Playwright with Chromium). Synthetic demo data only.
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const letter = path.join(shots, 'referral-letter.jpg'); fs.writeFileSync(letter, 'demo');
const errors = []; const ok = []; const check = (name, cond) => { (cond ? ok : errors).push((cond ? 'PASS ' : 'FAIL ') + name); };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERR ' + e.message));
const shot = (n, full = true) => page.screenshot({ path: path.join(shots, n + '.png'), fullPage: full });
const w = ms => page.waitForTimeout(ms); const ev = s => page.evaluate(s);
const login = async role => { await ev("S.user && A.logout()"); await page.click(`.role-opt[data-r=${role}]`); await page.click('button:has-text("Sign in")'); await w(350); };
await page.goto('file://' + path.join(here, '../app/ayo-app.html')); await page.click('.splash .skip'); await w(500);
await shot('login');

// 1. New patient registers and sends a referral letter from a doctor who is not on AYO
await page.click('button:has-text("Create an account")');
await page.fill('input[name=name]', 'Maria Lopez'); await page.fill('input[name=phone]', '0917 222 3333'); await page.fill('input[name=email]', 'maria@test.ph'); await page.fill('input[name=password]', 'secret123');
await page.click('button:has-text("Continue")'); await w(150); for (let i = 1; i <= 6; i++) await page.keyboard.type(String(i));
await page.click('button:has-text("Continue")'); await w(150);
await page.fill('input[name=dob]', '1960-05-05'); await page.selectOption('select[name=sex]', 'Female'); await page.fill('input[name=line]', '5 Juan Luna'); await page.fill('input[name=brgy]', 'Guadalupe');
await page.click('button:has-text("Continue")'); await w(150);
await page.fill('input[name=ename]', 'Jose Lopez'); await page.selectOption('select[name=erel]', 'Spouse'); await page.fill('input[name=ephone]', '0917 222 4444');
await page.click('button:has-text("Continue")'); await w(150);
await page.fill('textarea[name=history]', 'Right knee replacement three weeks ago'); await page.selectOption('select[name=referral]', { index: 1 });
await page.click('button:has-text("Continue")'); await w(150);
await page.check('input[name=privacy]'); await page.check('input[name=terms]'); await page.click('button:has-text("Create account")'); await w(400);
check('patient registered', await ev('S.view') === 'p_home');
await page.click('button:has-text("Send my referral letter")'); await w(250);
await page.click('#modal-root button:has-text("Send request")'); await w(150);
check('referral request validates', await ev("!!document.querySelector('#modal-root .field.invalid')"));
await page.setInputFiles('#rr-file', letter); await page.fill('textarea[name=reason]', 'Therapy after right knee replacement');
await page.selectOption('select[name=doc]', 'other'); await w(100); await page.fill('input[name=doctorName]', 'Dr. Ana Reyes'); await page.selectOption('select[name=arrangement]', 'Mornings');
await shot('p_ref_request', false);
await page.click('#modal-root button:has-text("Send request")'); await w(300);
const rid = await ev("referralOf(S.user.patientId).id"); const pid = await ev('S.user.patientId');
check('request created without physician', await ev(`DB.referrals.find(r=>r.id==='${rid}').physicianId`) === null);
check('patient sees received state', (await page.innerText('#main')).includes('We received your referral letter'));
await shot('p_home_requested');

// 2. Network team: routes the request, verifies a therapist, checks access limits
await page.setViewportSize({ width: 1360, height: 900 }); await login('admin');
check('admin lands on overview', await ev('S.view') === 'a_overview'); await shot('a_overview');
check('admin has no clinical access', await ev("accessLevel(S.user,'p1')") === 'none');
await ev("go('t_patient',{id:'p1'})"); await w(150); check('admin blocked from clinical workspace', (await page.innerText('#main')).includes('don’t have access'));
await ev("go('a_referrals',{f:'route'})"); await w(200); await shot('a_referrals');
await page.click(`tr[data-id="${rid}"]`); await w(250); check('ops modal hides clinical text', !(await page.innerText('#modal-root')).includes('Right knee replacement three weeks ago'));
await page.selectOption('#modal-root select[name=doc]', 'u_doc1'); await shot('a_route', false); await page.click('#modal-root button:has-text("Send for review")'); await w(300);
check('routed to physician', await ev(`DB.referrals.find(r=>r.id==='${rid}').physicianId`) === 'u_doc1');
await ev("go('a_providers')"); await w(200); await shot('a_providers');
await page.click('button[data-m=aReview][data-id=ap1]'); await w(250);
await page.click('#modal-root button:has-text("Approve and add")'); await w(150); check('approval needs all checks', await ev("DB.applications.find(a=>a.id==='ap1').status") === 'Pending review');
for (const c of ['c1', 'c2', 'c3']) await page.check(`input[name=${c}]`); await shot('a_review', false);
await page.click('#modal-root button:has-text("Approve and add")'); await w(300);
check('OT added to network', await ev("DB.users.some(u=>u.email==='atumulak@demo.ayo'&&u.prc==='Verified')"));

// 3. Physician verifies the routed request
await login('physician'); await ev(`go('d_referral',{id:'${rid}'})`); await w(300); await shot('d_routed_referral');
await page.click('button:has-text("Verify referral")'); await w(200); await page.click('#modal-root button:has-text("Verify referral")'); await w(300);
check('referral verified', await ev(`DB.referrals.find(r=>r.id==='${rid}').status`) === 'Verified');

// 4. Network team offers it to the best-fit therapist
await login('admin'); await ev("go('a_referrals',{f:'match'})"); await w(200);
await page.click(`tr[data-id="${rid}"]`); await w(250); await shot('a_match', false);
const best = await ev(`matchProviders(DB.referrals.find(r=>r.id==='${rid}'))[0].u.email`);
await page.click('#modal-root button:has-text("Offer referral") >> nth=0'); await w(300);
check('offered to a therapist in the area', best === 'jalcoseba@demo.ayo' && await ev(`DB.referrals.find(r=>r.id==='${rid}').offeredTo`) === 'u_pt2');
await ev("go('a_plans')"); await w(150); await shot('a_plans'); await ev("go('a_audit')"); await w(150); await shot('a_audit');

// 5. Therapist accepts, documents the assessment
await ev("A.logout()"); await page.click('.role-opt[data-r=provider]'); await page.fill('input[name=email]', 'jalcoseba@demo.ayo'); await page.click('button:has-text("Sign in")'); await w(350);
await ev("go('t_referrals')"); await w(200); check('therapist sees AYO offer', (await page.innerText('#main')).includes('Offered to you by AYO')); await shot('t_offer');
await page.click('button:has-text("Accept referral") >> nth=0'); await w(200); await page.check('input[name=cap]'); await page.click('#modal-root button:has-text("Accept and schedule")'); await w(350);
check('therapist assigned', await ev(`DB.referrals.find(r=>r.id==='${rid}').providerId`) === 'u_pt2');
await ev(`go('t_note',{id:'${pid}'})`); await w(250);
await page.fill('textarea[name=S]', 'Stiff knee in the morning'); await page.fill('textarea[name=O]', 'Flexion 80'); await page.fill('textarea[name=A]', 'Post-operative stiffness'); await page.fill('textarea[name=P]', 'Twice weekly');
await page.click('label.chip:has-text("Knee flexion")'); await w(100); await page.fill('input[name=m_kneeFlex]', '80'); await page.fill('input[name=t_kneeFlex]', '120');
await page.fill('input[name=total]', '10'); await page.fill('textarea[name=goals]', 'Walk to the market'); await page.fill('input[name=summary]', 'We will work on bending your knee.');
await page.click('label.chip:has-text("Heel slides")');
await page.click('button:has-text("Sign and complete")'); await w(200); await page.click('#modal-root button:has-text("Sign note")'); await w(350);
check('treatment active after signed assessment', await ev(`DB.referrals.find(r=>r.id==='${rid}').status`) === 'In Progress');

// 6. Patient sees the result, reminders, and the new exercise demonstration
await page.setViewportSize({ width: 390, height: 844 });
await ev("A.logout()"); await page.click('.role-opt[data-r=patient]'); await page.fill('input[name=email]', 'maria@test.ph'); await page.click('button:has-text("Sign in")'); await w(400);
check('patient stage is treatment active', (await page.innerText('#main')).includes('Treatment active')); await shot('p_home_active');
check('visit reminder created', await ev("DB.notifications.some(n=>n.userId===S.user.id&&/^Reminder/.test(n.text))"));
await ev("go('p_care')"); await w(200); await page.click('.thumb >> nth=0'); await w(1700); await shot('p_exercise_heel', false); await page.keyboard.press('Escape');
await ev("go('p_profile')"); await w(150); await page.uncheck('#rem-ex'); check('reminder preference saved', await ev("patient(S.user.patientId).reminders.exercises") === false); await shot('p_profile');
await login('patient'); await ev("go('p_records')"); await w(150); await page.click('.li >> nth=0'); await w(250); check('report offers copy, not print', (await page.innerText('#modal-root')).includes('Copy summary')); await page.keyboard.press('Escape');
// exercise poses sheet
await ev(`document.body.innerHTML='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:8px;background:#fff">'+['LIE','LIE_HEEL','LIE_SLR0','LIE_SLR1','LIE_BR0','LIE_BR1'].map(k=>'<div><small>'+k+'</small>'+figureMarkup('f'+k,{})+'</div>').join('')+'</div>';['LIE','LIE_HEEL','LIE_SLR0','LIE_SLR1','LIE_BR0','LIE_BR1'].forEach(k=>setPose(document.getElementById('f'+k),POSE[k]))`);
await page.setViewportSize({ width: 900, height: 420 }); await shot('poses_lying', false);
await b.close();
console.log(ok.join('\n')); console.log(errors.length ? errors.join('\n') : 'NO ERRORS'); process.exit(errors.length ? 1 : 0);
