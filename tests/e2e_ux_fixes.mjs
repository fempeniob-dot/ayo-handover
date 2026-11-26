// Regression checks for the independent UX review findings, plus dark mode, reduced motion and high contrast.
// Run from tests/: node e2e_ux_fixes.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const ok = [], bad = []; const check = (n, c, x = '') => (c ? ok : bad).push((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x));
const b = await chromium.launch(); const url = 'file://' + path.join(here, '../app/ayo-app.html');
async function open(opts) {
  const ctx = await b.newContext(opts); const page = await ctx.newPage(); page.on('pageerror', e => bad.push('PAGEERR ' + e.message));
  await page.goto(url); await page.click('.splash .skip'); await page.waitForTimeout(400); await page.evaluate("resetDB(); localStorage.removeItem('ayo-prefs'); applyPrefs(); render()");
  const ev = s => page.evaluate(s), w = ms => page.waitForTimeout(ms);
  const signIn = async e => { await ev("S.user && A.logout()"); await w(120); await page.fill('form[data-submit=login] input[name=email]', e); await page.click('form[data-submit=login] button'); await w(350); };
  return { ctx, page, ev, w, signIn };
}
// Phone
{ const { ctx, page, ev, w, signIn } = await open(devices['Pixel 7']);
  await signIn('ramon@demo.ayo');
  check('bottom navigation is fixed to the screen', await ev("getComputedStyle(document.querySelector('.bottomnav')).position") === 'fixed');
  await ev('window.scrollTo(0, 2500)'); await w(200);
  const nb = await ev("(() => { const r = document.querySelector('.bottomnav').getBoundingClientRect(); return Math.round(window.innerHeight - r.bottom); })()");
  check('bottom navigation stays visible after scrolling', nb >= 0 && nb < 4, 'gap ' + nb);
  await ev('window.scrollTo(0,0)');
  check('only one primary button on Home', await ev("document.querySelectorAll('#main .btn.primary').length") === 1, await ev("document.querySelectorAll('#main .btn.primary').length"));
  for (let i = 0; i < 5; i++) await ev(`toast('test ${i}')`);
  check('at most two toasts at once', await ev("document.querySelectorAll('#toasts .toast').length") <= 2);
  await ev("go('p_appts')"); await w(200);
  check('appointment time is not cut off', await ev("[...document.querySelectorAll('.appt-card .t')].every(e => e.scrollWidth <= e.clientWidth + 1)"));
  await page.click('.sos-btn'); await w(200);
  check('emergency sheet: Close is not the primary button', !(await page.isVisible('#modal-root .modal-foot .btn.primary')));
  await page.keyboard.press('Escape');
  await ev("go('p_home')"); await w(200); await page.click('.stars button[data-n="5"]'); await page.click('#rate-send'); await w(250);
  check('rating card turns into a thank-you instead of vanishing', await page.isVisible('.thanks-card'));
  const gap = await ev("(() => { const c = document.querySelectorAll('.p-cols > .stack'); if (c.length < 2) return 99; return Math.round(c[1].getBoundingClientRect().top - c[0].getBoundingClientRect().bottom); })()");
  check('space between stacked columns on phone', gap >= 16, 'gap ' + gap);
  await ev("A.logout()"); await w(200);
  check('toasts are cleared on sign-out', await ev("[...document.querySelectorAll('#toasts .toast')].every(t => /Signed out|Naka-sign/.test(t.textContent))"));
  await signIn('joy@demo.ayo'); await ev("go('p_appts')"); await w(200);
  const visit = await ev("apptsOf('p1').find(a => a.status === 'scheduled').id"); await ev(`openModal('appt',{id:'${visit}'})`); await w(150);
  await ev("go('p_home')"); await w(200);
  check('family member sees “at Ramon’s home”, not “your home”', !(await page.innerText('#main')).includes('at your home'));
  check('family member is not asked to rate visits', !(await page.isVisible('.rating-card')));
  check('family navigation reads Care and Records', (await page.innerText('.bottomnav')).includes('Records') && !(await page.innerText('.bottomnav')).includes('My Records'));
  await ev("go('p_care')"); await w(200);
  check('My Care explains a missing permission', (await page.innerText('#main')).includes('has not given you access') || await ev("can('exercises')"));
  await signIn('ramon@demo.ayo'); await ev("go('p_profile')"); await w(200);
  const langY = await ev("document.querySelector('.lang-pick').getBoundingClientRect().top + scrollY");
  check('language settings are near the top of Profile', langY < 900, 'at ' + Math.round(langY) + 'px');
  await page.click('.lang-pick button[data-l=ceb]'); await w(200); await ev("go('p_home')"); await w(250);
  const lines = await ev("Math.max(...[...document.querySelectorAll('.journey .labels span')].map(s => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight))))");
  check('Bisaya status labels fit in two lines', lines <= 2, lines + ' lines');
  check('visit titles translated in Bisaya', (await page.innerText('#main')).includes('Sesyon sa pagtambal'));
  await page.screenshot({ path: path.join(shots, 'fix_p_home_ceb.png'), fullPage: false });
  await ctx.close(); }
// Therapist on phone: the visit sheet stays open through each step
{ const { ctx, page, ev, w, signIn } = await open(devices['Pixel 7']);
  await signIn('krosales@demo.ayo');
  const v = await ev("myAppts().find(a => sameDay(a.start, new Date().toISOString()) && a.patientId === 'p1' && a.status !== 'completed').id");
  await ev(`openModal('appt',{id:'${v}'})`); await w(200); await page.click('#modal-root button[data-m=tripStart]'); await w(200); await page.click('#modal-root button[type=submit]'); await w(300);
  check('visit sheet stays open after Start trip', await page.isVisible('#modal-root button[data-a=tripArrive]'));
  check('visit sheet shows On the way', (await page.innerText('#modal-root .modal-head')).includes('On the way'));
  await page.click('#modal-root button[data-a=tripArrive]'); await w(300);
  check('visit sheet moves on to Check out', await page.isVisible('#modal-root button[data-a=tripCheckout]'));
  await ctx.close(); }
// Second review: family wording, history translation, round chart ticks, chart redraw, phone search box
{ const { ctx, page, ev, w, signIn } = await open(devices['Pixel 7']);
  await signIn('joy@demo.ayo'); await ev("go('p_care')"); await w(250);
  const txt = await page.innerText('#main');
  check('family My Care speaks about Ramon', txt.includes('Ramon’s care') && /Ramon did \d of 7 days/.test(txt));
  await ev("go('p_home')"); await w(200);
  check('family confirm wording names Ramon', !(await page.innerText('#main')).includes('Confirm your visit'));
  await signIn('ramon@demo.ayo'); await ev("go('p_profile')"); await w(200); await page.click('.lang-pick button[data-l=fil]'); await w(200);
  await ev("go('p_records',{tab:'timeline'})"); await w(250);
  check('history entries translated in Tagalog', (await page.innerText('#main')).includes('Natapos ang sesyon ng gamutan'));
  await ev("go('p_care')"); await w(1200);
  const ticks = await ev("[...document.querySelectorAll('svg.chart text.axis[text-anchor=end]')].filter(t => !t.closest('.watch-card') && !t.classList.contains('limit-tx')).map(t => t.textContent)");
  check('chart ticks are round numbers', ticks.every(v => /^\d+(\.5)?$/.test(v)), ticks.join(','));
  await ev("render()"); await w(100);
  check('charts do not replay the drawing animation on every update', await ev("getComputedStyle(document.querySelector('svg.chart path.line')).strokeDashoffset") === '0px');
  await signIn('krosales@demo.ayo'); await w(200);
  check('phone header search is not cut off', await ev("(() => { const i = document.querySelector('#gsearch'); const c = document.createElement('canvas').getContext('2d'); c.font = getComputedStyle(i).font; return c.measureText(i.placeholder).width + 40 <= i.clientWidth; })()"));
  await ctx.close(); }
{ const { ctx, page, ev, w, signIn } = await open(devices['iPad (gen 7)']);
  await signIn('krosales@demo.ayo'); await w(200);
  check('tablet rail shows short text labels', await ev("[...document.querySelectorAll('.nav .short')].every(s => s.offsetParent !== null && s.textContent.length > 0)"));
  await signIn('ramon@demo.ayo'); await w(200);
  check('tablet next-appointment card is not cut off', await ev("[...document.querySelectorAll('.appt-card .t, .appt-card .s')].every(e => e.scrollWidth <= e.clientWidth + 1)"));
  await ctx.close(); }
// Tablet: wide tables show a scroll cue; status names are consistent
{ const { ctx, page, ev, w, signIn } = await open(devices['iPad (gen 7)']);
  await signIn('pybanez@demo.ayo'); await ev("go('d_referrals')"); await w(300);
  const tw = await ev("(() => { const t = document.querySelector('.table-wrap'); return { more: t.scrollWidth > t.clientWidth + 2, cue: t.classList.contains('can-scroll') }; })()");
  check('wide table shows a scroll cue when it scrolls', !tw.more || tw.cue, JSON.stringify(tw));
  const txt = await page.innerText('#main');
  check('status names use sentence case', !/Awaiting Information|Under Review|In Progress/.test(txt) && !txt.includes('Need info'));
  await ctx.close(); }
// Dark mode, reduced motion, high contrast
{ const { ctx, page, ev, w, signIn } = await open({ ...devices['Pixel 7'], colorScheme: 'dark', reducedMotion: 'reduce' });
  await signIn('ramon@demo.ayo');
  const bg = await ev("getComputedStyle(document.body).backgroundColor");
  check('dark mode applies', /rgb\((1\d|2\d),/.test(bg), bg);
  check('reduced motion shortens animations', await ev("parseFloat(getComputedStyle(document.querySelector('.view')||document.body).animationDuration) < 0.01"));
  await page.screenshot({ path: path.join(shots, 'fix_p_home_dark.png'), fullPage: false });
  await ev("go('p_profile')"); await w(200); await page.check('#pf-contrast'); await w(350);
  const c = await ev("(() => { const s = getComputedStyle(document.documentElement); return s.getPropertyValue('--muted').trim(); })()");
  check('high contrast in dark mode lightens secondary text', /#D9DDE3/i.test(c), c);
  await signIn('krosales@demo.ayo'); await ev("go('t_earnings')"); await w(250);
  await page.screenshot({ path: path.join(shots, 'fix_t_earnings_dark.png'), fullPage: false });
  check('earnings axis shows pesos', (await ev("document.querySelector('#main svg.chart').textContent")).includes('₱'));
  await ctx.close(); }
await b.close();
console.log(ok.length + ' passed'); console.log(bad.length ? bad.join('\n') : 'ALL PASSED'); process.exit(bad.length ? 1 : 0);
