# AYO feature spec: release 2

**Status:** approved for build in the prototype. Production notes mark what a real backend must add.
**Scope:** 22 features across patients, families, therapists, physicians, clinics and the AYO network team.
**Owner:** AYO product. **Market:** Metro Cebu pilot.

Every feature below follows the standing rules in `BUILD_PROMPT.md` section 2. In particular: no invented clinical measurements, AI never decides, physicians are never paid per referral, and the network team never sees clinical content.

---

## How to read this spec

Each feature has:

- **Problem**: why it exists.
- **Users**: who uses it.
- **Behaviour**: what happens, step by step.
- **Rules**: limits, permissions and edge cases.
- **Data**: what is stored.
- **Acceptance criteria**: what must be true before it ships. Each one is testable.
- **Production notes**: what the prototype simulates that a real build must do properly.

Priority: **P0** build first, **P1** next, **P2** after the pilot shows demand.

---

# Part A. Build next (P0)

## A1. Language switch: English, Bisaya (Cebuano), Tagalog

**Problem.** Many older patients and caregivers in Cebu read Bisaya more comfortably than English. An English-only app excludes the people who most need home rehab.

**Users.** Patients, family members, anyone on the sign-in and sign-up screens.

**Behaviour.**
1. A language control sits on the sign-in card (English, Bisaya, Tagalog). The first time, it defaults to the device language if it is Cebuano or Filipino, otherwise English.
2. After sign-in, patients and family change it in Profile, under Language. The change applies at once, with no reload.
3. Translated: navigation, buttons, headings, help text, statuses, dates and times, empty states, error messages, the emergency sheet, payments, check-ins and onboarding.
4. Not translated: clinical notes, the therapist's free text, uploaded documents, physician and therapist workspaces (clinical English, as in PRC documentation), and names of exercises in the clinical library. Patient-facing exercise steps are translated where a reviewed translation exists, otherwise shown in English with a "Not yet translated" label.

**Rules.**
- Language is stored on the user and in the device so the sign-in screen remembers it.
- Dates use the matching locale (Filipino for Tagalog; Cebuano where the device supports it, otherwise Filipino month names, which Cebuano speakers use).
- Medical words follow a glossary reviewed by a Cebuano-speaking physical therapist. Plain words beat literal ones ("sakit" for pain, not a clinical term).
- Missing strings fall back to English, never to a blank.

**Data.** `user.lang` = `en` | `ceb` | `fil`.

**Acceptance criteria.**
- Switching language on the sign-in card changes every visible string on that card.
- After sign-in as a patient, Home, Appointments, My Care, My Records and Profile show no untranslated interface strings, apart from the exclusions listed above.
- Switching back to English restores every string.
- No layout breaks at 390 px in any language (Tagalog strings run about 20% longer).

**Production notes.** Translations in the prototype are drafts. A native-speaker review (Cebuano and Tagalog) and a review by a Cebuano-speaking therapist are required before launch. Store strings in a translation file per language, not in code.

---

## A2. Family and caregiver accounts

**Problem.** Families arrange and pay for care, often from abroad. Today only the patient can see visits and progress.

**Users.** Patients (invite and control), family members (follow and help).

**Behaviour.**
1. In Profile, under Family access, the patient taps "Invite a family member", enters name, relationship and mobile number or email, and chooses what they may do.
2. The family member receives a code by text or email and signs in or registers with it.
3. Permissions, each a separate switch:
   - See progress and reports
   - Confirm and reschedule visits
   - Mark exercises and daily check-ins
   - Message the care team
   - Pay for sessions
4. The family member sees the patient's app with a banner "You're helping with Ramon's care", and only what they are allowed to do.
5. The patient can change permissions or remove a family member at any time. Removal takes effect immediately.
6. Every action a family member takes is recorded under their own name ("Joy Cabahug, daughter, confirmed Tuesday's visit") and appears in "Who viewed my record".

**Rules.**
- Up to 4 family members per patient.
- Only the patient can invite, change permissions, remove, change consent, request data or close the account. Family members cannot.
- Family members never see the clinical channel between physician and therapist, or internal clinician notes.
- If a patient cannot consent (for example after a stroke affecting understanding), a legally authorised representative may be set up by AYO with supporting documents. That path is handled by AYO support, not self-service.
- Times are shown in Philippine time, labelled "PH time", for relatives abroad.
- Notifications go to the patient and to every active family member with the matching permission.

**Data.** `patient.careCircle[]`: `{ userId, name, relation, contact, perms: { progress, visits, exercises, message, pay }, status: invited | active | removed, invitedAt, acceptedAt, code }`. Family user: `{ role: patient, caregiver: true, patientId }`.

**Acceptance criteria.**
- A family member with only "See progress" cannot confirm a visit, pay or message, and the controls are hidden or shown as locked with a reason.
- Removing a family member signs them out of the patient's record on their next action.
- The access history lists family member views by name.
- A family member cannot open the Family access or Privacy settings.

**Production notes.** Codes expire after 7 days and can be used once. Verify the family member's mobile number by SMS. Consider a lighter "view-only link" later; not in this release.

---

## A3. Online payment and receipts (GCash, Maya, card)

**Problem.** Patients pay therapists in cash, with no record. AYO has no payment trail for its business model, and therapists chase payments.

**Users.** Patients and family members with "Pay" permission (payers), therapists and clinics (payees), AYO (reconciliation).

**Behaviour.**
1. Each therapist (or clinic) sets a fee per home visit and, optionally, packages (for example 6 visits for a set price). Patients see the fee before their first visit is confirmed.
2. After a visit is completed, it becomes payable. Home shows a "Balance due" card with the amount and a Pay button.
3. Pay sheet:
   - Choose what to pay: the balance, or a package (covers the next visits).
   - Choose a method: GCash, Maya or card.
   - Tap Pay. The payment provider's secure page or app opens to approve. AYO never sees card numbers or wallet PINs.
4. On success, a receipt opens: receipt number, date, payer, patient, therapist, items, method, amount. It is kept in My Records, under Payments.
5. Completed visits covered by a package show "Covered by package" and need no payment.

**Rules.**
- Prices are set by the therapist or clinic. AYO's own fee is not shown during the pilot.
- Cancellations more than 24 hours ahead cost nothing. Therapists may set a late-cancellation or no-show fee, shown to the patient before booking (P1).
- Refunds go back to the original method, handled by AYO support in this release.
- A failed or cancelled payment leaves the balance unchanged and says why, in plain words.
- The receipt states who issued it. The legal invoice is issued by the therapist or clinic as the service provider. AYO issues its own invoice only for its own fee.

**Data.** `provider.fee`, `provider.packages[]: { visits, price }`, `packages[]: { id, patientId, providerId, visits, used, price, paymentId }`, `payments[]: { id, patientId, payerId, providerId, items[{ apptId | packageId, label, amount }], method, status, receiptNo, at }`, `appointment.packageId`.

**Acceptance criteria.**
- Balance equals the fees of completed, unpaid visits not covered by a package.
- Paying clears exactly those items, creates one receipt, and notifies the therapist.
- A package payment covers the next N completed visits and shows how many remain.
- A family member without "Pay" permission sees the balance only if they have "See progress", and never sees the Pay button.

**Production notes.** Use a licensed Philippine payment gateway (for example PayMongo, Xendit or Maya Business) with GCash, Maya and card. Settlement to therapists through the gateway's split or payout feature. Confirm invoicing duties with an accountant under the Ease of Paying Taxes Act (RA 11976), which made the invoice the primary document. Never store card data. The prototype simulates the gateway and labels receipts "Demo receipt. Not a tax invoice."

---

## A4. Therapist "on the way" status and visit check-in

**Problem.** Families wait at home without knowing when the therapist will arrive, and AYO has no proof a visit happened.

**Users.** Therapists (send status), patients and family (see it), clinics and AYO (proof of visit).

**Behaviour.**
1. On the day, the therapist opens the visit and taps "Start trip", choosing an estimated arrival (10, 20, 30 or 45 minutes).
2. The patient sees a live card on Home: "Kyla is on her way. About 20 minutes." with the therapist's name, PRC verified badge and a countdown. A notification is sent.
3. If delayed, the therapist taps "Running late" and picks a new estimate. The patient is told.
4. On arrival the therapist taps "I've arrived". The visit records the check-in time. The patient card changes to "Kyla has arrived".
5. After the session the therapist taps "Check out and document". The check-out time is recorded and the session note opens with the visit linked.
6. Check-in and check-out times appear on the visit, the receipt and the session note.

**Rules.**
- Only the assigned therapist can start a trip, and only for a visit that day.
- Location is shared only between "Start trip" and "I've arrived", and only as an estimate, never a live map, in this release.
- A visit with check-in and check-out but no signed note within 24 hours appears in the therapist's tasks.

**Data.** `appointment.trip: { state: en-route | arrived | done, startedAt, eta, etaAt, arrivedAt, checkOutAt, lateCount }`.

**Acceptance criteria.**
- Starting a trip shows the live card on the patient's Home and on any active family member's Home.
- The countdown never shows a negative number; after the estimate passes it reads "Arriving soon".
- Checking out opens the session note linked to that visit.

**Production notes.** Use device location with permission to estimate arrival and to confirm arrival within about 300 m of the address, with a manual fallback and reason when GPS fails. Stop location sharing at arrival. Add a safety feature for therapists (share trip with AYO, panic contact) in P1.

---

## A5. Low-data and offline mode

**Problem.** Therapists document in homes with weak signal. Losing a half-written note costs time and accuracy.

**Users.** Mainly therapists; patients benefit from data saving.

**Behaviour.**
1. The app detects when the connection drops and shows a slim banner: "You're offline. Your work is saved on this device and will send when you reconnect."
2. Session notes autosave on the device every few seconds while typing, with "Saved on this device, 3:02 PM".
3. Signing a note while offline puts it in an outbox, shown as "Waiting to send" in Clinical Records.
4. When the connection returns, the outbox sends in order, and the banner says "Back online. 1 note sent."
5. A "Save mobile data" switch turns off animations, stops exercise demos from playing on their own, and loads fewer images.

**Rules.**
- Signed notes in the outbox are locked like any signed note; they cannot be edited, only amended after sending.
- On sign-out, unsent items block sign-out with a warning, so nothing is lost.
- Offline data on the device is limited to today's visits and the therapist's own drafts.

**Data.** `outbox[]: { id, kind, payload, at }`, autosaved drafts, `user.dataSaver`.

**Acceptance criteria.**
- Going offline, signing a note, and coming back online results in exactly one signed note with the original sign time.
- Closing the tab mid-note and reopening the note restores the text.
- With "Save mobile data" on, no element animates and exercise demos wait for a tap.

**Production notes.** Use a service worker for the app shell, IndexedDB for drafts and outbox, encrypted at rest with a key cleared on sign-out. Local data expires after 72 hours. Resolve conflicts by keeping both versions of a draft and asking the therapist.

---

# Part B. For patients (P0 and P1)

## B1. Daily pain and mood check-in (P0)

**Problem.** Therapists see patients twice a week. A patient who is getting worse between visits goes unnoticed.

**Behaviour.**
1. Home shows a check-in card once a day, while a treatment plan is active: "How are you feeling today?"
2. A pain slider from 0 (no pain) to 10 (worst pain) and "Compared to yesterday: Better, Same, Worse". Optional short note.
3. Saving takes under 10 seconds. The card collapses to "Checked in today. Pain 3 of 10."
4. Pain of 8 or more shows: "We've told your therapist. If the pain is sudden or severe, or you have chest pain, trouble breathing or new weakness, call 911."
5. The therapist sees a 14-day chart in the patient workspace.

**Flag rules** (a task for the therapist, never an emergency alert):
- Pain 8 or more today.
- Pain up by 2 or more across the last 3 check-ins.
- "Worse" three check-ins in a row.

**Rules.** One check-in per day; later the same day it updates. Family with "exercises" permission may check in for the patient, recorded under their name. Check-ins are patient-reported and labelled that way; they never appear as clinical measurements in charts or reports.

**Acceptance criteria.** A check-in matching any flag rule creates one task and one notification for the treating therapist. The therapist chart shows patient-reported values with that label.

## B2. Exercise streaks and gentle encouragement (P1)

**Behaviour.** My Care shows "You did 5 of 7 days this week" with seven day dots (full, partly done, missed) and one encouraging line. A day counts when every assigned exercise is marked done.

**Copy rules.** No points, badges, leaderboards or streak-loss warnings. Never shame. Examples: 6 to 7 days "Great consistency. Keep it up."; 3 to 5 "Good effort. Try to fit in one more day."; 1 to 2 "Every session helps. Try a short set today."; 0 "Let's start again today. Even one exercise counts."

**Acceptance criteria.** The count matches the exercise log for the last 7 days.

## B3. Large text and high contrast (P0)

**Behaviour.** Profile, under Display: text size (Standard, Large, Extra large) and a High contrast switch. Both apply instantly and persist on the device and the account. High contrast also turns on automatically if the device asks for more contrast.

**Rules.** Large sizes reflow; nothing is cut off or scrolls sideways. High contrast removes glass effects and raises all text and borders to at least 7:1 contrast for text.

**Acceptance criteria.** At Extra large on a 390 px phone, every patient screen has no sideways scroll and no clipped button text.

## B4. Emergency button (P0)

**Behaviour.** A red "Emergency" button sits in the patient and family header on every screen. It opens a sheet with:
- **911**, the Philippine national emergency hotline, shown large, with Call and Copy.
- The patient's emergency contact with Call and Copy.
- The home address, ready to read out.
- AYO's line, clearly marked for non-urgent questions.
- "AYO is not an emergency service."

**Rules.** No triage, symptom questions or medical advice. Works offline from cached data. Call links are a convenience; numbers are always shown as text.

**Acceptance criteria.** The sheet opens in one tap from every patient screen, including offline.

---

# Part C. For therapists

## C1. Visit route for the day (P1)

**Behaviour.** Schedule shows "Today's route": a map with numbered stops in visit order from the therapist's home base, travel time between stops, total travel time, and a warning when travel time is longer than the gap between visits. "Open in Google Maps" opens the full multi-stop route.

**Rules.** Order follows the scheduled times; suggested reordering is P2.

**Acceptance criteria.** A gap shorter than the travel estimate is flagged on that leg.

**Production notes.** Use a routing API with traffic for travel times. The prototype estimates from approximate barangay centres and draws a simplified map.

## C2. Note templates per condition (P0)

**Behaviour.** In a session or assessment note, "Start from a template": Knee replacement, Hip replacement, Stroke, Low back pain, Frozen shoulder, Falls and deconditioning, Ankle fracture. A template fills empty fields with prompts in brackets (for example "[Pain behaviour over the last 48 hours]"), suggests outcome measures and home exercises, and never overwrites text already typed.

**Rules.** Templates contain prompts, never findings or numbers. A note cannot be signed while any "[...]" prompt remains; the therapist must replace or delete it. Therapists may save their own templates (P1).

**Acceptance criteria.** Signing with a bracketed prompt left in any field is blocked with a message naming the field.

## C3. Earnings and session summary (P1)

**Behaviour.** A therapist page shows this month: completed visits, amount received, amount waiting for payment, packages sold, missed visits, and visits per week for the last 8 weeks. A list of recent payments links to receipts.

**Rules.** Visible only to the therapist and, for clinic therapists, the clinic owner. Amounts come from recorded payments only.

**Acceptance criteria.** Totals equal the sum of the listed payments.

## C4. Voice-to-text for notes (P1)

**Behaviour.** A microphone button on each note field. Speaking inserts text at the cursor in English or Filipino. Nothing is sent or saved until the therapist saves or signs.

**Rules.** Dictation records only the therapist's voice. No patient conversation is recorded. If AI drafting is added later, its text must be marked "AI draft, review required", cannot be signed until the therapist edits or confirms each section, and the audit log records that AI was used.

**Acceptance criteria.** Where the browser has no speech recognition or the microphone is blocked, the button explains why and nothing breaks.

**Production notes.** Use the device's on-board speech recognition where available; a cloud service requires a data processing agreement and patient-data review.

---

# Part D. For physicians

## D1. Weekly digest (P1)

**Behaviour.** Every Monday, and on the physician overview at any time, a digest of their referred patients:
- Progressing (latest signed measures moving toward target)
- Not improving (no improvement over the last two signed notes)
- Missed two or more visits in 14 days
- Flagged by patient check-ins
- Discharged this week
- Waiting for your review

Each line names the patients and opens them in one tap. An "Email me every Monday" switch sends the same content by email.

**Rules.** Patients who turned off progress sharing appear only as a count, "progress hidden at patient's request". The email contains first names and initials only, with a link to sign in.

**Acceptance criteria.** Counts match the underlying records; tapping a name opens that patient.

## D2. Referral templates (P1)

**Behaviour.** On New referral, "Start from a template": Post knee replacement, Post hip replacement, Stroke rehabilitation, Low back pain, Frozen shoulder, Falls prevention. It fills the clinical fields (reason, diagnosis prompt, precautions, limitations, objectives, services, arrangement) and never the patient's identity. "Save as my template" stores the current clinical fields under a name.

**Acceptance criteria.** Applying a template does not change patient name, birth date, contact or address fields.

---

# Part E. For the AYO business

## E1. Patient satisfaction after each visit (P0)

**Behaviour.** Within 7 days after a completed visit (patients are seen about twice a week, so this always covers the latest visit), Home asks "How was your visit with Kyla on Tuesday?" with 1 to 5 and an optional comment. "Not now" hides it for that visit.

**Rules.** One rating per visit, editable for 24 hours. Ratings of 1 or 2 go to the AYO quality queue.

**Acceptance criteria.** A rating of 2 creates one follow-up item for the network team.

## E2. Therapist ratings visible only to AYO (P0)

**Behaviour.** The network team's Quality page shows per therapist: average over 90 days, number of ratings, distribution, recent comments, and a follow-up queue for low ratings with "Mark followed up" and a note.

**Rules.** Therapists and patients do not see ratings in this release. A public rating, if ever added, needs at least 20 ratings and a dispute process.

## E3. Clinic accounts (P1)

**Behaviour.** A clinic has members with roles: Owner, Therapist, Front desk.
- **Front desk** sees the clinic's schedule across therapists, confirms visits by phone, reschedules, sees unpaid balances, records cash payments, and sees patient names, addresses and phone numbers.
- **Owner** also manages members and sees clinic earnings.
- **Therapists** work as individual therapists do.

**Rules.** Front desk and Owner never see clinical notes, measurements, documents or the clinical message channel. Every action is logged.

**Acceptance criteria.** A front-desk user opening a clinical page gets the "You don't have access" screen and the attempt is logged.

## E4. Referral source tracking (P1)

**Behaviour.** Sign-up asks "How did you hear about AYO?" (Doctor, Hospital or clinic, Facebook, Google, Family or friend, Other). Physician-created referrals record "Physician". Links shared in campaigns carry a source code. The network team's Growth page shows referrals by channel, conversion from request to verified to treatment started to completed, and top referring physicians and hospitals.

**Rules.** Aggregated counts only. No incentive, ranking or payment may be tied to an individual physician's referral count (PMA Code of Ethics).

**Acceptance criteria.** Channel counts equal the number of referrals with that channel.

---

# Part F. Interface and experience requirements for this release

- **Cards.** New card types: live status card on the brand gradient, check-in card with slider, balance card, receipt card, rating card, family member card, payment method cards, route map card, stat cards with a small trend line, digest card, quality cards. Glass stays limited to hero and overlay surfaces.
- **Toggles.** Settings use animated switches (knob slides, track fills). Agreement checkboxes stay checkboxes.
- **Sliding indicators.** Tabs, segmented controls, the sidebar and the bottom navigation move their active marker smoothly between items.
- **Feedback.** Press scale on buttons, a single pop when an exercise or check-in is done, no endless animation except an exercise demo the user opened.
- **Devices.** Every new screen is checked on phone, tablet and desktop, in light and dark, at Extra large text, with reduced motion.
- **Sign-in.** Users sign in with email and password; the app routes by account type. Demo accounts are one-tap shortcuts, not a required role choice.

---

# Part G. Release checklist

| # | Feature | Priority | Prototype | Needs before launch |
|---|---|---|---|---|
| A1 | Languages | P0 | Built, draft translations | Native and clinical review |
| A2 | Family accounts | P0 | Built | SMS-verified invites, representative process |
| A3 | Payments | P0 | Built, simulated gateway | Gateway contract, invoicing advice |
| A4 | On the way | P0 | Built, manual estimate | Location permission flow, therapist safety |
| A5 | Offline | P0 | Built, simulated outbox | Service worker, encrypted storage |
| B1 | Check-in | P0 | Built | Clinical review of flag thresholds |
| B2 | Streaks | P1 | Built | None |
| B3 | Text and contrast | P0 | Built | None |
| B4 | Emergency | P0 | Built | Legal review of wording |
| C1 | Route | P1 | Built, estimated | Routing API |
| C2 | Note templates | P0 | Built | Clinical review of template prompts |
| C3 | Earnings | P1 | Built | Payout integration |
| C4 | Voice-to-text | P1 | Built where the browser supports it | Data processing review for any cloud service |
| D1 | Weekly digest | P1 | Built, email simulated | Email service |
| D2 | Referral templates | P1 | Built | Clinical review |
| E1 | Visit rating | P0 | Built | None |
| E2 | Quality page | P0 | Built | Follow-up process owner |
| E3 | Clinic accounts | P1 | Built (front desk) | Owner role, clinic contracts |
| E4 | Referral sources | P1 | Built | Campaign link codes |

## Open questions for AYO

1. Who issues the legal invoice for a home visit: the therapist, the clinic, or AYO as agent?
2. What is the cancellation window and fee policy for the pilot?
3. Who in AYO owns the quality follow-up queue, and within what time?
4. Should family members be able to see clinical progress charts, or only plain-language summaries?
