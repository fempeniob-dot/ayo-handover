# 02. Market research (Philippines, Metro Cebu first)

Purpose: every market figure, estimate and risk from the strategy work, with caveats and a register of primary sources to verify.

> **Read this first.** Every number in this file is **from the strategy transcript, unverified, check primary source** (`docs/AYO_master_prompt_and_strategy_transcript.md`, section 5, dated November 14, 2026). Do not put any of these figures in investor material, ads or the app until they are checked against the source listed in section 10.

---

## 1. Summary of the thesis

- Recommendation: **vertical-first** (own PT/OT rehabilitation), then expand geographically, then add adjacent specialties.
- The commercial opportunity is infrastructure for rehabilitation professionals (receive, manage, document, grow caseloads), not just booking appointments.
- Biggest constraint is supply (therapists, especially OTs) and marketplace liquidity, not patient need.

## 2. Workforce supply (PRC, as of December 31, 2024)

| Profession | Registered | Valid PRC ID |
|---|---:|---:|
| Physical therapists | 38,848 | 16,956 |
| Occupational therapists | 5,770 | 3,164 |
| **Combined** | **44,618** | **20,120** |

- About 5.36 PTs per OT among valid IDs.
- Valid ID does not mean actively practising in the Philippines (some abroad, non-clinical, inactive).
- Pipeline (PRC data cited by EDCOM 2): 8,060 PT and 2,014 OT licensure passers, 2021 to 2025.
- 262 of 395 authorised OT positions in DOH hospitals vacant in September 2026 (66%).
- Implication: PT is the volume engine; OT is a scarce, specialised network that needs retention.

## 3. Health spending (PSA 2025 Philippine National Health Account)

| Item | Figure |
|---|---:|
| Total current health expenditure | about ₱1.73 trillion |
| Rehabilitative care share | 1.7% |
| Rehabilitative care spend | ₱1.73T × 1.7% ≈ **₱29.4 billion** |
| Household out-of-pocket share of current health expenditure | 41.2% |

Caveat: the rehab category is broad and is not AYO's capturable revenue. AYO captures a small share through software and services.

## 4. Demand indicators

| Indicator | Number |
|---|---:|
| People aged 60+ (2024) | 11.42 million |
| People with at least one functional difficulty (2020 census) | 8.47 million |
| Difficulty walking or climbing steps | 1.90 million |
| Difficulty with self-care | 644,872 |

Caveats: these are indicators, not rehab patients; groups overlap; census is from 2020.

Likely demand areas: stroke rehab, post-operative rehab, osteoarthritis and mobility, fall prevention, geriatric rehab, activities of daily living, long-term functional recovery.

## 5. PhilHealth rehabilitation package (Circular 2025-0003)

| Service | Package rate | Per session |
|---|---:|---:|
| PT | ₱16,800 / 12 sessions | ₱1,400 |
| OT | ₱27,600 / 12 sessions | ₱2,300 |
| SLP | ₱30,000 / 12 sessions | ₱2,500 |

- Initial assessment fees: ₱1,300 (PT), ₱2,350 (OT).
- These are package rates, not a private-market price list.
- Accreditation listing (June 30, 2026): 46 PT contracted facilities, 27 OT contracted facilities (service-specific counts, not unique facilities).
- EDCOM 2: only 4 of 18 regions had contracted facilities offering OT and speech therapy as of September 30, 2026.
- Conditions: assessment by a rehabilitation medicine specialist, a treatment plan, a contracted facility, claims filed by the facility.
- AYO should not claim PhilHealth reimbursement itself without contracting; partner with facilities instead.

## 6. TAM, SAM, SOM (planning assumptions, not measured revenue)

### TAM: professional SaaS ceiling
20,120 PTs and OTs with valid IDs × monthly subscription × 12.

| Price assumption | Annual |
|---|---:|
| ₱999/month | 20,120 × 999 × 12 = ₱241.2M |
| ₱1,199/month | ₱289.5M |
| ₱1,499/month | ₱361.9M |

**TAM ≈ ₱241M to ₱362M per year.** Excludes clinic, enterprise and transaction revenue. Assumes everyone buys: a theoretical ceiling.

### SAM: commercially reachable 30% to 50% (management assumption)

| | Low | High |
|---|---:|---:|
| Reachable professionals | 6,036 | 10,060 |
| Monthly price | ₱999 | ₱1,499 |
| Annual | ₱72.4M | ₱181.0M |

**SAM ≈ ₱72M to ₱181M per year.** Needs validation by survey and interviews.

### SOM: three-year obtainable

| Metric | Conservative | Ambitious |
|---|---:|---:|
| Paying PT/OT accounts | 400 | 800 |
| Clinic or practice accounts | 30 | 60 |
| Average provider subscription | ₱1,199 | ₱1,199 |
| Average practice subscription | ₱4,999 | ₱4,999 |
| Combined ARR | ₱7.55M | ₱15.11M |

Arithmetic check: 400 × 1,199 × 12 = ₱5.755M plus 30 × 4,999 × 12 = ₱1.80M, total ₱7.55M. Ambitious doubles both: ₱15.11M. About 2% to 4% of the valid-ID universe.

## 7. Launch geography: Metro Cebu

| Location (2024 census) | Population |
|---|---:|
| Cebu City | 965,332 |
| Lapu-Lapu City | 497,813 |
| Mandaue City | 364,482 |
| Talisay City | 263,832 |
| **Combined urban catchment** | **2,091,459** |
| Central Visayas region | 6.64 million |

Why Cebu: a manageable geography to test the whole loop (recruit providers, sign physicians and clinics, acquire patients, coordinate home visits, document, collect payment, measure repeat care). The key question is whether AYO can reliably match a patient with a qualified provider and deliver a completed course of care.

Demo data in the prototype uses Cebu City barangays: Talamban, Banilad, Mabolo, Lahug, Guadalupe, Labangon, Pardo, Capitol Site.

## 8. Competitive landscape

| Competitor or category | Strength | AYO opportunity | Price cited |
|---|---|---|---|
| SeriousMD / NowServing | Practice management, records, scheduling, SOAP, billing, patient discovery | Deeper PT/OT workflows and referral coordination | Pro ₱1,950/month |
| CareClinic | Clinic management, records, billing, operations | Therapy-specific patient journeys and home-care workflows | ₱995 and ₱1,995/month |
| Independent PT/OT clinics | Relationships and reputation | Network discovery, referrals, cross-provider coordination | n/a |
| Hospital rehab departments | Clinical infrastructure | Referral routing and continuity outside hospitals | n/a |
| Home-care providers | Home service and convenience | Verified multi-provider network and structured clinical tracking | n/a |

- Generic records, calendars, messaging and dashboards are table stakes; AYO cannot win on them.
- AYO's positioning: physician referral and verification, PT/OT discovery and matching, home-care coordination, rehab-specific documentation, outcome tracking, practice management, referral network analytics.
- The research did **not** prove there is no other specialised PT/OT platform. A field-level competitor audit is required before claiming "first" or "only".

## 9. SWOT

| Strengths | Weaknesses |
|---|---|
| Defined PT/OT market | Small professional market vs general health |
| Connected multi-sided platform | Cold-start marketplace |
| Clinical workflow differentiation | OT supply especially constrained |
| Serves independents and organisations | Providers reluctant to pay without proven referrals |
| Recurring subscription potential | Clinical records need substantial development |
| Longitudinal outcome data | Home visits add operational complexity |

| Opportunities | Threats |
|---|---|
| Large population with functional limitations | Established clinic and telehealth platforms |
| Growing senior population | Privacy and cybersecurity incidents |
| PhilHealth rehab benefits | Professional regulatory restrictions |
| Underserved regional rehab networks | Therapist shortages in some regions |
| Hospitals and clinics needing referral coordination | Low patient affordability |
| OFW families arranging care for relatives | Provider disintermediation after introduction |
| Multidisciplinary and long-term care | Hospitals building their own referral systems |
| | PhilHealth policy changes |

Interpretation: biggest strength is specialised network design; biggest weakness is supply; biggest opportunity is unmet need for coordinated rehab; biggest threat is growing faster than workforce and operations can support.

## 10. Major hurdles (from transcript section 5.10)

| # | Hurdle | Severity | Response |
|---|---|---|---|
| 1 | Marketplace cold start | Critical | Curated provider network concentrated by area and specialty; measure availability, acceptance and completed treatments, not sign-ups. Prioritise ortho/post-op PT, neuro rehab, geriatric/mobility, pediatric OT, ADL rehab. |
| 2 | OT availability | Critical | OT recruitment programme: universities, associations, free profiles, practice tools, CPD partnerships. |
| 3 | Regulation and ethics | Critical | No physician referral payments (PMA Code). RA 5680 and RA 11241 on PT/OT practice and referral. RA 10173 Data Privacy Act: consent, role-based access, encryption, audit, retention, breach response. |
| 4 | PhilHealth accreditation | High | Partner with contracted facilities first. |
| 5 | Patient affordability | High | Partnerships with PhilHealth facilities, HMOs, hospitals, employers, LGUs, charities; show costs before booking; packages. |
| 6 | Home-visit operations | Medium | Service areas, availability, cancellation policy, buffers, provider safety, trip status. |
| 7 | Existing software | Medium | Prove tangible value: less admin, better reports, referrals, continuity, scheduling and collection. "A beautiful interface alone will not create retention." |

## 11. Validation research plan (before heavy investment)

1. Map 100 potential PT/OT providers in Cebu: PRC status, location, specialty, capacity, home-visit availability.
2. Interview 30 PTs and 15 OTs: acquisition, referral sources, admin load, willingness to pay, retention.
3. Interview 20 physicians and physiatrists: referral methods, documentation, feedback gaps.
4. Interview 10 clinics or hospitals: volume, staffing, software, leakage, purchasing authority.
5. Interview 30 patients and caregivers: barriers, prices, home-care preferences, payment behaviour.
6. Test three prices (₱499, ₱999, ₱1,499) with real paid pilots, not survey intent.
7. Secure three paid organisational pilots.

Final assessment in the transcript: market need strong; professional market moderate; competition moderate to high; regulatory complexity high; marketplace difficulty high; recurring revenue promising; scalability depends on network liquidity.

## 12. Source register to build

| Figure | Value used | Primary source to check | Status |
|---|---|---|---|
| PT registered / valid ID | 38,848 / 16,956 | PRC official registration statistics (Dec 31, 2024) | Unverified |
| OT registered / valid ID | 5,770 / 3,164 | PRC official registration statistics | Unverified |
| PT and OT exam passers 2021 to 2025 | 8,060 / 2,014 | PRC, as cited by EDCOM 2 report | Unverified |
| DOH OT vacancies | 262 of 395 (Sept 2026) | EDCOM 2 report | Unverified |
| Current health expenditure | ₱1.73 trillion | PSA Philippine National Health Accounts 2025 | Unverified |
| Rehabilitative care share | 1.7% | PSA PNHA 2025 | Unverified |
| Out-of-pocket share | 41.2% | PSA PNHA 2025 | Unverified |
| Seniors 60+ | 11.42 million (2024) | PSA population projections or census | Unverified |
| Functional difficulty | 8.47M, 1.90M walking, 644,872 self-care (2020) | PSA 2020 Census of Population and Housing | Unverified |
| PhilHealth PT/OT/SLP package rates | ₱16,800 / ₱27,600 / ₱30,000 per 12 sessions | PhilHealth Circular 2025-0003 | Unverified |
| Initial assessment fees | ₱1,300 PT, ₱2,350 OT | PhilHealth Circular 2025-0003 | Unverified |
| Contracted facilities | 46 PT, 27 OT (June 30, 2026) | PhilHealth accreditation listing | Unverified |
| Regions with OT/SLP facilities | 4 of 18 (Sept 30, 2026) | EDCOM 2 | Unverified |
| Cebu City, Lapu-Lapu, Mandaue, Talisay populations | see section 7 | PSA 2024 census | Unverified |
| Central Visayas population | 6.64 million | PSA | Unverified |
| SeriousMD Pro price | ₱1,950/month | SeriousMD website | Unverified, may change |
| CareClinic prices | ₱995 and ₱1,995/month | CareClinic website | Unverified, may change |
| NP Collaborator prices | from $424/month; examples $449 to $650 | npcollaborator.com | Unverified, may change |
| PMA referral commission ban | Code of Ethics | Philippine Medical Association Code of Ethics | Verify wording with counsel |
| RA 5680 Section 12, RA 11241 | PT/OT practice and referral | Official Gazette, PRC Board of PT/OT | Verify with counsel |
| RA 10173 | Health data is sensitive personal information | National Privacy Commission | Verify with counsel |

Owner action: assign someone to fill a "verified value", "date checked" and "link" column for each row.

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 03_business_model.md
- 04_marketing_and_gtm.md
- 11_compliance_safety_ethics.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 17_glossary.md
