# 01. Why AYO exists

Purpose: explain where AYO came from, the problem it solves, who feels the pain, and the principles every later decision must respect.

---

## 1. Origin story

| When | What happened | Source |
|---|---|---|
| Before this project | An earlier AYO app existed at `https://ayo-health.netlify.app/` (Netlify site `ayo-health`). It was a basic health app with an "EHR" label and a heart icon. | Strategy transcript, section 1 |
| Strategy phase (ChatGPT) | The owner asked for a full redesign brief: minimal, red and white, glassmorphic, with three role experiences (patient, referring doctor, PT/care provider) and an opening animation where the letters A-Y-O become a person doing physical therapy. Output: the "Fable 2 master prompt". | Strategy transcript, section 1 |
| Strategy phase | The owner asked to study NP Collaborator (a US marketplace that matches nurse practitioners with collaborating physicians) and adapt the model for PTs and OTs in the Philippines. | Strategy transcript, section 2 |
| Strategy phase | Clarified that physicians must never earn per referral (PMA Code of Ethics). The model monetises the network, not the act of referring. | Strategy transcript, section 3 |
| Strategy phase | Philippine market research: TAM/SAM/SOM, Cebu-first launch, SWOT, KPIs, hurdles. Verdict: "worth pursuing, with disciplined execution." | Strategy transcript, section 5 |
| Build phase (Claude) | A clickable single-file prototype was built on top of an earlier handoff, then extended through several releases: four role experiences, official logo and wheelchair sit-to-stand opening animation, device-adaptive layouts, 22 release-2 features, PWA install, Netlify deploys, a smartwatch CLI, and vitals with smart escalation. | This conversation, see 15_decision_log.md |

The name and tagline in use: **AYO**, "Move better. Live better."

## 2. The problem in one paragraph

Home rehabilitation in the Philippines runs on phone calls, paper referral slips, Facebook messages and personal networks. A doctor writes a referral and loses sight of the patient. A family hunts for a therapist who will visit the house. An independent therapist finds patients by word of mouth, documents on paper or in generic apps, and collects cash. Nobody shares one record, so progress is invisible to the doctor, family members abroad cannot follow care, and the patient often drops out before the course of treatment is finished.

## 3. Pain points by stakeholder

### Patients (often older adults, post-surgery, post-stroke, mobility limited)
- Do not know who to call for home therapy or whether a therapist is licensed.
- Leave the hospital with a referral slip and no next step.
- Travel to a clinic is hard: mobility, traffic, cost, a family member must take time off.
- Do not understand their own progress or what to do between visits.
- Forget home exercises; no reminders; no feedback.
- Cost surprises: many sessions, mostly out of pocket (transcript cites household out-of-pocket at 41.2% of current health expenditure, unverified).
- Language: clinical English is intimidating; many prefer Bisaya or Tagalog.

### Family caregivers, including OFW families abroad
- Arrange and pay for care from a distance (for example a daughter in Dubai caring for a father in Cebu).
- Cannot see whether visits happened, whether the parent is improving, or whether money was well spent.
- Coordinate through chat groups and phone calls across time zones.
- Worry about safety: falls, blood pressure spikes, who to call in an emergency.

### Referring physicians (orthopedic surgeons, neurologists, physiatrists, GPs)
- Refer and lose visibility; no structured feedback from the therapist.
- No easy way to verify that a therapist is licensed and suitable.
- Incomplete referral information comes back as phone calls.
- Must stay ethically clean: no commissions, no incentives to send patients to particular providers.
- Little time: they need a one-minute verification flow and a weekly digest, not another dashboard.

### PTs and OTs (independent and clinic-based)
- Patient acquisition depends on personal networks; income is irregular.
- Heavy admin: scheduling by text, paper SOAP notes, chasing payments.
- Home visits add travel time, late cancellations, safety concerns and unpaid trips.
- Generic clinic software is not built for rehab: no outcome measures, no home exercise programs, no route planning.
- OTs are scarce (the transcript cites 3,164 OTs with valid PRC IDs nationally, unverified), so they are overloaded.

### Clinics and hospitals
- Referral leakage: patients discharged and lost.
- Staffing gaps and uneven therapist capacity.
- Front desk juggles schedules and cash for several therapists.
- PhilHealth rehab package requires a contracted facility, assessment by a rehab medicine specialist and documentation (per transcript, unverified).

### AYO network team (internal operators)
- Must verify licenses, route referrals from patients whose doctor is not on AYO, match therapists, monitor quality and handle escalations.
- Must do this without seeing clinical data (privacy by design).

## 4. Why now

Assumptions from the strategy transcript (verify before using externally):
- Ageing population: 11.42 million Filipinos aged 60+ in 2024.
- 8.47 million people with at least one functional difficulty (2020 census); 1.90 million with difficulty walking or climbing steps.
- PhilHealth introduced a physical medicine and rehabilitation benefits package (Circular 2025-0003), which formalises rehab funding.
- Smartphone and e-wallet adoption (GCash, Maya) make digital booking and payment normal.
- Large OFW population funding care for relatives at home.
- Existing software (SeriousMD, CareClinic) covers generic clinic management, not connected rehab referral and home-care workflows.

## 5. Vision, mission, positioning

- **Vision:** every Filipino who needs rehabilitation gets a complete, coordinated course of care, at home when needed.
- **Mission:** connect patients, families, referring physicians and licensed PTs/OTs on one shared record so that referrals turn into completed, documented, measurable treatment.
- **Positioning:** the rehabilitation operating network for the Philippines, starting in Metro Cebu. Not just another app for finding therapists.
- **Architecture line:** One patient. One connected record. Several experiences (patient and family, referring physician, therapist, AYO network team, clinic front desk).
- **Differentiator:** the connected workflow (referral, verification, matching, home visit, documentation, outcomes, reporting), not any single feature.

## 6. North Star metric

**Completed, clinically documented rehabilitation sessions delivered through AYO**, tracked alongside patient outcomes. Downloads, sign-ups and bookings alone do not count as success.

## 7. What AYO is not

| AYO is not | Why |
|---|---|
| A generic telemedicine or doctor-consult app | Vertical focus on PT/OT rehab first; competing broadly makes a shallow marketplace. |
| A therapist directory | A directory has no retention; AYO keeps therapists through records, scheduling, payments and outcomes. |
| A referral-commission scheme | Physicians are never paid per referral (PMA Code of Ethics). No commission fields anywhere in the product or data. |
| An emergency service | Vitals alerts help the care team; the app always says "AYO is not an emergency service, call 911." |
| An AI that diagnoses | AI may summarise and draft; licensed clinicians decide and sign. AI never sets alert levels. |
| An EHR vendor (in wording) | The term "EHR" never appears in the interface. Patients see "My Records", clinicians see "Clinical Records". |
| A PhilHealth claims operator (initially) | Partner with contracted facilities instead of becoming one at launch. |

## 8. Product principles (apply to every feature)

1. **One record.** No duplicate patient profiles per role. Access comes from the care relationship.
2. **Least privilege.** Network team and clinic front desk see operational data only. Family see only what the patient grants.
3. **Never invent clinical data.** Charts use signed notes only. Targets only when a therapist set them. Patient-reported and watch data are labelled as such.
4. **Clinicians decide.** AI assists, is labelled, and is reviewed before entering the record.
5. **Signed is permanent.** Corrections are amendments with author, time and reason.
6. **Plain language for patients, clinical language for clinicians.**
7. **Mobile-first for patients, desktop and tablet for clinicians,** and the app adapts to the actual device.
8. **One clear next action per screen.**
9. **Works on bad signal.** Drafts and alerts survive offline.
10. **Demo data is labelled demo.** Never mix with real records.
11. **No prices for AYO subscriptions in the app** until paid pilots confirm them.
12. **Safety first:** emergency guidance always visible when a reading is urgent.

## Related files
- 00_START_HERE.md
- 02_market_research.md
- 03_business_model.md
- 04_marketing_and_gtm.md
- 05_personas_and_journeys.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 11_compliance_safety_ethics.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 16_working_with_the_owner.md
- 17_glossary.md
