// Browser test for vital signs and the ayo-vitals CLI. Run from the repo root: node e2e/vitals.e2e.cjs
// Needs Playwright (npm i -D playwright, then npx playwright install chromium) and Python 3 for the local web server.
const { execFileSync, spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'output');
fs.mkdirSync(OUT, { recursive: true });
const cli = (...a) => execFileSync(process.execPath, [path.join(ROOT, 'cli/bin/ayo-vitals.js'), ...a], { stdio: ['ignore', 'pipe', 'inherit'] });
cli('demo', '--scenario', 'fast-breathing', '-o', path.join(OUT, 'fast.json'));
fs.writeFileSync(path.join(OUT, 'recent.csv'), `time,sys,dia,hr,spo2,rr\n${new Date(Date.now() - 10 * 60e3).toISOString()},132,84,96,95,32\n`);
cli('convert', path.join(OUT, 'recent.csv'), '--device', 'Oximeter (test)', '-o', path.join(OUT, 'recent.json'));
const server = spawn('python3', ['-m', 'http.server', '8080', '--bind', '127.0.0.1', '--directory', path.join(ROOT, 'site')], { stdio: 'ignore' });
process.on('exit', () => server.kill());
const { chromium } = require('playwright');
const assert = require('assert');
const DIR = OUT, shots = [];
(async () => {
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const step = m => console.log('•', m);
  const shot = async n => { await p.screenshot({ path: `${DIR}/${n}.png`, fullPage: false }); shots.push(n); };
  const signIn = async role => {
    await p.goto('http://127.0.0.1:8080/', { waitUntil: 'networkidle' }); await p.waitForSelector('[data-a="pickRole"]', { timeout: 15000 });
    await p.click(`[data-a="pickRole"][data-r="${role}"]`); await p.click('form[data-submit="login"] button.primary'); await p.waitForTimeout(600);
  };
  const text = () => p.evaluate(() => document.body.innerText);
  const go = (v, extra = {}) => p.evaluate(([v, e]) => go(v, e), [v, extra]);

  // Fresh demo data
  await p.goto('http://127.0.0.1:8080/'); await p.evaluate(() => localStorage.clear());

  step('Patient Ramon imports a CLI demo file (fast-breathing) from Profile');
  await signIn('patient');
  await go('p_profile'); await p.waitForTimeout(300);
  await p.click('[data-a="modal"][data-m="devices"]'); await p.waitForSelector('#dv-file', { state: 'attached' });
  await p.setInputFiles('#dv-file', `${DIR}/fast.json`); await p.waitForTimeout(800);
  let t = await text(); assert.match(t, /Imported 14 days of watch readings and 14 device readings/); step('  toast: ' + t.match(/Imported[^\n]*/)[0]);
  const db1 = await p.evaluate(() => ({ days: DB.watchDays.filter(v => v.patientId === 'p1' && v.rrAvg != null).length, imported: DB.vitals.filter(v => v.imported).length, alerts: DB.alerts.filter(a => a.patientId === 'p1' && !a.demo).length }));
  assert.ok(db1.days >= 14 && db1.imported === 14 && db1.alerts === 0, JSON.stringify(db1)); step('  stored: ' + JSON.stringify(db1) + ' (old readings: history only, no alerts)');

  step('Importing the same file again adds nothing twice');
  await p.click('[data-a="modal"][data-m="devices"]'); await p.waitForSelector('#dv-file', { state: 'attached' });
  await p.setInputFiles('#dv-file', `${DIR}/fast.json`); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => DB.vitals.filter(v => v.imported).length), 14);

  step('A recent imported reading (RR 32, 10 minutes ago) goes through the alert rules');
  await p.click('[data-a="modal"][data-m="devices"]'); await p.waitForSelector('#dv-file', { state: 'attached' });
  await p.setInputFiles('#dv-file', `${DIR}/recent.json`); await p.waitForTimeout(600);
  const al = await p.evaluate(() => { const a = DB.alerts.filter(a => a.patientId === 'p1' && !a.demo).pop(); return a && { level: a.level, status: a.status, codes: a.reasons.map(r => r.code) }; });
  assert.deepEqual(al, { level: 'urgent', status: 'recheck', codes: ['rrHigh'] }); step('  alert: ' + JSON.stringify(al) + ' (asks for a re-check first, like typed readings)');
  t = await text(); assert.match(t, /Imported 1 day of watch readings and 1 device reading\. Your care team has been told/);

  step('Ramon types a re-check with breathing rate 33: urgent, emergency sheet opens');
  await go('p_home'); await p.waitForTimeout(300);
  await p.waitForSelector('#v-rr'); await shot('1-patient-recheck-form');
  await p.fill('#v-rr', '33'); await p.click('form[data-submit="vitals"] button:not([type="button"])'); await p.waitForTimeout(600);
  t = await text(); assert.match(t, /911/); await shot('2-patient-urgent');
  const al2 = await p.evaluate(() => { const a = DB.alerts.filter(a => a.patientId === 'p1' && !a.demo).pop(); return { level: a.level, status: a.status, admins: DB.notifications.filter(n => n.userId === 'u_adm1' && /Urgent alert/.test(n.text)).length, team: DB.notifications.filter(n => ['u_pt1', 'u_doc1'].includes(n.userId) && /breathing fast/.test(n.text)).length }; });
  assert.equal(al2.level, 'urgent'); assert.equal(al2.status, 'open'); assert.ok(al2.admins >= 1 && al2.team >= 1, JSON.stringify(al2)); step('  ' + JSON.stringify(al2));
  await p.keyboard.press('Escape'); await p.click('[data-a="close"]').catch(() => {});

  step('Breathing rate 26 typed in: Watch level, care team told');
  await p.evaluate(() => { DB.alerts.forEach(a => { if (a.patientId === 'p1' && a.status !== 'acked') Object.assign(a, { status: 'acked', ackBy: 'u_pt1', ackAt: new Date().toISOString(), outcome: 'Called patient (test).' }); }); saveDB(); });
  await p.evaluate(() => openModal('vitals')); await p.waitForSelector('#modal-root #v-rr');
  await p.fill('#modal-root #v-rr', '26'); await p.click('#modal-root form[data-submit="vitals"] button.primary'); await p.waitForTimeout(500);
  const w = await p.evaluate(() => { const r = DB.vitals.filter(v => v.patientId === 'p1').pop(); const a = DB.alerts.find(a => a.readingId === r.id); return { rr: r.rr, level: r.level, alert: a && a.level }; });
  assert.deepEqual(w, { rr: 26, level: 'watch', alert: 'watch' }); step('  ' + JSON.stringify(w));

  step('Out-of-range breathing rate is refused with a message');
  await p.evaluate(() => openModal('vitals')); await p.waitForSelector('#modal-root #v-rr');
  await p.fill('#modal-root #v-rr', '90'); await p.click('#modal-root form[data-submit="vitals"] button.primary'); await p.waitForTimeout(300);
  assert.match(await p.$eval('#modal-root #v-rr', el => el.closest('.vfield').querySelector('.err').textContent), /between 4 and 60/);
  await p.click('#modal-root [data-a="close"]').catch(() => p.keyboard.press('Escape'));

  step('Patient My Care shows a breathing-rate chart');
  await go('p_care'); await p.waitForTimeout(300); t = await text(); assert.match(t, /Breathing rate \(breaths\/min\), highest each day/);
  await p.evaluate(() => document.querySelector('#my-vitals')?.scrollIntoView()); await shot('3-patient-my-vitals');

  step('Same screens in Bisaya and Tagalog');
  await p.evaluate(() => { setLang('ceb'); render(); }); t = await text(); assert.match(t, /Gikusgon sa pagginhawa/);
  await p.evaluate(() => { setLang('fil'); render(); }); t = await text(); assert.match(t, /Bilis ng paghinga/);
  await p.evaluate(() => { setLang('en'); render(); });

  step('Therapist Kyla: watch panel shows breathing chart and flag; vitals tab shows RR');
  await p.evaluate(() => { S.user = null; }); await signIn('provider');
  await go('t_patient', { id: 'p1' }); await p.waitForTimeout(400); t = await text();
  assert.match(t, /Breathing rate from the watch/); assert.match(t, /Breathing rate up about \d+ breaths\/min/);
  step('  flag: ' + t.match(/Breathing rate up[^\n]*/)[0]);
  await p.evaluate(() => document.querySelector('.watch-panel')?.scrollIntoView()); await shot('4-therapist-watch-panel');
  await go('t_patient', { id: 'p1', tab: 'vitals' }); await p.waitForTimeout(400); t = await text();
  assert.match(t, /RR\t/); assert.match(t, /Breathing rate \(breaths\/min\)/); assert.match(t, /Breathing rate \(breaths\/min\)\n?[\s\S]*Watch above/);
  assert.match(t, /Imported file · Oximeter \(test\)/);
  await shot('5-therapist-vitals-tab');
  await p.evaluate(() => document.querySelector('.tbl')?.scrollIntoView()); await shot('6-therapist-readings-table');

  step('Therapist pre-session vitals has a respiratory rate field');
  const note = await p.evaluate(() => { const v = VIEWS.t_note.render({ id: 'p1' }); return /name="vt_rr"/.test(v); }); assert.ok(note);

  step('Therapist can change respiration limits; bad combinations are refused');
  const lim = await p.evaluate(() => { const f = document.querySelector('form[data-submit="vLimits"]'); f.elements.rrUrgentHi.value = 20; F.vLimits(f); return document.body.innerText.includes('further from normal'); });
  assert.ok(lim);

  step('AYO team sees the alert but no values');
  await p.evaluate(() => { S.user = null; }); await signIn('admin'); await go('a_alerts'); await p.waitForTimeout(300); t = await text();
  assert.ok(!/\b33\b\/min|RR 33|Breathing rate 33/.test(t)); await shot('7-ayo-team-alerts');

  // Phone layout check for the patient form
  const ph = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pp = await ph.newPage(); await pp.goto('http://127.0.0.1:8080/'); await pp.waitForSelector('[data-a="pickRole"]');
  await pp.click('[data-a="pickRole"][data-r="patient"]'); await pp.click('form[data-submit="login"] button.primary'); await pp.waitForTimeout(600);
  await pp.evaluate(() => openModal('vitals')); await pp.waitForSelector('#modal-root #v-rr'); await pp.waitForTimeout(1200); await pp.evaluate(() => document.querySelector('#modal-root #v-rr').scrollIntoView({ block: 'center' })); await pp.waitForTimeout(800);
  const overflow = await pp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); assert.ok(!overflow, 'horizontal scroll on phone');
  await pp.screenshot({ path: `${DIR}/8-phone-vitals-form.png` });

  assert.deepEqual(errs, [], 'page errors: ' + errs.join('; '));
  console.log('\nALL CHECKS PASSED. Screenshots:', shots.join(', '), '8-phone-vitals-form');
  await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); process.exit(1); });
