// Device adaptation: phone, tablet and desktop each get their own layout. Run: node e2e_devices.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const out = []; let fail = 0; const check = (n, c) => { out.push((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const b = await chromium.launch();
const cases = [
  ['phone', devices['Pixel 7'], 'mobile'], ['phone-landscape', devices['Pixel 7 landscape'], 'mobile'],
  ['tablet', devices['iPad (gen 7)'], 'tablet'], ['tablet-landscape', devices['iPad (gen 7) landscape'], 'tablet'],
  ['desktop', { viewport: { width: 1440, height: 900 } }, 'desktop'], ['desktop-narrow', { viewport: { width: 800, height: 900 } }, 'tablet']
];
for (const [name, opts, expect] of cases) {
  const ctx = await b.newContext(opts); const page = await ctx.newPage(); page.on('pageerror', e => { out.push('PAGEERR ' + name + ' ' + e.message); fail++; });
  await page.goto('file://' + path.join(here, '../app/ayo-app.html')); await page.click('.splash .skip'); await page.waitForTimeout(450);
  check(`${name}: detected as ${expect}`, await page.evaluate('document.documentElement.dataset.device') === expect);
  const noOverflow = async v => { const o = await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth'); check(`${name}: ${v} has no sideways scroll`, o <= 1); };
  await page.click('button:has-text("Sign in")'); await page.waitForTimeout(300); await noOverflow('patient home');
  if (['phone', 'tablet', 'desktop'].includes(name)) await page.screenshot({ path: path.join(shots, `dev_${name}_patient.png`) });
  await page.evaluate('A.logout()'); await page.click('.role-opt[data-r=physician]'); await page.click('button:has-text("Sign in")'); await page.waitForTimeout(300);
  await noOverflow('physician overview');
  await page.evaluate("go('d_referrals')"); await page.waitForTimeout(200); await noOverflow('referral inbox');
  if (['phone', 'tablet', 'desktop'].includes(name)) await page.screenshot({ path: path.join(shots, `dev_${name}_referrals.png`) });
  if (expect === 'mobile') check(`${name}: table rows are cards`, await page.evaluate("getComputedStyle(document.querySelector('.tbl tbody tr')).display") === 'block');
  if (expect === 'tablet') check(`${name}: sidebar is an icon rail`, await page.evaluate("document.querySelector('.sidebar').getBoundingClientRect().width") < 90);
  if (expect === 'desktop') check(`${name}: full sidebar`, await page.evaluate("document.querySelector('.sidebar').getBoundingClientRect().width") > 200);
  await page.click('.tbl tbody tr >> nth=0'); await page.waitForTimeout(250); check(`${name}: row opens referral`, await page.evaluate('S.view') === 'd_referral'); await noOverflow('referral detail');
  await page.evaluate('A.logout()'); await page.click('.role-opt[data-r=provider]'); await page.click('button:has-text("Sign in")'); await page.waitForTimeout(300);
  await page.evaluate("go('t_patient',{id:'p1',tab:'progress'})"); await page.waitForTimeout(250); await noOverflow('therapist patient workspace');
  await page.evaluate("go('t_note',{id:'p1'})"); await page.waitForTimeout(200); await noOverflow('session note');
  await ctx.close();
}
// live switch: a desktop window resized to phone width re-renders
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const page = await ctx.newPage();
await page.goto('file://' + path.join(here, '../app/ayo-app.html')); await page.click('.splash .skip'); await page.waitForTimeout(400);
await page.setViewportSize({ width: 420, height: 800 }); await page.waitForTimeout(400);
check('resize switches layout to mobile', await page.evaluate('document.documentElement.dataset.device') === 'mobile');
await b.close(); console.log(out.join('\n')); console.log(fail ? fail + ' FAILED' : 'ALL PASSED'); process.exit(fail ? 1 : 0);
