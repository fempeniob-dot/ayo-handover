# 15. Decision log and project history

Purpose: the chronological story of how AYO got to where it is, every request the owner made, and the decisions that came out of them. Read this before changing anything, so you do not undo a decision on purpose that was made on purpose.

---

## Phase 0. Strategy in ChatGPT (before Claude)

Source: `docs/AYO_master_prompt_and_strategy_transcript.md`.

| # | Owner request | Outcome / decision |
|---|---|---|
| 0.1 | Redesign the existing AYO app (ayo-health.netlify.app) to be minimal, red and white, glassmorphic, with an opening animation where A is the legs, Y the body, O the head, doing something related to physical therapy. Three perspectives: patient, referring doctor, PT/care provider. Remove the word "EHR". Loop to 10/10. | The "Fable 2 master prompt" (section 1 of the transcript). Positioning: one patient, one connected record, role-based experiences. |
| 0.2 | Study NP Collaborator's business model and copy it for PTs and OTs instead of NPs. | Adapted as a PT/OT professional network plus practice-enablement platform. Added a fourth internal role: AYO network administrator. |
| 0.3 | "So the doctors earn when they refer a patient, right?" | **No.** Physicians are never paid per referral (PMA Code of Ethics). AYO monetises the network, not the act of referring. |
| 0.4 | Consolidate into one file. | 17-page strategy PDF (not in this package; the transcript holds the content). |
| 0.5 | Philippine market research: TAM, scaling, SWOT, KPIs, hurdles. | Vertical-first (PT/OT), Cebu first, ~₱100k MRR target by month 12, expansion gate. All numbers unverified. |

## Phase 1. Prototype build with Claude (release 1)

| # | Owner request | Outcome / decision |
|---|---|---|
| 1.1 | Pasted the ChatGPT transcript plus master prompt: "build on top of the code that is already available, improve the product, adhere to the master prompt, deliberate with the agents." Uploaded `files_7.zip`, `AYO-handoff.zip` and an earlier artifact. | Built on the existing single-file prototype (plain HTML/CSS/JS, split into `src/`). Four roles working. |
| 1.2 | "Is this done?" | Reported honestly: prototype complete, backend and real integrations not. |
| 1.3 | Comprehensive build prompt covering all modules, looping to 10/10, with UI/UX, minimalist glassmorphism, sliding animations, ease of use. | `BUILD_PROMPT.md` (26 modules, rules that never bend, target architecture, quality loop). |
| 1.4 | Uploaded the official AYO logo. Make it the logo, favicon, app shortcut and download icon. Change the animation's stick figure to the logo's letter style, keep the sit-to-stand, but **getting up from a wheelchair**. | Logo traced to vector (`POSE.LOGO`), all icons generated, splash rebuilt: letters become a person in a wheelchair who stands up, then returns to the wordmark. Remotion version rendered. |
| 1.5 | Downloaded icon still showed a heart. | Replaced every icon and manifest entry with the AYO logo. |

## Phase 2. Deployment and device adaptation

| # | Owner request | Outcome / decision |
|---|---|---|
| 2.1 | Push to Netlify, drop the old version, detect the device and adapt UI for mobile, tablet and desktop. | `detectDevice()`, `data-device` / `data-input`, phone/tablet/desktop layouts, `site/` deploy folder. |
| 2.2 | "Overwrite it. I don't want to keep the current site." / "Don't you have Netlify MCP or API?" | Owner authorised overwriting **ayo-health** only. Netlify token is stored as a secure environment secret, never in files or chat. |
| 2.3 | Owner offered a browser session; later said "I'll just drop it, compile the files so I can download." | Delivered `AYO-site.zip` / `AYO-app.zip`. |

## Phase 3. Release 2 (22 features)

| # | Owner request | Outcome / decision |
|---|---|---|
| 3.1 | "What other features or enhancements should I put inside the app?" | Proposed list. |
| 3.2 | Detailed product spec for 22 features, implement them, loop UI and layouts until 10/10, no broken layouts per device, more card designs, toggle animations, UX audit of the flow. | `docs/FEATURE_SPEC.md`; built languages (en/ceb/fil), family accounts, payments (simulated), trip status, offline mode, check-ins, emergency sheet, templates, dictation, earnings, digest, referral templates, ratings, clinic accounts, referral source tracking; independent UX review fixes. |
| 3.3 | Install the app on a phone as a mobile app, not desktop. | PWA manifest fixed (`standalone`, portrait, maskable icons), installability verified. |
| 3.4 | Deploy with the token supplied earlier. | Token saved through the secure credential form (owner declined once, then supplied). Deployed. Netlify site is locked to manual publishing, so each deploy is followed by the restore (publish) API call. |
| 3.5 | Screen recording: "the login page is for desktop, I want the mobile UI." | Root cause: Chrome "Desktop site" mode gives a 980px viewport on phones. Fix: `fitPhone()` zoom + `retargetMedia()`. |
| 3.6 | Remove the rounded tile on the Android launch screen; bigger tagline with a creative, relevant animation. | Transparent "any" icons, flat red maskable icons; tagline words step up and a rising curve draws (recovery path). |
| 3.7 | Second recording: "check the centering, it's not centered." | Viewport units multiplied under zoom; replaced with CSS variables `--vw/--vh/--dvh` corrected under `[data-fit]`. Centering offset 0. |

## Phase 4. Wearables

| # | Owner request | Outcome / decision |
|---|---|---|
| 4.1 | Can we include a CLI or connector to a Huawei smartwatch to track vital signs? | Researched: no consumer CLI; Huawei Health Kit cloud REST API needs a Huawei developer account, OAuth consent per patient and manual review for heart rate and SpO2 scopes; Health Connect is not officially supported by Huawei Health. Recommended rules raise alarms, AI explains. |
| 4.2 | "Is there a CLI for that device to this app? Can we create one?" | Built `cli/ayo-vitals.mjs` (demo, login, pull, check, logout; tested with a fake Huawei server, 14 checks; not run against real Huawei) and "Connected devices" in the app (import readings file, sharing switch, therapist panel). Data now lives in `DB.watchDays`. |

## Phase 5. Vitals and smart escalation (release 3)

| # | Owner request | Outcome / decision |
|---|---|---|
| 5.1 | Detailed vitals brief (data, limits, patient/family UI, Bluetooth GATT, clinician tab, limits editor, pre-session vitals, dashboard card, translations, dark mode, 375px, publish to the **same artifact URL**). Plus: "Before starting, answer this first. Don't deploy to Netlify first. I want an AI feature that alerts the AYO team when vitals are abnormal so it automatically alerts the other parties and pings the emergency contact. Is this possible or a good feature?" | Answered first: yes, but fixed rules raise the alarm, AI summarises and ranks. Proposed escalation ladder, re-check, on-call and liability caveats, consent. |
| 5.2 | Owner: "1. yes smart escalation. 2. yes" (AYO team sees who and how long, never readings). "What are your other suggestions?" | Suggested 7 build-now items and 5 later items. |
| 5.3 | "Yes do them." | Built all of it. 91-check vitals suite plus all regression suites pass. Published to the same artifact URL. Netlify NOT updated. |

## Phase 6. Handover

| # | Owner request | Outcome |
|---|---|---|
| 6.1 | Make the codebase and knowledge base downloadable for another agent; exhaustive handover from marketing to product specs, pain points, reasons for building. | This package. |

## Phase 7. GitHub consolidation and Release 4 integration

| # | Owner request | Outcome / decision |
|---|---|---|
| 7.1 | Consolidate handover zip archives into a public GitHub repository (`fempeniob-dot/ayo-handover`). | Consolidated cleanly with zero secrets/PII; published `main`. |
| 7.2 | Pull `session-2026-11-26-teleconsult-websites` and integrate all new features into `src/` and rebuild the app. | Integrated into `src/` (`DB_VERSION = 11`, extended boot check in `src/08_auth.js`): all 16 home exercises now animated (`ex13`–`ex16` added with wall/table props); breathing rate (`rr`) in vitals, watch charts, pre-session notes and limits; enhanced `ayo-vitals/1` file import (days + individual readings, deduped, <=2h escalation); modular `cli/` with 33 tests; `src/07k_teleconsult.js` (online consultations, care-team meetings, AI notetaker demo, e-prescriptions watermarked prototype-only, signed documents); `src/07l_websites.js` (practice website builder, Clinic white and AYO red templates, AYO certified MD/PT/OT badge, booking requests). |

---

## Standing decisions (keep unless the owner says otherwise)

### Product and clinical
- Never show the term "EHR". Patients see "My Records"; clinicians see "Clinical Records" and "Patient History".
- Never invent clinical measurements. Progress charts use values from signed notes only. Targets appear only when a therapist set them.
- Watch and home vitals are labelled as patient-reported or device readings, never clinical measurements, and never feed outcome charts.
- AI assists, never decides. AI text is labelled; a clinician reviews and signs. The AI alert summary never sets the alert level.
- Signed notes are immutable; corrections are amendments with author, time and reason.
- Referral lifecycle: New, Under Review, Awaiting Information, Verified, Assigned, In Progress, Completed, Declined. Physician-created referrals are verified on submission.
- Two message channels per patient: care team, and clinical (physician + therapist only).

### Access
- Access follows the care relationship (`accessLevel()`).
- The AYO network team has operational access only. For alerts it sees name, level, wait time and care team; never readings.
- Clinic front desk: operational only; no clinical or vitals access.
- Family members act only within permissions the patient grants (progress, vitals, visits, exercises, message, pay).

### Business and ethics
- Physicians are never paid per referral or per verified patient.
- No prices for AYO subscriptions in the app until paid pilots confirm them (therapist session fees set by therapists are shown to patients).
- Demo data is always labelled.
- Revenue: therapist and clinic subscriptions, enterprise contracts, practice services, reviewed platform fees.

### Design
- Red and white, Inter, Lucide outline icons, glass only on hero cards, sign-in, nav bars, sheets and overlays.
- Secondary text `#6B7380` (contrast), sentence-case statuses, no em dashes in interface text, at most two toasts, one primary button per screen.
- Opening animation: logo letters become a person in a wheelchair who stands up; tagline "Move better. Live better."
- Patient and family screens in English, Bisaya and Tagalog (drafts pending review); clinician screens English.

### Vitals
- Default limits: BP watch above 160/95 or below 90/60, hold above 180/100; HR watch above 110 or below 55, urgent above 130 or below 45; SpO2 watch below 94, urgent below 90; temperature watch at 37.5 °C, urgent at 38.5 °C; breathing rate watch above 24 or below 10 breaths/min, urgent above 30 or below 8 breaths/min (proposed adult defaults, pending clinical lead review). Editable per patient by clinicians.
- Re-check after 5 minutes before alerting for hold or urgent without red-flag symptoms; 15-minute deadline.
- Hold alerts escalate to the AYO team after 30 minutes unacknowledged. Urgent goes to everyone at once plus an SMS to the emergency contact (with consent).
- Imported `ayo-vitals/1` individual readings within the last 2 hours follow the same alert/re-check rules; older readings are stored as history only and never page anyone.

### Video consultations, AI notetaker, e-prescriptions and practice websites
- Online consultations are free during the AYO pilot. Calls are kept in `DB.calls`, separate from home visits (`DB.appointments`).
- AI notetaker is off by default and requires explicit patient consent (per consultation, or once in Profile for care-team meetings). Everyone in the call sees when it is on. "Draft note" leaves the clinical Assessment empty for the physician to write. Transcripts are deleted on note sign.
- E-prescriptions require generic names (Generics Act), block controlled substances (`RX_BLOCK`), and stay watermarked "PROTOTYPE · NOT VALID FOR DISPENSING" until Philippine legal/pharmacy review.
- Outside physicians see a patient's record only when shared by the patient, from booking until 14 days after the call (or via existing share consent for second-opinion care-team meetings). AYO network team sees call counts only.
- Practice websites use two AYO templates (Clinic white and AYO red), enforce required sections, show the AYO certified MD/PT/OT badge, and keep booking requests scoped to `DB.sites`.

### Operations
- Deploy only when the owner asks. Netlify target is ayo-health only. Never expose or commit tokens.
- The claude.ai artifact is shared with the owner's organization; updates are visible immediately.

## Related files
00_START_HERE.md, 01_why_ayo.md, 06_product_spec.md, 07_vitals_and_escalation.md, 13_deployment_and_environments.md, 14_status_gaps_roadmap.md, 16_working_with_the_owner.md
