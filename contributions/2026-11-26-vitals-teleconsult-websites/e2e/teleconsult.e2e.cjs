// Browser test for online consultations, care-team meetings and the AI notetaker.
// Run from the repo root: node e2e/teleconsult.e2e.cjs  (needs Playwright with Chromium and Python 3)
// The browser gets a fake camera and microphone, so the device check and self view use real media streams.
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'output'), PORT = process.env.PORT || 8081, URL = `http://127.0.0.1:${PORT}/`;
fs.mkdirSync(OUT, { recursive: true });
const DOC = path.join(OUT, 'medical-certificate.pdf');
fs.writeFileSync(DOC, '%PDF-1.4\n% demo signed document for the test\n');
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', path.join(ROOT, 'site')], { stdio: 'ignore' });
process.on('exit', () => server.kill());
const step = m => console.log('•', m);

(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ['camera', 'microphone'] });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shots = [], shot = async n => { await p.screenshot({ path: path.join(OUT, `tc-${n}.png`) }); shots.push(n); };
  const text = sel => p.evaluate(s => (document.querySelector(s) || document.body).innerText, sel || 'body');
  const go = (v, e = {}) => p.evaluate(([v, e]) => go(v, e), [v, e]);
  const db = fn => p.evaluate(fn);
  const signIn = async role => {
    await p.evaluate(() => { if (S.user) A.logout(); else go('login'); });
    await p.waitForSelector('[data-a="pickRole"]');
    await p.click(`[data-a="pickRole"][data-r="${role}"]`); await p.click('form[data-submit="login"] button.primary'); await p.waitForTimeout(400);
  };
  const until = (fn, arg, ms = 15000) => p.waitForFunction(fn, arg, { timeout: ms });

  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); sessionStorage.setItem('ayo-intro', '1'); }); await p.reload();
  await p.waitForSelector('[data-a="pickRole"]');

  step('Patient books an online consultation (free, record shared, AI notes off)');
  await signIn('patient'); await go('p_appts');
  assert.match(await text('#main'), /Online consultations/);
  await p.click('[data-a="bookStart"]'); await p.waitForSelector('[data-a="bookDoc"]');
  assert.match(await text('#modal-root'), /free during the AYO pilot/);
  await p.click('[data-a="bookDoc"][data-id="u_doc1"]'); await p.waitForSelector('[data-a="bookSlot"]');
  await p.click('[data-a="bookSlot"]'); await p.waitForSelector('#bookf');
  await p.fill('#bookf textarea[name="reason"]', 'Follow-up on knee pain after walking');
  await p.click('#modal-root button[form="bookf"]'); await p.waitForTimeout(400);
  const booked = await db(() => { const c = DB.calls.filter(x => x.reason === 'Follow-up on knee pain after walking')[0]; return c && { host: c.hostId, status: c.status, share: c.shareRecord, ai: c.consent.aiNotes, inv: c.invites.map(i => i.userId) }; });
  assert.deepEqual(booked, { host: 'u_doc1', status: 'booked', share: true, ai: 'no', inv: ['u_pt1'] }); step('  ' + JSON.stringify(booked));
  assert.match(await text('#modal-root'), /Online consultation/); await p.evaluate(() => closeModal());

  step('Patient joins today’s call: real camera in the device check, waiting room, admitted by the (demo) doctor');
  await go('p_home'); await p.click('[data-a="callJoin"][data-id="cl_demo1"]');
  await until(() => { const v = document.querySelector('#call-root video[data-self="cam"]'); return v && v.srcObject && v.srcObject.getVideoTracks().some(t => t.readyState === 'live'); });
  assert.match(await text('#call-root'), /Ready to join\?/); assert.ok(await p.$('#call-root #mic-level'));
  await shot('1-patient-device-check');
  await p.click('#call-root [data-a="callEnter"]'); await until(() => /Waiting for Dr\. Paolo Ybañez to let you in/.test(document.querySelector('#call-root').innerText));
  await until(() => !!document.querySelector('#call-root .tile[data-uid="u_doc1"]'));
  assert.match(await text('#call-root'), /Demo participant/); await shot('2-patient-in-call');
  await p.click('#call-root [data-a="callLeave"]'); await until(() => /You left the call/.test(document.querySelector('#call-root').innerText));
  await p.click('#call-root [data-a="callClose"]');

  step('Doctor: the booking is in the queue; starts today’s call, admits Ramon and Joy, rings Kyla');
  await signIn('physician'); await go('d_consults', { tab: 'upcoming' });
  assert.match(await text('#main'), /Follow-up on knee pain after walking/);
  await go('d_consults', { tab: 'requests' }); assert.match(await text('#main'), /stair training/);
  await go('d_consults'); await p.click('#main [data-a="callJoin"][data-id="cl_demo1"]');
  await p.waitForSelector('#call-root [data-a="callEnter"]'); await p.click('#call-root [data-a="callEnter"]');
  assert.equal(await db(() => DB.calls.find(c => c.id === 'cl_demo1').status), 'live');
  await p.waitForSelector('#call-root [data-a="callAdmit"][data-id="u_pat1"]', { timeout: 8000 });
  await p.click('#call-root [data-a="callAdmit"][data-id="u_pat1"]');
  await p.waitForSelector('#call-root [data-a="callAdmit"][data-id="u_fam1"]', { timeout: 8000 }); await p.click('#call-root [data-a="callAdmit"][data-id="u_fam1"]');
  await p.click('#call-root [data-a="callRing"][data-id="u_pt1"]');
  await until(() => ['u_pat1', 'u_fam1', 'u_pt1'].every(id => document.querySelector(`#call-root .tile[data-uid="${id}"]`)));

  step('AI notetaker is blocked until Ramon agrees; once he does, the transcript fills in');
  await p.click('#call-root [data-a="callAi"]'); await p.waitForTimeout(300);
  assert.equal(await db(() => DB.calls.find(c => c.id === 'cl_demo1').aiOn || false), false);
  assert.match(await text('#call-panel'), /hasn’t allowed AI notes for this call/);
  await p.click('#call-root [data-a="callAiAsk"]');
  await until(() => DB.calls.find(c => c.id === 'cl_demo1').aiOn === true, null, 8000);
  assert.match(await text('#call-top'), /AI notetaker on/);
  await until(() => (DB.calls.find(c => c.id === 'cl_demo1').transcript || []).some(l => /Follow up in 2 weeks/.test(l.text)), null, 40000);
  await shot('3-doctor-call-ai-notes');

  step('Draft note from the transcript: S, O, plan and advice filled; the assessment is left to the doctor');
  await p.click('#call-root [data-a="cDraftAi"]'); await p.waitForTimeout(300);
  const dr = await db(() => DB.calls.find(c => c.id === 'cl_demo1').draft);
  assert.match(dr.S, /Patient and family report: The pain is about/); assert.match(dr.O, /Therapist: /); assert.match(dr.P, /Follow up in 2 weeks/);
  assert.ok(!dr.A, 'assessment must stay empty'); assert.equal(dr.follow, 'consult'); assert.equal(dr.weeks, 2);
  await p.fill('#call-panel textarea[name="A"]', 'Status post left TKA, recovering well. Mild evening effusion without signs of infection.');

  step('Prescription: generic name required, controlled medicines blocked');
  await p.click('#call-root [data-a="callTab"][data-k="rx"]');
  const rxf = '#call-panel form[data-submit="rxAdd"]';
  await p.fill(`${rxf} input[name="generic"]`, 'Tramadol'); await p.fill(`${rxf} input[name="strength"]`, '50 mg'); await p.fill(`${rxf} input[name="dose"]`, '1 capsule'); await p.fill(`${rxf} input[name="freq"]`, 'every 8 hours'); await p.fill(`${rxf} input[name="qty"]`, '10');
  await p.click(`${rxf} button`); await p.waitForTimeout(200);
  assert.match(await text('#call-panel'), /need a special paper prescription/); assert.equal(await db(() => DB.calls.find(c => c.id === 'cl_demo1').draft.rx.length), 0);
  await p.fill(`${rxf} input[name="generic"]`, 'Celecoxib'); await p.fill(`${rxf} input[name="strength"]`, '200 mg'); await p.fill(`${rxf} input[name="notes"]`, 'Only when needed for pain, after meals');
  await p.click(`${rxf} button`); await p.waitForTimeout(200);
  assert.equal(await db(() => DB.calls.find(c => c.id === 'cl_demo1').draft.rx[0].generic), 'Celecoxib');

  step('Upload a signed medical certificate during the call');
  await p.click('#call-root [data-a="callTab"][data-k="docs"]'); await p.click('#call-panel [data-m="cDoc"]');
  await p.setInputFiles('#cd-file', DOC); await p.click('#modal-root button[form="cdf"]'); await p.waitForTimeout(300);
  assert.match(await text('#call-panel'), /medical-certificate\.pdf/);

  step('End the call, sign the note: transcript deleted, prescription numbered, patient and therapist told');
  await p.click('#call-root [data-a="callEndAsk"]'); await p.click('#modal-root [data-a="callEndYes"]');
  await until(() => /The call has ended/.test(document.querySelector('#call-root').innerText));
  await p.click('#call-root [data-a="callFinish"]'); await p.waitForSelector('#cnote-modal');
  assert.match(await p.inputValue('#cnote-modal textarea[name="A"]'), /Status post left TKA/);
  await p.click('#modal-root button[form="cnote-modal"]'); await p.waitForTimeout(400);
  const signed = await db(() => { const c = DB.calls.find(x => x.id === 'cl_demo1'), cs = DB.consults.find(x => x.callId === c.id); return { state: c.status, transcript: c.transcript.length, deleted: !!c.transcriptDeletedAt, rx: cs.rx.length, rxNo: /^RX-\d{8}-/.test(cs.rxNo), ai: cs.aiUsed, attendees: cs.attendees.length }; });
  assert.deepEqual(signed, { state: 'done', transcript: 0, deleted: true, rx: 1, rxNo: true, ai: true, attendees: 4 }); step('  ' + JSON.stringify(signed));

  step('Patient sees the advice and a printable prescription marked as a prototype');
  await signIn('patient'); await go('p_records', { tab: 'consults' });
  assert.match(await text('#main'), /Online consultation with Dr\. Paolo Ybañez/);
  await p.click('#main [data-m="consult"]'); await p.waitForTimeout(200);
  const adv = await text('#modal-root'); assert.match(adv, /Continue your home exercises every day/); assert.match(adv, /Book another online consultation in about 2 weeks/); assert.ok(!/Assessment/.test(adv), 'patient sees advice, not the clinical note');
  await p.click('#modal-root [data-m="rx"]'); await p.waitForTimeout(200);
  const rx = await text('#modal-root'); assert.match(rx, /Celecoxib/); assert.match(rx, /PRC Lic\. No\. 0098231/); assert.match(rx, /NOT VALID FOR DISPENSING/);
  await shot('4-patient-prescription'); await p.evaluate(() => closeModal());
  await go('p_home'); assert.match(await text('#main'), /Doctor’s advice added by Dr\. Paolo Ybañez/);

  step('Therapist sees the consult note and asks for a care-team meeting');
  await signIn('provider'); await go('t_patient', { id: 'p1' });
  assert.match(await text('#main'), /Consult note · Dr\. Paolo Ybañez/);
  await p.click('#main [data-m="reqCall"]'); await p.fill('#rqf textarea[name="reason"]', 'Decide when to start outdoor walking'); await p.click('#modal-root button[form="rqf"]'); await p.waitForTimeout(200);
  assert.equal(await db(() => DB.calls.filter(c => c.status === 'requested' && c.patientId === 'p1').length), 2);

  step('Lourdes allows AI notes for care-team meetings in her profile');
  await signIn('patient'); await p.evaluate(() => { const u = DB.users.find(x => x.id === 'u_pat2'); S.user = u; go('p_profile'); });
  await p.click('#pf-aiteam'); await p.waitForTimeout(200);
  assert.equal(await db(() => DB.patients.find(x => x.id === 'p2').consent.aiTeam), true);

  step('Dr. Go holds a care-team meeting: Kyla and a second-opinion doctor join, AI notes, summary shared with the patient');
  await p.evaluate(() => { A.logout(); }); await p.waitForSelector('[data-a="pickRole"]');
  await p.evaluate(() => { S.user = DB.users.find(x => x.id === 'u_doc2'); go('d_patient', { id: 'p2' }); }); await p.waitForTimeout(200);
  await p.click('#main [data-m="newCall"][data-kind="team"]'); await p.waitForSelector('#ncf');
  await p.fill('#ncf textarea[name="reason"]', 'Exercise plan after blood pressure holds');
  await p.evaluate(() => { const d = new Date(Date.now() + 2 * 60e3), z = n => String(n).padStart(2, '0'); document.querySelector('#ncf input[name="date"]').value = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; document.querySelector('#ncf input[name="time"]').value = `${z(d.getHours())}:${z(d.getMinutes())}`; });
  await p.click('#modal-root button[form="ncf"]'); await p.waitForTimeout(300);
  const tm = await db(() => DB.calls.filter(c => c.kind === 'team' && c.reason === 'Exercise plan after blood pressure holds')[0].id);
  assert.equal(await db(() => recordShared(user('u_doc1'), 'p2')), false);
  await p.click(`#main [data-a="callJoin"][data-id="${tm}"]`); await p.waitForSelector('#call-root [data-a="callEnter"]'); await p.click('#call-root [data-a="callEnter"]');
  await p.click('#call-root [data-a="callRing"][data-id="u_pt1"]');
  await p.click('#call-root [data-m="callInvite"]'); await p.selectOption('#cif select[name="who"]', 'u_doc1|doctor'); await p.click('#modal-root button[form="cif"]');
  await until(() => ['u_pt1', 'u_doc1'].every(id => document.querySelector(`#call-root .tile[data-uid="${id}"]`)), null, 10000);
  assert.equal(await db(() => recordShared(user('u_doc1'), 'p2')), true, 'second-opinion doctor sees the shared record during the meeting window');
  await p.click('#call-root [data-a="callAi"]');
  await until(id => (DB.calls.find(c => c.id === id).transcript || []).some(l => /Follow up in 4 weeks/.test(l.text)), tm, 30000);
  await p.click('#call-root [data-a="cDraftAi"]'); await p.waitForTimeout(200);
  await p.click('#call-root [data-a="callEndAsk"]'); await p.click('#modal-root [data-a="callEndYes"]');
  await p.click('#call-root [data-a="callFinish"]'); await p.waitForSelector('#cnote-modal');
  assert.match(await p.inputValue('#cnote-modal textarea[name="decisions"]'), /Continue the current program/);
  await p.click('#modal-root input[id^="cn-share"]'); await p.waitForSelector('#cnote-modal textarea[name="patientSummary"]');
  await p.fill('#cnote-modal textarea[name="patientSummary"]', 'Your doctor and therapist agreed to keep your exercise plan and the blood pressure check before each session.');
  await p.click('#modal-root button[form="cnote-modal"]'); await p.waitForTimeout(300);
  await p.evaluate(() => { A.logout(); }); await p.waitForSelector('[data-a="pickRole"]');
  await p.evaluate(() => { S.user = DB.users.find(x => x.id === 'u_pat2'); go('p_records', { tab: 'consults' }); }); await p.waitForTimeout(200);
  assert.match(await text('#main'), /Your care team met about your care/);
  await p.click('#main [data-m="consult"]'); await p.waitForTimeout(200);
  assert.match(await text('#modal-root'), /agreed to keep your exercise plan/); await p.evaluate(() => closeModal());

  step('Access: a doctor outside the care team can’t open the record; an unshared booking shows booking details only');
  await p.evaluate(() => { A.logout(); }); await p.waitForSelector('[data-a="pickRole"]');
  await p.evaluate(() => { S.user = DB.users.find(x => x.id === 'u_doc2'); go('d_patient', { id: 'p1' }); }); await p.waitForTimeout(200);
  assert.match(await text('#main'), /You don’t have access to this/);
  const shareCheck = await db(() => { S.user = DB.users.find(x => x.id === 'u_pat1'); const c = newCall({ kind: 'consult', patientId: 'p1', hostId: 'u_doc2', start: new Date(Date.now() + 864e5).toISOString(), shareRecord: false, consent: { aiNotes: 'no' } }); const before = recordShared(user('u_doc2'), 'p1'); c.shareRecord = true; const after = recordShared(user('u_doc2'), 'p1'); c.status = 'cancelled'; S.user = null; saveDB(); return { before, after }; });
  assert.deepEqual(shareCheck, { before: false, after: true });

  step('Bisaya and Tagalog on the patient screens');
  await p.evaluate(() => { S.user = DB.users.find(x => x.id === 'u_pat1'); setLang('ceb'); go('p_appts'); }); await p.waitForTimeout(200);
  const ceb = await text('#main'); await p.evaluate(() => { setLang('fil'); render(); }); const fil = await text('#main'); await p.evaluate(() => { setLang('en'); render(); });
  assert.ok(!/Online consultations/.test(ceb) && !/Online consultations/.test(fil), 'section title is translated');

  step('Phone layout: device check fits a 390px screen');
  const ph = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['camera', 'microphone'] });
  const pp = await ph.newPage(); pp.on('pageerror', e => errs.push(e.message));
  await pp.goto(URL); await pp.evaluate(() => { localStorage.clear(); sessionStorage.setItem('ayo-intro', '1'); }); await pp.reload(); await pp.waitForSelector('[data-a="pickRole"]');
  await pp.click('[data-a="pickRole"][data-r="patient"]'); await pp.click('form[data-submit="login"] button.primary'); await pp.waitForTimeout(400);
  await pp.evaluate(() => openCall('cl_demo1')); await pp.waitForSelector('#call-root video[data-self="cam"]', { timeout: 10000 }); await pp.waitForTimeout(500);
  assert.ok(!(await pp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'no sideways scroll on phone');
  await pp.screenshot({ path: path.join(OUT, 'tc-5-phone-device-check.png') }); shots.push('5-phone-device-check');

  assert.deepEqual(errs, [], 'page errors: ' + errs.join('; '));
  console.log('\nALL CHECKS PASSED. Screenshots:', shots.map(s => 'tc-' + s + '.png').join(', '));
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
