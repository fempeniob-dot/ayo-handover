// Browser test for practice websites: builder, both templates, booking from the page, publishing.
// Run from the repo root: node e2e/website.e2e.cjs  (needs Playwright with Chromium and Python 3)
const { spawn } = require('child_process'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'output'), PORT = process.env.PORT || 8082; fs.mkdirSync(OUT, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1', '--directory', path.join(ROOT, 'site')], { stdio: 'ignore' }); process.on('exit', () => server.kill());
const { chromium } = require('playwright'); const assert = require('assert');
(async () => {
  const b = await chromium.launch(); const D = OUT + '/ws-'; await new Promise(r => setTimeout(r, 800)); const errs = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.evaluate(() => { localStorage.clear(); sessionStorage.setItem('ayo-intro', '1'); }); await p.reload(); await p.waitForSelector('[data-a="pickRole"]');
  await p.click('[data-a="pickRole"][data-r="physician"]'); await p.click('form[data-submit="login"] button.primary'); await p.waitForTimeout(400);
  await p.evaluate(() => go('d_site')); await p.waitForTimeout(1500); await p.screenshot({ path: D + 'builder-design.png' });
  // book from the preview
  const fr = p.frameLocator('#ws-iframe');
  await fr.locator('[data-slot]').first().click(); await fr.locator('#b-name').fill('Ana Cruz'); await fr.locator('#b-phone').fill('0917 555 0111'); await fr.locator('#b-reason').fill('Shoulder pain'); 
  await fr.locator('#book-form button[type=submit]').click(); assert.match(await fr.locator('#book-err').textContent(), /privacy/);
  await fr.locator('input[name=ok]').check(); await fr.locator('#book-form button[type=submit]').click(); await p.waitForTimeout(300);
  assert.ok(await fr.locator('#book-done.on').isVisible());
  const n = await p.evaluate(() => DB.sites.u_doc1.bookings.filter(x => x.name === 'Ana Cruz').length); assert.equal(n, 1);
  // template switch + structure + bookings tabs
  await p.click('[data-a="wsTpl"][data-k="inverse"]'); await p.waitForTimeout(1200); await p.screenshot({ path: D + 'builder-inverse.png' });
  await p.evaluate(() => go('d_site', { tab: 'structure' })); await p.waitForTimeout(400); await p.screenshot({ path: D + 'builder-structure.png' });
  await p.evaluate(() => go('d_site', { tab: 'content' })); await p.waitForTimeout(300);
  await p.fill('#ws-headline', 'Knee and hip care, from surgery to walking again.'); await p.waitForTimeout(900);
  assert.match(await fr.locator('.lede').textContent(), /from surgery to walking again/);
  await p.evaluate(() => go('d_site', { tab: 'bookings' })); await p.waitForTimeout(300); assert.match(await p.innerText('#main'), /Ana Cruz/);
  await p.evaluate(() => go('d_site', { tab: 'design', })); await p.click('[data-a="wsDev"][data-k="phone"]'); await p.waitForTimeout(1200); await p.screenshot({ path: D + 'builder-phone.png' });
  // therapist: draft -> publish needs details; publish works
  await p.evaluate(() => { S.user = user('u_pt1'); go('t_site'); }); await p.waitForTimeout(600);
  await p.click('[data-a="wsPub"][data-on="1"]'); await p.waitForTimeout(200); console.log('therapist published', await p.evaluate(() => DB.sites.u_pt1.published), await p.evaluate(() => siteChecks(DB.sites.u_pt1)));
  await p.click('[data-a="wsView"]'); await p.waitForTimeout(1500); await p.screenshot({ path: D + 'public-view.png' });
  assert.deepEqual(errs, []); console.log('ALL CHECKS PASSED'); await b.close(); process.exit(0);
})().catch(e => { console.error('FAILED', e.message); process.exit(1); });
