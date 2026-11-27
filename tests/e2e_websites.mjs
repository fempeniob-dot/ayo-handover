// Browser test for practice websites: builder, both templates, booking from the page, publishing.
// Run from tests/: node e2e_websites.mjs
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
fs.mkdirSync(OUT, { recursive: true });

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
try {
  const D = path.join(OUT, 'ws_');
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(() => { localStorage.clear(); sessionStorage.setItem('ayo-intro', '1'); }); await p.reload(); await p.waitForSelector('[data-a="pickRole"]');
  await p.click('[data-a="pickRole"][data-r="physician"]'); await p.click('form[data-submit="login"] button.primary'); await p.waitForTimeout(400);
  await p.evaluate(() => go('d_site')); await p.waitForTimeout(1200); await p.screenshot({ path: D + 'builder-design.png' });

  const fr = p.frameLocator('#ws-iframe');
  await fr.locator('[data-slot]').first().click();
  await fr.locator('#b-name').fill('Ana Cruz');
  await fr.locator('#b-phone').fill('0917 555 0111');
  await fr.locator('#b-reason').fill('Shoulder pain');
  await fr.locator('#book-form button[type=submit]').click();
  assert.match(await fr.locator('#book-err').textContent(), /privacy/);
  await fr.locator('input[name=ok]').check();
  await fr.locator('#book-form button[type=submit]').click();
  await p.waitForTimeout(300);
  assert.ok(await fr.locator('#book-done.on').isVisible());
  assert.equal(await p.evaluate(() => DB.sites.u_doc1.bookings.filter(x => x.name === 'Ana Cruz').length), 1);

  await p.click('[data-a="wsTpl"][data-k="inverse"]'); await p.waitForTimeout(900); await p.screenshot({ path: D + 'builder-inverse.png' });
  await p.evaluate(() => go('d_site', { tab: 'structure' })); await p.waitForTimeout(300);
  await p.evaluate(() => go('d_site', { tab: 'content' })); await p.waitForTimeout(300);
  await p.fill('#ws-headline', 'Knee and hip care, from surgery to walking again.'); await p.waitForTimeout(800);
  assert.match(await fr.locator('.lede').textContent(), /from surgery to walking again/);
  await p.evaluate(() => go('d_site', { tab: 'bookings' })); await p.waitForTimeout(300);
  assert.match(await p.innerText('#main'), /Ana Cruz/);
  await p.evaluate(() => go('d_site', { tab: 'design' })); await p.click('[data-a="wsDev"][data-k="phone"]'); await p.waitForTimeout(800);

  await p.evaluate(() => { S.user = user('u_pt1'); go('t_site'); }); await p.waitForTimeout(500);
  await p.click('[data-a="wsPub"][data-on="1"]'); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => DB.sites.u_pt1.published), true);
  await p.click('[data-a="wsView"]'); await p.waitForTimeout(900); await p.screenshot({ path: D + 'public-view.png' });

  assert.deepEqual(errs, [], 'page errors: ' + errs.join('; '));
  console.log('\nALL PRACTICE WEBSITE CHECKS PASSED.');
} finally {
  await b.close();
  server.close();
}
