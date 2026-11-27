// Browser test for breathing rate, CLI file import (days + readings) and recent-reading escalation.
// Run from tests/: node e2e_vitals_breathing.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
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
const TMP = fs.mkdtempSync(path.join(here, 'tmp-vb-'));
fs.mkdirSync(OUT, { recursive: true });

const cli = (...a) => execFileSync(process.execPath, [path.join(ROOT, 'cli/bin/ayo-vitals.js'), ...a], { stdio: ['ignore', 'pipe', 'inherit'] });
cli('demo', '--scenario', 'fast-breathing', '-o', path.join(TMP, 'fast.json'));
fs.writeFileSync(path.join(TMP, 'recent.csv'), `time,sys,dia,hr,spo2,rr\n${new Date(Date.now() - 10 * 60e3).toISOString()},132,84,96,95,32\n`);
cli('convert', path.join(TMP, 'recent.csv'), '--device', 'Oximeter (test)', '-o', path.join(TMP, 'recent.json'));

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

const b = await chromium.launch();
const errs = [];
const shots = [];
try {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  const step = m => console.log('•', m);
  const shot = async n => { await p.screenshot({ path: path.join(OUT, `vb_${n}.png`), fullPage: false }); shots.push(n); };
  const signIn = async role => {
    await p.goto(URL, { waitUntil: 'networkidle' });
    await p.evaluate(() => { sessionStorage.setItem('ayo-intro', '1'); });
    const skip = await p.$('.splash .skip'); if (skip) await skip.click().catch(() => {});
    await p.waitForSelector('[data-a="pickRole"]', { timeout: 15000 });
    await p.click(`[data-a="pickRole"][data-r="${role}"]`);
    await p.click('form[data-submit="login"] button.primary');
    await p.waitForTimeout(500);
  };
  const text = () => p.evaluate(() => document.body.innerText);
  const go = (v, extra = {}) => p.evaluate(([v, e]) => go(v, e), [v, extra]);

  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); sessionStorage.setItem('ayo-intro', '1'); });

  step('Patient Ramon imports a CLI demo file (fast-breathing) from Profile');
  await signIn('patient');
  await go('p_profile'); await p.waitForTimeout(300);
  await p.click('[data-a="modal"][data-m="devices"]'); await p.waitForSelector('#dv-file', { state: 'attached' });
  await p.setInputFiles('#dv-file', path.join(TMP, 'fast.json')); await p.waitForTimeout(800);
  let t = await text(); assert.match(t, /Imported 14 days of watch readings and 14 device readings/);
  const db1 = await p.evaluate(() => ({ days: DB.watchDays.filter(v => v.patientId === 'p1' && v.rrAvg != null).length, imported: DB.vitals.filter(v => v.imported).length, alerts: DB.alerts.filter(a => a.patientId === 'p1' && !a.demo).length }));
  assert.ok(db1.days >= 14 && db1.imported === 14 && db1.alerts === 0, JSON.stringify(db1));

  step('Importing the same file again adds nothing twice');
  await p.click('[data-a="modal"][data-m="devices"]'); await p.waitForSelector('#dv-file', { state: 'attached' });
  await p.setInputFiles('#dv-file', path.join(TMP, 'fast.json')); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => DB.vitals.filter(v => v.imported).length), 14);

  step('A recent imported reading (RR 32, 10 minutes ago) goes through the alert rules');
  await p.click('[data-a="modal"][data-m="devices"]'); await p.waitForSelector('#dv-file', { state: 'attached' });
  await p.setInputFiles('#dv-file', path.join(TMP, 'recent.json')); await p.waitForTimeout(600);
  const al = await p.evaluate(() => { const a = DB.alerts.filter(a => a.patientId === 'p1' && !a.demo).pop(); return a && { level: a.level, status: a.status, codes: a.reasons.map(r => r.code) }; });
  assert.deepEqual(al, { level: 'urgent', status: 'recheck', codes: ['rrHigh'] });
  t = await text(); assert.match(t, /Imported 1 day of watch readings and 1 device reading\. Your care team has been told/);

  step('Ramon types a re-check with breathing rate 33: urgent, emergency sheet opens');
  await go('p_home'); await p.waitForTimeout(300);
  await p.waitForSelector('#v-rr'); await shot('1-patient-recheck-form');
  await p.fill('#v-rr', '33'); await p.click('form[data-submit="vitals"] button:not([type="button"])'); await p.waitForTimeout(600);
  t = await text(); assert.match(t, /911/); await shot('2-patient-urgent');
  const al2 = await p.evaluate(() => { const a = DB.alerts.filter(a => a.patientId === 'p1' && !a.demo).pop(); return { level: a.level, status: a.status, admins: DB.notifications.filter(n => n.userId === 'u_adm1' && /Urgent alert/.test(n.text)).length, team: DB.notifications.filter(n => ['u_pt1', 'u_doc1'].includes(n.userId) && /breathing fast/.test(n.text)).length }; });
  assert.equal(al2.level, 'urgent'); assert.equal(al2.status, 'open'); assert.ok(al2.admins >= 1 && al2.team >= 1, JSON.stringify(al2));
  await p.keyboard.press('Escape'); await p.click('[data-a="close"]').catch(() => {});

  step('Breathing rate 26 typed in: Watch level, care team told');
  await p.evaluate(() => { DB.alerts.forEach(a => { if (a.patientId === 'p1' && a.status !== 'acked') Object.assign(a, { status: 'acked', ackBy: 'u_pt1', ackAt: new Date().toISOString(), outcome: 'Called patient (test).' }); }); saveDB(); });
  await p.evaluate(() => openModal('vitals')); await p.waitForSelector('#modal-root #v-rr');
  await p.fill('#modal-root #v-rr', '26'); await p.click('#modal-root form[data-submit="vitals"] button.primary'); await p.waitForTimeout(500);
  const w = await p.evaluate(() => { const r = DB.vitals.filter(v => v.patientId === 'p1').pop(); const a = DB.alerts.find(a => a.readingId === r.id); return { rr: r.rr, level: r.level, alert: a && a.level }; });
  assert.deepEqual(w, { rr: 26, level: 'watch', alert: 'watch' });

  step('Out-of-range breathing rate is refused with a message');
  await p.evaluate(() => openModal('vitals')); await p.waitForSelector('#modal-root #v-rr');
  await p.fill('#modal-root #v-rr', '90'); await p.click('#modal-root form[data-submit="vitals"] button.primary'); await p.waitForTimeout(300);
  assert.match(await p.$eval('#modal-root #v-rr', el => el.closest('.vfield').querySelector('.err').textContent), /between 4 and 60/);
  await p.click('#modal-root [data-a="close"]').catch(() => p.keyboard.press('Escape'));

  step('Patient My Care shows a breathing-rate chart');
  await go('p_care'); await p.waitForTimeout(300); t = await text(); assert.match(t, /Breathing rate \(breaths\/min\), highest each day/);

  step('Same screens in Bisaya and Tagalog');
  await p.evaluate(() => { setLang('ceb'); render(); }); t = await text(); assert.match(t, /Gikusgon sa pagginhawa/);
  await p.evaluate(() => { setLang('fil'); render(); }); t = await text(); assert.match(t, /Bilis ng paghinga/);
  await p.evaluate(() => { setLang('en'); render(); });

  step('Therapist Kyla: watch panel shows breathing chart and flag; vitals tab shows RR');
  await p.evaluate(() => { S.user = null; }); await signIn('provider');
  await go('t_patient', { id: 'p1' }); await p.waitForTimeout(400); t = await text();
  assert.match(t, /Breathing rate from the watch/); assert.match(t, /Breathing rate up about \d+ breaths\/min/);
  await go('t_patient', { id: 'p1', tab: 'vitals' }); await p.waitForTimeout(400); t = await text();
  assert.match(t, /RR\t/); assert.match(t, /Breathing rate \(breaths\/min\)/);
  assert.match(t, /Imported file · Oximeter \(test\)/);

  step('Therapist pre-session vitals has a respiratory rate field');
  assert.ok(await p.evaluate(() => /name="vt_rr"/.test(VIEWS.t_note.render({ id: 'p1' }))));

  step('Therapist can change respiration limits; bad combinations are refused');
  assert.ok(await p.evaluate(() => { const f = document.querySelector('form[data-submit="vLimits"]'); f.elements.rrUrgentHi.value = 20; F.vLimits(f); return document.body.innerText.includes('further from normal'); }));

  step('AYO team sees the alert but no values');
  await p.evaluate(() => { S.user = null; }); await signIn('admin'); await go('a_alerts'); await p.waitForTimeout(300); t = await text();
  assert.ok(!/\b33\b\/min|RR 33|Breathing rate 33/.test(t));

  step('Phone layout check for the patient form');
  const ph = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const pp = await ph.newPage(); pp.on('pageerror', e => errs.push(e.message));
  await pp.goto(URL); await pp.evaluate(() => sessionStorage.setItem('ayo-intro', '1')); await pp.reload(); await pp.waitForSelector('[data-a="pickRole"]');
  await pp.click('[data-a="pickRole"][data-r="patient"]'); await pp.click('form[data-submit="login"] button.primary'); await pp.waitForTimeout(600);
  await pp.evaluate(() => openModal('vitals')); await pp.waitForSelector('#modal-root #v-rr'); await pp.waitForTimeout(400);
  assert.ok(!(await pp.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), 'horizontal scroll on phone');
  await ph.close();

  assert.deepEqual(errs, [], 'page errors: ' + errs.join('; '));
  console.log('\nALL BREATHING-RATE & CLI IMPORT CHECKS PASSED.');
} finally {
  await b.close();
  server.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}
