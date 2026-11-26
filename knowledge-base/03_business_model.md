# 03. Business model

Purpose: how AYO makes money, what it must never do commercially, and the targets that tell us whether the model works.

> Prices, targets and scenarios below come **from the strategy transcript and are hypotheses**. They are not traction, forecasts or validated willingness to pay. **No AYO subscription price is ever shown in the app until paid pilots confirm it.** (The app shows plan tiers as "pilot", with no price.)

---

## 1. Inspiration: NP Collaborator and how AYO adapts it

| | NP Collaborator (US) | AYO (Philippines) |
|---|---|---|
| Demand side | Nurse practitioners who need a collaborating physician | Patients and families who need rehab; physicians and clinics who need somewhere reliable to refer |
| Supply side | Collaborating physicians set rates, earn recurring fees | Licensed PTs and OTs who deliver care and grow their practice |
| What the platform does | Profiles, verification, matching, interviews, agreements, payments | Verification, referral routing, matching, scheduling, home-visit coordination, documentation, outcomes, payments, analytics |
| Money | NP pays physician monthly; platform fee; partner services | PT/OT and clinic subscriptions, enterprise contracts, practice services, disclosed platform fees |
| Physician earns from | Ongoing collaboration services | **Nothing from referring.** Physicians may be paid only for legitimate clinical services they actually perform, under proper agreements |

Key lesson kept: a two-sided professional marketplace plus managed practice-enablement services, with recurring revenue.
Key difference: the US physician-collaboration requirement does not exist the same way for PT/OT in the Philippines. AYO sells network access, referral management and practice tools, not a regulatory relationship.

## 2. The ecosystem (sides)

| Side | Gets | Pays? |
|---|---|---|
| Patients and families | Discovery, booking, records, exercises, progress, payments, family access | Pay therapists for sessions (through AYO or cash); free app access |
| Referring physicians | Referral portal, verification, progress visibility, digest | Free; never paid per referral |
| PTs | Referrals, schedule, documentation, HEP, earnings, route | Subscription (hypothesis) |
| OTs | Same, plus OT-specific tools (still to build) | Subscription (hypothesis) |
| Clinics and practices | Multi-therapist schedules, front desk, payments, team view | Practice subscription |
| Hospitals, HMOs, institutions | Referral network, capacity, coordination, analytics | Enterprise contract |
| AYO network team | Internal operators | n/a |

Partners: rehab clinics, hospitals, senior-care facilities, insurers/HMOs, training providers, LGUs, employers, equipment suppliers.

## 3. Revenue streams (priority order)

1. **Recurring professional subscriptions** (PT/OT).
2. **Clinic/practice and enterprise contracts.**
3. **Practice enablement services:** setup, website and profile, marketing packages, billing and collections support, CPD partnerships, equipment partnerships.
4. **Transparent platform or payment administration fees**, only after legal review, and not relied on in the first months.

Rule from the transcript: first prove AYO creates operational value, then charge. Do not depend on take-rate from clinical fees. Gross treatment value flowing through AYO is not AYO revenue.

## 4. Pricing hypotheses (not shown in app)

| Tier | Hypothesis | Includes |
|---|---:|---|
| Provider Free | ₱0 | Verified profile, directory listing, basic referral access |
| AYO Professional | ₱999/month | Scheduling, documentation, patient management, progress reports, reminders, home exercise programs |
| AYO Practice | ₱4,999/month | Multi-provider accounts, staff access, clinic schedules, team reporting, operations |
| AYO Enterprise | ₱20,000+/month (negotiated) | Multi-site, referral analytics, organisation access, integrations, dedicated support |

- Physicians: free referring experience. Patients: free basic access.
- Price tests to run with paid pilots: ₱499, ₱999, ₱1,499.
- Benchmarks (unverified): SeriousMD Pro ₱1,950/month; CareClinic ₱995 and ₱1,995/month.

Therapist session fees are different: therapists set their own fee per home visit and optional packages (in the prototype: Settings, "Fees and route"; patients see fees before the first visit and pay by GCash, Maya, card or cash at the clinic). AYO does not set clinical fees.

## 5. Physician ethics (non-negotiable)

- The Philippine Medical Association Code of Ethics (as cited in the transcript, verify wording) prohibits physicians from giving or receiving commissions for referrals, including via third parties and allied health professionals.
- AYO must not: pay doctors per patient referred, give bonuses tied to treatment revenue, reward directing patients to specific providers, rank physicians by referral volume for rewards.
- The product and data model contain no commission fields. Referral source tracking (Growth page) is for operations, never for paying anyone.
- "The business model should monetize the healthcare network, not the act of referring a patient."

## 6. Product lines (naming used in strategy)

| Line | Purpose | Revenue |
|---|---|---|
| AYO Care | Patient and family: discovery, appointments, treatment, progress | Indirect (enables sessions) |
| AYO Network | Marketplace, matching, referrals, physician portal | Network contracts, platform services |
| AYO Practice / AYO Professional | Practice management for individual PTs/OTs and clinics | Subscriptions |
| AYO Enterprise | Hospitals and institutions: referral management, capacity, analytics | Large B2B contracts |

## 7. North Star and KPIs

North Star: **completed, clinically documented rehab sessions through AYO**, tracked with outcomes.

### Year-one scorecard (management targets)

| KPI | Minimum | Target | Stretch |
|---|---:|---:|---:|
| Verified PT/OT profiles | 40 | 60 to 80 | 100 |
| Monthly active providers | 25 | 35 to 45 | 60 |
| Active physician/physiatrist partners | 10 | 20 | 30 |
| Clinic / institutional partners | 3 | 8 | 12 |
| Qualified referral requests | 350 | 750 | 1,000 |
| Patients starting treatment | 120 | 250 to 300 | 400 |
| Completed treatment sessions | 800 | 2,000 | 3,000 |
| Monthly sessions by month 12 | 80 | 200 | 300 |
| Paid provider accounts | 20 | 40 | 60 |
| Paid practice accounts | 3 | 8 | 12 |

### Marketplace health

| Metric | Year-one target |
|---|---:|
| Referral-to-provider matching rate | ≥ 70% |
| Median time to match | < 24 hours |
| Provider referral acceptance | ≥ 75% |
| Matched referral to booking | ≥ 60% |
| Appointment attendance | ≥ 85% |
| Treatment plan completion | ≥ 60% |
| Patient satisfaction | ≥ 4.5 / 5 |

### Clinical quality

| KPI | Target |
|---|---:|
| Provider license verification | 100% |
| Required referral documentation | 100% of applicable cases |
| Initial assessments documented | ≥ 95% |
| Baseline and follow-up outcome measures | ≥ 80% |
| Session notes within 24 hours | ≥ 90% |
| Consent and access controls | 100% |
| Major privacy incidents | 0 |

New (from the vitals release, recommended): median time to acknowledge a hold or urgent vitals alert, per therapist (shown on the Quality page); share of alerts escalated to the AYO team.

### Unit economics targets

| KPI | Target |
|---|---:|
| SaaS gross margin | ≥ 70% |
| Provider monthly churn | < 4% |
| 90-day provider retention | ≥ 80% |
| CAC payback | < 6 months |
| LTV:CAC | ≥ 3:1 when cohorts mature |
| Revenue concentration | No client > 30% by year 2 |

## 8. Revenue scenarios (month 12 exit MRR)

| Scenario | Mix | MRR |
|---|---|---:|
| Base | 25 × ₱999 + 5 × ₱4,999 + 1 × ₱20,000 | ₱69,970 |
| Target | 40 × ₱999 + 8 × ₱4,999 + 1 × ₱20,000 | ₱99,952 (exit ARR ≈ ₱1.2M) |
| Stretch | 50 × ₱999 + 10 × ₱4,999 + 2 × ₱20,000 | ₱139,940 |

Recognised year-one revenue with a progressive ramp (average 25 professionals, 4 practices, half an institution): ₱299,700 + ₱239,952 + ₱120,000 = **₱659,652**. Objective: about ₱650,000 to ₱800,000 recognised, exit MRR about ₱100,000.

## 9. Twelve-month roadmap

| Quarter | Focus | Deliverable |
|---|---|---|
| Months 1 to 3 | Validate and build supply: interview 30 PTs, 15 OTs, 15 to 20 physicians, 10 clinic admins, 30 patients/caregivers; recruit 20 to 30 verified therapists; 2 pilot partners; finalise referral, consent, documentation workflows | Validated MVP and initial network |
| Months 4 to 6 | Referral engine: 40 to 50 profiles, 10 physician partners, 4 clinic partners; launch discovery and matching; measure completed treatments; test first paid subscription | Working multi-sided marketplace |
| Months 7 to 9 | Monetise and retain: 50 to 65 providers, 15 physicians, practice subscriptions, outcome reports, secure payments, improve conversion | Repeatable commercial model |
| Months 10 to 12 | Prove the model: 60 to 80 professionals, 20 physicians, 8 organisations, 2,000 cumulative sessions, about ₱100,000 MRR, evaluate next city | Expansion-ready network |

### Expansion gate (all required before leaving Cebu)
- ≥ 70% of qualified referrals matched.
- Median match time < 24 hours.
- ≥ 80% 90-day provider retention.
- ≥ 5 paying clinic or practice accounts.
- Positive contribution margin on the core offer.
- No unresolved critical clinical governance or privacy issue.

## 10. Scaling: vertical first, then horizontal

Vertical (own the rehab value chain): patient acquisition, referral management, care delivery, clinical intelligence, practice and business management. Therapists join for referrals and stay for the operating system.

Horizontal, geography:

| Stage | Market | Condition |
|---|---|---|
| 1 | Metro Cebu | Prove liquidity and retention |
| 2 | Metro Manila | Larger provider and institutional network |
| 3 | Davao City | Mindanao operations |
| 4 | Iloilo / Bacolod | Rest of Visayas |
| 5 | Other regional cities | Where supply and demand are validated |

Horizontal, specialties (later): speech-language pathology, rehab medicine specialists, rehab psychology, other allied health, then broader home healthcare.

## 11. Three-year milestones

| Metric | Year 1 | Year 2 | Year 3 |
|---|---:|---:|---:|
| Paying professionals | 25 to 50 | 150 to 300 | 400 to 800 |
| Practice accounts | 5 to 8 | 15 to 30 | 30 to 60 |
| Geography | Cebu | 2 to 3 markets | 4 to 6 markets |
| Enterprise contracts | 1 | 3 to 5 | 8 to 12 |
| ARR | ₱1.0 to 1.2M | ₱3 to 7M | ₱7.5 to 15M |

## 12. Feature priority for the business (transcript 5.11)

| Feature | Priority | Business reason | Prototype status |
|---|---|---|---|
| Professional directory and verification | P0 | Builds supply | Built (manual PRC checklist) |
| Physician referral portal | P0 | Creates demand | Built |
| Referral management | P0 | Core workflow | Built |
| Patient-provider matching | P0 | Liquidity | Built (rule-based suggestions) |
| Appointment scheduling | P0 | Delivery | Built |
| Clinical documentation | P0 | Professional value | Built (SOAP, PT-oriented) |
| Provider subscription management | P0 | Recurring revenue | Plans screen, pilot, no prices |
| Patient progress tracking | P1 | Retention | Built |
| Home exercise program | P1 | Differentiation | Built (12 exercises, 7 animated) |
| Clinic management | P1 | B2B revenue | Built (clinic front desk) |
| Billing and payments | P1 | Operations | Simulated GCash/Maya/card, cash |
| PhilHealth integration | P2 | Institutions | Not built |
| Tele-rehabilitation | P2 | Delivery options | Not built |
| AI documentation assistant | P2 | Efficiency | Not built (dictation and templates only; demo AI alert summary) |
| Vitals and smart escalation | Added by owner | Safety, family trust, clinical value | Built (demo SMS, demo AI summary) |

## 13. Strategic recommendations (transcript 5.13)
1. Stay PT/OT-focused for the first two years.
2. Subscriptions and institutional contracts are the main revenue; no referral commissions; no large take-rate.
3. Build the physician network before heavy patient acquisition, with no financial incentives to physicians.
4. Partner with existing rehab facilities, especially PhilHealth-contracted ones.
5. Expand only after proving local liquidity. A small network with frequent completed treatments beats thousands of inactive accounts.

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 02_market_research.md
- 04_marketing_and_gtm.md
- 06_product_spec.md
- 11_compliance_safety_ethics.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 17_glossary.md
