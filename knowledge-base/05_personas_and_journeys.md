# 05. Personas and journeys

Purpose: the people AYO serves (using the demo characters in the prototype) and the end-to-end journeys the product must support.

> The personas below are built on the synthetic demo characters in `src/03_data.js`. Their details are illustrative, not research findings. Replace or enrich them with real interview data from the validation plan (02_market_research.md, section 11).

---

## 1. Persona summary

| Persona | Role in app | Demo login | Device |
|---|---|---|---|
| Ramon Cabahug | Patient, post left knee replacement, Talamban | ramon@demo.ayo | Phone |
| Lourdes Abellana | Patient, post-stroke with BP precaution, Mabolo | lourdes@demo.ayo | Phone |
| Joy Cabahug | Family member (OFW daughter in Dubai) | joy@demo.ayo | Phone |
| Dr. Paolo Ybañez | Referring physician, orthopedic surgeon | pybanez@demo.ayo | Desktop, tablet |
| Dr. Celine Go | Referring physician, neurologist | cgo@demo.ayo | Desktop |
| Kyla Rosales, PTRP | Physical therapist, home visits, Talamban Rehab Center | krosales@demo.ayo | Tablet, phone, desktop |
| Jun Alcoseba, PTRP | Physical therapist, sports and ortho, Guadalupe/Banilad | jalcoseba@demo.ayo | Phone, desktop |
| Mika Sanchez | AYO network coordinator | admin@demo.ayo | Desktop |
| Grace Yap | Clinic front desk, Talamban Rehab Center | frontdesk@demo.ayo | Desktop |

Any password of 6+ characters works in the prototype (prefilled `demo1234`). These are demo addresses only.

---

## 2. Personas

### Ramon Cabahug, 59, patient (knee replacement)
- **Context:** left total knee arthroplasty, hypertension (controlled, on amlodipine), uses a cane outdoors, lives in Talamban with his wife Elena; daughter Joy works in Dubai.
- **Goals:** walk to church and the market without a cane; climb the stairs at home safely.
- **Pain points:** cannot drive to a clinic; forgets exercises; does not understand "flexion"; worried about cost.
- **Jobs to be done:** know when the therapist comes; do exercises right; see that he is improving; pay easily.
- **Uses in AYO:** Home care-status journey, next action, confirm visit, live trip card, daily check-in, vitals card, exercises with animated demos, My Care progress in plain words, My Records, payments (GCash), family access settings, language (Bisaya), large text.
- **Success moments:** "How far your knee bends: +29° since start"; exercise week all green; "Kyla is on her way, about 12 minutes".

### Lourdes Abellana, 71, patient (stroke)
- **Context:** ischemic stroke 8 weeks ago, right-sided weakness, type 2 diabetes, hypertension (losartan), fall risk, walks with a quad cane. Son Mark is her emergency contact. Precaution: "Monitor blood pressure before exercise; hold if above 180/100."
- **Goals:** walk inside the house without help; cook simple meals again.
- **Pain points:** fear of another stroke; BP spikes; mobility; complex medicines.
- **Jobs to be done:** check BP before exercising; know when to rest; get help quickly if something is wrong.
- **Uses in AYO:** vitals card with large inputs, BP measuring tip, medicine question, symptom checklist, re-check after 5 minutes, exercise lock on high readings, SOS card, Bluetooth BP monitor, Tagalog or Bisaya.
- **Success moments:** "Your readings look normal." Exercises unlock. Therapist reviewed her high reading within minutes.

### Joy Cabahug, 30s, family caregiver abroad (Dubai)
- **Context:** daughter of Ramon, works in the UAE, pays for his care, video-calls weekly.
- **Goals:** know her father is safe and improving; manage visits and payments remotely.
- **Pain points:** time zone; relying on relatives for updates; trust in strangers visiting the house.
- **Jobs to be done:** confirm or move visits, pay, follow progress, receive alerts.
- **Uses in AYO:** family account with permissions Ramon granted (progress, vitals, visits, exercises and check-ins, message, pay), notifications, live trip card, payments with receipts, vitals entry for her father.
- **Success moments:** sees "Ramon did 6 of 7 days" and receipts from abroad; gets told when a reading was reviewed.
- **Limit:** sees only what Ramon allows; is not asked to rate visits.

### Dr. Paolo Ybañez, orthopedic surgeon
- **Goals:** patients complete post-op rehab; minimal admin.
- **Pain points:** loses track after discharge; incomplete therapy feedback; no time.
- **Jobs to be done:** create referrals fast, verify intake requests, follow progress, message the therapist.
- **Uses in AYO:** overview and weekly digest, referral inbox, referral templates (knee, hip, stroke, back, shoulder, falls), verify / request info / decline, patient clinical profile with charts, clinical message channel, vitals alerts card for his patients.
- **Success moment:** verifies a routine referral in under a minute; digest shows his patient's knee flexion improving.
- **Ethics:** never paid per referral.

### Dr. Celine Go, neurologist
- **Context:** referred Lourdes after stroke.
- **Jobs to be done:** be told when BP crosses the hold limit, see trends, adjust medicines, edit alert limits.
- **Uses in AYO:** vitals alerts card, patient record with Overview and Vitals tabs, limits editor, AI summary (demo), clinical messaging.

### Kyla Rosales, PTRP, physical therapist
- **Context:** PRC-verified PT, member of Talamban Rehab Center, serves Talamban, Banilad, Mabolo, Lahug; does home visits.
- **Goals:** steady caseload nearby, fast documentation, paid on time.
- **Pain points:** paper notes, travel, late cancellations, chasing payments, missing context about patient safety.
- **Jobs to be done:** accept referrals, plan the day's route, start trip, check in, document SOAP, assign exercises, track outcomes, respond to vitals alerts.
- **Uses in AYO:** overview with today's visits and tasks, vitals alerts card, route map, trip status, patient workspace (overview, vitals, history, assessment, records, plan, sessions, progress, attachments, care team), note templates, dictation, pre-session vitals prefilled from home reading, offline autosave and outbox, earnings, fees and packages.
- **Success moments:** signs a session note in under 3 minutes; acknowledges an alert and clears exercises; sees her month's earnings.

### Jun Alcoseba, PTRP
- **Context:** second therapist (sports, ortho) in Guadalupe and Banilad; had a low-rated late arrival that the network team followed up.
- **Uses in AYO:** same as Kyla; demonstrates ratings visible only to AYO and quality follow-up.

### Mika Sanchez, AYO network coordinator
- **Goals:** healthy network: verified therapists, fast matching, quality, safety escalations handled.
- **Pain points (without AYO):** spreadsheets and chats; no visibility of bottlenecks.
- **Jobs to be done:** review therapist applications (PRC checklist), route intake referrals to a verifying physician, offer referrals to suggested therapists, follow up low ratings, watch growth by source, chase unanswered vitals alerts.
- **Uses in AYO:** Overview, Alerts queue (name, level, wait time, care team, log a call; no readings), Therapists, Referrals, Quality (ratings, alert response time), Growth, Plans (pilot, no prices), Activity log.
- **Limit:** operational access only; no diagnosis, notes, measurements, documents, messages or vitals values.

### Grace Yap, clinic front desk
- **Goals:** smooth day for the clinic's therapists; record payments.
- **Jobs to be done:** see today, schedule by therapist, confirm and add appointments, record cash, manage team invites.
- **Uses in AYO:** Today, Schedule, Payments, Team.
- **Limit:** no clinical access at all, including vitals.

---

## 3. End-to-end journeys

### Journey A: physician referral to discharge
1. Dr. Ybañez creates a referral (template "Post knee replacement"); physician-created referrals are verified on submission.
2. Referral is offered to therapists; the network team may suggest matches by area, PT/OT, specialty, caseload.
3. Kyla sees a de-identified preview, accepts, schedules the initial assessment.
4. Ramon (and Joy) see "Therapist assigned", confirm the visit.
5. Visit day: Kyla starts the trip; Ramon sees the live card; she checks in.
6. Kyla signs the initial assessment (baselines, measures, targets, goals, visit plan); referral moves to In Progress; plan of care appears for Ramon in plain words.
7. Sessions: SOAP notes, pre-session vitals, home exercises assigned; Ramon checks in daily and does exercises.
8. Progress reports shared to Ramon; Dr. Ybañez sees progress and the weekly digest.
9. Payments per visit or package; receipts.
10. Discharge summary signed; referral Completed; Ramon keeps maintenance exercises.
- Lifecycle: New, Under Review, Awaiting Information, Verified, Assigned, In Progress, Completed (or Declined).

### Journey B: patient self-referral without a network doctor
1. A patient registers (6-step onboarding: account, SMS code, about you, emergency contact, health and goals, consent; "How did you hear about AYO?").
2. Home shows "Add your referral": the patient uploads the referral letter.
3. If the doctor is on AYO, it becomes a New referral for that physician; if not, it goes to the network team.
4. Mika routes it to a verifying physician; the physician reviews, requests info or verifies.
5. Continues as Journey A from matching.

### Journey C: family caregiver from abroad
1. Ramon invites Joy from Profile, Family access, choosing permissions; Joy gets an invite code.
2. Joy signs in; banner "You're helping with Ramon's care".
3. Joy confirms visits, sees the live trip card, marks exercises and check-ins for Ramon, pays by card or e-wallet, messages the care team.
4. Joy receives notifications (visits, reviewed readings). She sees only what Ramon allows and can lose access instantly if he removes it.

### Journey D: vitals alert escalation (Lourdes)
1. Before exercise, Lourdes enters BP 186/104, no symptoms, did not take losartan.
2. High without red-flag symptoms: re-check asked in 5 minutes; exercises wait; nobody alerted yet.
3. Re-check 184/101: hold. Therapist and doctor notified; Lourdes told to rest and skip exercises; exercises locked today.
4. If no acknowledgement in 30 minutes: AYO team alerted (name and wait time only); Mika logs a call to Kyla.
5. Kyla opens the Vitals tab, reads the AI summary (demo), calls Lourdes, acknowledges with an outcome note, optionally ticks "may exercise today".
6. Lourdes is told "Kyla reviewed your reading."
- Urgent variant: a red-flag symptom (chest pain, trouble breathing, new weakness) or confirmed urgent numbers: SOS card with 911, AYO team alerted at once, emergency contact texted if consented (demo SMS).
- Offline variant: SOS guidance still shows; the alert waits in the outbox and sends on reconnect.
- Details: 07_vitals_and_escalation.md.

### Journey E: therapist daily visit with trip status and offline sync
1. Morning: Kyla's Overview shows today's visits, vitals alerts, tasks; route card orders visits by barangay with travel estimates.
2. She taps Start trip (arrival estimate), optionally Running late; patient sees the live card.
3. Arrives, checks in; opens the visit note: pre-session vitals prefilled from today's home reading, template for the condition, dictation if supported.
4. No signal in the house: the note autosaves on the device; she signs; the note goes to the outbox ("Signed on this device. It will send when you reconnect.").
5. Back online: outbox sends, banner confirms; vitals measured at the visit are added to the record.
6. Check out; the next visit's patient sees "on the way".

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 04_marketing_and_gtm.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 10_data_model.md
- 11_compliance_safety_ethics.md
- 14_status_gaps_roadmap.md
- 17_glossary.md
