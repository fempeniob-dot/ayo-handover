# AYO practice website: architecture template

Every doctor and therapist in the AYO network can publish a practice website from **My website** in the app.
Two templates share one structure:

- **Clinic white:** white page with AYO red for actions and the recovery line.
- **AYO red:** the inverse, with an AYO red page, white type and white buttons.

## Sections, in order
Required sections can't be hidden. Clinicians can reorder the sections between Introduction and Contact.

| # | Section | Required | Purpose | Details needed |
|---|---|---|---|---|
| 1 | Introduction | Yes | Who you are and what you help with, in the first screen. Carries the **AYO certified MD / PT / OT** badge and the main booking button. | Name and title (from the AYO profile), headline, 1–2 sentence introduction, languages, years in practice, portrait (optional; initials otherwise) |
| 2 | About | No | Why patients can trust you | Short biography; how you work with patients and families |
| 3 | Services | Yes | What patients can book | Per service: name, one-line description, minutes, and online, clinic or home visit |
| 4 | Conditions | No | Patients recognise their own problem | Conditions treated, in patients' words |
| 5 | Booking | Yes | Turns a visit into an appointment request | Doctors: open slots from their AYO consultation hours. Therapists: service, barangay, preferred day and time of day. Patient: name, PH mobile number, reason, privacy consent |
| 6 | Credentials | Yes | Proof of qualification | PRC licence (verified by AYO), education and training, affiliations, memberships, plus the AYO certified seal |
| 7 | Location and hours | Yes | Where and when | Clinic name and address (doctors), service areas from the profile (therapists), hours one per line |
| 8 | Questions | No | Fees, PhilHealth and HMOs, what to prepare | 2–5 questions and answers |
| 9 | Contact and footer | Yes | Reaching the practice | Clinic phone, email (optional), the 911 reminder, the Data Privacy Act note, and the "Part of the AYO care network" mark |

## Design rules
- **Type:** Inter only (AYO brand). The person's name is the display element (up to 92px, weight 600, tight tracking). Body text is 17/1.6, with lines under 65 characters.
- **Colour:**
  - *Clinic white:* #FFFFFF page, #1D2027 ink, #5F6673 secondary, #D92D3E accent, #B42332 text on blush, #FBF1F2 booking panel.
  - *AYO red:* #C42538 page, white ink, #A81E2F booking panel.
  - All text passes WCAG AA.
- **Layout:** left-aligned. Each section is a narrow heading column next to a wide content column, divided by hairlines rather than cards.
- **Motion:** one moment only. The AYO recovery curve draws across the hero and lands on a dot, and doesn't move at all for anyone with reduced motion turned on.
- **Phone:** a small portrait arch above the name; the day chips scroll sideways; the booking button stays in the header.

## How booking works
The page runs in an iframe and sends each request to the app (`postMessage`, accepted only from the builder preview or the public view). It lands in **My website → Booking requests**, and the clinician gets a notification. In this prototype the sites and requests stay in the browser. The address `ayo.health/<name>` is a preview of where the site would live.
