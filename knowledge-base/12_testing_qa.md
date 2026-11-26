# 12. Testing and quality

Purpose: describe every automated test, how to run it, the quality bar AYO is held to, the manual checks per role, and what has never been tested.

---

## 1. Test inventory

All end-to-end suites are Node scripts using Playwright with Chromium. They open the built file `app/ayo-app.html` via a `file://` URL, so **rebuild first** (`cd src && bash build.sh`). Each suite prints `N passed` and either `ALL PASSED` (or `NO ERRORS`) or the list of `FAIL` lines, and exits non-zero on failure. Any uncaught page error is recorded as `PAGEERR` and counts as a failure.

| Suite | Checks | What it covers |
|---|---:|---|
| `tests/e2e_full_journey.mjs` | 20 | One referral through all four roles: patient registration and consent, referral request without a physician, network team routing (no clinical access, ops modal hides clinical text), physician verification, therapist license approval with the checklist, matching offer, therapist acceptance with capacity confirmation, initial assessment signed so treatment becomes active, patient stage shows Treatment active, visit reminder, reminder preference saved, report copy instead of print. |
| `tests/e2e_release2.mjs` | 79 | Every release 2 feature in every role: Bisaya and Tagalog switching, check-in and high-pain safety message, therapist flag, rating stored for AYO only, payments and receipts, balance, emergency sheet, week summary, exercise figure thumbnails, family access (invite, permissions, banner, no Pay without permission, cannot change consent), high contrast, therapist trip (start, check in, check out to linked note), note templates and blocked signing while prompts remain, dictation buttons, autosave, offline banner and outbox, route card, earnings, check-in chart, fees, physician digest and referral templates, clinic front desk scope, Quality and Growth pages. |
| `tests/e2e_ux_fixes.mjs` | 33 | Regressions from the independent UX review: fixed bottom navigation, one primary button on Home, at most two toasts, appointment text not cut off, emergency sheet buttons, rating thank-you card, column spacing, toasts cleared on sign-out, family wording ("at Ramon's home"), Bisaya label fit, translated visit titles and history, round chart ticks (limit labels and watch card excluded), no chart redraw on re-render, phone search placeholder fit, tablet rail labels and card text, table scroll cues, sentence-case statuses, dark mode, reduced motion, high contrast in dark mode, peso axis on earnings. |
| `tests/e2e_devices.mjs` | 6 profiles | Device detection and layout on phone, tablet and desktop profiles (including iPhone and a phone in Chrome "Desktop site" mode): `data-device` value, navigation type, stacked tables on phone, no sideways scrolling, splash centring, resize switching to mobile. Slow; allow up to 8 minutes. |
| `tests/e2e_devices_watch.mjs` | 18 | Smartwatch import: watch card on My Care with demo label and "not medical measurements" note, tiles fit on a phone, CLI file import merges by day, impossible values rejected, history and audit entries, therapist panel only while shared, low-oxygen flag, family view, family cannot manage devices, disconnect, Bisaya prompt, demo readings. Calls the CLI to generate a file. |
| `tests/e2e_vitals.mjs` | 91 | Vitals and smart escalation: GATT number parsing (SFLOAT, FLOAT, kPa, time stamp, 8 and 16-bit heart rate, pulse oximeter, Celsius and Fahrenheit), every default limit and symptom rule, 14-day seed, patient Home card and form (labels, large inputs, last values, BP tip, medicine question, inline errors), normal and watch readings and who is notified, My vitals charts (7 and 30 days, limit lines), BP precaution flow (check first, re-check, hold, exercise lock, AYO escalation after 30 minutes), re-check lower, missed re-check, urgent with symptoms (SOS, SMS, AYO), very low oxygen with re-check, no SMS without consent, offline queue and reconnect, Bluetooth with a simulated device, iPhone fallback, family with and without the vitals permission, clinician Vitals tab, acknowledge with clearance, limits editor validation, pre-session vitals prefilled and saved with the signed note, doctor views, outside doctor blocked, AYO queue without readings, call log, clinic blocked, Quality response times, dark mode, Bisaya and Tagalog at 375 px. |
| `cli/test.mjs` | 14 | `ayo-vitals` CLI against a fake Huawei sign-in and Health Kit server: demo file, check command, impossible values rejected, pull before login, login code exchange, requested scopes, token file permissions (owner only), pull with bearer token, daily summaries (steps sum, SpO2 average and minimum, resting below average heart rate), token refresh, logout. |
| `tests/e2e_all_roles.py`, `tests/e2e_onboarding_and_access.py` | | Older Python Playwright walkthroughs from the first round. Still useful as smoke tests; not maintained alongside the Node suites. |
| `tests/shots_ui.mjs`, `tests/shots_brand.mjs` | | Screenshot generators, not tests. Output in `tests/shots/`. |

Last full run (this handover): every suite above passed.

---

## 2. How to run

```bash
cd src && bash build.sh && cd ..
cd tests
node e2e_full_journey.mjs
node e2e_release2.mjs
node e2e_ux_fixes.mjs
node e2e_devices_watch.mjs
node e2e_vitals.mjs
node e2e_devices.mjs        # slowest
cd ../cli && node test.mjs
```

Environment notes:

- Suites load Playwright with `createRequire(import.meta.url)('playwright')`. In the Claude cloud container Playwright and Chromium are preinstalled globally; do not run `playwright install`. Elsewhere: `npm i -D playwright` in `tests/` and `npx playwright install chromium`.
- Python suites: `pip install playwright && playwright install chromium`, then `python e2e_all_roles.py`.
- Screenshots land in `tests/shots/` (created automatically).

Common patterns in the suites (reuse them in new tests):

```js
await page.goto('file://' + path.join(here, '../app/ayo-app.html'));
await page.click('.splash .skip');                          // skip the opening animation
await page.evaluate("resetDB(); localStorage.removeItem('ayo-prefs'); applyPrefs(); render()");
const signIn = async e => {                                 // email decides the role
  await page.evaluate("S.user && A.logout()");
  await page.fill('form[data-submit=login] input[name=email]', e);  // select by name, ids are generated
  await page.click('form[data-submit=login] button');
};
const ev = s => page.evaluate(s);                           // read DB or call app functions directly
```

- Use phone profiles (`devices['Pixel 7']`, `devices['iPhone SE']` at 375 px, `devices['iPhone 13']`), tablet (`devices['iPad (gen 7)']`) and desktop (`{ viewport: { width: 1366, height: 900 } }`).
- Hidden checkbox chips need `page.check(sel, { force: true })`.
- Time-based rules are tested by editing timestamps and forcing the timer, for example `a.sentAt = 31 minutes ago; runEscalations(true)`.
- Bluetooth is tested by injecting a fake `navigator.bluetooth` with `context.addInitScript`; the iPhone fallback by defining `navigator.bluetooth` as undefined.
- Dark mode and reduced motion via context options `colorScheme: 'dark'`, `reducedMotion: 'reduce'`.
- Translation coverage check (node): extract every `t('...')` literal from patient-facing files and list keys missing from `DICT.ceb` or `DICT.fil`. Run it whenever patient text changes.

---

## 3. The quality loop (repeat until 10 out of 10)

From BUILD_PROMPT section 10. Run after each phase and at the end. Do not call work finished until it passes.

1. **Test:** unit tests, end-to-end suites, accessibility scan, performance check. Walk each role at phone, tablet and desktop widths, light and dark, reduced motion on and off. Take screenshots and look at them.
2. **Score** each dimension 1 to 10 with one line of evidence (a test result, screenshot or measurement). A score without evidence counts as 0.

| # | Dimension | 10 means |
|---|---|---|
| 1 | Functional correctness | Every journey completes; no console or server errors |
| 2 | Clinical workflow logic | Lifecycle, signing, amendments, measurements, vitals levels behave as specified |
| 3 | Access control and privacy | Every unauthorized path blocked (on the server in production) and logged |
| 4 | Visual consistency | One token set, one component set, no stray styles |
| 5 | Information hierarchy | One primary action per screen; status visible at a glance |
| 6 | Ease of use | All ease-of-use targets met (section 4) |
| 7 | Motion | Every animation has a purpose; reduced motion works |
| 8 | Responsiveness | No overflow or cramped layouts at 375, 390, 768, 1024, 1440 px |
| 9 | Accessibility | Zero critical axe issues; full keyboard path through each journey |
| 10 | Performance and reliability | Fast first load on a slow connection; drafts never lost |

3. **Fix** every issue behind a score under 10, most severe first, and re-run the covering tests.
4. **Repeat** until every dimension is 10, or what remains needs an owner decision or something unavailable (live SMS, PRC integration, legal sign-off). Then list exactly what is blocked and why.
5. **Independent review:** a separate reviewer that has not seen the scores reviews code and screens against the rules, design, motion and ease-of-use targets. Resolve what it finds.

Be honest: if a test fails, say so with the output; if a step was skipped, say so.

---

## 4. Ease-of-use targets

- A patient understands care status and next step within 5 seconds of opening Home.
- Common tasks take 3 taps or fewer: confirm a visit, mark an exercise done, open a report, message the care team, add a vitals reading.
- A physician verifies a routine referral in under a minute from the inbox.
- A therapist starts documenting today's visit in 2 taps and signs a routine session note in under 3 minutes.
- A coordinator routes a request or offers a referral from one dialog.
- Touch targets at least 44 px. Labels above fields; validation on submit; focus the first error; never lose typed input.
- Works on a slow mobile connection; drafts survive a dropped connection.
- WCAG 2.2 AA: contrast, keyboard access, visible focus, focus trapped in dialogs, screen-reader labels on icons and charts.

---

## 5. Device and condition matrix

| Condition | Covered by |
|---|---|
| Phone 375 px (iPhone SE), 390 to 412 px (iPhone 13, Pixel 7) | e2e_vitals, e2e_ux_fixes, e2e_release2, e2e_devices |
| Phone in Chrome "Desktop site" mode | e2e_devices |
| Tablet (iPad) | e2e_ux_fixes, e2e_devices |
| Desktop 1366 to 1440 px | e2e_vitals, e2e_devices, e2e_full_journey |
| Dark mode | e2e_ux_fixes, e2e_vitals |
| Reduced motion | e2e_ux_fixes |
| High contrast and large text | e2e_release2, e2e_ux_fixes |
| Offline | e2e_release2 (notes), e2e_vitals (alerts) |
| Bisaya and Tagalog | e2e_release2, e2e_ux_fixes, e2e_vitals, e2e_devices_watch |
| No Bluetooth (iPhone, Firefox) | e2e_vitals |

---

## 6. Manual QA checklist per role

Use a real phone and a real desktop browser where possible. Reset demo data first.

**Patient (ramon@demo.ayo, lourdes@demo.ayo)**
- [ ] Opening animation plays once, skippable, centred; tagline readable.
- [ ] Home: care status and next action clear in 5 seconds; one primary button.
- [ ] Confirm a visit, request a new time.
- [ ] Daily check-in; high pain shows the safety message.
- [ ] Vitals: add a normal reading; a high reading asks for a re-check; hold locks exercises; urgent shows the SOS card.
- [ ] Lourdes: exercises ask for a blood pressure check first.
- [ ] Mark exercises done; watch the demonstration.
- [ ] My Records: reports, documents, payments, history.
- [ ] Pay with GCash (simulated), see receipt.
- [ ] Profile: language switch, text size, contrast, family access, consent, emergency SMS consent, test message.
- [ ] Install to home screen (Android and iPhone); icon and splash correct.

**Family (joy@demo.ayo)**
- [ ] Banner "helping with Ramon's care"; wording about Ramon, not "you".
- [ ] Only permitted actions appear; vitals only with the vitals permission.

**Physician (pybanez@demo.ayo, cgo@demo.ayo)**
- [ ] Overview, digest card, 48-hour vitals alerts card.
- [ ] Open a New referral (moves to Under Review); verify, request info, decline with reason.
- [ ] Create a referral from a template; prompts must be replaced before submit.
- [ ] Patient record: Vitals tab, limits editor, acknowledge an alert.

**Therapist (krosales@demo.ayo)**
- [ ] Overview tasks and vitals alerts; accept an offered referral.
- [ ] Trip: start, late, arrived, check out to note.
- [ ] Note: pre-session vitals prefilled; template; dictation; sign; amendment.
- [ ] Offline: simulate no signal, sign a note, reconnect.
- [ ] Vitals tab: acknowledge with "may exercise today".
- [ ] Schedule, route, earnings, settings.

**AYO network team (admin@demo.ayo)**
- [ ] No clinical content anywhere; Alerts queue shows names and waiting time only.
- [ ] Therapist application checklist; routing; matching; Quality (ratings, response times); Growth.

**Clinic front desk (frontdesk@demo.ayo)**
- [ ] Today, schedule by therapist, confirm visit, record cash, team invites.
- [ ] No clinical pages, no vitals.

---

## 7. What is NOT tested

| Area | Status |
|---|---|
| Real phones and tablets | Only emulated profiles in Chromium. Not run on physical Android or iPhone hardware. |
| Safari and Firefox engines | Not run (Chromium only). |
| Real Bluetooth health devices | Only a simulated device and parser unit checks. |
| Real Huawei Health Kit | CLI tested against a fake server only. |
| Real SMS, push, email | Not sent anywhere; in-app notifications and an SMS log only. |
| Real payments | Gateway simulated. |
| Translations | Drafts; no native-speaker or clinical review. |
| Accessibility scan (axe) | Not automated yet; checks are targeted (labels, sizes, focus, contrast tokens). |
| Load and performance | No load testing; single-user browser storage. |
| Security | No penetration test; access rules exist only in the browser and can be bypassed with dev tools. |
| Data privacy controls | Consent and audit are modelled, not legally reviewed. |
| Clinical safety of vitals limits | Defaults come from the owner's spec; need clinical sign-off. |

---

## Related files

- 00_START_HERE.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 11_compliance_safety_ethics.md
- 15_decision_log.md
- 18_prompts_for_next_agent.md
