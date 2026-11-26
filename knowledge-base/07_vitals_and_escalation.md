# 07. Vital signs and smart escalation

Purpose: the complete specification of the vitals feature (release 3) and the separate smartwatch import. It covers what is built, the rules, who is alerted and when, and what a production version needs.

Source files: `src/07g_vitals.js` (rules, seed, escalation engine, Bluetooth parsers), `src/07h_vitals_patient.js` (patient and family), `src/07i_vitals_clinic.js` (clinicians, AYO queue, quality), `src/07j_vitals_i18n.js` (Bisaya and Tagalog drafts). Smartwatch import: `src/07f_devices.js`, `cli/ayo-vitals.mjs`. Tests: `tests/e2e_vitals.mjs` (91 checks), `tests/e2e_devices_watch.mjs` (18), `cli/test.mjs` (14).

---

## 1. Principles (why it is designed this way)

1. **Fixed rules raise the alarm, not AI.** Limits are predictable, explainable to a doctor or regulator, and auditable ("why did it alert?" has a one-line answer).
2. **AI assists, a clinician decides.** The AI summary only explains and helps prioritise. It never sets or changes a level.
3. **Re-check before alarming.** A loose cuff often gives a false high, so a high reading without symptoms is measured again after 5 minutes.
4. **Close the loop.** Every alert is acknowledged by a named person with what they did.
5. **The AYO team has no clinical access.** It sees who has an alert and how long it has waited, never the readings.
6. **AYO is not an emergency service.** Urgent guidance always says "call 911" and works offline.
7. **Consumer device readings are never clinical measurements** and never feed outcome charts.

## 2. Data

### 2.1 Reading (`DB.vitals[]`)

| Field | Type | Notes |
|---|---|---|
| `id`, `patientId`, `at`, `by` | strings | `by` is the user who entered it (patient, family member or therapist) |
| `source` | `manual` \| `bluetooth` \| `wearable` | Bluetooth readings also store `device` (name) |
| `context` | `pre-exercise` \| `post-exercise` \| `morning` \| `other` | Labels: Before exercise, After exercise, Morning, Other |
| `sys`, `dia` | mmHg, integers | Both or neither; diastolic must be lower than systolic |
| `hr` | bpm | |
| `spo2` | % | |
| `tempC` | °C, 1 decimal | |
| `weightKg` | kg, 1 decimal | No limits |
| `symptoms` | array of keys | See section 4 |
| `meds` | `yes` \| `no` \| `unsure` | Asked with BP for patients with hypertension in their history |
| `recheckOf` | reading id | Set on a re-check |
| `level` | computed | ok, watch, hold, urgent |
| `demo` | boolean | Seed data |

All values are optional except the time; at least one value is required.

Allowed input ranges (`VRANGE`), anything outside shows "Check this number": systolic 60 to 260, diastolic 30 to 160, heart rate 25 to 250, SpO2 50 to 100, temperature 33 to 43, weight 20 to 300.

### 2.2 Limits (`DB.vitalLimits[patientId]`)
Only values that differ from the defaults are stored. Clinicians edit them per patient (section 7.3).

### 2.3 Alert (`DB.alerts[]`)
`id, patientId, readingId, recheckId, at, level, status (recheck | open | queued | acked), reasons[{k, level, code, lim}], notified[{to, at}], sentAt, escalatedAyoAt, smsId, recheckDue, recheckDeadline, recheckMissed, note, ackBy, ackAt, outcome, cleared, byClinician, opsLog[{at, by, text}]`.

### 2.4 SMS log (`DB.sms[]`)
`id, patientId, to, name, kind (urgent | test), text, at, demo`. **Nothing is actually sent** in the prototype.

## 3. Default limits

| Measure | Watch | Hold | Urgent |
|---|---|---|---|
| Blood pressure high | above 160/95 (systolic above 160 **or** diastolic above 95) | above 180/100 | |
| Blood pressure low | below 90/60 | | |
| Resting heart rate | above 110 or below 55 | | above 130 or below 45 |
| SpO2 | below 94% | | below 90% |
| Temperature | 37.5 °C or higher | | 38.5 °C or higher |

Keys: `bpWatchSys 160, bpWatchDia 95, bpHoldSys 180, bpHoldDia 100, bpLowSys 90, bpLowDia 60, hrWatchHi 110, hrUrgentHi 130, hrWatchLo 55, hrUrgentLo 45, spo2Watch 94, spo2Urgent 90, tempWatch 37.5, tempUrgent 38.5`.

## 4. Classification

1. Each value is compared with the patient's limits (`classifyValues`). The reading's number level is the highest level among its values.
2. **Red-flag symptoms** (`SYMPTOMS`):

| Key | Label | Effect |
|---|---|---|
| `chest` | Chest pain or pressure | Urgent, whatever the numbers |
| `breath` | Trouble breathing | Urgent |
| `weak` | New weakness, numbness or trouble speaking | Urgent |
| `headache` | Severe headache | Raise one level (normal becomes watch) |
| `dizzy` | Dizziness or feeling faint | Raise one level |
| `vision` | Blurred vision | Raise one level |

3. **Re-check rule** (`needsRecheck`): a hold or urgent level **without** red-flag symptoms creates an alert in status `recheck`. The patient is told to rest and measure again at `recheckDue` (now + 5 minutes). Nobody is notified yet, and exercises wait.
   - Re-check still hold or urgent → the alert takes the re-check's level and is sent.
   - Re-check lower → the alert is recorded as **watch** with the note "First reading high, re-check normal/improved" and is sent at watch level. Exercises are allowed.
   - No re-check by `recheckDeadline` (now + 15 minutes) → the first reading is sent with "re-check not done within 15 minutes" (`recheckMissed`).
   - Red-flag symptoms skip the re-check (for example very low oxygen with trouble breathing goes straight to urgent).
   - A very low oxygen or very high heart rate without symptoms gets a re-check, plus a visible "If you feel unwell now, don't wait: call 911" prompt.

Tested combinations: 120/80 ok; 165/90 watch; 150/96 watch; 185/90 hold; 150/101 hold; 85/70 watch; HR 115 watch; HR 135 urgent; HR 50 watch; HR 40 urgent; SpO2 93 watch; SpO2 88 urgent; 37.5 watch; 38.5 urgent; normal + headache watch; watch + dizzy hold; normal + chest pain urgent.

## 5. Escalation ladder

| Level | Patient sees | Notified at once | Later | Exercises |
|---|---|---|---|---|
| **Normal** | "Your readings look normal." | Nobody | | Allowed |
| **Watch** | Amber: "A little outside your usual range. Your care team has been told and will check it." | Therapist and referring physician (in-app) | | Allowed |
| **Hold** | Red: "Rest today and skip your exercises. Your therapist and doctor have been told and will contact you." | Therapist and physician; patient and family (with vitals permission) get "Your care team has your reading" | If not acknowledged within **30 minutes** of sending, the AYO team is notified ("Alert waiting 30 minutes: {name}. Call the therapist.") | **Locked** for the day |
| **Urgent** | "Call 911 now if you feel unwell..." + SOS card (911 Call, More numbers); the emergency sheet opens | Therapist, physician, **AYO team immediately**, emergency contact by **SMS** if the patient consented | | Locked |

Time-based steps run in `runEscalations()` on Home, My Care, therapist and physician overviews and the AYO queue (throttled to every 20 seconds).

### 5.1 Emergency contact texting
- Consent switch in Profile → Privacy and consent: "Text my emergency contact if a reading is urgent". The hint says AYO is not an emergency service.
- Urgent text: "AYO alert: {first name} reported an urgent health reading at {time}. Please check on {first name} now. If they are unwell, call 911." It contains **no values**.
- **Test message:** "Send a test message" button under Emergency contact, and an automatic test when the emergency phone number changes and consent is on, so the contact knows what an AYO alert looks like.
- Without consent no text is sent (tested).

### 5.2 Offline
If the phone is offline, the alert gets status `queued` and an outbox item (`kind: 'alert'`). Urgent guidance and the SOS card still show locally. The Vitals card says "Saved on this phone. It will send to your care team when you're back online." On reconnect `flushOutbox` sends it and shows "Back online. Your reading was sent to your care team."

## 6. Exercise gate (`exerciseGate`)

| State | When | Effect |
|---|---|---|
| `ok` | Default | Normal |
| `need` | Referral precautions mention "blood pressure" and there is no BP reading today | Vitals form opens on Home; My Care shows "Check blood pressure first"; done buttons disabled; ticking an exercise opens the BP form. Next action shows "Check blood pressure before exercising" only when the exercise action would have been next (a visit to confirm comes first) |
| `recheck` | A re-check is pending today | "Measure again at {time}"; exercises wait |
| `locked` | A hold or urgent alert today that is not cleared | "Exercises paused for today"; buttons disabled; next action "Rest today" |
| cleared | Clinician acknowledged with "Patient may do home exercises today" | Back to `ok`; patient notified "You may do your exercises today." |

Clinician-entered readings never lock the patient's exercises.

## 7. Screens

### 7.1 Patient and family
- **Home, Vitals card** (under the daily check-in): heading "Vitals" (family: "Ramon's vitals"), "Shared with your care team" note. States: no reading (Add reading, last BP), form open, re-check block, result with icon tile and values, "{name} reviewed this reading", queued, urgent SOS card. Bisaya and Tagalog show "Some medical terms are shown in English until a reviewed translation is ready."
- **Form:** context segmented control; BP as two large inputs "Top number / Bottom number" with last value; "How to measure correctly" tip (sit 5 minutes, back supported, feet flat, arm at heart level, no coffee, smoking or exercise for 30 minutes, don't talk); heart rate and SpO2; temperature and weight behind a disclosure; medicine question; symptom chips; Connect a device (or the iPhone note); Save reading. Inputs are 56 px tall, labelled, numeric keyboard. Inline errors under fields. The Save button is not primary on Home (Home keeps one primary button).
- **My Care, My vitals:** 7 and 30 days; charts for BP (top and bottom number, watch and hold lines), heart rate, SpO2 (watch line), temperature, weight. Each day plots the highest BP and heart rate, lowest SpO2, highest temperature, last weight.
- **Family:** needs the `vitals` permission; readings are saved under the family member; wording names the patient ("Did Ramon take blood pressure medicine today?").

### 7.2 Bluetooth devices
Button shown only when `navigator.bluetooth` exists (Chrome and Edge on Android, Windows, Mac). On iPhone and Firefox the button is hidden and the card says "This browser can't connect to Bluetooth devices (for example on iPhone). Type the numbers from your device instead."

| Profile | Service | Characteristic | Parsed |
|---|---|---|---|
| Blood pressure monitor | 0x1810 | 0x2A35 Blood Pressure Measurement | flags bit0 kPa (converted ×7.50062), bit1 time stamp (7 bytes skipped), bit2 pulse; systolic, diastolic, MAP as SFLOAT |
| Heart rate monitor | 0x180D | 0x2A37 | flags bit0: uint8 or uint16 |
| Pulse oximeter | 0x1822 | 0x2A5E spot-check, 0x2A5F continuous | SpO2 and pulse as SFLOAT |
| Thermometer | 0x1809 | 0x2A1C | FLOAT; flags bit0 Fahrenheit converted to °C |

- **SFLOAT** (16 bit): 4-bit signed exponent, 12-bit signed mantissa; reserved values 0x07FF NaN, 0x0800 NRes, 0x07FE +INF, 0x0802 -INF, 0x0801 reserved → no reading.
- **FLOAT** (32 bit): 8-bit signed exponent, 24-bit signed mantissa; reserved 0x007FFFFF, 0x00800000, 0x007FFFFE, 0x00800002, 0x00800001.
- Flow: choose profile → browser chooser → connect → start notifications → first valid value fills the form, marked "Filled in from {device}. Check the numbers before saving." → disconnect. Saved with `source: bluetooth` and the device name. 2 minute timeout; cancel shows "No device chosen."
- Tested with a simulated device only. Real monitors (for example Omron) still need checking.

### 7.3 Therapist and physician
- **Vitals tab** (therapist workspace, second tab; physician record tab with open-alert count):
  - Precaution callout and "exercises paused" callout.
  - **Alerts:** open first, then the last 14 days. Each shows level badge, status (Re-check pending, Not acknowledged, Acknowledged), reason text (for example "Blood pressure 183/100 above the hold limit 180/100"), who was notified and when, AYO escalation time, SMS sent, acknowledgement with name, minutes taken and outcome, "Cleared to exercise today".
  - **AI summary · demo** card: values and context with re-check, number of high readings in 7 days, usual BP this month (median), medicine taken, symptoms, today's pain check-in. Footnote: assembled in the app in this prototype; the live version uses an AI model on AYO's server; it never decides the alert level.
  - **Acknowledge** dialog: summary, quick notes (Called patient, Advised rest, Re-check normal, Missed medicine taken now, Visit moved earlier, Referred to doctor or hospital), required "What you did", and for hold or urgent "Patient may do home exercises today". The patient is told "{name} reviewed your reading"; the other clinician is notified.
  - **Trends** 14 or 30 days with dashed limit lines (watch amber, hold or urgent red).
  - **Readings, last 30 days** table: when, context (re-check tag), BP, HR, SpO2, temp, weight, source, entered by, result.
  - **Alert limits** editor: all 14 limits; saved per patient; "Reset to defaults"; rejects a hold or urgent limit that is not further from normal than its watch limit; logged.
- **Pre-session vitals** in the visit note: BP, HR, SpO2, temperature, prefilled from today's home reading ("From the patient's home reading at 7:56 (patient-entered). Re-measure and update before exercise."), with a red warning if today was a hold. On signing, the values are stored on the note (`note.vitals`), added to the vitals record as a therapist reading, and shown in the note as "Vitals before session: BP 146/88 · HR ...". A hold or urgent visit reading notifies the physician; it is recorded as acknowledged by the therapist.
- **Dashboard card** "Vitals alerts, last 48 hours" on therapist and physician overviews: patient, values, level, age, open or acknowledged.
- Doctors outside the care team cannot see a patient's vitals or alerts.

### 7.4 AYO network team
- **Alerts** page (nav item with count): hold alerts not acknowledged within 30 minutes and every urgent alert from the last 7 days. Shows name, barangay, level, waiting time or "Acknowledged after", therapist and doctor names, "Emergency contact texted (demo)", call log. Stats: waiting, longest wait, handled this week. Banner: readings and clinical details stay with the care team. **No values, units or summaries** (tested by regex).
- **Log a call:** who (therapist, doctor, patient or family), result (reached, no answer, left a message), note "no clinical details".
- **Quality → Alert response, last 30 days:** per therapist: alerts, median time to acknowledge, not yet acknowledged.

### 7.5 Clinic front desk
No vitals, no alerts, no navigation item (tested).

## 8. Demo data
Ramon: 14 days of morning readings around 126 to 138 / 78 to 86, some from Bluetooth ("Omron BP7150 (demo)"), weekly weight. Lourdes: 14 days before exercise around 134 to 148 / 82 to 88; 4 days ago a hold episode (186/104, re-check 182/101, missed losartan) acknowledged after 19 minutes with an outcome; yesterday 164/96 watch, acknowledged; **today** a hold (184/102, re-check 183/100) sent to Kyla and Dr. Go, escalated to the AYO team, still open. A test SMS log for Lourdes's son Mark.

## 9. Owner-approved additions (all built)
1. Symptom check with every reading.
2. "Took your BP medicine today?" with BP readings.
3. How-to-measure tip next to the BP input.
4. Close the loop: acknowledge with outcome, patient told it was reviewed.
5. Urgent guidance works offline; alerts queue and send on reconnect.
6. Response time on the Quality dashboard (no readings).
7. Test message for emergency contacts.

Also approved: smart escalation simulated and labelled demo; AYO team sees who and how long, not readings.

## 10. Later (not built)
- Weekly doctor digest that batches watch-level alerts to avoid alert fatigue.
- Personal baselines ("high for Ramon") once a patient has a few weeks of readings; where AI trend detection earns its place.
- Readings by SMS ("BP 150 90") for patients without smartphones.
- AYO Vitals Kit: recommended Bluetooth BP monitor and pulse oximeter bundled with a visit package (check FDA Philippines registration first).
- Escalation reporting for partner clinic sales ("every urgent alert answered within X minutes").

## 11. Smartwatch import (separate from vitals)

- **Why separate:** consumer watch data are daily summaries from a wearable, not readings taken under the measuring rules. They are stored in `DB.watchDays` and never trigger the alert ladder; the therapist panel shows soft flags only (lowest SpO2 under 92% in the last 3 days, resting heart rate up 10+ bpm versus the earlier baseline).
- **File format `ayo-vitals/1`:** `{ format, source: 'huawei' | 'demo', device, demo, generatedAt, note, days: [{ day: 'YYYY-MM-DD', restingHr, avgHr, maxHr, spo2Avg, spo2Min, steps }] }`. Limits: resting HR 25 to 220, avg 25 to 230, max 25 to 250, SpO2 50 to 100, steps 0 to 100000, at most 120 days. Imports merge by day.
- **CLI `ayo-vitals`** (`cli/`, Node 18+, no dependencies): `demo`, `login` (Huawei OAuth with local callback, token saved to `~/.ayo-vitals/token.json` with mode 600, refresh supported), `pull --days N` (calls Health Kit `sampleSet:polymerize` per type per day; resting HR estimated as the 10th percentile), `check <file>`, `logout`. Huawei settings come from environment variables only: `HUAWEI_CLIENT_ID`, `HUAWEI_CLIENT_SECRET`, `HUAWEI_REDIRECT_URI`, `HUAWEI_SCOPES`.
- **Huawei research (verify before use):** no consumer CLI exists. Paths: Health Kit cloud REST API with patient OAuth consent (recommended), an aggregator (Terra, Thryve, Sahha; paid), or a native Android app with the on-device kit. Heart rate, blood pressure, blood glucose and SpO2 are **restricted scopes reviewed manually by Huawei**. Huawei Health does not officially sync to Android Health Connect; bridges like Health Sync are unofficial. Scope names and data type names in the CLI defaults (`https://www.huawei.com/healthkit/step.read`, `.../heartrate.read`, `.../oxygensaturation.read`; `com.huawei.continuous.steps.delta`, `com.huawei.instantaneous.heart_rate`, `com.huawei.instantaneous.spo2`) must be confirmed in the Huawei console. **Not run against the real Huawei service.**
- Native Apple Health and Health Connect integration are out of scope.

## 12. What is simulated

| Item | Prototype | Production needs |
|---|---|---|
| SMS to emergency contact | Logged in `DB.sms` | SMS gateway (Semaphore is a Philippine option, Twilio global), delivery receipts, sender name registration |
| AI summary | Assembled from the record in the browser | Model on AYO's server, prompt with the same facts, clinician verifies, logged |
| Escalation timers | Run when screens render | Server job queue with exact timers, retries, on-call routing |
| AYO team | One coordinator account | On-call rota, stated response hours, phone numbers per therapist |
| Bluetooth | Simulated device in tests | Test with validated, FDA-PH-registered devices |
| Translations | Drafts | Native and clinical review |
| Notifications | In-app | Push and SMS with quiet hours, urgent bypass |

## 13. Production plan
1. Move classification, re-check deadlines and escalation to a **server-side rules engine**; the client only displays.
2. **SMS gateway** for urgent texts and test messages; never include readings in SMS.
3. **On-call rota** for the AYO team, stated **response hours**, and wording in the app and terms: "AYO is not an emergency service. Call 911 in an emergency." AYO promises to pass alerts on, not to monitor around the clock, unless that service is staffed and contracted.
4. **AI model on the server** for summaries and slow-drift detection (personal baselines); never decides levels; clinicians check it.
5. **Validated devices** only in any recommended kit; record device model.
6. **Consent texts** reviewed by counsel: patient consent to texting the emergency contact, informing the contact, Data Privacy Act basis.
7. **Liability review** of limits, default thresholds (clinician-approved), and acknowledgement duties per partner clinic.
8. Metrics: time to acknowledge, unanswered alerts, false-alarm rate (re-check lower), limits changed per patient.

---

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 05_personas_and_journeys.md
- 06_product_spec.md
- 09_architecture_and_code.md
- 10_data_model.md
- 11_compliance_safety_ethics.md
- 12_testing_qa.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 17_glossary.md
