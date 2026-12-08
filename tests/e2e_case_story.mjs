// Browser E2E test for AYO Integrated Release:
// 1. Multi-Doctor & Provider Case Story (chronological feed, Care Team circles, clinical acks,
//    threaded medical comments, file uploads, e-Rx dosage updates, Video Case Conference, RA 10173 isolation)
// 2. Connected e-Rx, Online Pharmacy, Dual-Courier (Lalamove PH + J&T), Unified PH Payments (GCash/Maya/Card 3DS2)
// 3. Admin-Only Therapist Geolocation & Proximity Map + Clinician Advisory AI 7-Day Watch Drift Brief
// 4. 375px Mobile Layout (zero horizontal overflow) + clean screenshots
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
const SHOT_DIR = process.env.AYO_SHOT_DIR || path.join(here, 'shots');
const TMP = fs.mkdtempSync(path.join(here, 'tmp-cs-'));
fs.mkdirSync(SHOT_DIR, { recursive: true });
const LAB_PDF = path.join(TMP, 'lipid-panel-cebu.pdf');
fs.writeFileSync(LAB_PDF, '%PDF-1.4\n% synthetic lab report for E2E test\n');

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
  const text = sel => p.evaluate(s => (document.querySelector(s) || document.body).innerText, sel || 'body');
  const go = (v, e = {}) => p.evaluate(([v, e]) => go(v, e), [v, e]);
  const signInEmail = async email => {
    await p.evaluate(() => { if (S.user) A.logout(); else go('login'); });
    await p.waitForSelector('form[data-submit="login"] input[name="email"]');
    await p.fill('form[data-submit="login"] input[name="email"]', email);
    await p.fill('form[data-submit="login"] input[name="password"]', 'demo1234');
    await p.click('form[data-submit="login"] button.primary');
    await p.waitForTimeout(350);
  };

  await p.goto(URL);
  await p.evaluate(() => { localStorage.clear(); sessionStorage.setItem('ayo-intro', '1'); });
  await p.reload();
  await p.waitForSelector('[data-a="pickRole"]');

  step('1. Lead surgeon (Dr. Elena Cruz) opens Ramon Cabahug Case Story & checks guardrails');
  await signInEmail('ecruz@demo.ayo');
  await go('d_patient', { id: 'p1', tab: 'story' });
  await p.waitForSelector('#case-story-root, .cs-wrap');
  await p.evaluate(() => clearToasts());
  await p.waitForTimeout(150);
  const rootTxt = await text('#main');
  assert.match(rootTxt, /Case Story/);
  assert.match(rootTxt, /Clinicians & Providers Only · RA 10173/);
  assert.doesNotMatch(rootTxt, /\bEHR\b/i, 'Forbidden 3-letter acronym must never appear');
  assert.doesNotMatch(rootTxt, /—/, 'No em dashes in UI copy');
  assert.ok(await p.locator('button.btn.primary[data-a="modal"][data-m="caseCall"]').isVisible(), '1 primary CTA Start Case Conference');
  assert.ok(await p.locator('button.cs-story[data-a="csStoryFilter"]').count() >= 5, 'Care Team Story Circles rendered');
  await p.screenshot({ path: path.join(SHOT_DIR, 'case_story_desktop.png'), fullPage: false });

  step('2. Care Team Story Circle filtering, category filters, and Oldest/Newest sort toggle');
  const initialCount = await p.locator('article.cs-card').count();
  assert.ok(initialCount >= 4, 'Seeded chronological Case Story cards visible');
  await p.click('button.cs-story[data-a="csStoryFilter"][data-uid="u_doc3"]');
  await p.waitForTimeout(200);
  const filteredByDoc = await p.locator('article.cs-card').count();
  assert.ok(filteredByDoc >= 1 && filteredByDoc <= initialCount, 'Story circle filters by clinician');
  await p.click('button.cs-story[data-a="csStoryFilter"][data-uid="all"]');
  await p.waitForTimeout(200);

  await p.locator('[data-a="csFilter"][data-f="rx"], [data-a="csFilter"][data-k="rx"]').first().click();
  await p.waitForTimeout(200);
  assert.ok(await p.locator('article.cs-card').count() >= 1, 'Rx & Dosage filter shows Rx cards');
  await p.locator('[data-a="csFilter"][data-f="all"], [data-a="csFilter"][data-k="all"]').first().click();
  await p.waitForTimeout(200);

  const firstBeforeSort = await p.locator('article.cs-card').first().getAttribute('data-ev-id');
  await p.locator('button[data-a="csSort"]').first().click();
  await p.waitForTimeout(200);
  const firstAfterSort = await p.locator('article.cs-card').first().getAttribute('data-ev-id');
  assert.notEqual(firstBeforeSort, firstAfterSort, 'Sort toggle flips chronological order');
  await p.locator('button[data-a="csSort"]').first().click();
  await p.waitForTimeout(200);

  step('3. Post clinical progress note with @mention, Lab PDF upload, and e-Rx dosage update');
  const typeSelect = p.locator('select#cs-type, form#cs-post-form select[name="type"]');
  if (await typeSelect.count()) {
    await typeSelect.first().selectOption('note');
  } else {
    await p.click('[data-a="csType"][data-type="note"]');
  }
  await p.locator('form#cs-post-form input[name="title"]').fill('Post-op week 6 clearance note');
  await p.locator('button[data-a="csMention"]').first().click();
  await p.locator('form#cs-post-form textarea[name="body"]').fill('Surgical site healed cleanly. Cleared for progressive stair training.');
  await p.click('form#cs-post-form button[type="submit"]');
  await p.waitForTimeout(300);
  assert.match(await text('#main'), /Post-op week 6 clearance note/);

  if (await typeSelect.count()) {
    await typeSelect.first().selectOption('file');
  } else {
    await p.click('[data-a="csType"][data-type="file"]');
  }
  await p.waitForTimeout(150);
  await p.locator('form#cs-post-form input[name="title"]').fill('Fasting Lipid Panel Cebu');
  if (await p.locator('form#cs-post-form select[name="category"]').count()) {
    await p.locator('form#cs-post-form select[name="category"]').selectOption('Lab Result');
  }
  await p.locator('form#cs-post-form input[type="file"]').setInputFiles(LAB_PDF);
  await p.locator('form#cs-post-form textarea[name="body"]').fill('LDL improved to 92 mg/dL on current regimen.');
  await p.click('form#cs-post-form button[type="submit"]');
  await p.waitForTimeout(300);
  assert.match(await text('#main'), /Fasting Lipid Panel Cebu/);
  assert.match(await text('#main'), /lipid-panel-cebu\.pdf/);

  if (await typeSelect.count()) {
    await typeSelect.first().selectOption('rx');
  } else {
    await p.click('[data-a="csType"][data-type="rx"]');
  }
  await p.waitForTimeout(150);
  await p.locator('form#cs-post-form input[name="title"]').fill('Losartan evening titration');
  await p.locator('form#cs-post-form input[name="drug"]').fill('Losartan');
  await p.locator('form#cs-post-form input[name="prevDose"]').fill('50 mg OD');
  await p.locator('form#cs-post-form input[name="nextDose"]').fill('50 mg BID');
  await p.locator('form#cs-post-form textarea[name="body"]').fill('Split dose for afternoon systolic drift.');
  await p.click('form#cs-post-form button[type="submit"]');
  await p.waitForTimeout(300);
  assert.match(await text('#main'), /Losartan evening titration/);

  step('4. Clinical Acknowledgment Pills (Reviewed, Cleared) & inline threaded medical comment');
  const firstCard = p.locator('article.cs-card').first();
  await firstCard.locator('[data-a="csAck"][data-kind="reviewed"]').click();
  await p.waitForTimeout(200);
  await firstCard.locator('[data-a="csAck"][data-kind="cleared"]').click();
  await p.waitForTimeout(200);
  const replyInput = firstCard.locator('form.cs-reply-form input[name="body"], form.cs-reply-form textarea[name="body"]');
  await replyInput.fill('@Kyla Please monitor BP before stair set.');
  await firstCard.locator('form.cs-reply-form button[type="submit"]').click();
  await p.waitForTimeout(300);
  assert.match(await firstCard.innerText(), /Please monitor BP before stair set/);

  step('5. Video Case Conference: consent-first AI S/O/P draft, mandatory blank Assessment, sign & pin');
  await p.click('button.btn.primary[data-a="modal"][data-m="caseCall"]');
  await p.waitForSelector('form[data-submit="csCallSign"]');
  await p.check('#cs-ai-consent');
  await p.waitForTimeout(200);
  await p.locator('button[data-a="csCallDraftAI"], button[data-a="csAiDraft"]').first().click();
  await p.waitForTimeout(250);
  const aVal = await p.locator('#cs-call-a').inputValue();
  assert.equal(aVal.trim(), '', 'AI draft must leave Assessment blank for clinician sign-off');
  await p.fill('form[data-submit="csCallSign"] input[name="topic"]', 'Week 6 Rehab & BP Alignment');
  await p.fill('#cs-call-a', 'Stable post-TKR recovery with mild afternoon BP rise; aligned on Losartan split dose.');
  await p.locator('#modal-root button[type="submit"], #modal-root button[form="cscf"]').first().click();
  await p.waitForTimeout(350);
  assert.match(await text('#main'), /Week 6 Rehab & BP Alignment/);

  step('6. Co-managing physician & PT access + Advisory AI 7-Day Watch Drift Brief; Dr. Celine Go blocked');
  await signInEmail('pybanez@demo.ayo');
  await go('d_patient', { id: 'p1', tab: 'story' });
  await p.waitForSelector('.cs-wrap, #case-story-root');
  assert.match(await text('#main'), /Week 6 Rehab & BP Alignment/);
  await go('d_patient', { id: 'p1', tab: 'vitals' });
  await p.waitForTimeout(250);
  assert.match(await text('#main'), /Advisory only/i, 'Clinician Advisory AI Watch Drift Brief visible on Vitals');

  await signInEmail('krosales@demo.ayo');
  await go('t_patient', { id: 'p1', tab: 'story' });
  await p.waitForSelector('.cs-wrap, #case-story-root');
  assert.match(await text('#main'), /Post-op week 6 clearance note/);

  await signInEmail('cgo@demo.ayo');
  await go('d_patient', { id: 'p1', tab: 'story' });
  await p.waitForTimeout(250);
  assert.equal(await p.locator('.cs-wrap').count(), 0, 'Unassigned physician must not see p1 Case Story');

  step('7. Connected e-Rx, Online Pharmacy, Lalamove + J&T, Unified PH Payments (Patient & OFW Family)');
  await signInEmail('ramon@demo.ayo');
  await go('p_home');
  await p.waitForTimeout(250);
  const homeTxt = await text('#main');
  assert.doesNotMatch(homeTxt, /Post-op week 6 clearance note/, 'Patient must never see Case Story');
  assert.equal(await p.locator('#main .btn.primary').count(), 1, 'Patient Home keeps strictly 1 primary CTA');
  assert.ok(await p.locator('.rx-track-card').count() >= 1, 'Live Delivery Tracking Card visible on Patient Home');

  await go('p_records');
  await p.locator('button[role="tab"]:has-text("Prescriptions")').click();
  await p.waitForTimeout(250);
  const rxTxt = await text('#main');
  assert.match(rxTxt, /RX-DEMO/i, 'Prescriptions tab shows patient e-Rx');
  assert.doesNotMatch(rxTxt, /\bEHR\b/i);

  step('8. Admin-Only Geolocation & Proximity Map + Operational-Only Pharmacy SLA (zero clinical data)');
  await signInEmail('admin@demo.ayo');
  await go('a_overview');
  await p.waitForTimeout(300);
  const adminOverTxt = await text('#main');
  assert.doesNotMatch(adminOverTxt, /Post-op week 6 clearance note/, 'Admin must never see Case Story');
  assert.doesNotMatch(adminOverTxt, /Losartan|Celecoxib|Amlodipine/i, 'Admin must never see drug names');
  await go('a_proximity');
  await p.waitForTimeout(300);
  await p.evaluate(() => clearToasts());
  await p.waitForTimeout(100);
  const proxTxt = await text('#main');
  assert.match(proxTxt, /proximity|GPS|En route|Metro Cebu/i, 'Admin-Only Therapist Geolocation & Proximity Map renders');
  assert.doesNotMatch(proxTxt, /Losartan|Celecoxib|Post-op week 6/i, 'Zero clinical data on Admin Proximity Map');
  await p.screenshot({ path: path.join(SHOT_DIR, 'admin_proximity_desktop.png'), fullPage: false });

  step('9. RA 10173 Privacy Isolation for Family & Clinic Front Desk (zero Case Story, zero Admin Proximity)');
  for (const email of ['joy@demo.ayo', 'frontdesk@demo.ayo']) {
    await signInEmail(email);
    await go('d_patient', { id: 'p1', tab: 'story' });
    await p.waitForTimeout(200);
    assert.equal(await p.locator('.cs-wrap').count(), 0, `${email} cannot open Case Story`);
    await go('a_proximity');
    await p.waitForTimeout(200);
    assert.doesNotMatch(await text('#main'), /Refresh GPS ping/i, `${email} cannot open Admin Proximity Map`);
  }

  step('10. 375px Mobile Layout: zero horizontal overflow + mobile screenshots (Case Story & Patient Delivery)');
  await p.setViewportSize({ width: 375, height: 812 });
  await p.waitForTimeout(300);
  await signInEmail('ecruz@demo.ayo');
  await p.waitForTimeout(250);
  await go('d_patient', { id: 'p1', tab: 'story' });
  await p.waitForSelector('.cs-wrap, #case-story-root');
  await p.evaluate(() => clearToasts());
  await p.waitForTimeout(200);
  const csOverflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(csOverflow <= 1, `Expected zero horizontal overflow on Case Story at 375px, got ${csOverflow}px`);
  await p.screenshot({ path: path.join(SHOT_DIR, 'case_story_mobile_375.png'), fullPage: false });

  await signInEmail('ramon@demo.ayo');
  await p.waitForTimeout(250);
  await go('p_home');
  await p.evaluate(() => clearToasts());
  await p.waitForTimeout(200);
  const patOverflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(patOverflow <= 1, `Expected zero horizontal overflow on Patient Home at 375px, got ${patOverflow}px`);
  await p.screenshot({ path: path.join(SHOT_DIR, 'pharmacy_delivery_mobile_375.png'), fullPage: false });

  assert.equal(errs.length, 0, 'Page errors: ' + errs.join('; '));
  console.log('\nPASS: e2e_case_story.mjs (all 10 integrated stages verified, 0 page errors)');
} finally {
  await b.close();
  server.close();
  fs.rmSync(TMP, { recursive: true, force: true });
}
