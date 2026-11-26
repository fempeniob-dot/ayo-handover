import { createRequire } from 'module'; import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url)); const shots = path.join(here, 'shots'); fs.mkdirSync(shots, { recursive: true });
const b = await chromium.launch(); const page = await (await b.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 1 })).newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + path.join(here, '../app/ayo-app.html')); await page.click('.splash .skip'); await page.waitForTimeout(500);
// 1. traced logo over the brand gradient, same framing as the brand file
await page.evaluate(() => { document.body.innerHTML = `<div style="width:900px;height:900px;display:grid;place-items:center;background:${BRAND_GRADIENT}">${wordmark(215, '#fff')}</div>`; });
await page.screenshot({ path: path.join(shots, 'logo_traced.png') });
// 2. opening animation frames
const times = [0, 600, 900, 1140, 1390, 1600, 1890, 2150, 2500, 2800];
await page.setViewportSize({ width: 1500, height: 640 });
await page.evaluate((times) => {
  document.body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;padding:6px;background:#fff">${times.map((t, i) => `<div style="background:${BRAND_GRADIENT};border-radius:10px;padding:8px"><small style="color:#fff;font:12px Inter">${t} ms</small>${figureMarkup('f' + i, { tone: 'white', chair: false, wheelchair: true })}</div>`).join('')}</div>`;
  times.forEach((t, i) => setPose(document.getElementById('f' + i), poseAt(INTRO, t, 55)));
}, times);
await page.screenshot({ path: path.join(shots, 'intro_frames.png') });
// 3. demo poses in red
const keys = ['SEAT', 'MID', 'STAND_C', 'SQUAT', 'MARCH', 'REACH', 'LIE_HEEL', 'LIE_SLR1', 'LIE_BR1'];
await page.setViewportSize({ width: 1500, height: 380 });
await page.evaluate((keys) => {
  document.body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(9,1fr);gap:6px;padding:6px;background:#fff">${keys.map(k => `<div style="background:#FFF0F1;border-radius:10px;padding:6px"><small style="font:11px Inter">${k}</small>${figureMarkup('d' + k, {})}</div>`).join('')}</div>`;
  keys.forEach(k => setPose(document.getElementById('d' + k), POSE[k]));
}, keys);
await page.screenshot({ path: path.join(shots, 'demo_poses.png') });
await b.close(); console.log(errs.join('\n') || 'NO ERRORS');
