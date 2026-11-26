# 14. Status, gaps and roadmap

Purpose: an honest picture of what AYO is today, what is real versus simulated versus missing, the risks, the ordered list of what to build next, and the questions only the owner can answer.

---

## 1. Status in one paragraph

AYO is a **complete, clickable, tested prototype** of a home rehabilitation coordination platform for Metro Cebu with six experiences (patient, family member, referring physician, therapist, AYO network team, clinic front desk) on one shared patient record. It covers the whole care journey from referral to discharge, plus payments, family access, offline work, three languages, daily check-ins, vitals with smart escalation, and smartwatch import. It runs entirely in the browser with **synthetic data**: there is no backend, no real authentication, no real messaging, no real payments, and access rules are enforced only in the interface. It is ready for user testing and pitching, **not** for real patients.

---

## 2. Capability table

Legend: **Built** = works end to end in the prototype and is tested. **Simulated** = the screens and rules work, but the outside service is faked or local only. **Missing** = not built.

### Identity and access
| Capability | State | Notes |
|---|---|---|
| Sign-in by email, routed by account type | Simulated | Any 6+ character password; no real accounts |
| Patient registration and 6-step onboarding | Simulated | SMS code accepts any 6 digits |
| Role-based access (`accessLevel`, `can`, `opsView`, `canSeeVitals`) | Simulated | Interface only; bypassable in dev tools |
| Family accounts with per-permission grants | Built (local) | Invite code, accept, change, remove |
| Audit log and "who viewed my record" | Built (local) | Not tamper-proof |
| Server authorization, row-level security, encryption, sessions, lockout | Missing | |

### Referral and network
| Capability | State | Notes |
|---|---|---|
| Referral lifecycle (New to Completed or Declined) | Built | |
| Physician review: verify, request info, decline, comments | Built | |
| Physician new referral with templates and validation | Built | |
| Patient or family referral request with letter | Built | Routed to network team when the doctor is not on AYO |
| Therapist license review (3-point PRC checklist) | Simulated | No live PRC lookup |
| Rule-based therapist matching and offer | Built | Area, PT or OT, specialty, caseload |
| Network overview, Quality, Growth, Plans, Activity log | Built | Plans show tiers, no prices |
| Referral source tracking | Built | |

### Care delivery
| Capability | State | Notes |
|---|---|---|
| Scheduling, confirm, reschedule request, no-show | Built | |
| Therapist trip (on the way, late, arrived, check out) | Simulated | ETA is an estimate, no GPS |
| Daily route with map and travel estimates | Simulated | Barangay coordinates, not real routing |
| SOAP notes, drafts, sign and lock, amendments | Built | |
| Note templates (7 conditions), signing blocked while prompts remain | Built | |
| Dictation | Built where the browser supports speech recognition | |
| Pre-session vitals in notes | Built | |
| Plans, goals, targets, progress charts from signed notes only | Built | |
| Home exercise programme (12 exercises, 7 animated) | Built | 5 still without demonstration |
| Reports released to patient, copy as text | Built | No server PDF |
| OT-specific documentation and measures | Missing | Templates and measures are PT-oriented |

### Patient and family
| Capability | State | Notes |
|---|---|---|
| Home with care status journey and one next action | Built | |
| Daily pain check-in with therapist flags | Built | |
| Exercise check-off, weekly summary | Built | |
| Messaging (care and clinical channels) | Built (local) | Not real-time across devices |
| Documents upload | Simulated | File name only, no storage |
| Payments by GCash, Maya, card; packages; receipts | Simulated | No gateway; no card data collected |
| Emergency sheet (911, emergency contact, address) | Built | |
| Languages: English, Bisaya, Tagalog | Built | Drafts, not reviewed |
| Large text, high contrast, dark mode, data saver | Built | |

### Vitals and escalation (release 3)
| Capability | State | Notes |
|---|---|---|
| Readings: BP, heart rate, SpO2, temperature, weight; context; medicine; symptoms | Built | |
| Fixed per-patient limits, editable by clinicians | Built | Defaults need clinical sign-off |
| Re-check after 5 minutes, deadline 15 minutes | Built | Timer runs in the browser |
| Exercise gate and lock for BP precaution | Built | |
| Escalation to therapist, doctor, AYO team after 30 minutes | Simulated | In-app notifications; timer in the browser |
| SMS to emergency contact on urgent readings, test message | Simulated | Logged only, nothing sent |
| AI alert summary | Simulated | Assembled from rules in the app, labelled demo |
| Acknowledge with outcome and clearance | Built | |
| AYO alert queue without readings; call log | Built | |
| Response-time quality metric | Built | |
| Offline queue for alerts | Built | |
| Web Bluetooth (BP, HR, pulse oximeter, thermometer) | Built, unverified | Tested with a simulated device only; not on iPhone |

### Devices and platforms
| Capability | State | Notes |
|---|---|---|
| Phone, tablet, desktop layouts; Chrome desktop-site fix | Built | |
| Installable PWA with icons and offline cache | Built | Netlify only |
| Huawei watch import via CLI file | Simulated | CLI tested against a fake server; needs Huawei approval |
| Live Huawei connection in the app | Missing | Needs server and Huawei developer approval |
| Apple Health, Health Connect | Missing | Out of scope so far |
| Push notifications | Missing | |

### Business
| Capability | State | Notes |
|---|---|---|
| Ratings visible only to AYO, low-rating follow-up | Built | |
| Clinic accounts (front desk) | Built | |
| Subscriptions and billing | Missing | Tiers modelled, no prices, nobody billed |
| PhilHealth workflows | Missing | |
| Analytics backend | Missing | KPIs computed from local data only |

---

## 3. Known limitations and risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| No real security | Health data is sensitive personal information under the Data Privacy Act | Build server auth, RLS, encryption, audit before any real data |
| Alerts depend on the browser being open | Escalation timers stop when the app is closed | Move timers to a server job queue; real SMS |
| Vitals limits not clinically validated | Wrong limits could under- or over-alert | Clinical governance review; per-patient limits set by clinicians |
| "AI summary" is not AI | Misleading if presented as AI in a pitch | Keep the demo label; build server model with clinician review |
| Translations are drafts | Medical misunderstanding | Native-speaker and clinical review |
| Bluetooth untested on hardware | Readings may not parse on some devices | Test with common Omron, A&D, pulse oximeter models |
| Single-file architecture with wrappers | Fragile marker-based extensions | Port to a component framework |
| Demo data in localStorage | Each viewer sees different state | Fine for demos; explain to testers |
| Netlify behind the artifact | Two different versions live | Deploy when the owner asks |
| Market numbers unverified | Wrong pitch figures | Verify against primary sources (see business files) |
| Regulatory questions open | RA 5680, RA 11241, PMA ethics, DOH home care | Philippine counsel review before launch |

---

## 4. Still to build, in priority order

1. **Backend and real data:** connect to an existing AYO codebase if one exists; otherwise build the production stack (09_architecture_and_code.md section 10). Replace localStorage with PostgreSQL and an API.
2. **Real authentication and security:** phone OTP for patients and family, email plus second factor for staff, server-enforced access rules, row-level security, encrypted storage, append-only audit log, secure file storage.
3. **Server-side vitals escalation:** job queue for re-check deadlines and 30-minute hand-off, real SMS to emergency contacts (Semaphore or Twilio), delivery log, on-call rota for the AYO team, stated response hours.
4. **Real SMS and push reminders** for visits, exercises and unconfirmed visits (rules exist in `runReminders`).
5. **Clinical sign-off** of vitals default limits, symptom rules and patient wording.
6. **Translation review** by native Bisaya and Tagalog speakers with clinical review.
7. **Live PRC verification** (or a recorded manual reference) and a dispute workflow; licence expiry reminders.
8. **OT documentation:** OT assessment and note templates, activities of daily living and function measures, paediatric and school settings.
9. **Missing exercise demonstrations:** quad sets, tandem stance, pelvic tilts, pendulum swings, ankle pumps.
10. **Payments gateway** (GCash, Maya, card via a licensed provider), invoices and refunds policy.
11. **AI alert summary on the server**, then AI-assisted note drafting, always reviewed and signed by a clinician.
12. **Bluetooth hardware testing** with common devices; device list in Profile.
13. **Huawei Health Kit integration:** Huawei developer registration and scope approval, server-side OAuth and scheduled pull, "Connect Huawei watch" button. Later Apple Health and Health Connect through native wrappers if needed.
14. **Subscriptions and billing** for therapists and clinics, switched on only after paid pilots confirm prices.
15. **PhilHealth facility workflows** with partner facilities.
16. **Tele-rehabilitation** (video sessions) behind a flag.
17. **Doctor weekly digest batching** of watch-level alerts; personal baselines for trend detection.
18. **Readings by SMS** for patients without a smartphone.

---

## 5. Phased production roadmap

| Phase | Scope | Exit criteria |
|---|---|---|
| 0. Decide and verify | Owner answers open questions; legal review starts; market figures verified; pilot partners chosen | Written decisions; counsel engaged; 2 clinic pilot partners |
| 1. Foundation | Repository, tokens, component library, schema, auth, permissions, audit, seed | Access rules enforced on the server with tests; demo seed loads |
| 2. Core journey | Onboarding, referrals, verification, routing, matching, scheduling | `e2e_full_journey` passes against the real backend |
| 3. Clinical | Assessments, notes, amendments, plans, goals, exercises, progress, reports, OT documentation | Clinical suites pass; clinician usability test with 5 therapists |
| 4. Safety and communication | Vitals with server escalation, SMS, push, reminders, messaging | `e2e_vitals` passes against backend; SMS delivered in a test; on-call rota defined |
| 5. Network and business | Licence verification, operations, clinic accounts, payments, analytics | Paid pilot running in Metro Cebu |
| 6. Polish | Motion, accessibility (axe zero critical), performance on slow 3G | Quality loop 10 out of 10 with evidence |
| 7. Launch readiness | Security review, penetration test, backup and restore drill, privacy documents, NPC registration, monitoring | Sign-off from counsel and clinical lead |

---

## 6. Open questions for the owner

From the release 2 spec:
1. Who issues the legal invoice for a home visit: the therapist, the clinic, or AYO as agent?
2. What is the cancellation window and fee policy for the pilot?
3. Who in AYO owns the quality follow-up queue, and within what time?
4. Should family members see clinical progress charts, or only plain-language summaries?

From this project:
5. Is there an existing AYO codebase (behind the original ayo-health.netlify.app) that must be preserved, or is the prototype the base?
6. Who is the clinical lead who signs off vitals limits, symptom rules and patient wording?
7. What are the AYO team's alert response hours, and who is on call?
8. Which SMS provider and sender name will AYO use?
9. Will AYO register as a Huawei developer and apply for heart rate and SpO2 scopes?
10. Which Bluetooth BP monitors and pulse oximeters should be recommended (FDA Philippines registered)?
11. When should the vitals release be deployed to Netlify?
12. Which pilot clinics and physicians are confirmed?
13. Who reviews the Bisaya and Tagalog translations?
14. Should prices appear anywhere before paid pilots, for example therapist fees per visit (already shown to patients) versus AYO subscriptions (hidden)?

---

## 7. Next 10 tasks for the incoming agent

1. Read `00_START_HERE.md`, `AGENTS.md`, `HANDOFF.md`, `BUILD_PROMPT.md`; open the app and sign in as every demo account.
2. Rebuild (`cd src && bash build.sh`) and run every test suite; confirm all pass before changing anything.
3. Ask the owner the open questions in section 6 that block the next step (at least 5, 6, 7, 11).
4. If an existing AYO codebase exists, inspect its stack and data, and write a port plan that maps each prototype module to it.
5. Otherwise scaffold the production stack: Next.js App Router, TypeScript, PostgreSQL with RLS, auth, and port `domain/` rules (access, lifecycle, matching, reminders, vitals classification, escalation timing, GATT parsing) with unit tests.
6. Create the schema and migrations from 10_data_model.md with a clearly flagged demo seed.
7. Rebuild the patient Home, vitals card and exercise gate first, then the therapist note, keeping the prototype's copy and translations.
8. Move escalation timers and SMS to a server job; integrate a sandbox SMS provider; keep the AYO queue without readings.
9. Port the Playwright journeys to the new app and keep them green.
10. Update `HANDOFF.md` and `15_decision_log.md` with every decision, and report to the owner with what changed, what was tested, and what needs their decision.

---

## Related files

- 00_START_HERE.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 11_compliance_safety_ethics.md
- 15_decision_log.md
- 18_prompts_for_next_agent.md
