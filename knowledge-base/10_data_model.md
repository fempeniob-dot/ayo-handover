# 10. Data model

Purpose: list every collection and field in the prototype's data store, the allowed values, how records relate, the helper functions that read them, and how they map to production database tables.

All values below were taken from a fresh seed (`resetDB()`, `DB_VERSION` 7) of the built app. Every record is **synthetic demo data**. Names, phone numbers (all `555` numbers) and addresses are invented.

---

## 1. Store basics

| Item | Value |
|---|---|
| Storage | Browser `localStorage`, key `ayo-demo-db`, one JSON object `DB` |
| Version | `DB.v` must equal `DB_VERSION` (7); otherwise, or if older than 3 days (`seededAt`), the app reseeds |
| Reset | Account menu "Reset demo data", or `resetDB()` in the console |
| IDs | Short strings. Seeded ids are readable (`p1`, `r1`, `u_pt1`); new ids come from `uid(prefix)` (prefix + random) |
| Dates | ISO 8601 strings in UTC (`2026-11-05T09:00:00.000Z`); day keys from `dayKey()` look like `2026-11-5` (not zero-padded). The watch import uses `YYYY-MM-DD` in its file format and is converted |
| Demo flag | Most seeded records carry `demo: true` |

Top-level keys: `v`, `seededAt`, `users`, `applications`, `patients`, `referrals`, `appointments`, `notes`, `plans` (map), `hep`, `hepLog`, `messages`, `comments`, `documents`, `reports`, `events`, `notifications`, `audit`, `reminded`, `payments`, `packages`, `checkins`, `ratings`, `clinics`, `refTemplates`, `outbox`, `watchDays`, `devices`, `vitals`, `alerts`, `sms`, `vitalLimits` (map).

Seed counts: users 9, applications 3, patients 8, referrals 8, appointments 18, notes 11, plans 3, hep 7, hepLog 29, messages 6, comments 4, documents 3, reports 2, events 26, notifications 11 (plus vitals seed notifications), audit 3, payments 5, packages 1, checkins 15, ratings 6, clinics 1, watchDays 13, devices 1, vitals 32, alerts 3, sms 1.

---

## 2. Collections and fields

### users
People who can sign in.

| Field | Type | Notes / example |
|---|---|---|
| `id` | string | `u_pat1`, `u_pat2`, `u_doc1`, `u_doc2`, `u_pt1`, `u_pt2`, `u_adm1`, `u_fam1`, `u_cl1` |
| `role` | enum | `patient`, `physician`, `provider`, `admin`, `clinic` (family members are `patient` with `caregiver: true`) |
| `name`, `email` | string | Demo emails end in `@demo.ayo` |
| `patientId` | string | For patients and family: the patient record they belong to |
| `caregiver` | boolean | True for family members |
| `relation`, `location` | string | Family: for example Daughter, Dubai, UAE |
| `title` | string | For example Orthopedic Surgeon, Physical Therapist, Network coordinator |
| `prc` | string | License verification state, for example `Verified` |
| `areas` | string[] | Therapist service areas (barangays) |
| `specialties` | string[] | Therapist specialties |
| `plan` | string | Therapist plan tier (pilot; no prices shown) |
| `fee` | number | Therapist fee per home visit (pesos) |
| `packages` | array | `[{ visits, price }]` visit packages |
| `base` | string | Therapist home base for route planning |
| `clinicId` | string | Clinic front desk staff |

Demo logins (any 6+ character password): `ramon@demo.ayo`, `lourdes@demo.ayo`, `joy@demo.ayo`, `pybanez@demo.ayo`, `cgo@demo.ayo`, `krosales@demo.ayo`, `jalcoseba@demo.ayo`, `admin@demo.ayo`, `frontdesk@demo.ayo`.

### applications
Therapist applications reviewed by the network team.

Fields: `id`, `name`, `title`, `email`, `phone`, `areas[]`, `specialties[]`, `years` (number), `setting`, `status`, `at`, `docs[]` (names of uploaded documents), `notes[]` (decision notes).
Status values: `Pending review`, `More information needed`, `Approved`, `Declined`.

### patients
One record per person receiving care, shared by every role.

| Field | Type | Notes |
|---|---|---|
| `id` | string | `p1` to `p8` |
| `name`, `dob`, `sex`, `phone` | string | `dob` as `YYYY-MM-DD` |
| `address` | object | `{ line, brgy, city }` |
| `emergency` | object | `{ name, relation, phone }` |
| `history`, `meds`, `allergies`, `goals` | string | Patient-reported, plain language |
| `consent` | object | `{ privacy, share, at, smsEmergency }`; `share` = share progress with referring doctor; `smsEmergency` = AYO may text the emergency contact on urgent readings |
| `careCircle` | array | Family access: `[{ userId, name, relation, contact, perms: { progress, vitals, visits, exercises, message, pay }, status: 'invited' \| 'active' \| 'removed', invitedAt, acceptedAt, code }]` |
| `reminders` | object | `{ visits, exercises }` booleans |
| `heardFrom` | string | Referral source captured at onboarding (Physician, Facebook, Google, Family or friend, Hospital or clinic) |
| `createdAt`, `demo` | | |

### referrals
The request for rehabilitation care.

| Field | Type | Notes |
|---|---|---|
| `id` | string | `r1` to `r8` |
| `patientId` | string | Links to patients |
| `physicianId` | string or null | Null when the patient's doctor is not on AYO (needs routing) |
| `providerId` | string or null | Assigned therapist |
| `status` | enum | See lifecycle below |
| `source` | string | `Physician referral`, `Patient self-referral via AYO`, `Family request via AYO`, `Patient request with referral letter` |
| `channel` | string | Referral source for growth tracking |
| `doctorName` | string | Outside doctor named by the patient |
| `reason`, `diagnosis`, `history`, `precautions`, `limitations`, `objectives`, `arrangement`, `urgency` | string | Clinical referral content; `urgency` is `Routine` or `Priority` |
| `services` | string[] | For example Home physical therapy, Occupational therapy consult |
| `docs` | array | Attached document references |
| `offeredTo` | string | Therapist the coordinator offered it to |
| `createdAt`, `updatedAt` | string | |

Lifecycle: `New` → `Under Review` → `Awaiting Information` → `Verified` → `Assigned` → `In Progress` → `Completed`, or `Declined`. Physician-created referrals are `Verified` on submission. Patient-facing stages (`STAGES`): Referral received, Under review, Therapist assigned, Treatment active, Completed.

### comments
Referral review comments. Fields: `id`, `referralId`, `by` (user id), `text`, `at`.

### appointments
Visits.

| Field | Type | Notes |
|---|---|---|
| `id`, `patientId`, `providerId` | string | |
| `start` | string | ISO time |
| `duration` | number | Minutes |
| `status` | enum | `scheduled`, `confirmed`, `reschedule-requested`, `completed`, `no-show`, `cancelled` |
| `title` | string | Initial assessment, Treatment session N |
| `request` | string | Patient's requested new time |
| `note` | string | |
| `packageId` | string | Paid from a package |
| `trip` | object | `{ state: 'en-route' \| 'arrived' \| 'done', startedAt, eta (minutes), etaAt, late, arrivedAt, checkOutAt }` |

### notes
Clinical documentation (SOAP). Signed notes are immutable.

| Field | Type | Notes |
|---|---|---|
| `id`, `patientId`, `authorId` | string | |
| `type` | enum | `assessment`, `session`, `discharge` |
| `status` | enum | `draft`, `signed` |
| `sessionNo` | number | 0 for assessment |
| `S`, `O`, `A`, `P`, `interventions` | string | SOAP text |
| `measures` | object | Keyed by measure id, for example `{ pain: 7, kneeFlex: 75, tug: 18.4 }` |
| `vitals` | object | Pre-session vitals `{ sys, dia, hr, spo2, tempC }` (release 3) |
| `amendments` | array | `[{ text, reason, by, at }]` |
| `createdAt`, `signedAt`, `demo` | | |

Measures (`MEASURE_DEFS`), clinician label and patient wording:

| id | Clinician label | Unit | Better | Patient wording |
|---|---|---|---|---|
| `pain` | Pain | /10 | down | Pain level |
| `kneeFlex` | Knee flexion | ° | up | How far your knee bends |
| `tug` | Timed Up and Go | s | down | Time to stand, walk and sit |
| `berg` | Berg Balance Scale | /56 | up | Balance score |
| `gait` | 10 m walk speed | m/s | up | Walking speed |
| `ankleDF` | Ankle dorsiflexion | ° | up | How far your ankle bends up |
| `sls` | Single-leg stance | s | up | Time standing on one leg |
| `shoulderFlex` | Shoulder flexion | ° | up | How high you can lift your arm |
| `odi` | Oswestry Disability Index | % | down | Back pain impact |

### plans (map keyed by patient id)
Plan of care created when the initial assessment is signed.
`{ frequency, total, start, measures[], targets: { measureId: value }, goals: [{ id, text, status: 'In progress' | 'Met' }], patientSummary }`.
Targets exist only when the therapist set them.

### hep and hepLog
Home exercise programme.
- `hep`: `{ id, patientId, exId, dose, by, at }`; `exId` refers to `HEP_LIBRARY` (12 exercises with `name`, `area`, `dose`, `demo` animation key, `steps[]`).
- `hepLog`: `{ patientId, hepId, day, by }`, one row per exercise marked done per day.

### messages
`{ id, patientId, channel: 'care' | 'clinical', from, text, at }`. `care` = patient, family and care team. `clinical` = physician and therapist only.

### documents
`{ id, patientId, name, size, by, at, vis: 'shared' | 'clinical' }`. File content is not stored in the prototype.

### reports
`{ id, patientId, title, by, at, released, summary }`. Patients see only released reports.

### events
Patient timeline. `{ id, patientId, type, at, text, vis: ['patient','physician','provider'], icon, tone }`.
Types seen: `referral`, `verify`, `assign`, `assessment`, `session`, `report`, `amend`, `noshow`, `info`, `discharge`, `review`, `consent`, `family`, `goal`, `device`, `vitals`, plus payment and trip events.

### notifications
`{ id, userId, text, at, read, go: { v, id, tab } }`. In-app only.

### audit
Append-only activity log. `{ id, at, userId, action, patientId }`.

### reminded
Keys of reminders already created, so each fires once.

### payments and packages
- `payments`: `{ id, patientId, payerId (user or null for clinic cash), providerId, items: [{ apptId, label, amount }], total, method: 'GCash' | 'Maya' | 'Card' | 'Cash', status: 'paid', receiptNo ('AYO-DEMO-…'), at, demo }`. Gateway is simulated; no card data is collected.
- `packages`: `{ id, patientId, providerId, visits, used, price, at, paymentId }`.

### checkins
Daily pain check-in. `{ id, patientId, day, pain (0 to 10), trend: 'better' | 'same' | 'worse', note, by, at, demo }`.

### ratings
Visit ratings visible only to the AYO team. `{ id, apptId, patientId, providerId, by, score (1 to 5), comment, at, followUp: { status: 'open' | 'done', … } }`.

### clinics
`{ id, name, brgy, members: [{ userId, role: 'Therapist' | 'Front desk' }], invites: [{ email, role, at }] }`.

### refTemplates
Physician's saved referral templates: `{ id, by, name, f: { reason, diagnosis, … }, services[] }`.

### outbox
Offline queue. `{ id, kind: 'sign' | 'alert', payload, at }`. Device only; not needed on a server.

### watchDays and devices (smartwatch import)
- `watchDays`: `{ id, patientId, day, at, restingHr, avgHr, maxHr, spo2Avg, spo2Min, steps, source: 'huawei' | 'demo', device, demo }`. One row per day. Consumer readings, never clinical.
- `devices`: `{ id, patientId, kind: 'huawei' | 'demo', name, connectedAt, lastSync, share, demo, removed }`.

### vitals (release 3)
One row per reading.

| Field | Type | Notes |
|---|---|---|
| `id`, `patientId` | string | |
| `at` | string | Time of reading |
| `by` | string | User who entered it (patient, family or therapist) |
| `source` | enum | `manual`, `bluetooth`, `wearable` |
| `device` | string | Bluetooth device name |
| `context` | enum | `pre-exercise`, `post-exercise`, `morning`, `other` |
| `sys`, `dia` | number | mmHg |
| `hr` | number | bpm |
| `spo2` | number | % |
| `tempC` | number | °C, one decimal |
| `weightKg` | number | one decimal |
| `meds` | enum | `yes`, `no`, `unsure` (took blood pressure medicine today) |
| `symptoms` | string[] | `chest`, `breath`, `weak`, `headache`, `dizzy`, `vision` |
| `recheckOf` | string | Id of the first reading this re-check follows |
| `level` | enum | Computed: `ok`, `watch`, `hold`, `urgent` |
| `demo` | boolean | |

### vitalLimits (map keyed by patient id)
Only values that differ from the defaults. Defaults (`DEFAULT_LIMITS`):

| Key | Default | Meaning |
|---|---:|---|
| `bpWatchSys` / `bpWatchDia` | 160 / 95 | Watch above |
| `bpHoldSys` / `bpHoldDia` | 180 / 100 | Hold above |
| `bpLowSys` / `bpLowDia` | 90 / 60 | Watch below |
| `hrWatchHi` / `hrUrgentHi` | 110 / 130 | Resting heart rate above |
| `hrWatchLo` / `hrUrgentLo` | 55 / 45 | Resting heart rate below |
| `spo2Watch` / `spo2Urgent` | 94 / 90 | Below |
| `tempWatch` / `tempUrgent` | 37.5 / 38.5 | At or above |

### alerts
| Field | Type | Notes |
|---|---|---|
| `id`, `patientId` | string | |
| `readingId` | string | First reading |
| `recheckId` | string | Re-check reading |
| `at` | string | Time of first reading |
| `level` | enum | `watch`, `hold`, `urgent` |
| `status` | enum | `recheck` (waiting for re-check), `queued` (offline), `open`, `acked` |
| `reasons` | array | `[{ k: 'bp' \| 'hr' \| 'spo2' \| 'tempC', level, code: 'bpHold' \| 'bpHigh' \| 'bpLow' \| 'hrHigh' \| 'hrLow' \| 'spo2Low' \| 'tempHigh', lim }]` |
| `recheckDue`, `recheckDeadline` | string | +5 and +15 minutes |
| `recheckMissed` | boolean | Deadline passed, first reading sent |
| `note` | string | For example "First reading high, re-check normal" |
| `sentAt` | string | When notifications went out |
| `notified` | array | `[{ to: userId, at }]` |
| `escalatedAyoAt` | string | When the AYO team was alerted |
| `smsId` | string | Text to emergency contact |
| `ackBy`, `ackAt`, `outcome` | string | Acknowledgement |
| `cleared` | boolean | Clinician cleared exercises today |
| `byClinician` | boolean | Reading taken by therapist at a visit |
| `opsLog` | array | AYO team call log `[{ at, by, text }]`, no clinical detail |

### sms
Demo log of texts that would be sent. `{ id, patientId, to, name, kind: 'test' | 'urgent', text, at, demo }`. **Nothing is actually sent.**

---

## 3. Enumerations in one place

| Enum | Values |
|---|---|
| Roles | patient (incl. family), physician, provider, admin, clinic |
| Referral status | New, Under Review, Awaiting Information, Verified, Assigned, In Progress, Completed, Declined |
| Appointment status | scheduled, confirmed, reschedule-requested, completed, no-show, cancelled |
| Trip state | en-route, arrived, done |
| Note type / status | assessment, session, discharge / draft, signed |
| Goal status | In progress, Met |
| Application status | Pending review, More information needed, Approved, Declined |
| Care permissions (`CARE_PERMS`) | progress, vitals, visits, exercises, message, pay |
| Care circle status | invited, active, removed |
| Document visibility | shared, clinical |
| Message channel | care, clinical |
| Payment method | GCash, Maya, Card, Cash |
| Check-in trend | better, same, worse |
| Vitals source / context | manual, bluetooth, wearable / pre-exercise, post-exercise, morning, other |
| Alert level (`LEVELS`) | ok, watch, hold, urgent |
| Alert status | recheck, queued, open, acked |
| Symptoms | chest (urgent), breath (urgent), weak (urgent), headache (+1 level), dizzy (+1), vision (+1) |
| Exercise gate | ok, need, recheck, locked |
| Languages | en, ceb, fil |

---

## 4. Helper functions that read the data

| Area | Functions |
|---|---|
| Lookups | `user(id)`, `patient(id)`, `nameOf(id)`, `firstName`, `referralOf(pid)`, `exercise(exId)`, `patientUser(pid)` |
| Access | `accessLevel`, `can`, `careGrant`, `careMembers`, `opsView`, `canSeeProgress`, `canSeeVitals`, `myPatients`, `myReferrals`, `visibleEvents` |
| Clinical | `signedNotes`, `notesOf`, `measureSeries`, `trendText`, `adherence`, `doneToday`, `stageIndex` |
| Scheduling | `apptsOf`, `upcomingOf`, `myAppts`, `liveTrip` |
| Network | `matchProviders`, `activeLoad`, `neededSpecialties`, `needsRouting`, `waitingMatch` |
| Money | `peso`, `feeOf`, `apptPaid`, `balanceOf`, `activePackage`, `applyPackage` |
| Check-ins and ratings | `checkinsOf`, `checkinToday`, `checkinFlag`, `ratingFor` |
| Clinics | `clinicOf`, `clinicTherapists`, `clinicPatients`, `clinicVisits` |
| Logging | `audit`, `logEvent`, `notify`, `runReminders` |
| Vitals | `limitsOf`, `readingsOf`, `todayReadings`, `lastValue`, `alertsOf`, `classify`, `classifyValues`, `needsRecheck`, `saveReading`, `escalate`, `dispatchAlert`, `runEscalations`, `exerciseGate`, `alertSummary`, `dailySeries`, `recentAlertsFor`, `responseStats` |
| Watch | `deviceOf`, `watchDaysOf`, `validateVitals`, `importVitals`, `vitalsFlags` |

---

## 5. Relationships

```mermaid
erDiagram
  USERS ||--o{ PATIENTS : "patient or family account (patientId)"
  PATIENTS ||--o{ CARE_CIRCLE : "grants family access"
  PATIENTS ||--o{ REFERRALS : has
  USERS ||--o{ REFERRALS : "physicianId / providerId"
  REFERRALS ||--o{ COMMENTS : has
  PATIENTS ||--o{ APPOINTMENTS : has
  USERS ||--o{ APPOINTMENTS : "providerId"
  PATIENTS ||--o{ NOTES : has
  NOTES ||--o{ AMENDMENTS : has
  PATIENTS ||--o| PLANS : has
  PLANS ||--o{ GOALS : has
  PATIENTS ||--o{ HEP : assigned
  HEP ||--o{ HEP_LOG : "done per day"
  PATIENTS ||--o{ MESSAGES : "care / clinical channel"
  PATIENTS ||--o{ DOCUMENTS : has
  PATIENTS ||--o{ REPORTS : has
  PATIENTS ||--o{ EVENTS : timeline
  USERS ||--o{ NOTIFICATIONS : receives
  PATIENTS ||--o{ PAYMENTS : "paid for"
  APPOINTMENTS ||--o{ PAYMENT_ITEMS : "apptId"
  PATIENTS ||--o{ PACKAGES : buys
  APPOINTMENTS ||--o| RATINGS : "rated"
  PATIENTS ||--o{ CHECKINS : reports
  CLINICS ||--o{ CLINIC_MEMBERS : has
  PATIENTS ||--o{ VITALS : readings
  VITALS ||--o| VITALS : "recheckOf"
  PATIENTS ||--o| VITAL_LIMITS : "custom limits"
  VITALS ||--o{ ALERTS : "readingId / recheckId"
  ALERTS ||--o| SMS_LOG : "smsId"
  PATIENTS ||--o{ DEVICES : connects
  PATIENTS ||--o{ WATCH_DAYS : imports
  USERS ||--o{ APPLICATIONS : "approved into"
  USERS ||--o{ AUDIT_LOG : acts
```

---

## 6. Production table mapping

Rules: every table has `id` (uuid), `created_at`, `updated_at`, `created_by`. Every clinical row links to one `patient_id`. Row-level security implements `accessLevel`, `can`, `opsView` and `canSeeVitals`. No duplicate patient per role. Demo seed rows carry `is_demo = true` and are never mixed with real records.

| Prototype collection | Production table(s) | Notes |
|---|---|---|
| users | `users`, `physicians`, `providers`, `clinic_staff`, `network_staff` | Role-specific profile tables; auth identities separate |
| applications | `provider_applications` | Add PRC number, expiry, verification reference, reviewer, decision log |
| patients | `patients`, `patient_contacts`, `consents` | Consent history as rows (privacy, share progress, emergency SMS), not booleans |
| careCircle | `patient_guardians` (family access) | Permissions as columns or a permission table; invite codes hashed |
| referrals, comments | `referrals`, `referral_comments`, `referral_status_history` | Status changes as history rows |
| appointments, trip | `appointments`, `visit_trips` | Location data minimised; retention policy |
| notes, amendments | `notes`, `note_amendments` | Signed notes immutable (database constraint) |
| plans, goals | `plans`, `goals`, `measure_targets` | |
| MEASURE_DEFS | `measure_definitions` | Add OT measures |
| measures inside notes | `measurements` | One row per measure per note |
| HEP_LIBRARY, hep, hepLog | `exercises`, `exercise_assignments`, `exercise_logs` | |
| messages | `messages` | Channel column; read receipts; attachments via `documents` |
| documents | `documents` | Object storage key, signed URLs, scan status |
| reports | `reports` | Server-generated PDF |
| events | `events` | Visible-to roles array |
| notifications, reminded | `notifications`, `reminder_log`, `notification_preferences` | Delivery log per channel (in-app, push, SMS) |
| audit | `audit_log` | Append-only; no patient data in analytics |
| payments, packages | `payments`, `payment_items`, `packages` | Gateway references only; no card data |
| checkins | `checkins` | |
| ratings | `ratings`, `rating_followups` | Visible to network team only |
| clinics | `clinics`, `clinic_members`, `clinic_invites` | |
| refTemplates | `referral_templates` | |
| outbox | not stored server-side | Client sync queue only |
| watchDays, devices | `watch_days`, `devices`, `device_tokens` | OAuth tokens encrypted, server-side only |
| vitals | `vitals` | `source`, `context`, `entered_by`, `level` computed by server |
| vitalLimits | `vital_limits` | Per patient; history of changes |
| alerts | `alerts`, `alert_notifications`, `alert_ops_log` | Timers in the job queue |
| sms | `sms_log` | Provider message id, delivery status |
| (new) | `subscriptions` | Plan tiers per therapist and clinic; prices hidden until pilots confirm them |

---

## Related files

- 00_START_HERE.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 11_compliance_safety_ethics.md
- 15_decision_log.md
- 18_prompts_for_next_agent.md
