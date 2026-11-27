# AGENTS.md: instructions for any AI agent working on AYO

You are working on **AYO**, a home rehabilitation coordination platform for Metro Cebu, Philippines.
Start with `knowledge-base/00_START_HERE.md`. This file is the short version of the rules.

## Rules that never bend
1. Never show the term "EHR" in the interface. Patients: "My Records". Clinicians: "Clinical Records", "Patient History".
2. Never invent clinical measurements. Progress charts use values from signed notes only. Targets only when a therapist set them.
3. Home and watch vitals are patient-reported or device readings: label them that way; they never feed outcome charts.
4. AI assists, it never decides. Label AI output; a licensed clinician reviews and signs. AI never sets an alert level.
5. Physicians are never paid per referral or per verified patient. No referral commissions in product, data or copy.
6. The AYO network team and clinic front desk have operational access only: no diagnoses, notes, measurements, documents, messages or vital readings.
7. Family members act only within the permissions the patient granted.
8. Signed notes are immutable; corrections are amendments with author, time and reason. Never delete or overwrite real patient records.
9. Demo data is always labelled. Never mix it with real records.
10. Show no AYO subscription prices in the app until paid pilots confirm them.
11. Do not deploy or publish anywhere unless the owner asks. Never put tokens, passwords or personal data in files, commits, chat or external requests.
12. Keep every standing decision in `knowledge-base/15_decision_log.md` unless the owner changes it.

## Build and test
```bash
cd src && bash build.sh            # rebuilds app/ayo-app.html (Node required for the syntax check)
cd ../tests && node e2e_full_journey.mjs && node e2e_release2.mjs && node e2e_ux_fixes.mjs \
  && node e2e_devices.mjs && node e2e_devices_watch.mjs && node e2e_vitals.mjs \
  && node e2e_vitals_breathing.mjs && node e2e_teleconsult.mjs && node e2e_websites.mjs
cd ../cli && node test.mjs         # ayo-vitals CLI unit, Huawei mock, and app-parity tests
```
Tests need Node and Playwright with Chromium (`npm i -D playwright && npx playwright install chromium` if not preinstalled).
Run every suite before you report a change as done, and report failures with their output.

## How the code is organised
- `src/` parts are concatenated in the order listed in `src/build.sh`. `02b_i18n.js` must come after `04_app.js`.
- New features go in new `src/07x_*.js` files that wrap existing views (`{ const r = VIEWS.x.render; VIEWS.x.render = p => ... }`). Add the file to `build.sh`.
- Patient and family text goes through `t('English text')`; add Bisaya and Tagalog to the dictionaries. Clinician screens stay English.
- Bump `DB_VERSION` in `src/03_data.js` when the seed changes, and extend the missing-collection check in `src/08_auth.js` boot.
- Details: `knowledge-base/09_architecture_and_code.md`.

## Design guardrails
Red and white, Inter, Lucide outline icons, glass only on hero cards, sign-in, nav bars, sheets and overlays. One primary button per screen. At most two toasts. No em dashes in interface text. Must work at 375px with no sideways scroll, in light and dark mode, with reduced motion, and in English, Bisaya and Tagalog. Details: `knowledge-base/08_design_system.md`.

## Working with the owner
Lead with results, be honest about what is simulated or untested, give one recommendation, and ask one question when you need a decision. Answer questions before building when asked. Details: `knowledge-base/16_working_with_the_owner.md`.
