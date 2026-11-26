// Connected devices: watch card, import, sharing, therapist panel, family view, translations.
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const ok = [], bad = []; const check = (n, c, x = '') => (c ? ok : bad).push((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x));
const tmp = fs.mkdtempSync(path.join(here, 'tmp-')); const demoFile = path.join(tmp, 'watch.json');
execFileSync(process.execPath, [path.join(here, '../cli/ayo-vitals.mjs'), 'demo', '--days', '5', '--out', demoFile]);
const badFile = path.join(tmp, 'bad.json'); fs.writeFileSync(badFile, JSON.stringify({ format: 'ayo-vitals/1', days: [{ day: '2026-11-20', spo2Min: 140 }] }));
const b = await chromium.launch(); const url = 'file://' + path.join(here, '../app/ayo-app.html');
const ctx = await b.newContext(devices['Pixel 7']); const page = await ctx.newPage(); page.on('pageerror', e => bad.push('PAGEERR ' + e.message));
await page.goto(url); await page.click('.splash .skip'); await page.waitForTimeout(400); await page.evaluate("resetDB(); localStorage.removeItem('ayo-prefs'); applyPrefs(); render()");
const ev = s => page.evaluate(s), w = ms => page.waitForTimeout(ms);
const signIn = async e => { await ev("S.user && A.logout()"); await w(120); await page.fill('form[data-submit=login] input[name=email]', e); await page.click('form[data-submit=login] button'); await w(350); };
await signIn('ramon@demo.ayo'); await ev("go('p_care')"); await w(500);
let txt = await page.innerText('#main');
check('My Care shows the watch card with demo label', txt.includes('From your watch') && txt.includes('Demo data') && txt.includes('Resting heart rate'));
check('watch card says readings are not medical measurements', txt.includes('not medical measurements'));
check('vital tiles fit on a phone', await ev("[...document.querySelectorAll('.vital b')].every(e => e.scrollWidth <= e.clientWidth + 1)"));
check('no horizontal scroll on My Care', await ev("document.documentElement.scrollWidth <= innerWidth + 1"));
await page.locator('.watch-card').screenshot({ path: path.join(shots, 'watch_card_phone.png') });
await ev("go('p_profile')"); await w(300);
check('Profile lists the connected watch', (await page.innerText('#main')).includes('Connected devices'));
await page.click('#main button[data-m=devices]'); await w(250);
await page.setInputFiles('#dv-file', badFile); await w(400);
check('impossible values are rejected', await ev("document.querySelector('#toasts').textContent.includes('not a possible value')") && await page.isVisible('#modal-root .modal'));
const before = await ev("DB.watchDays.filter(v => v.patientId === 'p1').length");
await page.setInputFiles('#dv-file', demoFile); await w(500);
const after = await ev("DB.watchDays.filter(v => v.patientId === 'p1').length");
check('CLI file imports and merges by day', after >= before && after <= before + 5 && (await ev("document.querySelector('#toasts').textContent")).includes('Imported 5 days'), before + '→' + after);
check('import is recorded in history and audit', await ev("DB.events.some(e => e.patientId === 'p1' && /watch readings/.test(e.text)) && DB.audit.some(a => a.action === 'Imported watch readings' || a.what === 'Imported watch readings' || JSON.stringify(a).includes('Imported watch readings'))"));
// Therapist sees the panel and the low-oxygen flag from seed day 2
await signIn('krosales@demo.ayo'); await ev("go('t_patient',{id:'p1'})"); await w(500);
txt = await page.innerText('#main');
check('therapist sees watch readings while shared', txt.includes('Watch readings') && txt.includes('Not clinical measurements'));
check('panel never appears in outcome measures', await ev("!DB.plans.p1.measures.some(m => /step|heart|spo2|oxygen/i.test(m))"));
await page.setViewportSize({ width: 412, height: 915 });
// Patient stops sharing
await signIn('ramon@demo.ayo'); await ev("go('p_profile')"); await w(300); await page.click('#dv-share'); await w(300);
check('sharing switch turns off', await ev("deviceOf('p1').share === false"));
await signIn('krosales@demo.ayo'); await ev("go('t_patient',{id:'p1'})"); await w(400);
check('therapist no longer sees readings after sharing stops', !(await page.innerText('#main')).includes('Watch readings'));
// Family member sees it, cannot import
await signIn('joy@demo.ayo'); await ev("go('p_care')"); await w(400);
txt = await page.innerText('#main');
check('family sees “From Ramon’s watch”', txt.includes('From Ramon’s watch'));
await ev("go('p_profile')"); await w(300);
check('family cannot manage devices', !(await page.innerText('#main')).includes('Connected devices'));
// Patient without a watch, in Bisaya
await signIn('ramon@demo.ayo'); await ev("go('p_profile')"); await w(300);
await page.click('#main button[data-act=devRemove]'); await w(200); await page.click('#modal-root button[data-a=devRemove]'); await w(300);
check('disconnect removes the device', !(await ev("deviceOf('p1')")));
await page.click('.lang-pick button[data-l=ceb]'); await w(200); await ev("go('p_care')"); await w(300);
txt = await page.innerText('#main');
check('no-watch prompt appears, translated', txt.includes('Naa kay smartwatch?'));
await page.click('#main button[data-m=devices]'); await w(200); await page.click('#modal-root button[data-a=devDemo]'); await w(400);
check('demo readings reconnect a demo watch', (await page.innerText('#main')).includes('Gikan sa imong relo') && await ev("deviceOf('p1').demo === true"));
await ctx.close();
// Desktop layout
{ const c2 = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p2 = await c2.newPage(); p2.on('pageerror', e => bad.push('PAGEERR ' + e.message));
  await p2.goto(url); await p2.click('.splash .skip'); await p2.waitForTimeout(300); await p2.evaluate("resetDB(); render()");
  await p2.fill('form[data-submit=login] input[name=email]', 'krosales@demo.ayo'); await p2.click('form[data-submit=login] button'); await p2.waitForTimeout(400);
  await p2.evaluate("go('t_patient',{id:'p1'})"); await p2.waitForTimeout(500);
  check('desktop: low blood oxygen flag shown to therapist', (await p2.innerText('#main')).includes('Lowest blood oxygen 91%'));
  await p2.locator('.watch-panel').screenshot({ path: path.join(shots, 'watch_panel_desktop.png') });
  await c2.close(); }
await b.close(); fs.rmSync(tmp, { recursive: true, force: true });
console.log(ok.length + ' passed'); console.log(bad.length ? bad.join('\n') : 'ALL PASSED'); process.exit(bad.length ? 1 : 0);
