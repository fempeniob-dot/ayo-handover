# AYO Project — Conversation Transcript for Claude

**Purpose:** Transfer the product, design, business-model, and market-research context from this ChatGPT conversation into Claude.

**Coverage:** This transcript captures the user-visible messages in this conversation, in chronological order. It does not include private system instructions, hidden reasoning, or raw tool-call payloads. Some citations are retained as the original ChatGPT reference markers; they are not guaranteed to open outside ChatGPT.

---

# 1. Initial AYO redesign request

## User

`/skills /frontend-design:frontend-design /zizi-skills:design-guide /ui-ux-pro-max` use these skills into creating the design.

First create a prompt based on the knowledge of your skills so that I can use it to prompt in Fable 2. It has to be comprehensive and minimalistic, logical, UI, for AYO's use case.

I want you to recreate this app, but this time, I want it to be minimalistic.

The icons are minimalistic, keep the branding of the red, white. Clean glassmorphic design gradient. To improve the UX.

Also improve the animation when opening the app, using `/remotion:remotion-create` just like that of a Pixar film. A as the legs, Y is the body of the person then O is the head, make it do something related to physical therapy. Make it look like a smart animation.

Also improve the app architecture, UI/UX.

Make sure that it has 3 user perspectives:

1. Patient login view.
2. Doctor referrer view to check the charts and comments and verify.
3. PT or care provider for the health records.

Remove the "EHR" in the app, as it is already given.

Also give suggestions for other features that need to be done to improve the app for its use case. Loop until you have improved your result to 10 out of 10.

The records,

## Assistant (progress note)

I’ll structure this as a single Fable 2 master prompt covering the three role-based experiences, the AYO visual system, the animated opening, records and workflows, app architecture, and a concrete feature roadmap. I’ll also check which design and motion skills are actually available before incorporating them.

## Assistant (skill availability note)

The specifically named slash-skill packages were not available in the current skill registry, so I cannot claim to have executed them. The prompt below incorporates the relevant disciplines: frontend design, design systems, UX architecture, accessibility, healthcare workflows, and Remotion-style motion design.

## Assistant (design framing)

The key design decision is to build AYO as a **three-sided healthcare coordination platform**, not simply a patient-facing health app. The patient, referring physician, and physical therapist/care provider each need a different dashboard, permissions, and workflow while sharing one connected patient record.

The redesign should make the experience feel like a premium healthcare product: minimal, calm, intelligent, and trustworthy, with AYO's red-and-white identity preserved.

## Assistant — Fable 2 master prompt

# AYO — COMPLETE PRODUCT REDESIGN MASTER PROMPT

## ROLE

Act as a world-class multidisciplinary product team consisting of:

- Principal Product Designer
- Senior UI/UX Designer
- Healthcare UX Specialist
- Design Systems Architect
- Senior Frontend Engineer
- Full-Stack Application Architect
- Motion Designer specializing in Remotion
- Accessibility and Usability Specialist

Your task is to completely redesign and improve the existing AYO healthcare application.

Think like a product team building a premium healthcare technology platform, not someone simply making an attractive dashboard.

The result must be visually sophisticated, functionally logical, minimalistic, responsive, and scalable.

Do not simply apply a new theme to the existing application. Reevaluate the entire user experience, navigation, information architecture, workflows, and component system.

---

# 1. PRODUCT CONTEXT

AYO is a healthcare coordination platform initially designed for the Philippine healthcare market, beginning with Cebu City.

It connects three primary stakeholders:

1. Patients who require home-based healthcare and physical therapy.
2. Referring physicians who refer patients and verify clinical information.
3. Physical therapists and healthcare providers who receive referrals, assess patients, deliver treatment, and document clinical progress.

The platform should establish a continuous healthcare workflow:

**Patient onboarding → Physician referral → Clinical verification → Provider assignment → Initial assessment → Treatment → Progress monitoring → Discharge/reporting.**

The application should have one centralized patient identity and connected health record, with different interfaces depending on the authenticated user's role.

The application is NOT three disconnected products. It is one interconnected healthcare platform with three specialized experiences.

Existing project reference: https://ayo-health.netlify.app/

Inspect the existing application, its available source code, assets, routes, data structures, and existing records before implementing changes.

Preserve useful existing functionality, business logic, and records. Improve their organization rather than unnecessarily replacing them.

Do not delete or corrupt existing patient records.

---

# 2. DESIGN DIRECTION — AYO DESIGN LANGUAGE

## Overall visual identity

Preserve AYO's recognizable RED AND WHITE branding.

The visual direction should combine:

- Minimalism
- Premium healthcare technology
- Subtle glassmorphism
- Soft gradients
- Spacious layouts
- Clean typography
- Intuitive navigation
- Elegant micro-interactions

The interface should feel like a combination of the clarity of Apple Health, the usability of Linear, and the polish of a premium modern healthcare SaaS platform.

Do not copy their interfaces. Use their design discipline as inspiration.

## Color system

Use the existing AYO brand red if available in the project assets.

Otherwise establish this accessible palette:

- Primary: `#D92D3E`
- Deep red: `#B42332`
- Soft red: `#FFF0F1`
- Main background: `#F8F9FB`
- Surface: `#FFFFFF`
- Primary text: `#20242C`
- Secondary text: `#737B88`
- Borders: `#E9EBF0`
- Success: `#16A36A`
- Warning: `#D99A28`
- Information: `#377DB5`

Use red strategically for primary actions, active states, important indicators, and brand accents.

White should dominate the interface.

## Glassmorphism and gradients

Introduce sophisticated glassmorphic elements:

- Translucent white surfaces.
- Subtle backdrop blur.
- Thin, low-contrast borders.
- Soft shadows.
- Gentle red-to-coral gradients.
- Delicate light reflections.

Use glassmorphism selectively for prominent summary cards, onboarding screens, overlays, and floating interface elements.

Do not apply blur to every component.

Dense clinical records, tables, forms, and charts must remain highly readable.

Avoid excessive gradients, shadows, decorative elements, and unnecessary visual effects.

## Typography

Use a modern, highly readable font such as Inter.

Establish a consistent hierarchy:

- Large, restrained page headings.
- Medium-weight section titles.
- Clear labels and supporting information.
- Readable clinical documentation.
- Consistent numerical formatting.

Avoid excessively large typography and inconsistent font weights.

## Icons

Use a consistent minimalist outline icon system such as Lucide.

Icon requirements:

- Thin, consistent strokes.
- Simple geometric shapes.
- Consistent visual dimensions.
- No random icon styles.
- No emoji icons.
- No unnecessarily decorative illustrations.

Icons should communicate functionality immediately.

## Layout and spacing

Follow an 8-point spacing system.

Use:

- Generous whitespace.
- Consistent alignment.
- 12–16px card corner radii.
- Clean dividers.
- Predictable component spacing.
- Carefully controlled information density.

Avoid excessive cards within cards.

Every screen should have one clear primary action and a visible information hierarchy.

---

# 3. THREE USER EXPERIENCES

Build three distinct role-based interfaces.

The navigation, dashboard information, permissions, and available actions must change depending on the authenticated user's role.

## A. PATIENT EXPERIENCE

The patient experience must be friendly, simple, reassuring, and mobile-first.

Patients should not feel like they are navigating hospital administration software.

### Authentication and onboarding

Create:

- Patient login.
- Account registration.
- Secure verification.
- Profile setup.
- Consent and privacy acknowledgment.
- Basic medical information.
- Address and contact information.
- Emergency contact.
- Healthcare goals.

Use a clean onboarding process with minimal steps.

### Patient dashboard

Create a personalized home screen containing:

1. Welcome message.
2. Current referral or treatment status.
3. Upcoming appointment.
4. Assigned physical therapist.
5. Treatment progress.
6. Personal care goals.
7. Recent updates.
8. Important notifications.

Use a prominent status progression:

Referral Received → Under Review → Provider Assigned → Treatment Active → Completed.

Make the patient's next action obvious.

### Patient navigation

Use a simple bottom navigation system:

- Home
- Appointments
- My Care
- My Records
- Profile

### Patient features

Include:

- View assigned healthcare provider.
- View treatment plan.
- View upcoming appointments.
- Appointment confirmation and rescheduling requests.
- View released clinical reports.
- View progress and completed sessions.
- Access assigned exercise programs.
- Mark home exercises as completed.
- Receive reminders.
- Upload relevant documents.
- Communicate securely with the care team.
- Manage profile and consent.

Use patient-friendly language rather than complicated clinical terminology.

Do not expose internal clinician notes or restricted information.

## B. REFERRING PHYSICIAN EXPERIENCE

This is a professional clinical workspace.

The physician needs to efficiently review referrals, inspect relevant patient information, add comments, and verify cases.

Prioritize accuracy, visibility, and efficient decision-making.

### Physician dashboard

Create an overview showing:

- Total referrals.
- Pending verification.
- New referrals.
- Cases requiring additional information.
- Approved referrals.
- Active patient cases.
- Recently updated cases.

Include clear charts and compact analytics.

### Referral management

Create a centralized referral inbox.

Use distinct statuses:

- New
- Under Review
- Awaiting Information
- Verified
- Assigned
- In Progress
- Completed
- Declined

Allow physicians to:

- Open a referral.
- Review patient information.
- Inspect relevant medical history.
- Review uploaded documents.
- Examine clinical charts.
- Read existing comments.
- Add review comments.
- Request additional information.
- Verify or reject referrals.
- Track the referral lifecycle.

### Patient clinical profile

Create a structured patient review interface containing:

- Patient information.
- Referral reason.
- Relevant medical history.
- Existing diagnoses as documented.
- Clinical observations.
- Previous assessments.
- Existing treatment information.
- Relevant attachments.
- Referral timeline.
- Comments and clinical updates.

Present charts in a clean and understandable format.

Use simple trend visualizations instead of unnecessarily complicated medical dashboards.

### Referral creation

Allow physicians to submit referrals with:

- Patient information.
- Clinical indication.
- Diagnosis or referral reason.
- Relevant history.
- Precautions.
- Functional limitations.
- Requested services.
- Treatment objectives.
- Supporting documents.
- Preferred care arrangements.

Provide validation and prevent incomplete submissions.

## C. PHYSICAL THERAPIST / CARE PROVIDER EXPERIENCE

This is the primary clinical operations workspace.

The interface should help providers manage their caseload, assess patients, document sessions, and track outcomes.

### Provider dashboard

Include:

- Today's appointments.
- Assigned patients.
- New referrals.
- Pending assessments.
- Active treatment plans.
- Documentation awaiting completion.
- Recently completed sessions.
- Upcoming follow-ups.

Prioritize the provider's daily tasks.

### Provider navigation

Use a professional sidebar:

- Overview
- My Patients
- Referrals
- Schedule
- Clinical Records
- Treatment Programs
- Messages
- Reports
- Settings

### Patient management

Each patient must have a dedicated clinical workspace.

Organize the interface into clear sections:

1. Patient Overview
2. Medical History
3. Initial Assessment
4. Clinical Records
5. Treatment Plan
6. Session Reports
7. Progress Tracking
8. Attachments
9. Care Team

### Clinical documentation

Build structured documentation capabilities.

Include:

- Initial assessment.
- Subjective findings.
- Objective findings.
- Assessment.
- Plan.
- Pain scores.
- Range of motion.
- Muscle strength.
- Functional measurements.
- Relevant observations.
- Treatment interventions.
- Home exercise recommendations.
- Progress notes.
- Discharge summaries.

Use a structured SOAP documentation format where appropriate.

Allow providers to save drafts, complete documentation, and review previous entries.

Clinical records must have timestamps, authorship, and an appropriate amendment history.

### Treatment and progress tracking

Create an intuitive treatment dashboard with:

- Baseline measurements.
- Current measurements.
- Treatment goals.
- Completed sessions.
- Upcoming sessions.
- Progress charts.
- Exercise adherence.
- Progress reports.

Show meaningful changes over time.

Never fabricate clinical measurements or automatically present unverified AI-generated conclusions as clinical facts.

---

# 4. SHARED HEALTH RECORD ARCHITECTURE

The three user experiences must connect to the same underlying patient record.

Do not create duplicate patient profiles for each role.

Organize the record structure around:

- Patient identity.
- Referrals.
- Clinical history.
- Assessments.
- Treatment plans.
- Clinical goals.
- Appointments.
- Treatment sessions.
- Progress notes.
- Supporting documents.
- Provider assignments.
- Physician comments.
- Communications.
- Consent records.
- Activity and access history.

Every record must maintain appropriate ownership, timestamps, and relationship to the patient.

Implement a chronological patient timeline that allows authorized users to understand what has happened throughout the patient's care journey.

Access must be role-based:

- Patients can access their own permitted records.
- Referring physicians can access relevant records for their referral and care relationship.
- Assigned providers can access information necessary for treatment.
- Administrators receive appropriately controlled operational access.

Include audit trails and prevent unauthorized access.

IMPORTANT: Remove the term "EHR" entirely from the user interface, navigation, labels, and product presentation.

Use:

- My Records for patients.
- Clinical Records for clinicians.
- Patient History where appropriate.

The underlying record infrastructure is already understood. Do not present it as a separate product feature.

---

# 5. APPLICATION ARCHITECTURE

Reorganize the application around reusable, modular functionality.

Avoid a monolithic structure or duplicated components.

Create clear architectural domains:

- Authentication and Identity
- Role and Permission Management
- Patient Management
- Referral Management
- Clinical Records
- Assessments
- Treatment Plans
- Appointments and Scheduling
- Session Documentation
- Communication
- Notifications
- Reporting and Analytics
- File Management
- Audit and Security

Use a shared component library and centralized design tokens.

Keep business logic separate from presentation components.

Preserve the existing technology stack unless there is a strong technical reason to change it.

Implement:

- Protected routes.
- Role-based authorization.
- Reusable forms and validation.
- Centralized data access.
- Consistent API handling.
- Reusable charts and tables.
- Responsive components.
- Clear error handling.
- Loading and empty states.
- Secure file handling.

Do not expose sensitive patient information in logs or unauthorized views.

Apply appropriate privacy and security safeguards for Philippine healthcare information.

---

# 6. APP OPENING ANIMATION — AYO IDENTITY

Create a memorable, high-quality opening animation using Remotion-style motion design.

The AYO logo itself must become a human character.

The concept:

- A = The legs.
- Y = The torso and body, including the arms.
- O = The head.

The three letters should intelligently transform into a recognizable human figure.

### Animation storyboard

**SCENE 1 — LOGO REVEAL**

A clean white background appears with a soft red ambient gradient.

The letters of AYO begin appearing through elegant motion.

The O gently moves into position as the character's head.

The Y unfolds into the person's torso and arms.

The A separates into two connected legs.

The viewer should immediately understand that the AYO logo has transformed into a human figure.

**SCENE 2 — MOVEMENT**

The character performs a controlled physical therapy movement.

Suggested movement: a gentle sit-to-stand transition followed by a balanced standing position and a small controlled arm extension.

The legs bend naturally at the knees.

The torso maintains proper alignment.

The arms extend for balance.

The head follows the body's movement.

The movements should be smooth, anatomically coherent, and intentional.

**SCENE 3 — BRAND REVEAL**

The person completes the movement.

The character transitions naturally back into the AYO wordmark.

A subtle red gradient highlight travels across the logo.

Display the AYO brand identity.

The tagline appears:

**"Move Better. Live Better."**

Transition smoothly into the login screen.

### Animation quality

Use high-quality character animation principles:

- Anticipation.
- Follow-through.
- Natural easing.
- Secondary motion.
- Smooth shape morphing.
- Soft shadows.
- Subtle ambient lighting.
- Controlled depth.
- Cinematic composition.

The result should have the polish and warmth of a premium animated family film, while maintaining an original AYO character identity.

Do not make it childish, exaggerated, or cartoonishly playful.

Use Remotion to create a reusable animation composition if supported.

The animation should take approximately 2–3 seconds.

Include a reduced-motion alternative and avoid delaying access to the application.

The logo must remain recognizable throughout the transformation.

---

# 7. MOTION AND MICRO-INTERACTIONS

Improve the entire application with restrained, purposeful animations.

Examples:

- Smooth page transitions.
- Subtle dashboard card entrances.
- Animated chart transitions.
- Interactive hover states.
- Smooth sidebar transitions.
- Button feedback.
- Modal and drawer animations.
- Loading skeletons.
- Progress indicators.
- Gentle notification transitions.
- Clear success and error feedback.

Animation must communicate state changes or guide attention.

Never animate elements simply for decoration.

Prioritize performance and accessibility.

---

# 8. RESPONSIVE DESIGN

Design mobile-first, but provide fully optimized desktop and tablet experiences.

**PATIENTS:**
- Primarily mobile.
- Bottom navigation.
- Large touch targets.
- Simple information hierarchy.

**PHYSICIANS:**
- Desktop and tablet optimized.
- Efficient referral management.
- Professional clinical dashboard.
- Easy chart and document review.

**PHYSICAL THERAPISTS:**
- Responsive clinical workspace.
- Optimized for tablet use during patient visits.
- Efficient documentation.
- Easy access to patient records.

Make all layouts responsive without simply shrinking the desktop interface.

---

# 9. FEATURES TO ADD TO IMPROVE AYO

Evaluate these features and implement those that fit the current scope and architecture.

### Priority 1 — Essential

1. Referral lifecycle tracking.
2. Unified patient timeline.
3. Digital referral verification.
4. Appointment scheduling.
5. Secure patient-provider communication.
6. Structured clinical documentation.
7. Treatment progress monitoring.
8. Role-based access and audit trails.
9. Patient notifications.
10. Downloadable clinical reports.

### Priority 2 — High-value improvements

1. Home Exercise Program (HEP) library with exercise demonstrations.
2. Patient exercise adherence tracking.
3. Automated appointment reminders.
4. Provider availability and assignment management.
5. Patient progress reports.
6. Digital consent and signatures.
7. No-show and cancellation tracking.
8. Referral performance analytics.
9. Provider workload dashboard.
10. Care coordination tools.

### Priority 3 — Future development

1. Tele-rehabilitation.
2. AI-assisted clinical documentation.
3. Patient-provider matching.
4. Integrated billing and payment tracking.
5. Healthcare organization partnerships.
6. Clinic and diagnostic provider integrations.
7. Outcome-based analytics.
8. Advanced scheduling and route optimization for home visits.

AI must remain an assistant, not an autonomous clinician. Any AI-generated clinical documentation or summaries must be clearly identified and reviewed by an authorized healthcare professional.

---

# 10. FUNCTIONALITY REQUIREMENTS

Do not build a collection of static screens.

The prototype must demonstrate real interactions wherever the environment supports them.

Implement:

- Login and role-based routing.
- Working navigation.
- Functional search and filtering.
- Interactive charts.
- Referral review actions.
- Comment submission.
- Patient profile navigation.
- Record viewing.
- Appointment management.
- Session documentation.
- Form validation.
- Notifications.
- Modal and drawer interactions.
- Save, edit, and confirmation states.

Use synthetic demonstration data when actual data is unavailable.

Clearly distinguish demo data from real patient records.

Do not invent clinical records or overwrite existing production data.

Provide realistic empty, loading, success, error, and unauthorized states.

---

# 11. QUALITY ASSURANCE — ITERATE UNTIL 10/10

Do not consider the task complete after the first generation.

Perform multiple internal design and implementation review passes.

### Pass 1 — Product audit

Inspect existing pages, components, architecture, assets, records, and workflows.

Identify redundant functionality, poor navigation, visual inconsistencies, and UX bottlenecks.

### Pass 2 — Design architecture

Establish the shared design system, navigation structure, responsive layouts, role-based permissions, and reusable components.

### Pass 3 — Implementation

Build the three role experiences and connect their workflows to the shared patient record structure.

### Pass 4 — Interaction and animation

Implement functional interactions, appropriate transitions, and the AYO logo animation.

### Pass 5 — UX audit

Test the application from all three perspectives.

**PATIENT TEST:**
Can a patient log in, understand their current care status, check their appointments, and access their permitted records easily?

**PHYSICIAN TEST:**
Can a referring physician open a referral, review the patient's relevant charts, read and add comments, and verify or request additional information?

**PROVIDER TEST:**
Can a physical therapist open an assigned patient, review relevant history, document an assessment, record a treatment session, and monitor progress?

### Pass 6 — Final refinement

Evaluate:

- Visual consistency.
- Information hierarchy.
- Navigation clarity.
- Number of unnecessary interactions.
- Accessibility.
- Responsive behavior.
- Performance.
- Component consistency.
- Clinical workflow logic.
- Data security.
- Animation quality.

Remove clutter and unnecessary UI elements.

Fix every obvious layout inconsistency, broken interaction, and confusing workflow.

Use WCAG 2.2 AA accessibility principles, including sufficient contrast, keyboard access, and clear focus states.

---

# 12. FINAL DESIGN PRINCIPLES

The final AYO application must communicate:

1. Trust — healthcare information must feel secure and organized.
2. Simplicity — each user sees only what they need.
3. Intelligence — information is structured around meaningful healthcare workflows.
4. Continuity — patient information follows the complete referral-to-treatment journey.
5. Accessibility — the application is easy to use across different levels of technical ability.
6. Professionalism — physicians and healthcare providers should feel comfortable using it in their daily work.
7. Scalability — the architecture should support additional healthcare providers, organizations, and future services.

Avoid generic AI-generated SaaS dashboard aesthetics.

Do not overcrowd the interface.

Do not sacrifice usability for visual effects.

Do not introduce unnecessary features just to make the application look sophisticated.

Make every screen intentional.

## FINAL OBJECTIVE

Deliver a complete, cohesive, minimalistic, premium AYO healthcare application with three distinct user experiences operating on one connected patient record system.

Preserve the AYO red-and-white identity.

Use elegant glassmorphism and subtle gradients.

Use minimalist icons.

Create the animated AYO human logo using A as the legs, Y as the body, and O as the head.

Improve the architecture, navigation, clinical workflows, accessibility, and overall user experience.

The final result should look and behave like a professionally designed healthcare technology product ready for product testing — not a generic dashboard template or a static design mockup.

Prioritize functional correctness, clinical workflow clarity, and excellent user experience over decorative complexity.

## Assistant — additional AYO recommendations

Beyond the redesign, five additional features were recommended because they improve healthcare coordination rather than merely adding screens:

1. **Unified patient journey:** One chronological timeline showing referral, verification, assessment, appointments, treatment, comments, and discharge. This should be the backbone of AYO.
2. **Home Exercise Program:** Therapists assign exercises, patients follow video demonstrations, and completion is tracked. This creates continuity between home visits.
3. **Provider matching and scheduling:** Match referrals with available therapists based on location, specialization, availability, and service requirements.
4. **Outcome measurement system:** Track baseline versus current pain, range of motion, strength, functional ability, and treatment goals. This makes progress measurable.
5. **Referral network intelligence:** Track referral volume, physician activity, provider capacity, case completion, and referral conversion.

The recommended architecture was summarized as: **One patient. One connected record. Three experiences.** Each role sees the appropriate information and actions according to authorization. No duplicated patient records.

---

# 2. NP Collaborator business model research and AYO adaptation

## User

I want you to study, https://npcollaborator.com/ and their business model. I want to copy it, but instead of NPs it's PTs and OTs.

## Assistant (research scope note)

I’ll examine NPCollaborator’s public website, its offerings, target customers, revenue model clues, and operating workflow. Then I’ll translate the model into an AYO version for physical therapists (PTs) and occupational therapists (OTs), distinguishing what can be adapted from what would need to change for the Philippine market.

## Assistant — strategic analysis: NP Collaborator → AYO

The business model worth adapting is a **two-sided healthcare professional marketplace combined with a managed services business**.

NP Collaborator is not simply a directory of doctors. It helps nurse practitioners find, evaluate, and establish ongoing relationships with collaborating physicians. Physicians can create profiles, set their rates, receive matches, schedule interviews, and earn recurring income.

Its business model has four important components:

1. **Marketplace:** A searchable network of verified healthcare professionals.
2. **Matching:** Connect professionals according to specialty, requirements, location, and availability.
3. **Recurring revenue:** Monthly collaboration arrangements rather than relying exclusively on one-time transactions.
4. **Practice enablement:** Additional services and partners for credentialing, compliance, billing, and business growth.

The website advertises physician plans starting at $424 per month, lists physician examples from $449 to $650 per month, and promotes a 30-day satisfaction guarantee. These are publicly advertised prices, not verified financial results or proof of the company's actual revenue.

### 2.1 How their business works

**Demand side:** Nurse practitioners need a collaborating physician to support their practice.

**Marketplace:** NP Collaborator facilitates profiles, verification, matching, interviews, agreements, and payments.

**Supply side:** Collaborating physicians provide collaboration services and receive recurring compensation.

**Additional revenue opportunities:** Compliance support, practice development, billing support, and partner network services.

An important detail: both sides participate in the transaction. The NP searches and selects; the physician sets rates and can accept or decline after an interview. The platform facilitates the relationship and supports its administration.

### 2.2 The AYO equivalent

Recommended positioning:

**AYO Professional Network — A healthcare marketplace and practice-enablement platform for PTs and OTs.**

Proposed value proposition: Help physical and occupational therapists grow their practices, access qualified patient referrals, manage their caseloads, and collaborate with physicians through one platform.

The important difference is the problem being solved. NP Collaborator solves a physician-collaboration requirement that exists in certain US practice environments. PTs and OTs in the Philippines do not have an identical business or regulatory relationship. AYO should not simply replace MDs with therapists and reproduce the same contractual arrangement.

Instead, the core offering should be professional network access, patient acquisition, referral management, and practice enablement.

### 2.3 Proposed AYO ecosystem

Four interconnected sides:

- **Patients:** Find trusted PT/OT providers and receive home-based care.
- **Physicians:** Refer patients, monitor referrals, and review progress.
- **PTs:** Access referrals, manage schedules, and grow their practices.
- **OTs:** Access suitable clients, manage care, and track functional outcomes.

The AYO platform provides marketplace, practice management, referral management, scheduling, clinical records, payments, and analytics.

Business partners could include rehabilitation clinics, hospitals, senior-care facilities, insurance partners, training providers, and healthcare organizations.

### 2.4 How AYO should make money

Recommended hybrid model, with recurring subscriptions as the foundation.

**Revenue stream 1: PT/OT membership**

Illustrative tiers:

- Free: Professional profile, credential verification, basic network listing.
- Professional: Referral inbox, scheduling, patient management, clinical documentation, reports, and analytics.
- Practice: Multiple therapists, staff accounts, clinic management, and team analytics.
- Enterprise: Hospital, rehabilitation center, and healthcare organization integrations.

The subscription must provide actual operational value, not merely the possibility of receiving referrals.

**Revenue stream 2: Transaction fees**

AYO could facilitate patient bookings and payments. Example flow: patient books a home PT session; PT accepts; service occurs; payment is collected; AYO deducts a clearly disclosed platform or administrative fee; provider receives the remaining amount.

Avoid paying physicians per referral or creating incentives that could compromise clinical independence. Have Philippine healthcare counsel review referral-related fees, provider agreements, and payment structures.

**Revenue stream 3: Practice enablement**

Potential offerings:

- Practice setup.
- Website and professional profile.
- Marketing and patient acquisition packages.
- Billing and collections support.
- Continuing professional development partnerships.
- Equipment and supplies partnerships.
- Clinic management software subscriptions.

NP Collaborator publicly identifies practice formation, insurance credentialing, billing, and coaching partners. AYO can develop the equivalent rehabilitation-focused ecosystem.

**Revenue stream 4: Institutional contracts**

Potential customers:

- Hospitals.
- Rehabilitation clinics.
- Senior care facilities.
- Home healthcare organizations.
- Pediatric therapy centers.
- Corporate healthcare providers.

They could pay for centralized network access, referral management, provider capacity, documentation, and reporting.

### 2.5 PT/OT marketplace

Each PT and OT should have a searchable professional profile.

PT profile fields:

- Full name and verified PRC credentials.
- Clinical specialties.
- Orthopedic rehabilitation.
- Neurological rehabilitation.
- Geriatric rehabilitation.
- Sports rehabilitation.
- Postoperative rehabilitation.
- Pediatric physical therapy.
- Service coverage.
- Home-based or clinic-based availability.
- Session pricing.
- Available appointment slots.
- Professional experience.

OT profile fields:

- Pediatric occupational therapy.
- Sensory and functional rehabilitation.
- Activities of daily living.
- Neurological rehabilitation.
- Developmental rehabilitation.
- Cognitive and functional skills.
- Home, clinic, or school-based service settings, as appropriate.
- Service coverage and availability.

Providers should set their own availability and service rates.

Matching criteria should include location, specialty, age group, service type, availability, qualifications, and patient budget.

### 2.6 Legal and operational differences

This needs attention before launching the commercial model.

In the Philippines, the existing Physical and Occupational Therapy Law, RA 5680, contains physician-prescription language in Section 12. Occupational therapy also has a more recent specific regulatory framework under RA 11241, which describes OT intervention upon referral and recognizes a broad range of practice settings. The exact current requirements should be confirmed with PRC, relevant professional organizations, and Philippine healthcare counsel.

For AYO:

- Verify professional licenses and credentials before activating provider profiles.
- Capture and retain appropriate referral or prescription documentation.
- Make physician-to-provider communication part of the workflow.
- Keep clinical decision-making with licensed professionals.
- Use appropriate consent and access controls for patient records.

Health information is sensitive personal information under the Philippine Data Privacy Act of 2012, RA 10173.

### 2.7 What to launch first

1. **Build the supply network:** Recruit and verify PTs and OTs. Create their professional profiles, service areas, schedules, and rates.
2. **Establish referral partnerships:** Onboard physicians, hospitals, clinics, and rehabilitation centers. Give them a simple referral portal.
3. **Acquire patients:** Launch patient discovery, appointment requests, and home-based care coordination.
4. **Monetize:** Introduce professional subscriptions, organizational contracts, and carefully structured booking services.
5. **Scale:** Expand service coverage, establish more partnerships, and introduce practice-enablement services.

### 2.8 KPIs

Measure:

- Verified providers.
- Active providers.
- Referral volume.
- Referral acceptance rate.
- Time to provider assignment.
- Referral-to-booking conversion.
- Completed sessions.
- Repeat referrals.
- Provider subscription conversion.
- Monthly recurring revenue.
- Patient retention.

### 2.9 Product positioning

Recommended product architecture:

- **AYO Care:** Patient discovery, appointments, treatment, and progress.
- **AYO Network:** Professional marketplace, provider matching, and referrals.
- **AYO Practice:** Practice management, scheduling, records, analytics, and business growth.

The strongest competitive advantage will be the network itself: verified providers, referring physicians, patient relationships, clinical history, and the operational infrastructure connecting them.

The recommendation was to preserve the three existing user experiences (patient, referring physician, PT/OT) and add a fourth internal **AYO Network Administrator** experience to manage professional verification, subscriptions, provider onboarding, disputes, network health, and commercial performance.

---

# 3. Physician compensation and patient referrals

## User

So the doctors earn when they refer a patient right?

## Assistant

No. **NP Collaborator's physicians earn money primarily by providing ongoing physician-collaboration services to Nurse Practitioners, not by referring patients.**

The distinction:

| NP Collaborator | AYO |
|---|---|
| NP pays collaborating physician | PT/OT or organization pays AYO for platform services |
| Physician provides ongoing collaboration | Physician refers patients based on clinical judgment |
| Physician receives recurring collaboration compensation | PT/OT receives payment for actual treatment services |

**Important for AYO in the Philippines:** Physicians should not receive a commission for referring patients. The Philippine Medical Association's Code of Ethics expressly prohibits physicians from receiving referral commissions, including arrangements involving third parties and allied health professionals.

Recommended model:

- AYO earns from PT/OT professional subscriptions.
- AYO earns from clinic and hospital subscriptions.
- AYO earns from practice management services.
- AYO earns from legitimate platform and administrative fees.
- PTs and OTs earn from delivering actual healthcare services.
- Physicians can separately receive compensation for legitimate clinical services they actually perform, under appropriate agreements.

**The business model should monetize the healthcare network, not the act of referring a patient.**

---

# 4. Consolidating the AYO strategy into one file

## User

Create all of these into 1 file.

## Assistant (progress note)

I’ll consolidate the AYO redesign brief, the NP Collaborator business-model adaptation, the three role-based workflows, monetization strategy, feature roadmap, and the physician-referral compensation distinction into one structured document. I’ll make it a shareable PDF.

## Assistant (scope clarification)

The combined draft includes the NP Collaborator business-model analysis and the relevant Philippine legal references. One clarification is explicit: NP Collaborator's physician compensation is for an ongoing collaboration arrangement with the NP, not a payment each time a patient is referred. For AYO, the recommended model monetizes provider tools, practice services, and organizational subscriptions—not physician referral commissions.

## Assistant — deliverable

Completed: **AYO Product, Marketplace & Business Strategy**, a consolidated 17-page PDF.

[Download the complete AYO Strategy & Fable 2 Design Brief](sandbox:/mnt/data/AYO_Strategy_and_Fable2_Design_Brief.pdf)

The PDF includes the NP Collaborator business-model analysis, AYO's PT/OT marketplace strategy, monetization, three user experiences, shared-record architecture, feature roadmap, Philippine regulatory considerations, and the complete Fable 2 master prompt.

---

# 5. Philippine market research, TAM/SAM/SOM, scaling, SWOT, and year-one KPIs

## User

I want you to do a market research regarding this market in the Philippines, what is the total attainable market?

How do we scale? Horizontally or vertical? What's the SWOT analysis. What are the numbers, and KPIs to hit within the first year. What are the hurdles?

## Assistant — market research overview

# AYO Philippines: Market Research & Growth Strategy

**Market assessment date:** November 14, 2026

**Recommendation:** Vertical-first.

AYO has a meaningful opportunity in the Philippine rehabilitation market, particularly in the gap between referring physicians, independent therapists, clinics, and patients who need physical or occupational rehabilitation.

AYO should not initially compete as a general healthcare marketplace. It should become the operating and referral network for rehabilitation care, starting with PTs and OTs.

Three reasons were identified:

1. PRC recorded 16,956 physical therapists and 3,164 occupational therapists with valid professional identification cards at the end of 2024 — approximately **20,120** professionals before accounting for actual practice activity.
2. The 2020 census recorded 8.47 million Filipinos with at least one functional difficulty, including 1.90 million with difficulty walking or climbing steps. These are potential rehabilitation-related populations, not confirmed paying patients.
3. PhilHealth has established a physical medicine and rehabilitation benefits package, including PT and OT services. Its June 2026 accreditation listing showed 46 PT and 27 OT contracted facilities.

The commercial opportunity is not just selling appointments. It is providing infrastructure that helps rehabilitation professionals receive, manage, document, and grow their patient caseloads.

## 5.1 How big is the Philippine market?

The market should be measured through two separate markets:

- **Rehabilitation services market:** Money already being spent on rehabilitation.
- **Rehabilitation technology market:** Money PTs, OTs, and healthcare organizations could spend on AYO subscriptions and services.

AYO will not capture the entire value of rehabilitation treatments. It captures a portion through software subscriptions, institutional contracts, and legitimate platform services.

### National rehabilitation services market

The research used the PSA's 2025 Philippine National Health Account. It cited total current health expenditure of approximately ₱1.73 trillion and rehabilitative care at 1.7%.

Calculation:

`₱1.73 trillion × 1.7% = approximately ₱29.4 billion`

This is a broad rehabilitation expenditure category. It includes more than the PT/OT services AYO will target, so it is a market-size reference, not AYO's directly capturable revenue.

### Number of professionals available

PRC official registration data as of December 31, 2024:

| Profession | Registered | Valid PRC ID |
|---|---:|---:|
| Physical therapists | 38,848 | 16,956 |
| Occupational therapists | 5,770 | 3,164 |
| **Combined** | **44,618** | **20,120** |

The ratio is approximately 5.36 PTs for every OT in this registered-active-ID count.

Implications:

1. PTs should be the initial volume engine.
2. OTs should be a specialized network where availability, matching, and provider retention matter more.

Valid PRC IDs do not mean all 20,120 professionals are actively accepting patients in the Philippines. Some may be outside the country, in non-clinical roles, or not actively practicing. Actual available supply needs to be established.

The workforce pipeline also shows constraints. PRC data cited by EDCOM 2 show 8,060 PT and 2,014 OT licensure examination passers between 2021 and 2025. Separately, 262 of 395 authorized OT positions in DOH hospitals were vacant in September 2026, or 66%.

### Patient demand indicators

| Indicator | Number |
|---|---:|
| People aged 60+ in 2024 | 11.42 million |
| People with at least one functional difficulty in 2020 | 8.47 million |
| People with difficulty walking/climbing steps | 1.90 million |
| People with difficulty in self-care | 644,872 |

These are not all rehabilitation patients. They are indicators of people who may need mobility, functional, or self-care support. The walking and self-care groups overlap, and the functional-difficulty census is from 2020.

Aging and functional limitations may create demand for:

- Stroke rehabilitation.
- Postoperative rehabilitation.
- Osteoarthritis and mobility limitations.
- Fall prevention.
- Geriatric rehabilitation.
- Activities of daily living.
- Long-term functional recovery.

### PhilHealth opportunity

PhilHealth Circular 2025-0003 established a physical medicine, rehabilitation services, and assistive mobility devices package.

Published rehabilitation session rates cited in the research:

| Service | Published package rate | Per session |
|---|---:|---:|
| PT | ₱16,800 / 12 sessions | ₱1,400 |
| OT | ₱27,600 / 12 sessions | ₱2,300 |
| SLP | ₱30,000 / 12 sessions | ₱2,500 |

The package also specifies initial assessment fees of ₱1,300 for PT and ₱2,350 for OT. These are PhilHealth package rates, not a universal private-market price list.

The PhilHealth accreditation status updated June 30, 2026 showed:

- 46 PT contracted facilities.
- 27 OT contracted facilities.

These are service-specific facility counts, not unique facility totals.

EDCOM 2 subsequently reported that only four of the country's 18 regions had contracted facilities offering occupational and speech therapy services as of September 30, 2026. The other 14 regions had no such contracted facilities in that mapping.

AYO could connect providers and facilities to patients, but should not claim PhilHealth reimbursement itself without the relevant contracting and regulatory requirements. Under the published package guidance, the patient must be assessed by a rehabilitation medicine specialist, and claims must be filed by the contracted healthcare facility.

## 5.2 AYO's TAM, SAM, and SOM

There is no single official national statistic giving the exact PT/OT marketplace revenue or number of therapists willing to buy practice software. The calculations below were presented as transparent planning assumptions, not independently measured market revenue.

### TAM — Total Addressable Market

Professional SaaS TAM calculated from 20,120 PTs and OTs with valid PRC IDs, assuming monthly subscriptions of ₱999–₱1,499.

| Pricing assumption | Annual potential revenue |
|---|---:|
| ₱999/month | ₱241.2 million |
| ₱1,199/month | ₱289.5 million |
| ₱1,499/month | ₱361.9 million |

**Estimated SaaS TAM: ₱241M–₱362M annually.**

This excludes clinic contracts, enterprise contracts, and transaction-related platform services. It assumes every professional with a valid ID could become a customer, which is a theoretical ceiling.

### SAM — Serviceable Available Market

For planning, assume 30–50% are commercially reachable: independent practitioners, private-sector professionals, clinic-based providers, and digitally active practitioners.

| Calculation | Low | High |
|---|---:|---:|
| Reachable professionals | 6,036 | 10,060 |
| Monthly subscription | ₱999 | ₱1,499 |
| Annual SaaS market | ₱72.4M | ₱181.0M |

**Estimated SAM: ₱72M–₱181M annually.**

The 30–50% is a management assumption. It needs validation through a national professional survey and actual provider interviews.

### SOM — Serviceable Obtainable Market

Three-year planning target:

| Metric | Conservative target | Ambitious target |
|---|---:|---:|
| Paying PT/OT accounts | 400 | 800 |
| Clinic/practice accounts | 30 | 60 |
| Average provider subscription | ₱1,199 | ₱1,199 |
| Average practice subscription | ₱4,999 | ₱4,999 |
| Combined annual recurring revenue | ₱7.55M | ₱15.11M |

This represents about 2–4% of the registered active-ID universe in individual provider accounts, plus the practice-management opportunity.

**Three-year obtainable ARR target: ₱7.5M–₱15.1M.**

These are revenue scenarios, not a valuation or profit forecast.

## 5.3 Where should AYO launch?

Recommendation: Cebu as the first controlled market, specifically Cebu City, Mandaue, Lapu-Lapu, and Talisay.

The 2024 census population figures cited:

| Location | Population |
|---|---:|
| Cebu City | 965,332 |
| Lapu-Lapu City | 497,813 |
| Mandaue City | 364,482 |
| Talisay City | 263,832 |
| **Combined urban catchment** | **2,091,459** |

Central Visayas as a whole had 6.64 million residents.

This is a launch catchment, not a claim that all 2.09 million residents are potential customers.

Cebu is recommended because it allows AYO to test the entire healthcare coordination process within a manageable geography:

- Recruit providers.
- Establish physician relationships.
- Sign clinic partnerships.
- Acquire patients.
- Coordinate home visits.
- Manage clinical documentation.
- Test payment collection.
- Measure repeat treatment.

The most important early question is not how many people live in Cebu. It is whether AYO can reliably match a patient with a qualified provider and deliver a completed course of care.

## 5.4 Competitive landscape

AYO will compete against categories, not just other rehabilitation apps.

| Competitor/category | Existing strength | AYO's opportunity |
|---|---|---|
| SeriousMD / NowServing | Practice management, records, scheduling and patient discovery | Deeper PT/OT clinical workflows and referral coordination |
| CareClinic | Clinic management, records, billing and operations | Therapy-specific patient journeys and home-care workflows |
| Independent PT/OT clinics | Existing patient relationships and clinical reputation | Network discovery, referrals and cross-provider coordination |
| Hospital rehabilitation departments | Established clinical infrastructure | Better referral routing and continuity outside hospitals |
| Home-care providers | Home service delivery and convenience | Verified multi-provider network and structured clinical tracking |

SeriousMD already provides appointment scheduling, SOAP documentation, billing, and patient discovery through NowServing. Its advertised Pro subscription was cited at ₱1,950 monthly.

CareClinic advertised plans at ₱995 and ₱1,995 per month, depending on capacity and features.

AYO cannot simply sell digital patient records, appointment calendars, scheduling, basic messaging, or generic dashboards. Those are becoming standard features.

### AYO competitive positioning

**The rehabilitation operating network**:

1. Physician referral and clinical verification.
2. PT/OT provider discovery and intelligent matching.
3. Home-based care coordination.
4. Rehabilitation-specific assessment and documentation.
5. Functional progress and outcome tracking.
6. Professional practice management.
7. Referral network analytics for healthcare organizations.

The differentiator is the connected workflow, not any individual feature.

The public research did not establish that there is no other specialized PT/OT platform in the country. A direct field-level competitor audit is still necessary before presenting AYO as the first or only platform of its kind.

## 5.5 Horizontal versus vertical scaling

**Recommendation: Vertical-first, then horizontal expansion.**

Do not expand AYO into every healthcare profession immediately. That risks creating a broad, shallow healthcare marketplace with no strong reason for providers or organizations to stay.

### Vertical growth: Own the rehabilitation value chain

1. Patient acquisition — patients and referral relationships.
2. Referral management — physician verification and provider matching.
3. Care delivery — scheduling, home visits, and treatment.
4. Clinical intelligence — assessments, records, and functional outcomes.
5. Practice and business management — billing, analytics, capacity, and organizational tools.

The benefit is that AYO becomes increasingly difficult to replace as a provider's practice grows. A therapist might initially join to receive referral opportunities. They stay because AYO manages their schedule, patients, clinical history, treatment progression, and business operations.

### Horizontal growth: Expand geographically

| Stage | Geographic market | Condition |
|---|---|---|
| 1 | Metro Cebu | Prove provider liquidity and retention |
| 2 | Metro Manila | Build a larger provider and institutional network |
| 3 | Davao City | Establish Mindanao operations |
| 4 | Iloilo City / Bacolod | Expand within the Visayas |
| 5 | Other regional cities | Expand where supply and demand are validated |

Do not enter a city simply because its population is large. Enter when AYO can secure sufficient provider supply, referral partners, and operational support.

### Horizontal growth: Add adjacent specialties later

After establishing PT/OT, potentially add:

- Speech-language pathology.
- Rehabilitation medicine specialists.
- Rehabilitation psychology.
- Other relevant allied health services.

SLP is a logical adjacent service because patients with neurological and developmental conditions often need multidisciplinary rehabilitation. Workforce availability must be evaluated before launch.

Recommended sequence:

1. PT + OT in Cebu.
2. PT + OT in other Philippine cities.
3. Add SLP and other rehabilitation specialties.
4. Later, broader home healthcare services.

This preserves AYO's strategic identity while expanding the addressable market.

## 5.6 Business model and suggested pricing

Three paying customer categories:

| Customer | What they pay for |
|---|---|
| Independent PT/OT | Professional tools and practice management |
| Clinics and therapy practices | Team management, multiple providers and clinic analytics |
| Hospitals and institutions | Referral network, care coordination, integration and reporting |

Physicians should have a free referring-professional experience initially. Patients should also have free access to basic care discovery, appointments, and their permitted records.

Suggested pricing hypotheses, benchmarked against existing Philippine clinic software rather than proven willingness-to-pay research:

- **Provider Free — ₱0:** Verified profile, professional directory listing, basic referral access and basic account.
- **AYO Professional — ₱999/month:** Scheduling, clinical documentation, patient management, progress reports, reminders and home exercise programs.
- **AYO Practice — ₱4,999/month:** Multi-provider accounts, staff access, clinic schedules, team reporting and operational management.
- **AYO Enterprise — ₱20,000+/month:** Negotiated starting hypothesis for multi-site workflows, referral analytics, organization-level access, integration and dedicated support.

Revenue priorities:

1. Recurring professional subscriptions.
2. Clinic and enterprise contracts.
3. Practice setup, integration, and operational support.
4. Transparent platform/payment administration charges, subject to legal review.

Do not depend on transaction fees during the first few months. First demonstrate that AYO actually creates operational value.

Physicians must not be paid per referral. The Philippine Medical Association's Code of Ethics was cited as prohibiting physician referral commissions involving colleagues, third parties, or institutions, including commissions involving allied health workers.

## 5.7 SWOT analysis

### Strengths

- A defined PT/OT market rather than generic healthcare.
- A connected three-sided platform.
- Clinical workflow differentiation.
- Potential to serve both independent practitioners and organizations.
- Recurring subscription revenue opportunity.
- Ability to collect longitudinal rehabilitation outcomes.

### Weaknesses

- A relatively small professional market compared with general healthcare.
- Cold-start marketplace problem.
- The supply of OTs is particularly constrained.
- Providers may be reluctant to subscribe without proven referrals.
- Clinical records and workflows require substantial development.
- Home visits create operational complexity.

### Opportunities

- Large population with functional limitations.
- Increasing senior population.
- PhilHealth rehabilitation benefits.
- Underserved regional rehabilitation networks.
- Hospitals and clinics needing referral coordination.
- OFW families who need to arrange and monitor care for relatives in the Philippines.
- Multidisciplinary rehabilitation and long-term care.

### Threats

- Established clinic management and telehealth platforms.
- Healthcare privacy and cybersecurity incidents.
- Professional regulatory restrictions.
- Lack of sufficient therapists in some regions.
- Low patient affordability.
- Provider disintermediation after an introduction.
- Hospitals or clinics developing their own referral systems.
- Changes in PhilHealth policies and reimbursement.

Strategic interpretation:

- Biggest strength: specialized network design.
- Biggest weakness: supply-side limitation.
- Biggest opportunity: unmet need for coordinated rehabilitation.
- Biggest threat: growing faster than the healthcare workforce and operational infrastructure can support.

The solution is to build a strong local network first, not spend heavily on national patient acquisition before provider availability exists.

## 5.8 First-year targets and KPIs

The first year should be treated as a validation and market-capture year. Do not optimize for app downloads. Optimize for a working rehabilitation network that produces completed treatments and recurring revenue.

### North Star metric

**Completed, clinically documented rehabilitation sessions through AYO.**

Track this alongside patient outcomes. More bookings alone do not mean better healthcare.

### Year-one scorecard

Recommended operating targets:

| KPI | Minimum | Target | Stretch |
|---|---:|---:|---:|
| Verified PT/OT profiles | 40 | 60–80 | 100 |
| Monthly active providers | 25 | 35–45 | 60 |
| Active physician/physiatrist partners | 10 | 20 | 30 |
| Clinic / institutional partners | 3 | 8 | 12 |
| Qualified referral requests | 350 | 750 | 1,000 |
| Patients starting treatment | 120 | 250–300 | 400 |
| Completed treatment sessions | 800 | 2,000 | 3,000 |
| Monthly sessions by Month 12 | 80 | 200 | 300 |
| Paid provider accounts | 20 | 40 | 60 |
| Paid practice accounts | 3 | 8 | 12 |

These are management targets, not market-research observations.

### Patient acquisition and referral KPIs

| Metric | Year-one target |
|---|---:|
| Referral-to-provider matching rate | ≥70% |
| Median time to match | Under 24 hours |
| Provider referral acceptance | ≥75% |
| Matched referral-to-booking conversion | ≥60% |
| Appointment attendance rate | ≥85% |
| Treatment plan completion | ≥60% |
| Patient satisfaction | ≥4.5/5 |

These numbers reveal whether the marketplace is functioning. If 750 qualified referrals are submitted but only 150 become actual treatments, there is a serious conversion problem. The issue may be provider availability, pricing, travel distance, scheduling, or lack of trust.

### Clinical quality KPIs

| KPI | Target |
|---|---:|
| Provider license verification | 100% |
| Required referral documentation | 100% of applicable cases |
| Initial assessments documented | ≥95% |
| Baseline and follow-up outcome measurements | ≥80% |
| Session notes completed within 24 hours | ≥90% |
| Patient consent and access controls | 100% |
| Major privacy incidents | 0 |

Use clinically appropriate, validated functional measures, selected by the treating professional. AYO should not pressure therapists to record improvement where there is none.

### Revenue KPIs

Suggested revenue products:

- Individual PT/OT subscriptions: ₱999/month.
- Clinic/practice accounts: ₱4,999/month.
- Enterprise contracts: ₱20,000+/month.

Illustrative Month 12 recurring revenue scenarios:

**Base case:**

- 25 professionals × ₱999
- 5 practices × ₱4,999
- 1 institution × ₱20,000
- MRR: ₱69,970

**Target scenario:**

- 40 professionals × ₱999
- 8 practices × ₱4,999
- 1 institution × ₱20,000
- MRR: ₱99,952
- Exit ARR: approximately ₱1.2M

**Stretch case:**

- 50 professionals × ₱999
- 10 practices × ₱4,999
- 2 institutions × ₱20,000
- MRR: ₱139,940

The target MRR is an exit run-rate, not revenue already earned over the full year.

An illustrative ramp of 25 average paying professional accounts, four practice accounts, and half an institutional account over the year generates approximately:

| Source | Estimated annual revenue |
|---|---:|
| Provider subscriptions | ₱299,700 |
| Practice subscriptions | ₱239,952 |
| Institutional subscription revenue | ₱120,000 |
| **Total recurring revenue recognized** | **₱659,652** |

This excludes setup fees and transaction-related fees. It assumes subscriptions are acquired progressively during the year rather than all being present from January.

Suggested first-year revenue objective: approximately ₱650,000–₱800,000, with exit MRR around ₱100,000 as the principal target.

Do not confuse gross treatment value with AYO revenue. If patients pay therapists ₱3 million through AYO, that is not ₱3 million in AYO revenue.

### Unit economics

| KPI | Target |
|---|---:|
| SaaS gross margin | ≥70% |
| Provider monthly churn | Under 4% |
| 90-day provider retention | ≥80% |
| Customer acquisition payback | Under 6 months |
| LTV:CAC | ≥3:1 once cohorts mature |
| Revenue concentration | No single client above 30% by Year 2 |

Avoid spending heavily on advertisements to recruit therapists before proving that they receive a recurring benefit from the platform.

## 5.9 First-year execution roadmap

### Months 1–3: Validate and establish supply

- Interview at least 30 PTs and 15 OTs.
- Interview 15–20 physicians and clinical referral stakeholders.
- Interview 10 clinic administrators.
- Interview 30 patients or caregivers.
- Recruit the first 20–30 verified therapists.
- Secure two clinic or institutional pilot partners.
- Finalize referral, consent, and documentation workflows.

Deliverable: validated MVP and initial provider network.

### Months 4–6: Establish the referral engine

- Expand to 40–50 verified PT/OT profiles.
- Establish at least 10 active physician partners.
- Reach four clinic or institutional partners.
- Launch patient discovery and provider matching.
- Begin measuring completed treatments and patient retention.
- Test the first paid professional subscription.

Deliverable: working three-sided marketplace.

### Months 7–9: Monetize and improve retention

- Expand to 50–65 providers.
- Reach 15 active physician partners.
- Introduce practice subscriptions.
- Launch structured progress and outcome reports.
- Integrate secure payments where operationally appropriate.
- Improve referral conversion and provider utilization.

Deliverable: repeatable commercial model.

### Months 10–12: Prove the operating model

- Reach 60–80 verified professionals.
- Reach 20 active physician partners.
- Establish eight clinic/organizational partners.
- Target 2,000 completed sessions cumulatively.
- Reach approximately ₱100,000 MRR.
- Evaluate the next geographic market.

Deliverable: expansion-ready rehabilitation network.

### Expansion gate

Do not expand outside Cebu merely because a registration target has been achieved. Require:

- At least 70% of qualified referrals successfully matched.
- Median matching time below 24 hours.
- At least 80% 90-day provider retention.
- At least five paying clinic or practice accounts.
- Positive contribution margin on the core commercial offering.
- No unresolved critical clinical governance or privacy issues.

This prevents AYO from creating a large but inactive national directory.

## 5.10 Major hurdles

### Hurdle 1 — Marketplace cold-start problem (Critical)

AYO needs patients to attract therapists, but therapists need patients before they see a reason to use AYO.

Possible failure:

- Recruit 100 therapists.
- Only 15 receive referrals.
- Therapists stop using the platform.
- Patients search but cannot find available providers.
- Patient acquisition costs increase.
- The marketplace becomes inactive.

Solution: start with a curated provider network. Recruit enough providers to cover specific locations and specialties, then concentrate demand in those areas. Measure provider availability, referral acceptance, and completed treatments—not total registered profiles.

Initially prioritize:

- Orthopedic and postoperative PT.
- Neurological rehabilitation.
- Geriatric and mobility rehabilitation.
- Pediatric OT.
- Functional and activities-of-daily-living rehabilitation.

### Hurdle 2 — Occupational therapist availability (Critical)

There are only 3,164 OTs with valid PRC IDs in the 2024 national registration data. EDCOM 2 reported serious regional shortages. AYO cannot scale OT services simply by spending more on advertising.

Solution: create an OT recruitment program:

- Partner with universities.
- Partner with OT professional organizations.
- Offer free professional profiles.
- Offer practice management tools.
- Build continuing education partnerships.
- Make it attractive for independent practitioners to receive and manage appropriate cases.

Use PT as the initial volume category, but do not neglect OT.

### Hurdle 3 — Healthcare regulation and professional ethics (Critical)

AYO operates within a regulated healthcare environment.

**Physician referrals:** The Philippine Medical Association's Code of Ethics expressly prohibits physicians from giving or receiving commissions for patient referrals, including arrangements involving third parties and allied health professionals.

AYO should not:

- Pay doctors for every patient referred.
- Give referral bonuses based on treatment revenue.
- Reward physicians for directing patients to specific providers.

**Professional practice requirements:** RA 5680 contains provisions relating to prescriptions and the practice of PT and OT. RA 11241 subsequently established a specific regulatory framework for occupational therapy and modified RA 5680. Philippine healthcare counsel should confirm current requirements and implementing rules for AYO's workflows.

**Patient data:** Health records are sensitive personal information under RA 10173, the Data Privacy Act.

AYO needs:

- Appropriate consent and lawful processing.
- Role-based access.
- Secure storage.
- Encryption.
- Audit logs.
- Data retention and deletion policies.
- Breach response procedures.
- Appropriate agreements with clinics and healthcare organizations.

Do not launch a real patient-record platform without proper privacy and security review.

### Hurdle 4 — PhilHealth accreditation (High)

The PMR benefits package requires:

- Appropriate eligibility documentation.
- Assessment by a rehabilitation medicine specialist.
- A treatment plan.
- A contracted healthcare facility.
- Claims submitted by the contracted facility.

Recommendation: do not initially attempt to become the healthcare facility and reimbursement operator. Partner with existing rehabilitation facilities. AYO can provide technology, coordination, documentation, and provider network infrastructure. Later, investigate becoming a contracted provider or approved technology partner where appropriate.

### Hurdle 5 — Patient affordability (High)

The 2025 Philippine National Health Account reports that household out-of-pocket payments represented 41.2% of current health expenditure.

Rehabilitation often involves multiple sessions. A patient needing 10–12 sessions may struggle to afford the full treatment.

Solution: explore partnerships with:

- PhilHealth-contracted facilities.
- HMOs and health insurers.
- Hospitals.
- Employers.
- LGUs.
- Charitable healthcare organizations.

Allow patients to understand costs before booking. Track remaining sessions and payment obligations.

### Hurdle 6 — Home healthcare operations

Home visits introduce operational complexity:

- Patient outside coverage area.
- Travel takes longer than anticipated.
- Patient unavailable.
- Home environment unsuitable.
- Provider cannot accommodate requested time.
- Family cancels at the last moment.

AYO needs service-area management, availability, cancellation policies, scheduling buffers, and provider safety procedures.

### Hurdle 7 — Existing software competition

SeriousMD and other systems already offer records, scheduling, documentation, and billing.

AYO needs a strong reason for a PT or OT to switch. It must demonstrate tangible value:

- More efficiently managed patient caseloads.
- Less administrative work.
- Better clinical reporting.
- Referral opportunities.
- Better patient continuity.
- More efficient scheduling and collection.

A beautiful interface alone will not create retention.

## 5.11 What to prioritize building

| Feature | Priority | Business reason |
|---|---|---|
| Professional directory and verification | P0 | Builds supply |
| Physician referral portal | P0 | Creates demand |
| Referral management | P0 | Core marketplace workflow |
| Patient-provider matching | P0 | Creates marketplace liquidity |
| Appointment scheduling | P0 | Enables service delivery |
| Clinical documentation | P0 | Provides professional value |
| Provider subscription management | P0 | Generates recurring revenue |
| Patient progress tracking | P1 | Improves retention |
| Home Exercise Program | P1 | Differentiates rehabilitation workflows |
| Clinic management | P1 | Enables B2B revenue |
| Billing and payment management | P1 | Helps providers operate |
| PhilHealth integration | P2 | Opens additional institutional opportunities |
| Tele-rehabilitation | P2 | Expands delivery options |
| AI documentation assistant | P2 | Improves operational efficiency |

The first product should be excellent at connecting referrals with providers and completing care episodes. Advanced features can come once AYO has regular usage.

## 5.12 Three-year growth architecture

Three growth engines:

1. **AYO Professional:** Individual PTs and OTs subscribe to manage and grow their practices. Recurring professional subscriptions.
2. **AYO Network:** Physicians, patients, therapists, clinics, and hospitals participate in one referral and care coordination network. Network contracts and platform services.
3. **AYO Enterprise:** Healthcare institutions use AYO for referral management, professional capacity, coordination, analytics, and clinical operations. Larger recurring B2B contracts.

### Three-year milestones

| Metric | Year 1 | Year 2 | Year 3 |
|---|---:|---:|---:|
| Paying professionals | 25–50 | 150–300 | 400–800 |
| Practice accounts | 5–8 | 15–30 | 30–60 |
| Geographic coverage | Cebu | 2–3 major markets | 4–6 markets |
| Enterprise contracts | 1 | 3–5 | 8–12 |
| ARR target | ₱1.0–1.2M | ₱3–7M | ₱7.5–15M |

These are proposed milestones, not forecasts based on existing revenue or traction. Expansion targets require evidence that the model works in the prior market.

## 5.13 Final strategic recommendations

1. Make AYO PT/OT-focused for the first two years. Do not compete with general telemedicine apps. Build the best rehabilitation-focused referral, coordination, and practice-management platform.
2. Make provider subscriptions and institutional contracts the primary revenue sources. Do not depend on referral commissions or a large take-rate from clinical fees.
3. Build the physician network before aggressively acquiring patients. Doctors are important distribution and clinical coordination partners, but must retain independent clinical judgment and must not be financially incentivized for referrals.
4. Build a strategic partnership with existing rehabilitation facilities, particularly those already able to operate within PhilHealth's rehabilitation package. This creates a pathway into institutional relationships without immediately carrying the entire burden of clinical facility operations.
5. Expand geographically only after proving local marketplace liquidity. A smaller network with frequent completed treatments is more valuable than thousands of inactive accounts.

## 5.14 Market validation needed before heavy investment

The prior research identified gaps in public market data. It recommended primary research in Cebu:

1. Map 100 potential PT/OT providers. Verify PRC status, location, specialty, current practice, capacity, and home-visit availability.
2. Interview 30 PTs and 15 OTs. Understand patient acquisition, referral sources, admin workload, willingness to pay, and retention.
3. Interview 20 physicians and physiatrists. Understand current referral methods, documentation, feedback, and clinical coordination gaps.
4. Interview 10 clinics or hospitals. Understand referral volume, staffing, software, patient leakage, and purchasing authority.
5. Interview 30 patients and caregivers. Understand access barriers, pricing, home-care preferences, and payment behavior.
6. Test three subscription prices: ₱499, ₱999, and ₱1,499 with actual paid pilots rather than survey intentions.
7. Secure three paid organizational pilots. Validate institutional willingness to pay before committing to national expansion.

## Assistant — final investment assessment

**Worth pursuing — with disciplined execution.**

| Dimension | Assessment |
|---|---|
| Market need | Strong |
| Professional market size | Moderate |
| Competition | Moderate to high |
| Regulatory complexity | High |
| Marketplace difficulty | High |
| Recurring revenue potential | Promising |
| Geographic expansion potential | Good |
| Scalability | Dependent on network liquidity |

The critical business objective is to become the operating infrastructure for rehabilitation care, rather than just another app for finding therapists.

The most significant constraint is not whether the Philippines has patients who need rehabilitation. The data shows a substantial need. The challenge is building a commercially sustainable network with enough qualified providers, enough physician and institutional relationships, and enough completed patient treatments to support recurring revenue.

Use the first year to prove that model in Cebu, achieve approximately ₱100,000 MRR, and establish a repeatable provider acquisition and referral process. Then scale geographically.

**Caution:** These numbers support a promising market-entry thesis, but they do not establish profitability or investor-grade product-market fit. Local supply mapping, paid pilot conversions, and retention data are the evidence needed to justify a larger investment.

---

# 6. Public ChatGPT link and Claude access

## User

If I share the public link to Claude, will he be able to read the conversation?

## Assistant

**Yes. Claude can read your ChatGPT conversation through a public shared link**, provided Claude's web search/web-fetch capability is enabled and it can access the link.

How it works:

1. Open this ChatGPT conversation.
2. Click Share.
3. Create and copy the public link.
4. Paste it into Claude.
5. Ask Claude to read and analyze the entire conversation.

Claude supports fetching webpage content directly from URLs.

Important limitations:

- Claude can access the shared snapshot, not your ChatGPT account.
- The snapshot includes the conversation history up to the time you shared it.
- New messages are not automatically included; update the shared link to refresh it.
- Anyone with the public link may be able to read its contents.

Recommendation: For the AYO project, share the entire conversation rather than individual answers. This gives Claude the context behind the product architecture, business model, market research, monetization, and strategy.

Suggested instruction for Claude:

```text
Read the entire ChatGPT conversation from the shared link.

Treat it as the working knowledge base for the AYO project.

Extract all product requirements, business model decisions,
market research, financial assumptions, KPIs, competitive
analysis, legal considerations, and strategic recommendations.

Do not discard previous decisions. Identify contradictions,
unverified assumptions, and missing information.

Use this as the foundation for continuing AYO's product
development and business strategy.
```

Privacy precaution: Review the shared conversation before sending it. Anything sensitive included in the snapshot may become visible to Claude.

---

# 7. Request for this Markdown transcript

## User

Create a transcript of this entire conversation, in an MD file so I can download it and send it to Claude.

## Assistant (current task)

Compiling the visible conversation in chronological order into a Markdown file, including the user's prompts, AYO design and business-model briefs, market research, and Claude-sharing guidance. Original ChatGPT citation markers are retained as opaque references because they may not resolve inside Claude.

---

# 8. Important context and interpretation notes for Claude

1. **AYO's intended market:** Philippines, initially Cebu City and the surrounding urban catchment.
2. **Core provider categories:** Physical therapists (PTs) and occupational therapists (OTs).
3. **Three main user roles:** Patient, referring physician, and PT/OT care provider.
4. **Recommended fourth role:** Internal AYO network administrator.
5. **Core strategic positioning:** Rehabilitation-focused professional network, referral coordination, and practice-enablement platform — not a generic healthcare app or simple therapist directory.
6. **Recommended scaling:** Vertical-first within PT/OT rehabilitation; then expand geographically; add adjacent specialties only after the initial model works.
7. **Revenue model:** Professional subscriptions, practice/clinic subscriptions, enterprise contracts, practice enablement, and carefully reviewed administrative/platform fees. Do not pay physicians per referral.
8. **First-year geographic strategy:** Prove the model in Metro Cebu before entering other markets.
9. **First-year operating target:** About 60–80 verified professionals, 20 active physician/physiatrist partners, 8 organizational partners, 2,000 completed sessions, and approximately ₱100,000 MRR by Month 12 (all are proposed targets, not actual traction).
10. **First-year revenue hypothesis:** About ₱650,000–₱800,000 recognized revenue, with around ₱1.0–₱1.2 million exit ARR if the target MRR is achieved. This is a planning scenario, not a forecast backed by historical sales.
11. **Major risks:** Provider supply, marketplace cold start, OT scarcity, regulatory requirements, health-data privacy, affordability, home-visit logistics, and competition from existing practice-management software.
12. **Research caveat:** TAM/SAM/SOM estimates use assumptions. Valid PRC IDs are not equivalent to active providers; functional-difficulty counts are not equivalent to paying rehabilitation patients; broad national rehabilitation expenditure is not all addressable by AYO.
13. **Legal caveat:** Philippine healthcare regulatory and ethics questions require current review by qualified Philippine counsel and relevant regulators/professional bodies before launch. The discussion is not legal advice.
14. **Data caveat:** Prior ChatGPT web citation tokens such as `turn846741view3` are retained in this transcript but are not standalone references Claude can necessarily retrieve. Claude should independently verify all time-sensitive figures, prices, regulations, and competitor claims against primary sources.

# 9. Recommended next prompt for Claude

```text
You are taking over the AYO product and business strategy project.

Read this entire transcript first. Treat it as historical project context,
not as unquestionable truth.

Your first tasks:

1. Build a fact-checked source register for every market-size statistic,
   PRC workforce number, PSA statistic, PhilHealth package detail,
   regulatory statement, competitor price, and market assumption.
2. Recalculate TAM, SAM, and SOM using defensible definitions and clearly
   separated observed facts, assumptions, and hypotheses.
3. Identify contradictions, arithmetic issues, unsupported claims,
   outdated information, and missing primary research.
4. Produce a Cebu-first go-to-market plan with a bottom-up provider and
   patient acquisition model.
5. Build a 12-month operating model with monthly targets for verified
   supply, active providers, physician partners, clinics, referral volume,
   matching, bookings, completed sessions, paid accounts, MRR, CAC,
   retention, and contribution margin.
6. Test whether the suggested ₱999 provider subscription, ₱4,999 practice
   subscription, and ₱20,000+ enterprise pricing are viable through
   competitor benchmarking and willingness-to-pay research.
7. Assess Philippine regulatory, professional ethics, privacy, PhilHealth,
   and payment constraints using current primary sources and qualified
   legal review where necessary.
8. Recommend exactly what AYO should build in the first 90 days and what
   should be deferred.
9. Distinguish the business model of NP Collaborator from AYO's model.
   Do not assume physicians can or should receive patient referral fees.
10. Deliver an evidence-based investment recommendation with base,
    downside, and upside scenarios.

Do not treat proposed targets or TAM assumptions in this transcript as
verified market facts. Cite primary sources for current claims and make
all calculations transparent.
```

---

**End of transcript.**
