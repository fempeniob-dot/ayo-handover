# AYO: home rehab and care in Cebu City

A working prototype for coordinating home rehabilitation between patients, families, referring physicians, therapists, clinic front desks and the AYO network team. It runs on synthetic records only: no real patient data.

| Folder | What it is |
|---|---|
| `site/` | The app: one `index.html` (no build step), service worker, manifest, icons. **Deploy this folder** to Netlify. |
| `cli/` | `ayo-vitals`, the command-line tool that makes vital-sign files the app imports. See [cli/README.md](cli/README.md). |
| `e2e/` | Browser tests: vital signs (with the CLI), and video consultations. |

## Run the app locally
```bash
python3 -m http.server 8080 --directory site
```
Open http://localhost:8080 and tap a demo account.

## Vital signs
The app tracks:
- blood pressure
- heart rate
- **breathing (respiration) rate**
- SpO2
- temperature
- weight

Readings arrive four ways:
1. **Typed in** by the patient or a family member (Home or My Care).
2. **Bluetooth in the browser**: Chrome or Edge on Android, Windows and Mac.
3. **Imported file** made by `ayo-vitals` (Profile → Connected devices → Import readings file). The file can carry:
   - daily watch summaries, which therapists see as trends and flags
   - individual readings
4. **Measured by the therapist** at a visit (pre-session vitals in the visit note).

**What happens to a reading:**
- Fixed limits set the level: Normal, Watch, Hold or Urgent. Limits can be changed per patient on the patient's Vitals tab.
- A high reading with no red-flag symptoms asks for a re-check after 5 minutes.
- Escalation goes to the care team, then the AYO team.
- Imported readings from the last 2 hours follow the same rules. Older ones are stored as history and never page anyone.

**Breathing-rate limits** (proposed adult defaults, **to be reviewed by AYO's clinical lead before launch**):
- Watch above 24 or below 10 breaths/min
- Urgent above 30 or below 8 breaths/min

Tagalog and Cebuano text for the new screens are drafts that need native-speaker review, like the rest of the app's translations.

## Video consultations and care-team meetings
Free during the pilot.

- **Online consultations**
  - Patients and family book a doctor from Appointments → Online consultations: pick a doctor, a slot in the next 14 days, a reason and an optional file.
  - They choose whether to share their AYO record and whether to allow AI notes.
  - They can invite their therapist and family.
- **Doctors: Consultations page**
  - Today's calls, upcoming bookings, requests and notes to sign.
  - Weekly hours (15- or 30-minute slots).
  - Doctors can schedule a follow-up or a care-team meeting from a patient's record.
- **Care-team meetings** (clinicians only)
  - Doctor and therapist meet, optionally with a second-opinion doctor.
  - Therapists ask for one with **Team call** in the patient workspace.
  - The patient's history shows "Your care team met about your care", plus a summary if the doctor shares one.
- **The call**
  - A device check with a live camera preview and microphone meter.
  - A waiting room: the doctor admits the patient and family, and clinicians join directly.
  - Ringing invitees, screen sharing on desktop, and a phone-call fallback.
  - "Save mobile data" starts the call with the camera off.
  - The doctor's side panel shows a patient summary, the note, the AI notetaker, the prescription (Rx) and files.
- **After the call**
  - The doctor signs a SOAP note for the care team and writes plain-language advice and the follow-up for the patient.
  - They can issue an e-prescription and upload signed documents.
  - Patients find the advice, prescription and documents in My Records → Consultations.
- **AI notetaker**
  - Off by default. It needs the patient's yes: for each consultation, or once in Profile for care-team meetings.
  - Everyone in the call sees when it's on.
  - "Draft note" fills the subjective, objective and plan, the advice and the follow-up. The assessment is always the doctor's.
  - The transcript is deleted when the note is signed.
- **Access**
  - A doctor outside the care team sees the record only if the patient shares it: from booking until 14 days after the call, or, for a second opinion, through the patient's existing consent to share with doctors.
  - Every access is recorded.
  - The AYO team sees counts only.

**Prototype limits**
- Your own camera and microphone are real. Everyone else in a call is a labelled demo participant (`DemoEngine` in `site/index.html`).
- In the notetaker, the browser transcribes the doctor's own voice where it can (Chrome). Demo participants' lines are scripted, and the draft is assembled by fixed rules.
- Calls are kept in the browser like the rest of the demo data.

**Phase 2: needs accounts and a backend**
- A shared database with sign-in, so a booking made on the patient's phone reaches the doctor's device.
- A video service in place of `DemoEngine` (e.g. LiveKit or Daily; compare price and where data is stored).
- Speech-to-text that copes with English, Tagalog and Cebuano mixed together.
- The AI draft written on AYO's server with Claude (`claude-opus-5-5`, structured output for the note sections; the API key stays on the server).
- SMS reminders.

**Review before real patients**
- Telemedicine consent wording, and checking the patient's identity at the start of each call.
- E-prescription rules:
  - generic names (Generics Act)
  - prescriber details (PRC and PTR)
  - the list of controlled medicines blocked from e-prescriptions (`RX_BLOCK`)
  - prescriptions are watermarked "not valid for dispensing" until this review is done
- AI notetaker consent wording and transcript retention.
- Privacy review of the video, speech-to-text and AI vendors under the Data Privacy Act of 2012.

## Practice websites
Doctors and therapists build their own public site from **My website**:
- **Templates:** two AYO-branded templates (Clinic white, and the inverse, AYO red).
- **Sections:** turn optional sections on or off and change their order.
- **Content:** edit the text and add a portrait.
- **Preview:** see it live at desktop or phone size.
- **Publishing:** publish once the required details are filled in.
- **Booking requests:** patients' requests from the page arrive in the builder.

The page shows the **AYO certified MD** badge (PT or OT for therapists). The structure and design rules are in [docs/website-architecture.md](docs/website-architecture.md).

## Tests
```bash
cd cli && npm test             # CLI unit tests, plus a check that the CLI and the app accept the same files
node e2e/vitals.e2e.cjs        # from the repo root; needs Playwright with Chromium
node e2e/teleconsult.e2e.cjs   # video consultations, care-team meetings and the AI notetaker (fake camera and microphone)
node e2e/website.e2e.cjs       # practice websites: builder, templates, booking from the page, publishing
```
