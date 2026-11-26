# 11. Compliance, safety and ethics

Purpose: the rules AYO must never break, the clinical safety model, Philippine data protection and professional regulation points, and what must be reviewed before real patients use it.

> **Not legal advice.** Every legal and regulatory statement here comes from earlier research and has **not been verified** against current primary sources. Philippine healthcare counsel, the National Privacy Commission (NPC), PRC, DOH and PhilHealth guidance must be checked before launch.

---

## 1. Rules that never bend

| # | Rule | Where it shows in the product |
|---|---|---|
| 1 | Never show the term **"EHR"**. Use My Records, Clinical Records, Patient History | All screens |
| 2 | **Never invent clinical measurements.** Charts plot only values from signed notes; targets only when a therapist set them | Progress charts, reports |
| 3 | **AI assists, never decides.** AI text is labelled, reviewed and signed by a licensed clinician before it enters the record. AI never sets an alert level | Alert summary ("AI summary · demo"), future note drafting |
| 4 | **Physicians are never paid per referral** or per verified patient. No referral commissions anywhere in the product or data model | Business model, Plans |
| 5 | **The AYO network team has operational access only**: name, area, service, status, who is involved. No diagnosis, notes, measurements, documents, messages or vitals readings | `accessLevel()` returns `none`; `opsView()`; Alerts queue shows no values |
| 6 | **Clinic front desk has no clinical access** | Clinic screens |
| 7 | **Never delete or overwrite real patient records.** Signed notes are immutable; corrections are amendments with author, time and reason | Notes, amendments |
| 8 | **Demo data is always labelled** and never mixed with real records | Demo pill, demo badges, demo receipts |
| 9 | **Show no prices** for AYO subscriptions until paid pilots confirm them | Plans, therapist Settings |
| 10 | Keep the decisions in `HANDOFF.md` unless the owner says otherwise | |
| 11 | **Consumer device readings are never clinical measurements** and never enter outcome charts | Watch card, watch panel |
| 12 | **AYO is not an emergency service.** Emergency guidance always points to 911 | Emergency sheet, urgent vitals |

## 2. Clinical safety model

- **Documentation:** SOAP notes are drafted, then signed and locked. Signed text cannot change; amendments carry reason, author and time. Notes signed offline keep their original sign time.
- **Measurements:** outcome measures are recorded only in signed notes by the treating professional, who chooses validated measures. AYO must never pressure therapists to record improvement.
- **Patient-reported data** (daily check-ins, home vitals, watch data) are labelled as patient-reported, shown separately, and never treated as clinical measurements.
- **Vitals:** fixed, clinician-editable limits decide levels; high readings are re-checked; hold and urgent stop home exercises; urgent shows 911; every alert is acknowledged by a named clinician with an outcome (see `07_vitals_and_escalation.md`).
- **Exercises:** each carries "Stop and tell your therapist if you feel sharp pain, dizziness, or shortness of breath."
- **Pain flags:** pain 8+ shows 911 guidance for sudden or severe pain, chest pain, trouble breathing or new weakness.
- **Precautions** from the referral are shown in red at the top of the workspace and the note form.
- **Templates:** signing is blocked while [bracketed prompts] remain, so template text cannot be signed by accident.

## 3. Data protection (Philippines)

| Topic | Point (unverified) | In the prototype | Production need |
|---|---|---|---|
| Law | **RA 10173, Data Privacy Act of 2012.** Health information is **sensitive personal information** | | Lawful basis, privacy notice, DPO |
| Registration | NPC registration of the personal information controller and processing systems | | Register before launch |
| Consent | Specific, informed consent for processing and sharing | Consent step in onboarding with time stamp; switch for sharing progress with the referring doctor; switch for texting the emergency contact | Consent history, withdrawal flows, versioned notices |
| Access control | Need-to-know, role-based | `accessLevel()`, `opsView()`, family permissions | Enforce on the server and with database row-level security |
| Transparency | Data subject rights | "Who viewed my record", "Request a copy of my data" | Correction, erasure and portability workflows with retention rules |
| Audit | Accountability | Every view, change and blocked attempt logged | Append-only audit log, tamper evidence, retention |
| Security | Organisational, physical, technical measures | None (browser storage) | Encryption in transit and at rest, key management, backups |
| Breach | Notification duties | | Breach response runbook, NPC and data subject notification within required time |
| Third parties | Agreements with clinics, gateways, SMS providers | | Data sharing and processing agreements |
| Analytics | | No patient data in analytics | Aggregated only, no patient-level export |
| Family access | Authority to act | Patient grants each permission | Recorded authority for guardians and minors |

## 4. Professional regulation

- **RA 5680** (Philippine Physical and Occupational Therapy Law) contains physician prescription or referral language (Section 12). **RA 11241** (Philippine Occupational Therapy Law) set a separate framework for OT, with intervention upon referral. Exact current requirements must be confirmed.
- AYO's design keeps a **physician referral and verification step** for every case and stores referral documents.
- **PRC licence verification** is a manual 3-point checklist by the network team today. There is **no live PRC lookup**; the product must not claim one. Production: record a verification reference, licence expiry tracking, renewal reminders, suspension.
- Clinical decisions stay with licensed professionals; AYO coordinates.

## 5. Referral ethics

- The **Philippine Medical Association Code of Ethics** (as cited in research) prohibits physicians from giving or receiving commissions for patient referrals, including arrangements with third parties and allied health professionals.
- Therefore: no per-referral payments, no bonuses tied to treatment revenue, no rewards for steering patients to specific providers. Physicians use AYO free. Physicians may be paid only for clinical services they actually perform, under proper agreements.
- AYO earns from therapist and clinic subscriptions, enterprise contracts, practice services and carefully reviewed administrative fees. **Monetise the network, not the act of referring.**

## 6. PhilHealth

- PhilHealth Circular 2025-0003 (as cited) created a physical medicine and rehabilitation package. Claims require eligibility, assessment by a rehabilitation medicine specialist, a treatment plan, and a **contracted facility that files the claim**.
- AYO must **not** claim PhilHealth reimbursement itself. Partner with contracted facilities first; investigate becoming a technology partner later.

## 7. Payments and invoicing

- No card numbers or wallet PINs ever touch AYO; use a licensed Philippine gateway.
- Who issues the legal invoice for a home visit (therapist, clinic or AYO as agent) is an **open question**. RA 11976 (Ease of Paying Taxes Act) made the invoice the primary document; confirm with an accountant.
- Prototype receipts say "Demo receipt. Not a tax invoice."

## 8. Home visit safety

- Service-area limits, scheduling buffers, cancellation policy, check-in and check-out, and a trip status so families know when the therapist is coming.
- Provider safety procedures (lone working, unsafe homes, escalation contact) are needed in operations before launch.
- Location sharing only during an active trip, with consent.

## 9. Emergency positioning

- The Emergency sheet says "AYO is not an emergency service" and leads with **911** (Philippine emergency hotline).
- Urgent vitals show the SOS card even offline and text the emergency contact only with consent; the text contains no readings.
- AYO must state its alert response hours and must not imply 24-hour monitoring unless that service is staffed and contracted.

## 10. Health marketing caution

- No claims of cures or guaranteed outcomes. Use plain, verifiable statements.
- Do not publish patient stories, photos or ratings without written consent; ratings are internal by design.
- Do not present AI, watch data or market statistics as clinical fact. Label demo data in screenshots and ads.
- Check DOH and FDA Philippines rules on health advertising and on recommending medical devices (for example a Vitals Kit) before campaigns.
- Do not imply PhilHealth coverage unless a contracted partner provides it.

## 11. Production security requirements

- Server-side authorization for every request; never trust the client's role.
- PostgreSQL row-level security tied to the care relationship.
- Encryption in transit (TLS) and at rest; secrets in a vault, never in code or chat.
- Phone plus SMS one-time code for patients; email, password and a second factor for clinicians and the network team; session expiry; lockout after repeated failures.
- Private file storage with short-lived signed URLs, virus scan, 10 MB limit, PDF/JPG/PNG only.
- Rate limiting, input validation, no patient data in logs or analytics.
- Backups with a tested restore drill; monitoring and alerting; breach response runbook.
- Independent security review before launch.

## 12. Checklist for Philippine counsel and regulators

- [ ] RA 5680 and RA 11241: referral or prescription requirements for PT and OT, home-based practice, documentation retention.
- [ ] RA 10173: lawful basis, consent wording, NPC registration, DPO, breach notification, cross-border processing (overseas family members, cloud hosting).
- [ ] Family and guardian access: authority, minors, patients without capacity.
- [ ] Emergency contact texting consent and wording.
- [ ] PMA Code of Ethics: confirm the business model has no referral inducement, including free tools for physicians.
- [ ] Platform or administrative fees on bookings: allowed structure and disclosure.
- [ ] Invoicing and tax duties per RA 11976; who is the merchant of record.
- [ ] PhilHealth partnership model with contracted facilities.
- [ ] DOH rules for home health services and any facility licensing.
- [ ] Liability for vitals alerts: default limits approved by clinicians, acknowledgement duties, response hours, terms of use.
- [ ] Health advertising and medical device recommendation rules (DOH, FDA Philippines).
- [ ] Huawei, payment and SMS provider terms and data processing agreements.
- [ ] Verify every market figure, price and regulation in the strategy transcript against primary sources.

---

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 05_personas_and_journeys.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 09_architecture_and_code.md
- 10_data_model.md
- 12_testing_qa.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 17_glossary.md
