// Browser test for online consultations, care-team meetings, AI notetaker, e-prescriptions, signed documents.
// Run from tests/: node e2e_teleconsult.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const OUT = path.join(here, 'shots');
const TMP = fs.mkdtempSync(path.join(here, 'tmp-tc-'));
fs.mkdirSync(OUT, { recursive: true });
const DOC = path.join(TMP, 'medical-certificate.pdf');
fs.writeFileSync(DOC, '%PDF-1.4\n% demo signed document for the test\n');

const appDir = path.join(ROOT, 'app');
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  const rel = req.url.split('?')[0] === '/' ? '/ayo-app.html' : req.url.split('?')[0];
  const fp = path.join(appDir, rel);
  if (!fp.startsWith(appDir) || !fs.existsSync(fp)) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL = `http://127.0.0.1:${server.address().port}/`;

const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const errs = [];
try {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 860 }, permissions: ['camera', 'microphone'] });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  const step = m => console.log('•', m);
  const shot = async n => { await p.screenshot({ path: path.join(OUT, `tc_${n}.png`) }); };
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
  if (await p.locator('[data-a="bookDay"]').count() > 1) { await p.locator('[data-a="bookDay"]').nth(1).click(); await p.waitForSelector('[data-a="bookSlot"]'); }
  await p.click('[data-a="bookSlot"]'); await p.waitForSelector('#bookf');
  await p.fill('#bookf textarea[name="reason"]', 'Follow-up on knee pain after walking');
  await p.click('#modal-root button[form="bookf"]'); await p.waitForTimeout(400);
  const booked = await db(() => { const c = DB.calls.filter(x => x.reason === 'Follow-up on knee pain after walking')[0]; return c && { host: c.hostId, status: c.status, share: c.shareRecord, ai: c.consent.aiNotes, inv: c.invites.map(i => i.userId) }; });
  assert.deepEqual(booked, { host: 'u_doc1', status: 'booked', share: true, ai: 'no', inv: ['u_pt1'] });
  assert.match(await text('#modal-root'), /Online consultation/); await p.evaluate(() => closeModal());

  step('Patient joins today’s call: device check, waiting room, admitted by demo doctor');
  await go('p_home'); await p.click('[data-a="callJoin"][data-id="cl_demo1"]');
  await until(() => { const v = document.querySelector('#call-root video[data-self="cam"]'); return v && v.srcObject && v.srcObject.getVideoTracks().some(t => t.readyState === 'live'); });
  assert.match(await text('#call-root'), /Ready to join\?/); assert.ok(await p.$('#call-root #mic-level'));
  await shot('1-patient-device-check');
  await p.click('#call-root [data-a="callEnter"]'); await until(() => /Waiting for Dr\. Paolo Ybañez to let you in/.test(document.querySelector('#call-root').innerText));
  await until(() => !!document.querySelector('#call-root .tile[data-uid="u_doc1"]'));
  assert.match(await text('#call-root'), /Demo participant/); await shot('2-patient-in-call');
  await p.click('#call-root [data-a="callLeave"]'); await until(() => /You left the call/.test(document.querySelector('#call-root').innerText));
  await p.click('#call-root [data-a="callClose"]');

  step('Doctor: booking in queue; starts today’s call, admits Ramon and Joy, rings Kyla');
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

  step('AI notetaker blocked until Ramon agrees; then transcript fills in');
  await p.click('#call-root [data-a="callAi"]'); await p.waitForTimeout(300);
  assert.equal(await db(() => DB.calls.find(c => c.id === 'cl_demo1').aiOn || false), false);
  assert.match(await text('#call-panel'), /hasn’t allowed AI notes for this call/);
  await p.click('#call-root [data-a="callAiAsk"]');
  await until(() => DB.calls.find(c => c.id === 'cl_demo1').aiOn === true, null, 8000);
  assert.match(await text('#call-top'), /AI notetaker on/);
  await until(() => (DB.calls.find(c => c.id === 'cl_demo1').transcript || []).some(l => /Follow up in 2 weeks/.test(l.text)), null, 40000);
  await shot('3-doctor-call-ai-notes');

  step('Draft note from transcript leaves assessment empty for doctor');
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

  step('End call, sign note: transcript deleted, prescription numbered');
  await p.click('#call-root [data-a="callEndAsk"]'); await p.click('#modal-root [data-a="callEndYes"]');
  await until(() => /The call has ended/.test(document.querySelector('#call-root').innerText));
  await p.click('#call-root [data-a="callFinish"]'); await p.waitForSelector('#cnote-modal');
  assert.match(await p.inputValue('#cnote-modal textarea[name="A"]'), /Status post left TKA/);
  await p.click('#modal-root button[form="cnote-modal"]'); await p.waitForTimeout(400);
  const signed = await db(() => { const c = DB.calls.find(x => x.id === 'cl_demo1'), cs = DB.consults.find(x => x.callId === c.id); return { state: c.status, transcript: c.transcript.length, deleted: !!c.transcriptDeletedAt, rx: cs.rx.length, rxNo: /^RX-\d{8}-/.test(cs.rxNo), ai: cs.aiUsed, attendees: cs.attendees.length }; });
  assert.deepEqual(signed, { state: 'done', transcript: 0, deleted: true, rx: 1, rxNo: true, ai: true, attendees: 4 });

  step('Patient sees advice and watermarked prescription');
  await signIn('patient'); await go('p_records', { tab: 'consults' });
  assert.match(await text('#main'), /Online consultation with Dr\. Paolo Ybañez/);
  await p.click('#main [data-m="consult"]'); await p.waitForTimeout(200);
  const adv = await text('#modal-root'); assert.match(adv, /Continue your home exercises every day/); assert.match(adv, /Book another online consultation in about 2 weeks/); assert.ok(!/Assessment/.test(adv), 'patient sees advice, not clinical note');
  await p.click('#modal-root [data-m="rx"]'); await p.waitForTimeout(200);
  const rx = await text('#modal-root'); assert.match(rx, /Celecoxib/); assert.match(rx, /PRC Lic\. No\. 0098231/); assert.match(rx, /NOT VALID FOR DISPENSING/);
  await shot('4-patient-prescription'); await p.evaluate(() => closeModal());
  await go('p_home'); assert.match(await text('#main'), /Doctor’s advice added by Dr\. Paolo Ybañez/);

  step('Therapist sees consult note and requests care-team meeting');
  await signIn('provider'); await go('t_patient', { id: 'p1' });
  assert.match(await text('#main'), /Consult note · Dr\. Paolo Ybañez/);
  await p.click('#main [data-m="reqCall"]'); await p.fill('#rqf textarea[name="reason"]', 'Decide when to start outdoor walking'); await p.click('#modal-root button[form="rqf"]'); await p.waitForTimeout(200);
  assert.equal(await db(() => DB.calls.filter(c => c.status === 'requested' && c.patientId === 'p1').length), 2);

  step('Lourdes allows AI notes for care-team meetings');
  await signIn('patient'); await p.evaluate(() => { const u = DB.users.find(x => x.id === 'u_pat2'); S.user = u; go('p_profile'); });
  await p.click('#pf-aiteam'); await p.waitForTimeout(200);
  assert.equal(await db(() => DB.patients.find(x => x.id === 'p2').consent.aiTeam), true);

  step('Dr. Go holds care-team meeting with Kyla and second-opinion doctor');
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
  assert.equal(await db(() => recordShared(user('u_doc1'), 'p2')), true);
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

  step('Access: outside doctor blocked unless shared');
  await p.evaluate(() => { A.logout(); }); await p.waitForSelector('[data-a="pickRole"]');
  await p.evaluate(() => { S.user = DB.users.find(x => x.id === 'u_doc2'); go('d_patient', { id: 'p1' }); }); await p.waitForTimeout(200);
  assert.match(await text('#main'), /You don’t have access to this/);
  const shareCheck = await db(() => { S.user = DB.users.find(x => x.id === 'u_pat1'); const c = newCall({ kind: 'consult', patientId: 'p1', hostId: 'u_doc2', start: new Date(Date.now() + 864e5).toISOString(), shareRecord: false, consent: { aiNotes: 'no' } }); const before = recordShared(user('u_doc2'), 'p1'); c.shareRecord = true; const after = recordShared(user('u_doc2'), 'p1'); c.status = 'cancelled'; S.user = null; saveDB(); return { before, after }; });
  assert.deepEqual(shareCheck, { before: false, after: true });

  step('Bisaya and Tagalog on patient screens');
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
  await ph.close();

  assert.deepEqual(errs, [], 'page errors: ' + errs.join('; '));
  console.log('\nALL TELECONSULT CHECKS PASSED.');
} finally {
  await b.close();
  server.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}
