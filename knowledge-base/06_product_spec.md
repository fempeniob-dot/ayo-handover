# 06. Product specification (as built, plus intended behaviour)

Purpose: the complete description of what AYO does today for every role. It gives each feature's status, business rules and acceptance criteria, so the next team can build the production version without guessing.

Status key used throughout:

| Status | Meaning |
|---|---|
| **Built** | Works end to end in the prototype (`app/ayo-app.html`, source in `src/`) and is covered by tests. |
| **Simulated** | The screens and logic work, but an external service is faked (SMS, payment gateway, GPS, PRC lookup, email, AI model, Bluetooth pairing on real hardware). |
| **Missing** | Specified, not built. |

All data is synthetic demo data stored in the browser (localStorage key `ayo-demo-db`). Nothing is connected to a server.

---

## 1. Roles and devices

| Role | Primary device | Shell | Job |
|---|---|---|---|
| Patient | Phone first | Bottom navigation, 5 items | Understand care status, confirm visits, do home exercises, check in daily, record vitals, see released reports, pay |
| Family member (caregiver) | Phone | Same as patient, wording changes to "Ramon's care" | Help a relative with only the permissions the patient grants. Often an overseas worker (OFW) abroad |
| Referring physician | Desktop and tablet | Sidebar (icon rail on tablet, drawer on phone) | Review, verify, comment on and create referrals; follow progress; see vitals alerts |
| Therapist / care provider (PT or OT) | Tablet during visits, phone on the road, desktop for admin | Sidebar | Accept referrals, assess, document, schedule, route, track outcomes and vitals, get paid |
| AYO network team (coordinator) | Desktop | Sidebar | Verify therapist licences, route requests, match therapists, watch quality, growth and escalated alerts |
| Clinic front desk | Desktop or tablet | Sidebar | Run a partner clinic's schedule, record cash payments, manage the team. **No clinical access** |

The device layout is chosen automatically by `detectDevice()` (see `08_design_system.md`, Device adaptation).

## 2. Demo accounts

Sign in with the email alone; any password of 6+ characters works (prefilled `demo1234`). The tiles on the sign-in screen fill the email for you.

| Email | Person | Role | Notes |
|---|---|---|---|
| `ramon@demo.ayo` | Ramon Cabahug, 59, Talamban | Patient | Post left knee replacement, treatment active, controlled hypertension |
| `lourdes@demo.ayo` | Lourdes Abellana, 71, Mabolo | Patient | Stroke rehab, **BP precaution** ("hold if above 180/100"), has an open hold alert today |
| `joy@demo.ayo` | Joy Cabahug, daughter, in Dubai | Family member of Ramon | All permissions including vitals |
| `pybanez@demo.ayo` | Dr. Paolo Ybañez, orthopedic surgeon | Physician | Ramon's referring doctor |
| `cgo@demo.ayo` | Dr. Celine Go, neurologist | Physician | Lourdes's referring doctor |
| `krosales@demo.ayo` | Kyla Rosales, PTRP | Therapist | Treats Ramon and Lourdes, member of Talamban Rehab Center |
| `jalcoseba@demo.ayo` | Jun Alcoseba, PTRP | Therapist | Second therapist in the data |
| `admin@demo.ayo` | Mika Sanchez, network coordinator | AYO network team | Operational access only |
| `frontdesk@demo.ayo` | Grace Yap, Talamban Rehab Center | Clinic front desk | No clinical access |

New patients can register through "Create an account" (any 6-digit code works).

## 3. Access and permission matrix

Access comes from the **care relationship**, computed in `accessLevel(user, patientId)` (`src/03_data.js`). Every view and change is written to the audit log.

| Role | Access level | Can see | Cannot see |
|---|---|---|---|
| Patient | `self` for own record | Care status, appointments, plan in plain language, exercises, released reports, shared documents, payments, history events marked for patients, own vitals, who viewed the record | Internal clinician notes, the physician-therapist clinical channel, other patients, therapist ratings |
| Family member | `self` only while the grant is `active`, then filtered by permission | Depends on the permissions below | Anything not granted; clinical notes; ratings |
| Physician | `full` for patients on their own referrals | Referral, history, progress, signed notes, documents, comments, clinical channel, vitals, alerts | Patients not referred by them |
| Therapist, assigned | `full` | Whole workspace, notes, vitals, alerts | Patients not assigned |
| Therapist, unassigned verified referral | `preview` | De-identified preview (no name, no contact details) to decide whether to accept | Everything else until they accept |
| AYO network team | `none` (uses `opsView()`) | Name, barangay, service, urgency, status, who is involved; escalated alerts as who, level and wait time | Diagnosis, notes, measurements, documents, messages, vitals readings, AI summaries |
| Clinic front desk | `none` (uses `clinicPatients()`) | Schedule, visit status, payment status for the clinic's therapists | Any clinical data, vitals, alerts |

### Family permissions (`CARE_PERMS`)

The patient chooses each one, can change them at any time, and sees them listed as chips.

| Key | Label shown | Unlocks |
|---|---|---|
| `progress` | See progress and reports | Progress charts, reports, documents, balance card |
| `vitals` | See and add vital signs | Vitals card on Home, My vitals charts, entering readings, vitals notifications |
| `visits` | Confirm and reschedule visits | Confirm a visit, request a new time |
| `exercises` | Mark exercises and daily check-ins | Exercise check-off, daily check-in |
| `message` | Message the care team | Care-team channel |
| `pay` | Pay for sessions | Pay button and payment sheet |

Without a permission, the screen shows a lock line: "Ramon has not given you access to ...". Family members never get the "Who viewed my record" control, cannot invite others, cannot change consent, and cannot manage devices.

## 4. Navigation per role (exact items)

| Role | Items, in order |
|---|---|
| Patient | Home, Appointments, My Care, My Records, Profile |
| Family member | Home, Appointments, Care, Records, Profile |
| Physician | Overview, Referrals (count of New + Under Review), Patients, Messages |
| Therapist | Overview, My Patients, Referrals (count of verified unassigned), Schedule, Clinical Records (count of drafts), Treatment Programs, Messages, Reports, Earnings, Settings |
| AYO network team | Overview, Alerts (count of escalated, unacknowledged), Therapists (pending applications), Referrals (needs routing or matching), Quality (open follow-ups), Growth, Plans, Activity log |
| Clinic front desk | Today, Schedule (unconfirmed visits in the next 2 days), Payments, Team |

Patient header: AYO mark, **Emergency** button, messages, notifications bell. Clinician header: global search, demo pill, notifications, account drawer (theme, contrast, data saver, simulate no signal, reset demo data, sign out).

## 5. Referral lifecycle and sources

**Statuses** (fixed, never rename without a decision): New → Under Review → Awaiting Information → Verified → Assigned → In Progress → Completed, or Declined. Shown in sentence case in the interface ("Under review").

**Patient-facing journey** (5 stages on Home): Referral received → Under review → Therapist assigned → Treatment active → Completed.

| Source | Arrives as | Who acts next |
|---|---|---|
| Physician creates referral | Verified on submission | Therapists see it in Referrals; network team can offer it |
| Patient sends referral letter, doctor on AYO | New | That physician reviews |
| Patient or family request, doctor not on AYO | New, no physician | Network team routes to a verifying physician |
| Clinic intake | New | Physician verification |

**Rules**
- Opening a New referral moves it to Under Review.
- Verify, Request information (with a reason) and Decline (with a reason) are attributed and logged.
- A therapist accepts a verified referral and schedules the initial assessment → Assigned.
- Signing the initial assessment creates the plan of care and moves it to In Progress. Signing a discharge summary completes it.
- Referral source is recorded (`CHANNELS`) for the Growth page.

**Acceptance criteria:** every status change creates a timeline event with the roles allowed to see it, and an audit entry. No status can be skipped except physician-created referrals, which start Verified.

---

## 6. Patient and family features

### 6.1 Onboarding (Built, SMS simulated)
Six steps: 1 account, 2 SMS verification (any 6-digit code), 3 about you, 4 emergency contact, 5 health and goals, 6 consent (Data Privacy notice, sharing with referring doctor). Also asks "How did you hear about AYO" (feeds Growth). Translated into Bisaya and Tagalog.
- Rules: privacy consent is required to proceed; consent time is stored. Philippine mobile numbers are validated (`isPHMobile`).
- Acceptance: a new account lands on Home with "Add your referral" as the next action.
- Production: real SMS one-time codes, save and resume, guardian accounts with recorded authority.

### 6.2 Home and care journey (Built)
Greeting and date; family banner for caregivers; live trip card when the therapist is on the way; care status hero (glass card) with the 5-stage journey and **one next action**; daily check-in; vitals card; rating card (or thank-you card); balance card; next appointment; progress ring and first measure chart; therapist card with PRC-verified badge and AYO line 0949 166 8104; goals; recent updates.
- **Next action logic** (`nextAction()`), first match wins: no referral → add referral letter; New without physician → we received it; Awaiting Information → upload documents; New or Under Review → being reviewed; Verified → finding your therapist; visit needs confirming → confirm; exercises left → do today's exercises; completed → view summary; next visit → you're all set. Vitals then override: exercises **locked** → "Rest today"; **re-check** pending → "Measure again at {time}"; **need BP** (precaution, replaces only the exercise action) → "Check blood pressure before exercising".
- Rule: Home has exactly one primary button (tested).
- Acceptance: a patient understands status and next step within 5 seconds.

### 6.3 Appointments and trip status (Built, GPS simulated)
Upcoming and past visits; confirm a visit; request a new time with a reason (therapist approves); visit sheet with status; for families, "at Ramon's home". Trip states set by the therapist: Start trip (with ETA) → Running late → I've arrived (check-in) → Check out and document. Patients and family see a red live card with steps (On the way, Arrived, Visit done), ETA, and a Message button.
- Production: real location sharing with consent, only during the trip.

### 6.4 Daily check-in (Built)
Pain slider 0 to 10, compared to yesterday (Better, Same, Worse), optional note. One per day, editable. The therapist is flagged (`checkinFlag`) when the latest pain is 8 or more, pain rose by 2 or more over the last 3 check-ins, or the patient felt worse 3 check-ins in a row. Pain 8+ also shows the patient "We've told your therapist" with 911 guidance. Labelled "Patient-reported" to clinicians and **never** used in outcome charts.

### 6.5 Home exercise program (Built)
Library of 12 exercises; 7 have animated demonstrations drawn with the AYO figure (sit-to-stand with an ordinary chair, heel slides, straight leg raise, bridging and others). Without one: quad sets, tandem stance, pelvic tilts, pendulum swings, ankle pumps. Each exercise: dose, steps, "Stop and tell your therapist if you feel sharp pain, dizziness, or shortness of breath". Check-off per day, weekly adherence strip (all, some, none), encouragement text. Data saver stops demos autoplaying.
- Vitals exercise gate: done buttons are disabled when exercises are locked, waiting for a re-check, or a BP precaution needs a reading first (see 07).

### 6.6 Progress (Built)
Charts plot **only values from signed notes**. Goal lines appear only when the therapist set a target. Patient labels are plain ("How far your knee bends"); clinician labels are clinical ("Knee flexion"). Chart ticks are round numbers. Lines draw once, not on every render.

### 6.7 My Records (Built)
Tabs: Reports (released by the therapist), Documents (shared, upload PDF/JPG/PNG), Payments (receipts), History (patient timeline, translated event text). "Who viewed my record" (audit view). "Request a copy of my data" (logged).

### 6.8 Messaging (Built)
Two channels per patient: **care team** (patient, family with permission, therapist, coordinators) and **clinical** (physician and therapist only, never visible to patients). Shows "not for emergencies". Family messages are labelled with their name and relationship.

### 6.9 Notifications and reminders (Built in-app, SMS and push Missing)
Bell with unread count. Patient notifications are fanned out to active family members, with "Your" replaced by "Ramon's". Reminder rules (`runReminders()`): visit reminder the day before and the morning of; exercise reminder in the late afternoon if exercises remain; unconfirmed-visit reminder to therapists. Each created once; on/off switches in Profile.

### 6.10 Family accounts (Built, invite delivery simulated)
Patient invites up to 4 people (name, relationship, contact, permissions); an invite code is shown; status Invited → Active; change access; remove (immediate). Family sees "You're helping with Ramon's care", is not asked to rate visits, and everything is worded about the patient.

### 6.11 Payments (Simulated gateway)
Therapist or clinic sets a fee per home visit and optional package (for example 6 visits). Balance = fees of completed, unpaid visits not covered by a package. Pay sheet: balance or package, then GCash, Maya or card → paying state → receipt ("Demo receipt. Not a tax invoice."). Packages show visits remaining. Clinic front desk can record cash. AYO's own fee and subscription prices are never shown.
- Production: licensed Philippine gateway (PayMongo, Xendit or Maya Business), payouts, invoicing per RA 11976. Open question: who issues the legal invoice.

### 6.12 Emergency sheet (Built)
Header Emergency button on every patient screen. Sheet: 911 (Philippine emergency hotline: police, fire and ambulance) with Call and Copy, emergency contact with Call, home address to read out, AYO line for non-urgent questions. Subtitle: "AYO is not an emergency service." Close is not the primary button.

### 6.13 Visit rating (Built)
After a completed visit (within 7 days), the patient rates 1 to 5 stars with an optional comment. **Only the AYO team sees ratings**, never the therapist. Card becomes a thank-you card. Low ratings open a follow-up in Quality.

### 6.14 Languages and display (Built, translations draft)
English, Bisaya (Cebuano), Tagalog on sign-in, onboarding and every patient and family screen. Profile → Language (top of Profile). Display: text size (Standard, Large, Extra large), High contrast, Save mobile data. Clinician screens stay English.

### 6.15 Offline (Built, demo switch)
Banner when offline. Patient readings and alerts queue in the outbox and send on reconnect; urgent guidance still shows locally.

### 6.16 Connected devices: smartwatch import (Built as file import)
Profile → Connected devices: import an `ayo-vitals/1` file produced by the `ayo-vitals` CLI (`cli/`), or use demo readings; share-with-therapist switch; disconnect. My Care shows "From your watch" (resting heart rate, blood oxygen, steps, 7-day steps chart) labelled "not medical measurements". The therapist sees "Watch readings" only while shared, with flags for low SpO2 or a rising resting heart rate. Stored in `DB.watchDays`. Direct Huawei sign-in is **Missing** (needs AYO's Huawei developer approval and a server). See 07.

### 6.17 Vitals (Built, SMS and AI simulated)
Vitals card on Home, My vitals charts, re-check, exercise gate, Bluetooth devices, emergency-contact texting consent and test message. Full spec in `07_vitals_and_escalation.md`.

---

## 7. Referring physician features

| Feature | Status | Rules and acceptance |
|---|---|---|
| Overview | Built | Status counts, review queue, status chart, referrals per week, recent updates, weekly digest card (email switch simulated), **Vitals alerts last 48 hours** card |
| Referral inbox | Built | Filters by status, search; New counts in nav |
| Referral review | Built | Details, patient-reported info, progress charts, signed notes, documents, lifecycle, comments, timeline. Actions Verify, Request information (reason), Decline (reason) |
| New referral | Built | Required: patient, reason, diagnosis, history, precautions ("Write None if there are none"), limitations, objectives, arrangement, urgency, services; consent attestation; verified on submission |
| Referral templates | Built | 6 condition templates (knee replacement, hip replacement, stroke, low back pain, frozen shoulder, falls) plus saved personal templates. Submitting is blocked while [bracketed prompts] remain |
| Patients and profile | Built | Clinical profile; tabs Overview and **Vitals** (with alert count) |
| Messages | Built | Clinical channel with therapists. Respects the patient's choice to stop sharing progress |
| Compensation | Rule | Physicians are **never** paid per referral (PMA Code of Ethics) |

Acceptance: a routine referral can be verified in under a minute from the inbox.

## 8. Therapist features

| Feature | Status | Rules and acceptance |
|---|---|---|
| Overview | Built | Visits today, active patients, new referrals, documentation due; Today list with trip badges; Needs your attention (drafts, assessments due, reschedule requests, referrals); alert cards; check-in flags; **Vitals alerts last 48 hours**; coming week; recently completed |
| Referrals | Built | De-identified preview; accept with capacity; schedule assessment |
| My Patients | Built | Table with search, condition, status, next visit, progress |
| Patient workspace | Built | Tabs: Patient Overview, **Vitals**, Medical History, Initial Assessment, Clinical Records, Treatment Plan, Session Reports, Progress Tracking, Attachments, Care Team. Precautions callout in red |
| SOAP notes | Built | Initial assessment, session note, discharge summary. S, O (pain slider, outcome measures, findings), A, P (interventions, plan). Assessment chooses measures, frequency, planned visits, goals in patient language, targets |
| Pre-session vitals | Built | In every note, prefilled from today's home reading; saved with the note and added to the vitals record on signing; shown as "Vitals before session" in the note |
| Templates | Built | 7 conditions: knee replacement, hip replacement, stroke, low back pain, frozen shoulder, falls and deconditioning, ankle fracture. Fill empty fields with [prompts]; signing blocked until all prompts are replaced |
| Dictation | Built where the browser supports speech recognition | Microphone on note fields |
| Autosave and offline | Built | Draft autosaves on the device; notes signed offline wait in the outbox and send with the original sign time |
| Sign and lock | Built | Confirm dialog; signed text is immutable |
| Amendments | Built | Reason, author, time; original never changed |
| Schedule | Built | Week strip, day list, overlap check, no-show, reschedule approval, trip actions |
| Route | Built (map simulated) | Day's visits ordered by barangay coordinates with travel estimates |
| Treatment Programs | Built | Exercise library and assignment with dose |
| Reports | Built | Progress report and discharge summary from signed notes, released to the patient, copy as text |
| Earnings | Built | Sessions, amounts, packages, chart with peso axis |
| Settings | Built | Specialties, service areas, availability, home base, fee per visit, package visits and price, plan shown as pilot (no price) |

Acceptance: start documenting today's visit in 2 taps; a routine session note signed in under 3 minutes.

## 9. AYO network team features (operational only)

| Feature | Status | Notes |
|---|---|---|
| Overview | Built | Items needing a coordinator, referrals by stage, median referral-to-therapist time, therapist workload |
| Alerts | Built | Escalated vitals alerts: who, barangay, level, waiting time, care team names, call log. **No readings** (see 07) |
| Therapists | Built (PRC lookup Missing) | Applications with a 3-point manual PRC checklist, ask for more, approve, decline; all logged |
| Referrals | Built | Route requests without a network physician; rule-based matching (service area, PT or OT, specialty, caseload); coordinator offers, therapist accepts |
| Quality | Built | Ratings (AYO only), low-rating follow-up queue, **alert response time per therapist** |
| Growth | Built | Referrals by source and conversion |
| Plans | Built | Who is on which tier during the pilot. No prices, nobody billed |
| Activity log | Built | Audit log |

## 10. Clinic front desk features (no clinical access)

| Feature | Status | Notes |
|---|---|---|
| Today | Built | Visits today for the clinic's therapists, confirmations |
| Schedule | Built | By therapist; new appointment; confirm |
| Payments | Built | Record cash, see balances |
| Team | Built | Members, invite a therapist |

## 11. Cross-cutting features

| Feature | Status |
|---|---|
| Audit log of every view and change, "who viewed my record" | Built |
| Patient timeline with per-role visibility | Built |
| Light and dark themes, reduced motion, high contrast, large text | Built |
| Opening animation (once per session, skippable) | Built |
| Installable PWA (manifest, icons, service worker on http/https) | Built |
| Device-adaptive layouts (phone, tablet, desktop) | Built |
| Global search for clinicians | Built |

## 12. Missing or later (summary; full list in 14)

Real backend and auth; real SMS, push and email; live PRC verification; payment gateway; OT documentation and measures; 5 exercise demos; direct Huawei or Health Connect sync; real AI model for alert summaries and note drafting; tele-rehab; PhilHealth workflows; SLP.

---

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 05_personas_and_journeys.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 09_architecture_and_code.md
- 10_data_model.md
- 11_compliance_safety_ethics.md
- 12_testing_qa.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 17_glossary.md
