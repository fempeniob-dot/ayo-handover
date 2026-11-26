# 09. Architecture and code

Purpose: explain how the AYO prototype is built, where everything lives, how it runs, the patterns to follow when extending it, the traps already found, and how to move it to a production stack.

---

## 1. Summary

- The prototype is a **single-file web app** (`app/ayo-app.html`, about 550 KB) built by concatenating readable source parts in `src/`.
- Plain HTML, CSS and JavaScript. **No framework, no bundler, no backend.** Two CDN dependencies: Lucide icons 0.383.0 (jsDelivr) and the Inter font (Google Fonts).
- All data is **synthetic demo data** kept in the browser's `localStorage`. Every browser has its own copy. Nothing is shared between devices or people.
- The whole UI is re-rendered from state on every change (`render()`), similar to a tiny hand-written virtual DOM without diffing.
- Installable as a PWA (manifest, icons, network-first service worker) when served over http(s).
- A separate Node command-line tool (`cli/ayo-vitals.mjs`) pulls smartwatch readings from Huawei Health Kit into a file the app can import.
- A separate Remotion project (`remotion/`) renders the opening animation as video.

---

## 2. Repository map (`/home/user/ayo`, in the handover zip as `source/`)

| Path | What it holds |
|---|---|
| `src/` | The app source, split into readable parts, plus `build.sh`. **Edit here, never in `app/ayo-app.html`.** |
| `app/` | Build output: `ayo-app.html` (the whole app), `icons/`, `manifest.webmanifest`, `sw.js`. Open `ayo-app.html` directly in a browser to run the app. |
| `site/` | Deploy-ready copy for Netlify or any static host: `index.html` (a copy of `app/ayo-app.html`), `icons/`, `manifest.webmanifest`, `sw.js`, `_headers`. Currently holds the release before vitals (see 13_deployment_and_environments.md). |
| `cli/` | `ayo-vitals` command-line tool (Huawei Health Kit to AYO readings file): `ayo-vitals.mjs`, `test.mjs`, `package.json`, `README.md`. |
| `tests/` | Playwright end-to-end suites (`*.mjs`, Node), two older Python walkthroughs (`*.py`), screenshot scripts (`shots_ui.mjs`, `shots_brand.mjs`), `shots/` output. |
| `remotion/` | Opening animation as a Remotion composition (`src/AyoIntro.tsx`, `Root.tsx`, `index.ts`), rendered `out/ayo-intro.mp4` and a still frame. `node_modules/` is not shipped; run `npm install`. |
| `brand/` | Official logo `ayo-logo.png` (supplied by the owner), vector versions `ayo-logo-white.svg`, `ayo-logo-red.svg`, `ayo-app-icon.svg`, and `icons/` (favicons 16 to 64 px, `favicon.ico`, app icons 180, 192, 512, 1024, splash and maskable icons). |
| `docs/` | `AYO_master_prompt_and_strategy_transcript.md` (original master prompt, business model, market research) and `FEATURE_SPEC.md` (release 2 spec with acceptance criteria). |
| `screenshots/` | Reference screenshots of every major screen from earlier rounds. |
| `dist/` | Generated downloads (for example `ayo-vitals-cli.zip`). |
| `handover/` | This knowledge base. |
| `HANDOFF.md` | Running status file: what exists, decisions, gaps. Keep it updated. |
| `BUILD_PROMPT.md` | Full build prompt for all modules (target architecture, modules, design, motion, quality loop). |
| `PROMPT.md` | Short starter prompt from the first handoff. |
| `AYO-app.zip`, `AYO-site.zip` | Earlier downloadable bundles. Superseded by the handover zip. |

---

## 3. Source files (`src/`)

| File | Lines (approx.) | Responsibility |
|---|---:|---|
| `01_head.html` | 850 | `<head>`: meta, icons, manifest link, fonts, Lucide script, and **all CSS**: design tokens (light, dark, high contrast), components, layouts for phone, tablet and desktop, splash, charts, vitals styles. |
| `02_core.js` | 330 | Utilities (`$`, `$$`, `esc`, `uid`, dates like `dAt`, `dayKey`, `sameDay`, `fmtDate`, `fmtTime`, `fmtStamp`, `ago`), `detectDevice`, `fitPhone`, `retargetMedia`, `applyDevice`, `labelTables`, the AYO figure engine (poses, keyframes, `figureMarkup`, `setPose`, `wordmark`, `brandTile`), `lineChart`, `ring`, `bars`, `field`, `validate`, `toast`, `slideIndicator`, `scrollCues`, `empty`, `ic`, `badge`, `avatar`. |
| `02b_i18n.js` | 40 | Language and display preferences: `LANGS`, `LANG`, `t()`, `LOCALE()`, `PREFS`/`savePrefs` (key `ayo-prefs`), `setLang`, `applyPrefs` (text size, contrast, data saver), `A.setLang`, `A.setPref`, `I.prefSwitch`. |
| `02c_dict.js` | 1,145 | `DICT = { ceb: {...}, fil: {...} }`: about 550 draft Bisaya and Tagalog strings per language, including `nav:` labels and event-text patterns. |
| `03_data.js` | 450 | `DB_VERSION`, `STORE_KEY`, `MEASURE_DEFS`, `HEP_LIBRARY`, `seed()`, `loadDB`, `saveDB`, `resetDB`, `STAGES`, `accessLevel`, `myPatients`, `visibleEvents`, `audit`, `logEvent`, `notify`, `opsView`, matching (`matchProviders`, `activeLoad`, `neededSpecialties`), `runReminders`, measurement series, adherence, care circle (`careGrant`, `careMembers`, `CARE_PERMS`, `can`), payments helpers (`feeOf`, `apptPaid`, `balanceOf`, `activePackage`, `applyPackage`, `peso`), check-ins, ratings, clinic helpers. |
| `04_app.js` | 350 | Global state `S`, registries `VIEWS`, `MODALS`, `A`, `F`, `I`, `go`, `openModal`, `closeModal`, `render`, event delegation, navigation (`NAVS`, `SHORT_NAV`, `ROLE_LABEL`, `navLabel`), patient and clinician shells, account drawer, notifications, messaging threads, shared modals (exercise, report, upload, confirm, access log), `doneToday`, `A.toggleEx`. |
| `05_patient.js` | 490 | Patient and family experience: Home (`nextAction`, journey, live trip card, check-in, rating, balance), Appointments, My Care (exercises, week summary, progress), My Records (reports, documents, payments, history), payments modals, Emergency sheet, Profile (language, display, family access, consent, reminders), referral request. |
| `06_physician.js` | 260 | Referring physician: Overview, Referrals inbox, referral review (verify, request info, decline), new referral form, Patients, patient clinical profile, messages, `canSeeProgress`, `MODALS.note`. |
| `06b_physician_plus.js` | 80 | Weekly digest card and email switch (simulated), referral templates and saved personal templates. |
| `07_provider.js` | 390 | Therapist: Overview, My Patients, Referrals (accept), patient workspace with tabs (`WS_TABS`), SOAP documentation (`VIEWS.t_note`, `collectNote`, `F.signNote`, `A.doSign`, `finalizeSign`), amendments, schedule, plan, progress, attachments, care team. |
| `07b_admin.js` | 200 | AYO network team: Overview, Therapists (license checklist), Referrals (routing, matching), Quality, Growth, Plans, Activity log. Operational data only. |
| `07c_provider_plus.js` | 230 | Therapist release 2: note templates, dictation, trip states (start, late, arrived, check out), daily route and map, overview alert cards, check-in panel, fees and packages in Settings, `sparkline`, Earnings page. |
| `07d_clinic.js` | 95 | Clinic front desk: Today, Schedule by therapist, confirm, record cash payment, new appointment, Payments, Team and invites. No clinical access. |
| `07e_offline.js` | 55 | `NET`, `initNet`, `setOnline`, simulated "no signal", net banner, `queueSign`, `flushOutbox`, note autosave. |
| `07f_devices.js` | 160 | Connected watch (Huawei) readings imported from the CLI file format `ayo-vitals/1`, stored in `DB.watchDays`, watch card in My Care, therapist watch panel. |
| `07g_vitals.js` | 280 | Vitals engine: limits, `classify`, re-check rule, `seedVitals`, escalation (`escalate`, `dispatchAlert`, `runEscalations`), `saveReading`, `exerciseGate`, `alertSummary` (AI summary demo), Bluetooth GATT parsers (`sfloat`, `float32`, `parseGatt`), `hasBluetooth`. |
| `07h_vitals_patient.js` | 215 | Vitals patient and family UI: Home vitals card, form, re-check, result, SOS, `nextAction` override, My Care gate and charts, `A.toggleEx` guard, Bluetooth modal and connect, emergency SMS consent and test message. |
| `07i_vitals_clinic.js` | 210 | Vitals clinician UI: Vitals tab (alerts, AI summary card, charts with limit lines, readings table, limits editor), acknowledge modal, pre-session vitals in notes, vitals in note modal, 48-hour dashboard card, AYO alert queue `a_alerts`, call log, Quality response times. |
| `07j_vitals_i18n.js` | 230 | Draft Bisaya and Tagalog strings for vitals (merged into `DICT`). |
| `08_auth.js` | 165 | Sign-in (email routes by account type, demo tiles), registration and 6-step onboarding, splash animation (`runSplash`), boot: `loadDB`, schema check, `applyPrefs`, `applyDevice`, `initNet`, service worker registration, resize listener. |
| `build.sh` | 8 | Concatenates the JS parts, checks syntax, wraps with `01_head.html`. |

---

## 4. Build

```bash
cd src
./build.sh            # writes ../app/ayo-app.html; prints "Built ../app/ayo-app.html"
```

What `build.sh` does:

1. `cat` the JS parts in this exact order into `$TMPDIR/ayo_all.js`:
   `02_core.js 02c_dict.js 03_data.js 04_app.js 02b_i18n.js 05_patient.js 06_physician.js 06b_physician_plus.js 07_provider.js 07b_admin.js 07c_provider_plus.js 07d_clinic.js 07e_offline.js 07f_devices.js 07g_vitals.js 07h_vitals_patient.js 07i_vitals_clinic.js 07j_vitals_i18n.js 08_auth.js`
2. `node --check` the combined script (catches syntax errors only).
3. Write `01_head.html` + `<script>` + script + `</script></body></html>` to `../app/ayo-app.html`.

Order rules (learned the hard way):

- **`02b_i18n.js` must come after `04_app.js`.** It assigns to `A` and `I`, which are `const` registries declared in `04_app.js`. Loading it earlier threw "Cannot access 'A' before initialization" and blanked the app.
- `02c_dict.js` must come before anything that calls `t()` at load time and before `07f`/`07j`, which `Object.assign` into `DICT.ceb` and `DICT.fil`.
- Feature files that wrap earlier views (`06b`, `07c`, `07f` to `07i`) must come **after** the file that defines the view they wrap.
- `08_auth.js` is last because it boots the app.
- `set -e` is on: run it **from inside `src/`**. Run from elsewhere, the `cat` fails and nothing is written.

To refresh the Netlify copy after a build, see 13_deployment_and_environments.md (`site/index.html` is a copy of `app/ayo-app.html`).

---

## 5. Runtime architecture

### 5.1 State and data

| Thing | Where | Notes |
|---|---|---|
| `S` | `04_app.js` | UI state: `user`, `view`, `p` (view params), `modal`, `navOpen`, plus feature flags such as `S.vForm`, `S.vDraft`, `S.vRange`, `S.vcRange`, `S.editCheckin`, `S._pendingSign`. Not persisted. |
| `DB` | `03_data.js` | All records. Persisted to `localStorage` key **`ayo-demo-db`** by `saveDB()` after every change. |
| `DB_VERSION` | `03_data.js` | Currently **7**. `loadDB()` reseeds when the stored `v` differs or the data is older than 3 days. **Bump it whenever the seed shape changes**, otherwise old browsers keep stale data. |
| `seed()` | `03_data.js` | Builds all demo data relative to today (`dAt(days, h, m)`), then passes it through `seedVitals(db)` (from `07g_vitals.js`; hoisting makes this work at boot). |
| Boot schema check | `08_auth.js` | `if (!DB.applications \|\| !DB.payments \|\| !DB.watchDays \|\| !DB.alerts) resetDB();`. Add new collections here too. |
| Preferences | `localStorage` key `ayo-prefs` | Language, text size, contrast, data saver. Separate from DB so a demo reset keeps them. |
| Theme | `localStorage` key `ayo-theme` | Light, dark or system. |

See 10_data_model.md for every collection and field.

### 5.2 Rendering and navigation

- `go(view, params)` sets `S.view` and `S.p`, then calls `render()`.
- `render()` rebuilds the shell and the current view's HTML from `VIEWS[S.view].render(S.p)`, re-creates Lucide icons, runs `labelTables`, `animateIndicators` (sliding tab and nav indicators), `scrollCues`, and `renderNetBanner`.
- Every view is `VIEWS.name = { role: 'patient' | 'physician' | 'provider' | 'admin' | 'clinic', render(p) { return html } }`. Views named by prefix: `p_` patient, `d_` doctor, `t_` therapist, `a_` admin, `c_` clinic.
- Modals: `openModal(type, data)` sets `S.modal`; `MODALS[type](data)` returns `{ title, sub, body, foot, wide, drawer }`. `closeModal()` clears and re-renders. Phones show modals as bottom sheets. Focus is trapped; Escape closes.
- All HTML is built with template strings. **Escape every user or data value with `esc()`** before it enters HTML.

### 5.3 Event delegation (no inline handlers)

| Attribute | Dispatch | Signature |
|---|---|---|
| `data-a="name"` on a button | `A[name](el.dataset, el)` on click | `A.name = (d, el) => {}` |
| `data-submit="name"` on a form | `F[name](form)` on submit (default prevented) | `F.name = f => {}` |
| `data-change="name"` on an input | `I[name](el)` on change | `I.name = el => {}` |
| `data-input="name"` on an input | `I[name](el)` on input (live, for sliders) | `I.name = el => {}` |
| `data-a="go" data-v="view" data-id data-tab data-f` | `go(v, { id, tab, f })` | built in |
| `data-a="modal" data-m="type"` plus any `data-*` | `openModal(type, dataset)` | built in |
| `data-a="close"` | `closeModal()` | built in |

### 5.4 Shared helpers worth knowing

- `field({ name, label, type, value, required, hint, err, options, rows, attrs, placeholder })` returns a labelled field. It **generates its own id** (`f-name-random`). Fields without `required` get "(optional)" added to the label.
- `validate(form, checks)` checks required fields and custom validators, marks `.field.invalid`, focuses the first error, returns `FormData` or `null`.
- `toast(msg, kind)` shows at most two toasts at a time. `clearToasts()` runs on sign-out.
- `lineChart({ labels, series, unit, target, better, height, min, max, title, fmt, limits, every })`:
  - `target` draws a green dashed goal line labelled "Goal" (translated).
  - `limits: [{ v, label, tone: 'amber' | 'red' }]` draws dashed limit lines; labels alternate right and left so they do not overlap.
  - `every` thins x-axis labels (always keeps the last).
  - `fmt` formats y-axis ticks (for example pesos or "2k"). Ticks are rounded to 1, 2, 2.5 or 5 times a power of ten.
  - The draw-in animation only runs when the chart sits inside `.view`, so re-renders do not replay it.
- `sparkline(values)` small inline trend (therapist overview).
- Figure engine: poses are sets of points (`POSE.LOGO`, `W_*` wheelchair poses, exercise poses). `poseAt` interpolates keyframes with follow-through; `setPose(svg, pose)` updates an SVG made by `figureMarkup(id, { chair, wheelchair, shadow, sheen, label, tone, vb })`. The letters A (legs), y (torso and arm) and O (head) form the AYO person. Used by the splash and exercise demonstrations.

### 5.5 Languages

- `t('English text', { vars })` returns the current language's string from `DICT[LANG]`, falling back to English. Keys are the English sentences themselves.
- `LANG` is `en`, `ceb` (Bisaya) or `fil` (Tagalog). `LOCALE()` gives the date locale. `setLang(l)` saves and re-renders.
- `navLabel(label)` uses short `nav:` keys for the bottom bar where translations are long.
- Patient, family, sign-in and onboarding screens are translated. **Clinician, admin and clinic screens stay in English by design.**
- Event and history texts are translated by pattern (`EVENT_PATTERNS`, `eventT` in `05_patient.js`).
- To find missing strings, extract every `t('...')` literal from patient files and compare with `DICT.ceb`/`DICT.fil` (a node one-liner was used for vitals; see 12_testing_qa.md).

### 5.6 Device adaptation

- `detectDevice()` classifies phone, tablet or desktop from user agent, `navigator.userAgentData`, coarse pointer, touch points, screen size and aspect ratio (`phoneScreen = (coarse || touch) && (sw < 600 || (sw < 1300 && sh / sw >= 1.85))`). It sets `data-device` and `data-input` on `<html>` and re-checks on resize and rotation.
- `fitPhone(isPhone)` handles Chrome's "Desktop site" mode on phones, which renders a 980 px layout: it zooms the page to fit and sets `--fit`. `retargetMedia(width)` rewrites width media queries so phone CSS applies.
- **All viewport units go through CSS variables** `--vw`, `--vh`, `--dvh`, corrected by `[data-fit]` (`calc(1vw / var(--fit))`). Never write raw `vw`/`vh` in new CSS; use `calc(N * var(--vw))`. Raw units were multiplied by the zoom and pushed the splash off-centre.

### 5.7 Offline and background rules

- `NET.online` follows the browser plus a demo "Simulate no signal" switch (`NET.simulated`) in the account drawer.
- Signed notes made offline go to `DB.outbox` (`kind: 'sign'`) and are finalised on reconnect with the original sign time. Vitals alerts made offline go to `DB.outbox` (`kind: 'alert'`). `flushOutbox()` handles both (vitals wraps it).
- Note drafts autosave on the device about 1.2 s after typing stops.
- `runReminders()` creates in-app reminder notifications once each (visits, unfinished exercises, unconfirmed visits). No SMS is sent.
- `runEscalations(force)` (throttled to 20 s) moves missed re-checks forward and escalates unanswered hold alerts to the AYO team after 30 minutes. It runs on Home, My Care, Overview screens and the alert queue. In production this must be a server job.

### 5.8 Access control (front-end only in the prototype)

| Function | Rule |
|---|---|
| `accessLevel(u, pid)` | `admin` and `clinic` always `none`. Patient: `self` for own record (family only with an active grant). Physician: `full` if on any of the patient's referrals. Therapist: `full` if assigned; `preview` (no name or contact) for verified, unassigned referrals. Otherwise `none`. |
| `can(perm)` | Patient: always true. Family: only permissions granted in the patient's care circle (`progress`, `vitals`, `visits`, `exercises`, `message`, `pay`). Clinicians: false (they use `accessLevel`). |
| `careGrant(u)` | The active care-circle entry for a family user. |
| `opsView(r)` | The only referral fields the network team reads: name, barangay, service, urgency, status, who is involved. |
| `canSeeProgress(u, pid)` | Physician sees progress only while the patient's "share progress with my referring doctor" consent is on. |
| `canSeeVitals(u, pid)` | Only physicians and therapists with `full` access. Never admin or clinic. |
| `audit(action, pid)` | Append to `DB.audit`. Called on views and changes; blocked attempts are logged too. |
| `logEvent(pid, type, text, vis, icon, tone)` | Patient timeline entry with the roles allowed to see it. |

**These checks are UI-level only.** Anyone with browser dev tools can read `localStorage`. Production must enforce the same rules on the server and in the database (row-level security).

### 5.9 PWA

- `app/manifest.webmanifest`: `id`, `start_url` and `scope` are `./`, `display: standalone`, portrait, background `#EA4E61`, theme `#E8434F`. Icons: `purpose: any` uses transparent white-wordmark splash icons (`splash-192/512`); `purpose: maskable` uses flat red `#EA4E61` with the wordmark (`maskable-192/512`). This removed the rounded white tile on the Android launch screen.
- `app/sw.js`: cache `ayo-v5`, network-first with cache fallback, precaches core files. **Bump the cache name on every deploy.**
- Registration happens only over `http:`/`https:` (`08_auth.js`), never from `file://`.
- `_headers` (Netlify) sets `no-cache` on `sw.js` and `index.html`, and the manifest content type.

---

## 6. Extension pattern (how features were added without rewriting)

Most release 2 and 3 features extend earlier screens by **wrapping** them:

```js
{ const r = VIEWS.p_care.render; VIEWS.p_care.render = p => {
  let html = r(p);              // original output
  // insert or replace a marker string, or append
  return html.replace(/<\/div><\/div>$/, extraSection + '</div></div>');
}; }
```

Function declarations are also reassigned (sloppy-mode scripts allow it):

```js
{ const n0 = nextAction; nextAction = function (p, r) { const na = n0(p, r); /* override */ return na; }; }
```

Reassigned so far: `nextAction`, `collectNote`, `finalizeSign`, `flushOutbox`. Also wrapped: `VIEWS.p_home`, `p_care`, `p_profile`, `t_patient`, `t_note`, `t_overview`, `t_settings`, `d_overview`, `d_patient`, `a_quality`, `MODALS.note`, `A.toggleEx`, `F.newRef`, `F.editProfile`.

Cautions:

- **Marker strings are fragile.** Wrappers find insertion points by exact HTML (for example `'<section class="card pad stack"><h2 class="h3">Recent history</h2>'`) or translated headings built with `t()`. Changing a heading or class in the original breaks the wrapper silently (it falls back to appending, or does nothing). Search for the marker before editing a shared view.
- Several wrappers stack on one view (for example `p_care` has the watch card wrapper and the vitals wrapper). Order follows the build order.
- `<\/div><\/div>$` replacements assume the view ends with its two-column wrapper.
- In a production rewrite, replace wrappers with proper component slots or composition.

---

## 7. ayo-vitals CLI (`cli/`)

| Command | What it does |
|---|---|
| `node ayo-vitals.mjs demo [--days 7] [--out file]` | Writes labelled demo readings, no account needed. |
| `node ayo-vitals.mjs login` | Opens Huawei OAuth sign-in, runs a local callback server, exchanges the code, saves the token. |
| `node ayo-vitals.mjs pull [--days 7] [--out file] [--device name]` | Calls Health Kit `sampleSet:polymerize` per day for steps, heart rate and SpO2, summarises per day. |
| `node ayo-vitals.mjs check <file>` | Validates a file and prints a table. |
| `node ayo-vitals.mjs logout` | Deletes the saved token. |

- Environment variables (never flags): `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET`, `HUAWEI_REDIRECT_URI` (default `http://localhost:8765/callback`), `HUAWEI_SCOPES`, `HUAWEI_OAUTH_BASE`, `HUAWEI_HEALTH_API` (overrides used by tests), `AYO_VITALS_HOME`.
- Token file: `~/.ayo-vitals/token.json`, mode 600, folder mode 700, refreshed automatically.
- Output format `ayo-vitals/1`: `{ format, source, device, demo, generatedAt, note, days: [{ day: 'YYYY-MM-DD', restingHr, avgHr, maxHr, spo2Avg, spo2Min, steps }] }`. Resting heart rate is estimated as the 10th percentile of the day's readings.
- Tests: `node test.mjs` (14 checks against a fake Huawei server).
- **Not verified against the real Huawei service.** Scope names and data type names must be confirmed in the Huawei developer console. Heart rate and SpO2 scopes require Huawei's manual review.
- The app imports the file in Profile, Connected devices, Import readings (`07f_devices.js`). Imported watch data is stored in `DB.watchDays`, separate from `DB.vitals`.

---

## 8. Remotion project (`remotion/`)

```bash
cd remotion
npm install
npm run render     # out/ayo-intro.mp4
npm run studio     # interactive editor
npm run still      # single frame
```

- Composition `AyoIntro` (square and 16:9) mirrors the in-app splash: the wordmark becomes a person in a wheelchair (A legs, A's dot front caster, y torso and arm, O head), leans, pushes up to stand, balances, settles back into the logo, tagline "Move better. Live better."
- Remotion 4.0.290, React 18.3.1. In this environment the render needed the bundled `chrome-headless-shell` binary path.

---

## 9. Gotchas and lessons learned

| Problem seen | Cause | Fix or rule |
|---|---|---|
| App blank with "Cannot access 'A' before initialization" | `02b_i18n.js` loaded before `04_app.js` | Keep build order (section 4). |
| Duplicate element ids | `field()` generates ids; two forms with the same field name collide | Tests select `input[name=email]`, not ids. Give custom inputs explicit unique ids. |
| Chart line looked half drawn | Draw animation replayed on every render | Animate only under `.view`; leave as is. |
| Bottom navigation scrolled away | A later rule set `.bottomnav{position:relative}` | Bottom nav must stay `position: fixed` on phones (tested). |
| Phone showed desktop layout in Chrome "Desktop site" mode | 980 px viewport | `fitPhone` zoom plus `retargetMedia`. |
| Splash off-centre on phones | Raw `vw`/`vh` multiplied by zoom | Use `var(--vw)`, `var(--vh)`, `var(--dvh)` everywhere. |
| Android launch screen showed a rounded white tile | Opaque `any` icons | Transparent `any` icons, flat red `maskable` icons. Users must reinstall to see new icons. |
| Paying modal crashed | `S.payPending` null on re-render | Guard and clear `S.modal`. |
| Earnings page overflowed on phones | Grid children without `min-width:0` | `.grid2 > *, .grid3 > *, .p-cols > *, .stats > * { min-width: 0 }`. |
| Tablet rail labels hidden | Older, weaker selector | Higher specificity `.sidebar .nav button > span.short`. |
| Netlify kept serving an old version | Site locked to manual publishing | Deploy, then call the restore endpoint for the new deploy (13_deployment_and_environments.md). |
| Artifact host | Service workers misbehave on the artifact host | Do not upload `sw.js` to the claude.ai artifact. |
| Old browsers keep old data | Seed changed without version bump | Bump `DB_VERSION` and extend the boot schema check. |
| Chart tick test failed after vitals | Limit labels are right-aligned text | Tests exclude `.limit-tx` and the watch card from tick checks. |
| Hidden checkbox chips | Inputs inside `.chip` are visually hidden | In Playwright use `page.check(selector, { force: true })`. |
| `build.sh` run from the wrong folder | Relative paths | Always `cd src` first. |

---

## 10. Production architecture and migration path

Use this unless an existing AYO codebase dictates otherwise (from BUILD_PROMPT sections 3 and 5).

| Layer | Choice |
|---|---|
| Web app | Next.js (App Router) with TypeScript, installable PWA for patients |
| Database | PostgreSQL with row-level security; every table has `created_at`, `updated_at`, `created_by` |
| Auth | Phone number plus SMS one-time code for patients and family; email plus password plus a second factor for clinicians, clinic staff and the network team; session expiry, lockout, device list |
| Files | Private object storage, short-lived signed URLs, virus scan on upload, 10 MB limit, PDF/JPG/PNG |
| Jobs | Queue for reminders, notifications, report generation, **vitals escalation timers** (re-check deadline, 30-minute AYO hand-off) |
| Messaging out | SMS provider (for example Semaphore in the Philippines or Twilio) for reminders and urgent emergency-contact texts; push notifications for the PWA |
| AI | Server-side model drafts the alert summary and later note drafts; always labelled; never sets an alert level or enters the record without clinician review |
| Styling | CSS variables ported from `src/01_head.html`; one component library for all roles |
| Motion | `motion/react` for UI transitions; Remotion for the intro video |
| Tests | Unit tests for domain rules (access, lifecycle, matching, reminders, classification, escalation), Playwright end-to-end, axe accessibility |

Layering: `domain` (pure rules), `data` (repositories), `api` (route handlers with authorization), `ui` (components), `features/<module>` (screens). No business logic in components.

Migration steps:

1. **Port the pure rules first** into `domain/`: `accessLevel`, `can`, `opsView`, referral lifecycle, `matchProviders`, `runReminders`, `classify`, `needsRecheck`, `exerciseGate`, escalation timing, `parseGatt`/`sfloat`/`float32`, CLI summarising. Write unit tests that mirror the e2e checks.
2. Create the schema from 10_data_model.md with migrations and a seed that reproduces the demo data, clearly flagged `demo`.
3. Rebuild screens role by role using the prototype as the visual and behavioural reference. Keep copy and translations (move `DICT` to JSON message files).
4. Re-point the Playwright journeys (`e2e_full_journey`, `e2e_release2`, `e2e_vitals`) at the new app and keep them passing. Replace `resetDB()` with a test seed endpoint.
5. Move timers (`runEscalations`, `runReminders`) to the job queue; move SMS and AI summary to the server.
6. Enforce access in the API and with row-level security; add the audit log as append-only.
7. Security, privacy and backup reviews before any real patient data (see 11_compliance_safety_ethics.md).

---

## Related files

- 00_START_HERE.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 11_compliance_safety_ethics.md
- 15_decision_log.md
- 18_prompts_for_next_agent.md
