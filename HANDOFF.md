# AYO app — handoff

**Status:** working, clickable prototype of all four role experiences (patient, referring physician, therapist, AYO network team), built from the master prompt. Standalone (not yet connected to the real AYO codebase). All data is synthetic.
**Live prototype (newest, with vitals):** https://claude.ai/code/artifact/53e9197e-9951-4b10-9586-816291234e5e. Netlify (https://ayo-health.netlify.app) has release 2, before vitals. The first prototype artifact was https://claude.ai/artifact/CwZV2i3arX9UKjkWQrLx94.
**Full handover:** see `README.md`, `AGENTS.md` and `knowledge-base/` in the handover package.
**Start here:** paste the contents of `PROMPT.md` into Cowork or Claude Code with this folder open.

## What's in this folder

| Path | What it is |
|---|---|
| `PROMPT.md` | The prompt to paste into Cowork / Claude Code. |
| `HANDOFF.md` | This file: status, decisions, file map, gaps. |
| `app/ayo-app.html` | The complete prototype in one file. Open it in any browser. |
| `src/` | The same app split into readable parts, plus `build.sh` to rebuild `app/ayo-app.html`. |
| `docs/AYO_master_prompt_and_strategy_transcript.md` | Master prompt (section 1), NP Collaborator model adaptation, physician-referral ethics, market research, TAM/SAM/SOM, pricing hypotheses, KPIs, risks. |
| `brand/` | Official logo: `ayo-logo.png` (the supplied file), vector versions (`ayo-logo-white.svg`, `ayo-logo-red.svg`, `ayo-app-icon.svg`) and `icons/` (favicons 16 to 64 px, `favicon.ico`, app icons 180, 192, 512, 1024 px). |
| `app/icons/`, `app/manifest.webmanifest` | The same icons wired into the app: browser tab, Apple home-screen icon, and Android/desktop install icon. Keep them beside `ayo-app.html`. |
| `tests/` | Playwright end-to-end scripts. `e2e_full_journey.mjs` (Node) follows one referral through all four roles with 20 checks. The two `.py` scripts are the earlier per-role walkthroughs. |
| `remotion/` | The opening animation as a Remotion composition (`AyoIntro`, square and 16:9), with a rendered `out/ayo-intro.mp4`. |
| `screenshots/` | Current screens, including the opening animation frames. |

### Source files (`src/`)
| File | Contents |
|---|---|
| `01_head.html` | Page head and all CSS: design tokens (light and dark), components, layouts, splash. |
| `02_core.js` | Utilities, the AYO figure engine (poses, keyframes, follow-through), charts, form validation, toasts. |
| `03_data.js` | Synthetic Cebu demo data, measurement definitions, home exercise library, access control, audit and timeline helpers. |
| `04_app.js` | State, rendering, navigation shells, modal system, notifications, messaging, shared modals. |
| `05_patient.js` | Patient experience. |
| `06_physician.js` | Referring physician experience. |
| `07_provider.js` | Therapist / care provider experience, including SOAP documentation. |
| `07b_admin.js` | AYO network team: therapist license verification, referral routing, therapist matching, plans, activity log. |
| `08_auth.js` | Sign-in, patient onboarding, opening animation, boot. |

Tech: plain HTML, CSS and JavaScript, no build tools. Lucide 0.383.0 icons and the Inter font load from CDNs. Demo data is saved in the browser's localStorage and can be reset from the account menu.

## Demo accounts (any password of 6+ characters; prefilled as `demo1234`)
- Patient: `ramon@demo.ayo` (Ramon Cabahug, post knee replacement, treatment active)
- Physician: `pybanez@demo.ayo` (Dr. Paolo Ybañez)
- Therapist: `krosales@demo.ayo` (Kyla Rosales, PTRP)
- Network team: `admin@demo.ayo` (Mika Sanchez, network coordinator)
- Family member: `joy@demo.ayo` (Joy Cabahug, Ramon's daughter in Dubai, with access Ramon granted)
- Clinic front desk: `frontdesk@demo.ayo` (Grace Yap, Talamban Rehab Center)
- Sign in with any account's email; the app routes by account type. The demo tiles on the sign-in screen fill the email for you.
- Also in the data: `cgo@demo.ayo` (physician), `jalcoseba@demo.ayo` (therapist)
- New patients can register through "Create an account" (any 6-digit code works).

## What the prototype does

**Shared foundation**
- One patient record used by all roles. Access comes from the care relationship: patient = own record; physician = patients on their referrals; therapist = assigned patients, plus a limited preview (no name or contact details) of verified, unassigned referrals.
- Every record view and change goes into an audit log. Patients and clinicians can see "who viewed this record."
- One chronological patient timeline; each event carries which roles may see it.
- Notifications, toasts, loading/empty/error/unauthorized states, keyboard focus states, focus trapping in dialogs, reduced-motion support, light/dark mode, responsive from phone to desktop.
- Official logo (white wordmark on the red gradient) used as favicon, home-screen and install icon, sign-in tile and navigation mark. The in-app mark is a vector trace of the supplied file (`POSE.LOGO` in `src/02_core.js`).
- Opening animation, on the logo's gradient: the logo becomes a person in a wheelchair drawn in the logo's letterforms (A = legs, the A's dot = the front caster, y = torso and arm, O = head). The person leans forward, pushes up to standing and reaches out for balance, then settles back into the logo with a light sweep and the tagline “Move better. Live better.” About 3.3 seconds, skippable, plays once per session, reduced-motion version included. The same character, in red, demonstrates home exercises (the sit-to-stand exercise keeps an ordinary chair, as its instructions say).

**Patient (mobile-first, bottom navigation: Home, Appointments, My Care, My Records, Profile)**
- 6-step onboarding: account, SMS verification, about you, emergency contact, health and goals, consent.
- Home: care-status journey (Referral received → Under review → Therapist assigned → Treatment active → Completed), one clear next action, next appointment, progress, therapist, goals, recent updates.
- Confirm visits or request a new time; daily home exercises with check-off and weekly adherence; animated demonstrations; released reports; document upload; care-team messaging; consent settings; data-copy request.
- Never sees internal clinician notes or the physician–therapist channel.

**Referring physician (desktop/tablet, sidebar)**
- Overview with status counts, review queue, status chart, referrals-per-week chart, recent updates.
- Referral inbox with status filters and search; opening a New referral moves it to Under Review.
- Referral review: details, patient-reported info, progress charts, signed notes, documents, lifecycle, comments, timeline. Actions: Verify, Request information, Decline (with reasons).
- New referral form with validation and consent attestation; physician-created referrals are verified on submission and sent to therapists.
- Patient clinical profiles and clinical messaging with therapists. Respects the patient's choice to stop sharing progress.

**Therapist / care provider (sidebar: Overview, My Patients, Referrals, Schedule, Clinical Records, Treatment Programs, Messages, Reports, Settings)**
- Overview: today's visits, tasks needing attention (drafts, assessments due, reschedule requests, new referrals), coming week, recent notes.
- Accept a verified referral and schedule the initial assessment.
- Patient workspace with nine sections: Patient Overview, Medical History, Initial Assessment, Clinical Records, Treatment Plan, Session Reports, Progress Tracking, Attachments, Care Team.
- SOAP documentation for initial assessment, sessions and discharge, with pain score and outcome measures, drafts, and sign-and-lock. Signing the assessment creates the plan of care, goals and targets and moves the referral to In Progress. Discharge completes it.
- Amendments with reason, author and time; the original note is never changed.
- Schedule with overlap check, no-show tracking, reschedule handling; home exercise library and assignment; progress reports shared with patients; caseload analytics; settings for specialties, service areas, availability and plan (shown as pilot, no price).

**Release 2 (see `docs/FEATURE_SPEC.md` for rules and acceptance criteria)**
- Languages: English, Bisaya (Cebuano), Tagalog on sign-in, onboarding and every patient and family screen (`src/02b_i18n.js`, dictionary in `src/02c_dict.js`). Translations are drafts awaiting native-speaker and clinical review. Clinician screens stay in English by design.
- Family accounts with per-permission access the patient controls (see progress, confirm visits, exercises and check-ins, message, pay).
- Payments by GCash, Maya or card through a simulated gateway (no card data collected), packages, receipts, balances; clinic front desk records cash.
- Therapist trip: Start trip with an arrival estimate, Running late, I've arrived (check-in), Check out and document. Patients and family see a live card.
- Offline mode: note autosave on the device, outbox for notes signed offline, sent on reconnect; "Simulate no signal" switch in the therapist account drawer for demos; Save mobile data switch.
- Daily pain and mood check-in with therapist flags; weekly exercise summary; large text and high contrast; Emergency sheet with 911, emergency contact and address.
- Therapist: daily route with map and travel estimates, note templates for 7 conditions (signing blocked while [prompts] remain), dictation where the browser supports it, Earnings page, fees and packages in Settings.
- Physician: weekly digest card and email switch (simulated), referral templates and saved personal templates.
- Network team: Quality page (ratings visible to AYO only, low-rating follow-up), Growth page (referrals by source and conversion).
- Clinic front desk: Today, Schedule by therapist, Payments, Team; no clinical access.
- Interface: new card types, animated switches, sliding indicators on tabs, segmented controls, sidebar and bottom bar; scroll cues on tables and tabs.

**Device adaptation**
- `detectDevice()` in `src/02_core.js` classifies the device as phone, tablet or desktop from the device type, touch input and window width, and sets `data-device` and `data-input` on the page. It re-checks on resize and rotation.
- Phone: tables become stacked cards, actions go full width, dialogs are bottom sheets, clinician navigation is a drawer.
- Tablet: the clinician sidebar becomes an icon rail, patients get a two-column home with bottom navigation, touch targets are 44 px or larger.
- Desktop: full sidebar and tables.
- `tests/e2e_devices.mjs` checks detection, layout and no sideways scrolling on six device profiles.
- `site/` is the deploy-ready folder (`index.html`, icons, manifest) for Netlify or any static host.

**AYO network team (sidebar: Overview, Therapists, Referrals, Plans, Activity log)**
- Operational access only. `accessLevel()` returns `none` for this role; screens read `opsView()`, which carries name, barangay, service, urgency, status and who is involved, and nothing clinical.
- Therapist applications with a three-point PRC license checklist (manual; no live PRC lookup), ask for more information, approve into the network, or decline. Every decision is logged.
- Referral requests from patients whose doctor is not on AYO are routed to a verifying physician.
- Verified referrals without a therapist get rule-based suggestions (service area, PT or OT, specialty, caseload). The coordinator offers the referral; the therapist still chooses to accept.
- Network overview: counts needing a coordinator, referrals by stage, median referral-to-therapist time, therapist workload.
- Plans screen shows who is on which tier during the pilot. No prices, nobody billed.

**Added in this round (all roles)**
- Patients without a referral send their referral letter from Home. It becomes a New referral for their physician, or goes to the network team for routing if the doctor is not on AYO.
- Reminders for visits (patients), unfinished exercises (patients, late afternoon) and unconfirmed visits (therapists), created once each, with on/off switches in the patient profile. They appear as in-app notifications; no SMS is sent.
- Three more animated exercise demonstrations: heel slides, straight leg raise, bridging.
- Report dialog copies a plain-text summary instead of calling the browser print dialog.
- Em dashes removed from interface text; empty values read "Not provided" or "Not assigned".

## Decisions already made (keep unless told otherwise)
- Referral lifecycle: New → Under Review → Awaiting Information → Verified → Assigned → In Progress → Completed / Declined.
- Intake referrals (patient self-referral, family, clinics) arrive as New and need physician verification. Referrals a physician creates are verified on submission.
- Measurements on charts come only from signed notes. Targets are only shown when the therapist set them; nothing is filled in automatically.
- Two message channels per patient: care team (patient + team) and clinical (physician + therapist only).
- Patient-facing text uses plain language ("How far your knee bends"); clinician text uses clinical terms ("Knee flexion").
- Secondary text colour is #6B7380 instead of the brief's #737B88, to meet WCAG AA contrast (4.78:1 vs 4.27:1). Status colours have darker text versions for the same reason.
- AYO business phone used in the app: 0949 166 8104.
- Physicians are not paid per referral. Revenue model is therapist and clinic subscriptions, enterprise contracts and practice services (see transcript).

## Still to build (in order)
1. **Connect to the real AYO codebase** (if one exists) and replace localStorage with a real database and API.
2. **Real authentication and security:** accounts, SMS one-time codes, role-based authorization enforced on the server, encrypted storage, real audit logging, secure file storage.
3. **Real SMS or push reminders.** The reminder rules exist (`runReminders()` in `03_data.js`) but only create in-app notifications.
4. **Live PRC verification** and a dispute workflow for the network team. License checks are a manual checklist today.
5. **Exercise demonstrations** for the five exercises still without one (quad sets, tandem stance, pelvic tilts, pendulum swings, ankle pumps).
6. **Occupational therapy documentation**: outcome measures and note templates are PT-oriented.
7. Later (priority 3 in the master prompt): tele-rehab, AI-assisted documentation (always reviewed by a licensed clinician), patient–therapist matching, billing and PhilHealth, route planning for home visits.

## Before launch (not product work, but blocking)
- Philippine legal review: RA 5680 and RA 11241 (physician referral or prescription requirements for PT and OT), Data Privacy Act RA 10173 (health data is sensitive personal information), NPC registration, PMA Code of Ethics on referrals, DOH rules for home-based care.
- Verify every market figure, price and regulation in the transcript against primary sources.
- Validate pricing with paid pilots before showing prices in the app.

## How to rebuild and test
```bash
cd src && ./build.sh          # rebuilds app/ayo-app.html (needs Node for the syntax check)
cd ../tests && node e2e_full_journey.mjs   # one referral through all four roles (needs Node Playwright)
node e2e_release2.mjs        # every release 2 feature, every role (79 checks)
node e2e_ux_fixes.mjs        # regressions from the independent UX review, dark mode, reduced motion, high contrast (25 checks)
node e2e_devices.mjs         # phone, tablet and desktop layouts (6 device profiles)
cd ../remotion && npm install && npm run render   # opening animation to out/ayo-intro.mp4
cd ../tests && pip install playwright && playwright install chromium
python e2e_all_roles.py       # walks through patient, physician and therapist flows
python e2e_onboarding_and_access.py
```

## Vitals and smart escalation (release 3)
Source: `src/07g_vitals.js` (rules, seed, escalation, Bluetooth parsers), `07h_vitals_patient.js` (patient and family),
`07i_vitals_clinic.js` (clinicians, AYO alert queue, quality), `07j_vitals_i18n.js` (draft Bisaya and Tagalog). DB_VERSION 7.
- Data: `DB.vitals` readings, `DB.vitalLimits[pid]` (only values that differ from `DEFAULT_LIMITS`), `DB.alerts`, `DB.sms` (demo log).
  The earlier watch import now lives in `DB.watchDays`.
- Levels come from fixed limits (`classify`). Red-flag symptoms: chest pain, trouble breathing, new weakness → urgent;
  severe headache, dizziness, blurred vision → one level up. Hold or urgent without symptoms → re-check after 5 minutes
  (deadline 15 minutes, then the first reading goes through).
- Escalation: watch → therapist and doctor. Hold → same, patient rests, exercises locked; AYO team after 30 minutes
  unacknowledged. Urgent → also AYO team at once, SOS card, SMS to emergency contact if `consent.smsEmergency`.
  Offline: alert waits in `DB.outbox` (kind `alert`), SOS guidance still shows.
- AYO team (`a_alerts`) sees name, level, wait time and care team only. Clinic front desk sees nothing.
- "AI summary" is assembled in the app (`alertSummary`) and labelled demo; production needs a server-side model. It never sets the level.
- SMS, Bluetooth pairing on real devices and the translations are not production-verified. Tests: `tests/e2e_vitals.mjs` (91 checks).

## Release 4: Breathing rate, modular CLI, video consultations and practice websites
Source: updated `src/01_head.html`, `02_core.js`, `03_data.js`, `04_app.js`, `05_patient.js`, `07f_devices.js`–`07j_vitals_i18n.js`, `08_auth.js`, `build.sh`, plus new `src/07k_teleconsult.js` and `src/07l_websites.js`. `DB_VERSION = 11`.
- **Exercise demonstrations:** All 16 home exercises now have animated demonstrations (`ex1`–`ex12` plus new `ex13`–`ex16`), with chair, wall and table props.
- **Breathing rate and modular `ayo-vitals` CLI (`cli/`):** Respiration rate (`rr`) added to patient entry, daily charts, watch trends, clinician Vitals tab, pre-session visit notes, alert limits (`rrWatchHi: 24`, `rrUrgentHi: 30`, `rrWatchLo: 10`, `rrUrgentLo: 8`, pending clinical lead review), and Bisaya/Tagalog draft translations. `ayo-vitals/1` import now supports `days` and individual `readings` (deduped; readings within 2 hours trigger alert/re-check rules). `cli/` upgraded with CSV, Huawei Health Kit, Huawei export, BLE, and demo scenarios (33 unit + app-parity tests).
- **Video consultations and care-team meetings (`src/07k_teleconsult.js`):** Free during pilot. Patient booking (`p_appts`), doctor Consultations view (`d_consults`) with weekly hours, device check with real local camera/mic + `DemoEngine` participants, waiting room, care-team meetings (clinicians only, optional second-opinion doctor), opt-in AI notetaker (leaves Assessment empty; deletes transcript on sign), watermarked prototype e-prescriptions (generic required, controlled drugs blocked), signed document metadata upload, Bisaya/Tagalog draft translations, and counts-only AYO overview card.
- **Practice websites (`src/07l_websites.js`):** Builder (`d_site` / `t_site`) with Clinic white and AYO red templates, required/optional section ordering, portrait upload, live desktop/phone iframe preview, public preview view, AYO certified MD/PT/OT badge, and postMessage booking requests.
- **New E2E suites:** `tests/e2e_vitals_breathing.mjs`, `tests/e2e_teleconsult.mjs`, `tests/e2e_websites.mjs`.
