// Vitals and smart escalation: every role, all alert levels, re-check, exercise lock, offline, Bluetooth,
// iPhone fallback, dark mode, 375px layout and three languages. Run from tests/: node e2e_vitals.mjs
import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); const { chromium, devices } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const ok = [], bad = []; const check = (n, c, x = '') => (c ? ok : bad).push((c ? 'PASS ' : 'FAIL ') + n + (c || !x ? '' : ' :: ' + x));
const b = await chromium.launch(); const url = 'file://' + path.join(here, '../app/ayo-app.html');
const PHONE = { ...devices['iPhone SE'], viewport: { width: 375, height: 740 } };
const fakeBT = () => {
  const bytes = [0x04, 128, 0, 79, 0, 95, 0, 71, 0]; // flags: pulse present, mmHg; 128/79, MAP 95, pulse 71
  const ch = { _l: null, addEventListener(t, f) { this._l = f; }, async startNotifications() { setTimeout(() => this._l({ target: { value: new DataView(new Uint8Array(bytes).buffer) } }), 50); } };
  Object.defineProperty(navigator, 'bluetooth', { configurable: true, get: () => ({ requestDevice: async () => ({ name: 'Omron Test', gatt: { connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => ch }) }), disconnect() { } } }) }) });
};
const noBT = () => Object.defineProperty(navigator, 'bluetooth', { configurable: true, get: () => undefined });
async function open(opts = PHONE, init) {
  const ctx = await b.newContext(opts); if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.on('pageerror', e => bad.push('PAGEERR ' + e.message));
  await page.goto(url); await page.click('.splash .skip'); await page.waitForTimeout(400); await page.evaluate("resetDB(); localStorage.removeItem('ayo-prefs'); applyPrefs(); render()");
  const ev = s => page.evaluate(s), w = ms => page.waitForTimeout(ms);
  const signIn = async e => { await ev("S.user && A.logout()"); await w(120); await page.fill('form[data-submit=login] input[name=email]', e); await page.click('form[data-submit=login] button'); await w(350); };
  // Lourdes with a clean day: no readings or alerts today
  const cleanToday = () => ev("(() => { const now = new Date().toISOString(); DB.vitals = DB.vitals.filter(r => !(r.patientId === 'p2' && sameDay(r.at, now))); DB.alerts = DB.alerts.filter(a => !(a.patientId === 'p2' && sameDay(a.at, now))); saveDB(); render(); })()");
  const enter = async (vals, sel = '#vitals-card form') => {
    for (const [k, v] of Object.entries(vals)) { if (k === 'symptoms') { for (const s of v) await page.locator(`${sel} label.chip:has(input[name=symptoms][value=${s}])`).click(); continue; }
      if (['tempC', 'weightKg'].includes(k)) await page.evaluate(s => { const d = document.querySelector(s + ' details:not(.vtip)'); if (d) d.open = true; }, sel);
      await page.fill(`${sel} input[name=${k}]`, String(v)); }
    await page.click(`${sel} button:not([type=button])`); await w(300);
  };
  return { ctx, page, ev, w, signIn, cleanToday, enter };
}
const notifs = (ev, uid) => ev(`DB.notifications.filter(n => n.userId === '${uid}').length`);

/* 1. Number parsing for Bluetooth GATT profiles and the fixed rules */
{ const { ctx, ev } = await open();
  const r = await ev(`(() => { const dv = a => new DataView(new Uint8Array(a).buffer);
    return { s1: sfloat(0x0078), s2: sfloat(0xF4D2), s3: sfloat(0x07FF), s4: sfloat(0x0FFF), f1: float32(0xFF00016F), f2: float32(0x007FFFFF),
      bp: parseGatt('bp', 0x2A35, dv([0x04, 120, 0, 80, 0, 93, 0, 72, 0])), kpa: parseGatt('bp', 0x2A35, dv([0x01, 0xA0, 0xF0, 0x6B, 0xF0, 0x7C, 0xF0])),
      ts: parseGatt('bp', 0x2A35, dv([0x06, 130, 0, 85, 0, 100, 0, 0xE8, 0x07, 11, 26, 8, 0, 0, 66, 0])),
      hr8: parseGatt('hr', 0x2A37, dv([0x00, 75])), hr16: parseGatt('hr', 0x2A37, dv([0x01, 0x2C, 0x01])), plx: parseGatt('spo2', 0x2A5E, dv([0x00, 97, 0, 70, 0])),
      tc: parseGatt('temp', 0x2A1C, dv([0x00, 0x6F, 0x01, 0x00, 0xFF])), tf: parseGatt('temp', 0x2A1C, dv([0x01, 0xDA, 0x03, 0x00, 0xFF])) }; })()`);
  check('SFLOAT: plain, negative exponent, NaN, negative mantissa', r.s1 === 120 && Math.abs(r.s2 - 123.4) < 1e-9 && r.s3 === null && r.s4 === -1, JSON.stringify([r.s1, r.s2, r.s3, r.s4]));
  check('FLOAT: 36.7 and NaN', Math.abs(r.f1 - 36.7) < 1e-9 && r.f2 === null);
  check('BP measurement with pulse', r.bp.sys === 120 && r.bp.dia === 80 && r.bp.hr === 72, JSON.stringify(r.bp));
  check('BP measurement in kPa converted to mmHg', r.kpa.sys === 120 && r.kpa.dia === 80, JSON.stringify(r.kpa));
  check('BP measurement with time stamp skips 7 bytes to the pulse', r.ts.sys === 130 && r.ts.hr === 66, JSON.stringify(r.ts));
  check('heart rate 8-bit and 16-bit', r.hr8.hr === 75 && r.hr16.hr === 300);
  check('pulse oximeter spot-check', r.plx.spo2 === 97 && r.plx.hr === 70);
  check('thermometer Celsius and Fahrenheit', r.tc.tempC === 36.7 && r.tf.tempC === 37, JSON.stringify([r.tc, r.tf]));
  const c = await ev(`(() => { const L = DEFAULT_LIMITS, k = o => classify(o, L).level;
    return [k({sys:120,dia:80}), k({sys:165,dia:90}), k({sys:150,dia:96}), k({sys:185,dia:90}), k({sys:150,dia:101}), k({sys:85,dia:70}), k({hr:115}), k({hr:135}), k({hr:50}), k({hr:40}), k({spo2:93}), k({spo2:88}), k({tempC:37.5}), k({tempC:38.5}),
      k({sys:120,dia:80,symptoms:['headache']}), k({sys:165,dia:90,symptoms:['dizzy']}), k({sys:120,dia:80,symptoms:['chest']})]; })()`);
  check('default limits: watch, hold, urgent for each value', JSON.stringify(c) === JSON.stringify(['ok', 'watch', 'watch', 'hold', 'hold', 'watch', 'watch', 'urgent', 'watch', 'urgent', 'watch', 'urgent', 'watch', 'urgent', 'watch', 'hold', 'urgent']), JSON.stringify(c));
  check('demo data: 14 days for both patients, one high-BP episode', await ev("['p1','p2'].every(p => new Set(readingsOf(p, 15).map(r => dayKey(r.at))).size >= 13) && DB.alerts.some(a => a.patientId === 'p2' && a.level === 'hold' && a.status === 'acked')"));
  await ctx.close(); }

/* 2. Patient: normal and watch readings, Home card, plain-language result */
{ const { ctx, page, ev, w, signIn, enter } = await open();
  await signIn('ramon@demo.ayo');
  check('Home shows the Vitals card with the shared note', (await page.innerText('#vitals-card')).includes('Shared with your care team'));
  check('Home still has only one primary button', await ev("document.querySelectorAll('#main .btn.primary').length") === 1);
  await page.click('#vitals-card button[data-a=vOpen]'); await w(250);
  check('last values are shown under the inputs', (await page.innerText('#vitals-card')).includes('Last:'));
  check('BP measuring tip is offered', (await page.innerText('#vitals-card')).includes('How to measure correctly'));
  check('medicine question for a patient with hypertension', await page.isVisible('#vitals-card [data-n=meds]'));
  check('inputs are labelled and large', await ev("[...document.querySelectorAll('#vitals-card input.big')].every(i => document.querySelector('label[for='+i.id+']') && i.getBoundingClientRect().height >= 52)"));
  await enter({ sys: 300 }); check('impossible value shows an inline error', await page.isVisible('#vitals-card .vfield.invalid .err'));
  await page.fill('#vitals-card input[name=sys]', ''); await enter({ sys: 130, dia: 82, hr: 70 });
  check('normal reading: plain-language result, no alert', (await page.innerText('#vitals-card')).includes('Your readings look normal.') && await ev("!DB.alerts.some(a => a.patientId === 'p1')"));
  const k0 = await notifs(ev, 'u_pt1'), d0 = await notifs(ev, 'u_doc1');
  await page.click('#vitals-card button[data-a=vOpen]'); await w(200); await enter({ sys: 165, dia: 96 });
  check('watch: amber result and care team told', (await page.innerText('#vitals-card')).includes('Your care team has been told') && await ev("document.querySelector('#vitals-card .icon-tile').classList.contains('amber')"));
  check('watch: therapist and doctor notified', await notifs(ev, 'u_pt1') === k0 + 1 && await notifs(ev, 'u_doc1') === d0 + 1);
  check('watch: AYO team not involved', await ev("!DB.alerts.find(a => a.patientId === 'p1').escalatedAyoAt"));
  check('375px: no horizontal scroll on Home', await ev("document.documentElement.scrollWidth <= innerWidth + 1"));
  await page.screenshot({ path: path.join(shots, 'vitals_home_watch.png'), fullPage: false });
  await ev("go('p_care')"); await w(500);
  check('My vitals charts on My Care with 7 and 30 days', (await page.innerText('#my-vitals')).includes('7 days') && await ev("document.querySelectorAll('#my-vitals svg.chart').length >= 3"));
  await page.click('#my-vitals button[data-k="30"]'); await w(300);
  check('30-day view has limit lines and thinned labels', await ev("document.querySelectorAll('#my-vitals line.limit').length >= 2 && document.querySelectorAll('#my-vitals svg.chart')[0].querySelectorAll('text.axis[text-anchor=middle]').length < 20"));
  check('375px: no horizontal scroll on My Care', await ev("document.documentElement.scrollWidth <= innerWidth + 1"));
  check('Ramon has no BP precaution: exercises not locked', await ev("!document.querySelector('.donebtn[disabled]')"));
  await ctx.close(); }

/* 3. BP precaution: check first, re-check, hold, exercise lock, AYO escalation after 30 minutes */
{ const { ctx, page, ev, w, signIn, cleanToday, enter } = await open();
  await signIn('lourdes@demo.ayo'); await cleanToday();
  check('Home asks for a BP check before exercise (visit confirmation still comes first)', (await page.innerText('#vitals-card')).includes('Your therapist asked you to check your blood pressure') && await ev("(() => { const n = nextAction(me(), referralOf('p2')); return n.icon === 'calendar-clock' || n.icon === 'heart-pulse'; })()"));
  await ev("DB.appointments.filter(a => a.patientId === 'p2' && a.status === 'scheduled').forEach(a => a.status = 'confirmed'); render()"); await w(200);
  check('with nothing else pending, next action is the BP check', (await page.innerText('#main')).includes('Check blood pressure before exercising'));
  check('Home card opens the form straight away', await page.isVisible('#vitals-card input[name=sys]'));
  await ev("go('p_care')"); await w(300);
  check('My Care: “check blood pressure first” and done buttons locked', (await page.innerText('#main')).includes('Check blood pressure first') && await ev("document.querySelectorAll('.donebtn[disabled]').length > 0"));
  await ev("A.toggleEx({ id: DB.hep.find(h => h.patientId === 'p2').id })"); await w(250);
  check('marking an exercise opens the BP check instead', await page.isVisible('#modal-root form[data-submit=vitals]'));
  const k0 = await notifs(ev, 'u_pt1');
  await enter({ sys: 186, dia: 104, hr: 84 }, '#modal-root form'); await ev("go('p_home')"); await w(300);
  check('high first reading asks for a re-check in 5 minutes', (await page.innerText('#vitals-card')).includes('Measure again at') && await ev("DB.alerts.some(a => a.patientId === 'p2' && a.status === 'recheck')"));
  check('nobody is alerted before the re-check', await notifs(ev, 'u_pt1') === k0);
  check('exercises wait during the re-check', await ev("exerciseGate('p2').state === 'recheck'"));
  await enter({ sys: 184, dia: 101 });
  check('re-check still high: hold, therapist and doctor alerted', await ev("DB.alerts.find(a => a.patientId === 'p2' && sameDay(a.at, new Date().toISOString())).level === 'hold'") && await notifs(ev, 'u_pt1') === k0 + 1);
  check('hold: patient told to rest and skip exercises', (await page.innerText('#vitals-card')).includes('Rest today and skip your exercises'));
  check('next action says rest today', (await page.innerText('#main')).includes('Rest today'));
  await ev("go('p_care')"); await w(300);
  check('exercise lock: paused card and buttons disabled', (await page.innerText('#main')).includes('Exercises paused for today') && await ev("document.querySelectorAll('.donebtn[disabled]').length > 0"));
  await page.screenshot({ path: path.join(shots, 'vitals_care_locked.png'), fullPage: false });
  const a0 = await notifs(ev, 'u_adm1');
  await ev("(() => { const a = DB.alerts.find(a => a.patientId === 'p2' && a.status === 'open' && sameDay(a.at, new Date().toISOString())); a.sentAt = new Date(Date.now() - 31 * 60e3).toISOString(); runEscalations(true); })()");
  check('unanswered hold reaches the AYO team after 30 minutes', await notifs(ev, 'u_adm1') === a0 + 1);
  await ctx.close(); }

/* 4. Re-check lower, missed re-check, urgent with symptoms, urgent number, SMS to emergency contact */
{ const { ctx, page, ev, w, signIn, cleanToday, enter } = await open();
  await signIn('lourdes@demo.ayo'); await cleanToday();
  await enter({ sys: 182, dia: 98 }); await enter({ sys: 150, dia: 88 });
  check('re-check lower: recorded as watch, exercises allowed', await ev("DB.alerts.find(a => a.patientId === 'p2' && sameDay(a.at, new Date().toISOString())).level === 'watch' && exerciseGate('p2').state === 'ok'"));
  await cleanToday(); await enter({ sys: 190, dia: 100 });
  await ev("(() => { const a = DB.alerts.find(a => a.status === 'recheck'); a.recheckDeadline = new Date(Date.now() - 1000).toISOString(); runEscalations(true); render(); })()");
  check('missed re-check goes through with the first reading', await ev("(() => { const a = DB.alerts.find(a => a.patientId === 'p2' && a.recheckMissed); return a && a.status === 'open' && a.level === 'hold'; })()"));
  await cleanToday(); const s0 = await ev("DB.sms.length"), a0 = await notifs(ev, 'u_adm1');
  await enter({ sys: 140, dia: 85, symptoms: ['chest'] });
  check('red-flag symptom: urgent at once, emergency numbers open', await page.isVisible('#modal-root .sos-card') && await ev("DB.alerts.some(a => a.patientId === 'p2' && a.level === 'urgent' && a.status === 'open')"));
  check('urgent: emergency contact texted (demo)', await ev("DB.sms.length") === s0 + 1 && await ev("DB.sms[DB.sms.length - 1].to === '0917 555 0110' && DB.sms[DB.sms.length - 1].kind === 'urgent'"));
  check('urgent: AYO team alerted at once', await notifs(ev, 'u_adm1') === a0 + 1);
  await page.keyboard.press('Escape'); await w(200);
  check('urgent: SOS card stays on the Vitals card', await page.isVisible('#vitals-card .sos-card'));
  await page.screenshot({ path: path.join(shots, 'vitals_urgent.png'), fullPage: false });
  await cleanToday(); await enter({ spo2: 88, hr: 96 });
  check('very low oxygen without symptoms: re-check first, with a 911 prompt', await ev("DB.alerts.some(a => a.status === 'recheck' && a.level === 'urgent')") && (await page.innerText('#vitals-card')).includes('call 911'));
  await enter({ spo2: 87 }); await w(200);
  check('re-check still very low: urgent', await ev("DB.alerts.some(a => a.patientId === 'p2' && a.level === 'urgent' && a.status === 'open' && a.recheckId)"));
  await page.keyboard.press('Escape');
  // consent off: no SMS
  await ev("me().consent.smsEmergency = false; saveDB()"); await cleanToday(); const s1 = await ev("DB.sms.length");
  await enter({ hr: 70, symptoms: ['breath'] }); await page.keyboard.press('Escape');
  check('no text without the patient’s consent', await ev("DB.sms.length") === s1);
  await ctx.close(); }

/* 5. Offline: urgent guidance still shows, alert waits in the outbox, sends on reconnect */
{ const { ctx, page, ev, w, signIn, cleanToday, enter } = await open();
  await signIn('lourdes@demo.ayo'); await cleanToday();
  await ev("NET.simulated = true; setOnline(true)"); const k0 = await notifs(ev, 'u_pt1');
  await enter({ sys: 150, dia: 90, symptoms: ['weak'] });
  check('offline: SOS guidance shows on the phone', await page.isVisible('#modal-root .sos-card'));
  await page.keyboard.press('Escape'); await w(150);
  check('offline: alert queued, nobody notified yet', await ev("DB.outbox.some(o => o.kind === 'alert')") && await notifs(ev, 'u_pt1') === k0 && (await page.innerText('#vitals-card')).includes('when you’re back online'));
  await ev("NET.simulated = false; setOnline(true)"); await w(300);
  check('back online: alert sent to the care team', await ev("!DB.outbox.some(o => o.kind === 'alert')") && await notifs(ev, 'u_pt1') === k0 + 1);
  await ctx.close(); }

/* 6. Bluetooth with a simulated device, and the iPhone fallback */
{ const { ctx, page, ev, w, signIn, cleanToday } = await open(PHONE, fakeBT);
  await signIn('lourdes@demo.ayo'); await cleanToday();
  check('Connect a device shows when Bluetooth is available', await page.isVisible('#vitals-card button[data-m=vDevice]'));
  await page.click('#vitals-card button[data-m=vDevice]'); await w(250); await page.click('#modal-root button[data-k=bp]'); await w(600);
  check('device reading fills the form, marked as from the device', await ev("document.querySelector('#vitals-card input[name=sys]').value") === '128' && await ev("document.querySelector('#vitals-card input[name=hr]').value") === '71' && (await page.innerText('#vitals-card')).includes('Omron Test'));
  await page.click('#vitals-card form button:not([type=button])'); await w(300);
  check('saved with source bluetooth and device name', await ev("(() => { const r = todayReadings('p2').pop(); return r.source === 'bluetooth' && r.device === 'Omron Test'; })()"));
  await ctx.close(); }
{ const { ctx, page, ev, w, signIn, cleanToday } = await open(devices['iPhone 13'], noBT);
  await signIn('lourdes@demo.ayo'); await cleanToday();
  check('iPhone: no Connect button, typing explained', !(await page.isVisible('#vitals-card button[data-m=vDevice]')) && (await page.innerText('#vitals-card')).includes('Type the numbers from your device instead'));
  await ctx.close(); }

/* 7. Family: vitals only with the new permission */
{ const { ctx, page, ev, w, signIn } = await open();
  await signIn('joy@demo.ayo');
  check('family with vitals permission sees Ramon’s vitals', (await page.innerText('#vitals-card')).includes('Ramon’s vitals'));
  await page.click('#vitals-card button[data-a=vOpen]'); await w(200);
  check('family form speaks about Ramon', (await page.innerText('#vitals-card')).includes('Did Ramon take blood pressure medicine today?'));
  await page.fill('#vitals-card input[name=sys]', '132'); await page.fill('#vitals-card input[name=dia]', '80'); await page.click('#vitals-card form button:not([type=button])'); await w(300);
  check('family reading is saved under the family member', await ev("todayReadings('p1').pop().by === 'u_fam1'"));
  await ev("patient('p1').careCircle[0].perms.vitals = false; saveDB(); go('p_home')"); await w(300);
  check('without the permission: no vitals card', !(await page.isVisible('#vitals-card')));
  await ev("go('p_care')"); await w(300);
  check('without the permission: no My vitals charts', !(await page.isVisible('#my-vitals')));
  await ev("openModal('vitals')"); await w(150);
  check('without the permission: the form is locked', (await page.innerText('#modal-root')).includes('has not given you access'));
  await ctx.close(); }

/* 8. Clinicians: Vitals tab, limits editor, acknowledge, pre-session vitals, dashboard */
{ const { ctx, page, ev, w, signIn } = await open({ viewport: { width: 1366, height: 900 } });
  await signIn('krosales@demo.ayo');
  check('therapist dashboard: alerts from the last 48 hours', (await page.innerText('.vitals-dash')).includes('Lourdes Abellana'));
  await ev("go('t_patient',{id:'p2',tab:'vitals'})"); await w(500);
  const txt = await page.innerText('#main');
  check('Vitals tab: trend charts with limit lines', await ev("document.querySelectorAll('#main svg.chart').length >= 3 && document.querySelectorAll('#main line.limit').length >= 4"));
  check('Vitals tab: readings table and limits editor', txt.includes('Readings, last 30 days') && await page.isVisible('form[data-submit=vLimits]'));
  check('AI summary card labelled as demo', txt.includes('AI summary · demo') && txt.includes('never decides the alert level'));
  await page.click('#main button[data-m=vAck]'); await w(250);
  await page.click('#modal-root button[data-a=ackChip]'); await page.check('#modal-root input[name=cleared]');
  await page.click('#modal-root button[type=submit]'); await w(300);
  check('acknowledge with outcome and clearance', await ev("DB.alerts.filter(a => a.patientId === 'p2' && sameDay(a.at, new Date().toISOString())).every(a => a.status === 'acked' && a.ackBy === 'u_pt1' && a.cleared)"));
  check('clearance unlocks the patient’s exercises', await ev("exerciseGate('p2').state") === 'ok');
  check('patient is told the reading was reviewed', await ev("DB.notifications.some(n => n.userId === 'u_pat2' && /reviewed your reading/.test(n.text))"));
  await page.fill('form[data-submit=vLimits] input[name=bpHoldSys]', '150'); await page.click('form[data-submit=vLimits] button:not([type=button])'); await w(200);
  check('limits editor rejects a hold limit below the watch limit', await ev("!(DB.vitalLimits.p2 && DB.vitalLimits.p2.bpHoldSys)"));
  await page.fill('form[data-submit=vLimits] input[name=bpHoldSys]', '170'); await page.click('form[data-submit=vLimits] button:not([type=button])'); await w(200);
  check('custom limit saved and used', await ev("limitsOf('p2').bpHoldSys === 170 && classify({ sys: 175, dia: 90 }, limitsOf('p2')).level === 'hold'"));
  await ev("go('t_note',{id:'p2'})"); await w(400);
  check('visit note: pre-session vitals prefilled from today’s home reading', await ev("document.querySelector('#notef input[name=vt_sys]').value") === '183' && (await page.innerText('#pre-vitals')).includes('patient-entered'));
  await page.fill('#notef input[name=vt_sys]', '146'); await page.fill('#notef input[name=vt_dia]', '88');
  for (const n of ['S', 'O', 'A', 'interventions', 'P']) { const el = await page.$(`#notef textarea[name=${n}]`); if (el) await el.fill('Test entry for ' + n); }
  await ev("$$('#notef input[type=number]').filter(i => i.name.startsWith('m_') && !i.value).forEach(i => i.value = '1')");
  await page.click('#notef button[type=submit], #notef button.primary'); await w(250); await ev("A.doSign()"); await w(400);
  check('signed note carries the vitals and adds a visit reading', await ev("(() => { const n = DB.notes.filter(n => n.patientId === 'p2' && n.status === 'signed').pop(); return n.vitals && n.vitals.sys === 146 && todayReadings('p2').some(r => r.by === 'u_pt1' && r.sys === 146); })()"));
  const nid = await ev("DB.notes.filter(n => n.patientId === 'p2' && n.status === 'signed').pop().id");
  await ev(`openModal('note',{id:'${nid}'})`); await w(200);
  check('vitals inserted in the visit note automatically', (await page.innerText('#modal-root')).includes('Vitals before session: BP 146/88'));
  await page.keyboard.press('Escape');
  await signIn('cgo@demo.ayo');
  check('doctor dashboard: alerts card', await page.isVisible('.vitals-dash'));
  await ev("go('d_patient',{id:'p2',tab:'vitals'})"); await w(400);
  check('doctor: Vitals tab on the patient record', (await page.innerText('#main')).includes('Alert limits') && await ev("document.querySelector('.tabs [aria-selected=true]').textContent.startsWith('Vitals')"));
  await signIn('pybanez@demo.ayo');
  check('a doctor outside the care team cannot see vitals', await ev("!canSeeVitals(S.user, 'p2') && !recentAlertsFor(S.user).some(a => a.patientId === 'p2')"));
  await ctx.close(); }

/* 9. AYO team and clinic front desk: no vitals access */
{ const { ctx, page, ev, w, signIn } = await open({ viewport: { width: 1366, height: 900 } });
  await signIn('admin@demo.ayo');
  check('AYO team: Alerts in the navigation', await page.isVisible('.nav button[data-v=a_alerts]'));
  await ev("go('a_alerts')"); await w(300); const at = await page.innerText('#main');
  check('AYO queue shows who and how long', at.includes('Lourdes Abellana') && at.includes('Waiting'));
  check('AYO queue shows no readings', !/\b\d{2,3}\/\d{2,3}\b/.test(at) && !/mmHg|SpO2|bpm|°C/.test(at) && !at.includes('AI summary'));
  await page.click('#main button[data-m=opsLog]'); await w(200); await page.click('#modal-root button[type=submit]'); await w(200);
  check('AYO team can log a call', await ev("DB.alerts.some(a => (a.opsLog || []).length)"));
  check('AYO team cannot open vitals', await ev("!canSeeVitals(S.user, 'p2'), accessLevel(S.user, 'p2') === 'none'"));
  await ev("go('t_patient',{id:'p2',tab:'vitals'})"); await w(200);
  check('AYO team: patient vitals page refused', !(await page.innerText('#main')).includes('Readings, last 30 days'));
  await ev("go('a_quality')"); await w(300);
  check('Quality: alert response time per therapist', (await page.innerText('#main')).includes('Alert response') && (await page.innerText('#main')).includes('Kyla Rosales'));
  await signIn('frontdesk@demo.ayo');
  check('clinic: no vitals access or alerts', await ev("!canSeeVitals(S.user, 'p1') && !canSeeVitals(S.user, 'p2') && !document.querySelector('.nav button[data-v=a_alerts]')") && !/Vitals|mmHg/.test(await page.innerText('#app')));
  await ev("go('d_patient',{id:'p2',tab:'vitals'})"); await w(200);
  check('clinic: vitals page refused', !(await page.innerText('#main')).includes('Readings, last 30 days'));
  await ctx.close(); }

/* 10. Languages, dark mode, 375px */
{ const { ctx, page, ev, w, signIn, cleanToday } = await open({ ...PHONE, colorScheme: 'dark' });
  await signIn('lourdes@demo.ayo'); await cleanToday();
  const bg = await ev("getComputedStyle(document.querySelector('#vitals-card')).backgroundColor");
  check('dark mode: vitals card uses dark surface', /rgb\((2\d|3\d),/.test(bg), bg);
  await page.screenshot({ path: path.join(shots, 'vitals_dark_375.png'), fullPage: false });
  for (const [l, word, note] of [['ceb', 'Presyon sa dugo', 'medikal nga termino'], ['fil', 'Presyon ng dugo', 'medikal na termino']]) {
    await ev(`setLang('${l}')`); await w(250); await ev("go('p_home')"); await w(300);
    const tx = await page.innerText('#vitals-card');
    check(`${l}: vitals card translated with the reviewed-translation note`, tx.includes(word) && tx.includes(note) && !tx.includes('Save reading') && !tx.includes('Any of these right now'), tx.slice(0, 200));
    check(`${l}: no horizontal scroll at 375px`, await ev("document.documentElement.scrollWidth <= innerWidth + 1"));
  }
  await page.screenshot({ path: path.join(shots, 'vitals_fil_dark.png'), fullPage: false });
  await ev("setLang('en')"); await w(200); await ev("go('p_home')"); await w(300);
  const en = await page.innerText('#vitals-card');
  check('en: back to English', en.includes('Blood pressure'), en.slice(0, 200));
  await ctx.close(); }

await b.close();
console.log(ok.length + ' passed'); console.log(bad.length ? bad.join('\n') : 'ALL PASSED'); process.exit(bad.length ? 1 : 0);
