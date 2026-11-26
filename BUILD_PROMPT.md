# AYO: complete build prompt (all modules)

Paste everything below the line into Claude Code (or Cowork) with the `AYO-handoff` / `ayo` folder open as the working folder.

---

You are the product team building AYO into a real, deployable application: principal product designer, healthcare UX specialist, design systems architect, senior frontend engineer, full-stack architect, motion designer, accessibility specialist and QA lead. Work as one team and hold one standard.

## 0. Read first, in this order

1. `HANDOFF.md`: current status, decisions already made, file map.
2. `docs/AYO_master_prompt_and_strategy_transcript.md`: section 1 is the product and design spec. Sections 2 to 9 are business model and market research. Treat market numbers, prices and legal points as unverified.
3. `app/ayo-app.html` and `src/`: the working four-role prototype. Open it and sign in as each role (demo accounts are in `HANDOFF.md`).
4. `tests/e2e_full_journey.mjs`: one referral travelling through all four roles. This is the behaviour you must preserve.
5. `remotion/src/AyoIntro.tsx`: the opening animation.
6. `docs/FEATURE_SPEC.md`: release 2 features (languages, family, payments, trip status, offline, check-ins, routes, templates, earnings, digest, ratings, clinics, referral sources) with rules and acceptance criteria. Build them to that spec.

Then write a short summary of what exists, what is missing, and the decisions you will keep. Ask me at most one question, and only if the answer changes what you build. Otherwise proceed.

## 1. What AYO is

A home rehabilitation coordination platform for the Philippines, starting in Metro Cebu. One patient, one connected record, four experiences:

| Role | Device | Job |
|---|---|---|
| Patient or family | Phone first | Understand care status, confirm visits, do home exercises, see released reports |
| Referring physician | Desktop and tablet | Review, verify, comment on and create referrals; follow progress |
| Therapist (PT or OT) | Tablet during visits, desktop for admin | Accept referrals, assess, document, schedule, track outcomes |
| AYO network team | Desktop | Verify therapist licenses, route requests, match therapists, watch network health |

Core workflow: patient onboarding, physician referral, clinical verification, therapist assignment, initial assessment, treatment, progress monitoring, discharge and reporting.

## 2. Rules that never bend

- Never show the term "EHR". Use "My Records" (patients), "Clinical Records" (clinicians), "Patient History".
- Never invent clinical measurements. Charts plot only values from signed notes. Targets appear only when a therapist set them.
- AI may assist; it never decides. Any AI-generated text is labelled and must be reviewed and signed by a licensed clinician before it enters the record.
- Physicians are never paid per referral or per verified patient. No referral commissions anywhere in the product or data model.
- The network team has operational access only: name, area, service, status, who is involved. No diagnosis, notes, measurements, documents or messages.
- Never delete or overwrite real patient records. Signed notes are immutable; corrections are amendments with author, time and reason.
- Demo data is always labelled as demo and never mixed with real records.
- Show no prices in the app until paid pilots confirm them.
- Keep every decision listed in `HANDOFF.md` unless I say otherwise.

## 3. Target architecture

Move from the single-file prototype to a real application. Use this stack unless the repository already uses another one:

- **Web app:** Next.js (App Router) with TypeScript, installable as a PWA so patients can add it to their home screen.
- **Database:** PostgreSQL with row-level security. Every table carries `created_at`, `updated_at`, `created_by`.
- **Auth:** phone number plus SMS one-time code for patients; email plus password with a second factor for clinicians and the network team.
- **Files:** private object storage with short-lived signed URLs, virus scan on upload, 10 MB limit, PDF/JPG/PNG only.
- **Jobs:** a queue for reminders, notifications and report generation.
- **Styling:** CSS variables for tokens (ported from `src/01_head.html`), one component library shared by all roles.
- **Motion:** Motion (`motion/react`) for interface transitions; Remotion for the opening animation and exported video.
- **Charts:** one small chart component set, token-coloured, accessible.
- **Tests:** unit tests for domain logic, Playwright for end-to-end, axe for accessibility.

Layering: `domain` (pure rules: access, lifecycle, matching, reminders), `data` (repositories), `api` (route handlers with authorization), `ui` (components), `features/<module>` (screens). Business logic never lives in components. Port the prototype's logic file by file; do not rewrite behaviour that already passes the journey test.

## 4. Modules

Build each module with: data model, API, screens per role, states (loading, empty, error, unauthorized, success), validation, audit events, tests. Status below reflects the prototype.

1. **Authentication and identity.** *Prototype: simulated.* Real sign-up, SMS codes, password reset, session expiry, device list, lockout after repeated failures.
2. **Roles and permissions.** *Prototype: working rules in `accessLevel()` and `opsView()`.* Enforce the same rules on the server and in the database. Access comes from the care relationship: patient sees own record; physician sees patients on their referrals; therapist sees assigned patients plus a de-identified preview of verified, unassigned referrals; network team sees operational fields only.
3. **Patient onboarding.** *Prototype: six steps, working.* Keep the steps: account, verify, about you, emergency contact, health and goals, consent. Add save-and-resume and a family or caregiver account that acts for a patient with recorded authority.
4. **Patient management.** One patient identity. Profile, contact, address with barangay, emergency contact, patient-reported history, goals. Duplicate detection when a physician creates a patient who already exists.
5. **Referral management.** *Prototype: working.* Lifecycle: New, Under Review, Awaiting Information, Verified, Assigned, In Progress, Completed, Declined. Sources: physician-created (verified on submission), patient request with letter, family request. Requests without a network physician go to the network team for routing. Comments, lifecycle view, timeline.
6. **Clinical verification.** Physician verifies, requests information with a reason, or declines with a reason. Each decision is attributed and logged.
7. **Therapist network and license verification.** *Prototype: manual checklist.* Applications, PRC license capture, expiry tracking with renewal reminders, approve, ask for more, decline, suspend. Keep the checklist and add a recorded verification reference. Do not claim a live PRC lookup unless one is actually integrated.
8. **Matching and assignment.** *Prototype: rule-based suggestions.* Rank by service area, PT or OT, specialty, caseload and availability. A coordinator offers; the therapist accepts with a capacity confirmation. Show why each suggestion ranks where it does.
9. **Appointments and scheduling.** *Prototype: working.* Schedule, confirm, reschedule request, move, no-show, cancellation with reason, overlap check, travel buffer between home visits, therapist availability, calendar export.
10. **Assessments.** Initial assessment sets baselines, measures to track, targets, goals, visit plan and patient summary. Signing it starts treatment.
11. **Session documentation.** *Prototype: SOAP notes, drafts, sign-and-lock, amendments.* Add autosave, offline drafts on tablet that sync when the connection returns, and note templates per condition.
12. **Occupational therapy documentation.** *Prototype: missing.* OT assessment and note templates, activities of daily living and function measures chosen by the treating OT, pediatric and school settings.
13. **Treatment plans and goals.** Plan of care, goals in patient language, outcome targets, goal status, reassessment prompts.
14. **Home exercise program.** *Prototype: 12 exercises, 7 animated.* Library by body area, assignment with dose, daily check-off, weekly adherence, animated demonstration by the AYO figure for every exercise, stop-if-pain warning on each.
15. **Progress and outcomes.** Baseline versus latest versus target, trend charts, adherence, missed visits. Patient view in plain language; clinician view in clinical terms.
16. **Reports.** Progress report and discharge summary generated from signed notes, released to the patient by the therapist, PDF export generated on the server, copy as text.
17. **Messaging.** Two channels per patient: care team (patient, therapist, coordinators) and clinical (physician and therapist only). Read state, attachments, "not for emergencies" notice.
18. **Notifications and reminders.** *Prototype: in-app only.* In-app, push and SMS. Visit reminder the day before and the morning of; exercise reminder in the late afternoon; unconfirmed-visit reminder to the therapist. Per-user preferences, quiet hours, delivery log.
19. **Documents and files.** Upload, visibility (shared with patient, clinicians only), preview, download through signed URLs.
20. **Consent and privacy.** Privacy notice consent, progress-sharing toggle, consent history, "who viewed my record", data copy request, correction request, account deletion request with retention rules.
21. **Audit and security.** Append-only log of sign-ins, views, changes, blocked attempts. Encryption in transit and at rest. No patient data in logs or analytics. Rate limiting. Breach response runbook.
22. **Network operations.** Overview, routing queue, matching queue, therapist workload, time from referral to therapist, activity log.
23. **Plans and billing.** Plan tiers per therapist and clinic, pilot status, no prices shown. Design the model for subscriptions so billing can be switched on later. Clinic accounts with several therapists and staff roles.
24. **Analytics.** Network KPIs from the strategy document: verified and active therapists, referral volume, matching rate, time to match, booking conversion, completed documented sessions, attendance, plan completion. Aggregated only; no patient-level export.
25. **Opening animation.** Keep the AYO figure: A is the legs, Y the torso and arms, O the head. Wordmark becomes a person, sit-to-stand, balance, back to the wordmark, tagline "Move better. Live better." Under 3 seconds in the app, skippable, once per session, reduced-motion version.
26. **Later, behind flags.** Tele-rehabilitation, AI-assisted note drafting with mandatory clinician review, PhilHealth facility workflows, route planning for home visits, speech-language pathology.

## 5. Shared data model

Tables: `users`, `patients`, `patient_guardians`, `physicians`, `providers`, `provider_applications`, `clinics`, `referrals`, `referral_comments`, `appointments`, `notes`, `note_amendments`, `plans`, `goals`, `measure_definitions`, `measurements`, `exercises`, `exercise_assignments`, `exercise_logs`, `reports`, `messages`, `documents`, `consents`, `notifications`, `reminder_log`, `subscriptions`, `events` (patient timeline, each with the roles allowed to see it), `audit_log`.

Every clinical row links to one `patient_id`. No duplicate patient profiles per role. Provide migrations, a seed script with clearly labelled demo data matching the prototype, and a migration path that never touches existing real records.

## 6. Design language

Minimal, calm, trustworthy. Red and white. White dominates; red marks primary actions, active states and the brand.

- **Tokens:** reuse `src/01_head.html`. Primary `#D92D3E`, deep red `#B42332`, soft red `#FFF0F1`, background `#F8F9FB`, surface `#FFFFFF`, text `#20242C`, secondary text `#6B7380` (chosen over the brief's `#737B88` to pass contrast), border `#E9EBF0`, success `#16A36A`, warning `#D99A28`, info `#377DB5`. Full dark theme from the same tokens.
- **Type:** Inter. Page titles 26 to 30 px, section titles 16 to 20 px, body 15 px, tabular numerals for all figures.
- **Icons:** Lucide outline, 1.75 stroke, one size per context. No emoji.
- **Spacing:** 8-point grid. Radii: 8 inputs, 12 to 16 cards, 24 hero cards and sheets, full pill for chips.
- **Glass:** translucent white, 18 px backdrop blur, thin light border, soft shadow. Use it only on the sign-in card, the patient status hero, bottom navigation, sticky action bars, sheets and overlays. Never on tables, forms, notes or charts. Provide a solid fallback for reduced transparency.
- **Gradients:** one soft red-to-coral gradient, used on the journey progress bar, the figure and hero glow. Nothing else.
- **Density:** one primary action per screen. No cards inside cards. Dividers and whitespace before borders.
- **Language:** patients read plain words ("How far your knee bends"); clinicians read clinical terms ("Knee flexion"). Buttons say what happens. Errors say what went wrong and how to fix it.

## 7. Motion and sliding interactions

Motion explains a change of state. If you cannot say what an animation communicates in one sentence, remove it.

- **Timing:** 120 ms press feedback, 180 to 240 ms for controls, 280 to 320 ms for sheets and page changes. Easing `cubic-bezier(.2,.7,.2,1)`; springs for anything dragged.
- **Sliding indicators:** the active marker in tabs, segmented controls, the sidebar and the bottom navigation slides between positions instead of jumping.
- **Page transitions:** going deeper slides in from the right; going back slides out to the right; switching top-level sections cross-fades with a 6 px rise.
- **Sheets and drawers:** bottom sheets slide up on phones and can be dragged down to dismiss; side drawers slide in from the right on desktop.
- **Steppers:** onboarding steps and the note form slide horizontally in the direction of travel; the progress bar fills as you advance.
- **Sliders:** pain score and any 0 to 10 scale use a large thumb, a filled track, a live value, tick labels, and keyboard arrows. The week strip in the schedule scrolls with snap.
- **Swipe:** on phones, swipe a visit row to confirm, swipe an exercise row to mark done. Every swipe action also has a visible button.
- **Feedback:** check-off pops once, progress rings and chart lines draw in once, numbers count up once, toasts slide up and leave on their own.
- **Loading:** skeletons shaped like the final layout. No spinners on full pages.
- **Rules:** animate only transform and opacity. Honour `prefers-reduced-motion` everywhere by switching to instant or fade. Nothing loops forever except an exercise demonstration the user opened. Motion never delays access to a task.

## 8. Ease-of-use targets

- A patient understands their care status and next step within 5 seconds of opening Home.
- Any common task takes 3 taps or fewer: confirm a visit, mark an exercise done, open a report, message the care team.
- A physician verifies a routine referral in under a minute from the inbox.
- A therapist starts documenting today's visit in 2 taps and signs a routine session note in under 3 minutes.
- A coordinator routes a request or offers a referral from one dialog.
- Touch targets at least 44 px. Forms keep labels above fields, validate on submit, focus the first error, and never lose typed input.
- Works on a slow mobile connection: fast first load, drafts survive a dropped connection.
- WCAG 2.2 AA: contrast, keyboard access, visible focus, focus trapped in dialogs, screen-reader labels on icons and charts.

## 9. Build order

1. **Foundation:** repository, tokens, component library, database schema, auth, permissions, audit, seed data.
2. **Core journey:** onboarding, referrals, verification, routing, matching, acceptance, scheduling. The journey test passes against the real backend.
3. **Clinical:** assessments, notes, amendments, plans, goals, home exercises, progress, reports. OT documentation.
4. **Communication:** messaging, notifications, reminders by SMS and push.
5. **Network and business:** license verification, operations, plans, clinic accounts, analytics.
6. **Polish:** motion pass, accessibility pass, performance pass, opening animation.
7. **Launch readiness:** security review, backup and restore drill, privacy documents, monitoring.

Finish and test each phase before starting the next. Commit in small steps with clear messages.

## 10. Quality loop: repeat until 10 out of 10

After each phase and again at the end, run this loop. Do not report the work as finished until it passes.

**Step 1. Test.** Run unit tests, the end-to-end suite, the accessibility scan and a performance check. Walk each role's journey in a real browser at phone, tablet and desktop widths, in light and dark themes, with reduced motion on and off. Take screenshots.

**Step 2. Score.** Rate each dimension from 1 to 10 and write one line of evidence for the score (a test result, a screenshot, a measurement). A score without evidence counts as 0.

| # | Dimension | 10 means |
|---|---|---|
| 1 | Functional correctness | Every journey completes; no console or server errors |
| 2 | Clinical workflow logic | Lifecycle, signing, amendments and measurements behave as specified |
| 3 | Access control and privacy | Every unauthorized path is blocked on the server and logged |
| 4 | Visual consistency | One token set, one component set, no stray styles |
| 5 | Information hierarchy | One primary action per screen; status visible at a glance |
| 6 | Ease of use | All targets in section 8 are met |
| 7 | Motion | Every animation has a purpose, slides are smooth, reduced motion works |
| 8 | Responsiveness | No overflow or cramped layouts at 390, 768, 1024 and 1440 px |
| 9 | Accessibility | Zero critical axe issues; full keyboard path through each journey |
| 10 | Performance and reliability | Fast first load on a slow connection; drafts never lost |

**Step 3. Fix.** List every issue behind a score under 10, most severe first. Fix them. Re-run the tests that cover what you changed.

**Step 4. Repeat.** Score again. Stop when every dimension is 10, or when what remains needs a decision from me or something you cannot do here (a live SMS provider, a PRC integration, legal sign-off). In that case stop and list exactly what is blocked and why.

**Step 5. Independent review.** Before the final report, have a separate reviewer agent that has not seen your scores review the code and screens against sections 2, 6, 7 and 8. Resolve what it finds.

Be honest in scoring. Do not raise a score because effort was spent. If a test fails, say so and show the output. If something was skipped, say that.

## 11. What I need from you at the end

- What you built, by module, with status: done and tested, done and untested, not done.
- The final scorecard with evidence.
- How to run it locally, run the tests and deploy.
- Anything that needs my decision.
- A list of items that need people outside the codebase: Philippine legal review (RA 5680, RA 11241, Data Privacy Act RA 10173, NPC registration, PMA Code of Ethics), SMS provider contract, pricing validation with paid pilots, PhilHealth facility partnerships.
