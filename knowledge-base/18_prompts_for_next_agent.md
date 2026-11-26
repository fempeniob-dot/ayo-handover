# 18. Prompts for the next agent

Purpose: copy-paste prompts to start a new agent (Claude Code, Cowork, Codex, Cursor or any capable coding agent) on AYO with the right context and guardrails.

## A. First message (onboarding the agent)

```text
You are taking over AYO, a home rehabilitation coordination app for Metro Cebu, Philippines.
This folder is the full codebase and knowledge base.

Read, in this order, before doing anything:
1. AGENTS.md (rules that never bend, how to build and test)
2. knowledge-base/00_START_HERE.md, then every file it lists for your task
3. HANDOFF.md and BUILD_PROMPT.md
4. Open app/ayo-app.html in a browser and sign in as each demo account

Then reply with:
- a short summary of what AYO is, who it serves and why it exists
- what is built, what is simulated and what is missing
- which standing decisions you will keep
- one question if anything is unclear

Do not change code in this first reply.
```

## B. Continue building the prototype

```text
Continue improving the AYO prototype in src/. Rebuild with `cd src && bash build.sh`.
Use the extension pattern described in knowledge-base/09_architecture_and_code.md
(new src/07x_*.js files that wrap existing renders) and add the new file to build.sh.
Add or update a Playwright suite in tests/ for every change and run all suites before reporting.
Keep every rule in AGENTS.md. Do not deploy anywhere unless I ask.
Task: <describe the feature>
```

## C. Start the production build (backend)

```text
Start the production version of AYO following knowledge-base/09_architecture_and_code.md
("Recommended production architecture") and knowledge-base/10_data_model.md.
Phase 1 only: repository, design tokens ported from src/01_head.html, component library,
PostgreSQL schema with row-level security that enforces the access rules in
knowledge-base/06_product_spec.md, auth (phone OTP for patients, email + 2FA for staff),
audit log, seed script with labelled demo data matching the prototype.
Port domain logic from src/ file by file (accessLevel, opsView, classify, escalation, reminders).
Port tests/e2e_full_journey.mjs to the new app and make it pass. Report what you built and tested.
```

## D. Marketing and go-to-market work

```text
Read knowledge-base/01_why_ayo.md, 02_market_research.md, 03_business_model.md,
04_marketing_and_gtm.md and 05_personas_and_journeys.md.
First, build a fact-checked source register for every market figure (PRC, PSA, PhilHealth,
EDCOM 2, competitor prices) with links to primary sources and dates.
Then produce: <landing page copy / SEO keyword map / Meta and Google ad plan / 90-day launch plan>,
in English, Bisaya and Tagalog where patient-facing. No medical claims, no invented testimonials,
no physician incentives, no AYO subscription prices until pilots confirm them.
```

## E. Vitals to production

```text
Read knowledge-base/07_vitals_and_escalation.md. Design the production escalation service:
server-side rules engine with the same limits and re-check logic, on-call rota and acknowledgement
SLAs, SMS gateway integration (propose Semaphore or Twilio, cost and sender ID), consent texts,
audit, and the AI summary on the server (labelled, never sets the level). List what needs
Philippine counsel review. Do not change the alert rules without my approval.
```

## F. Review loop to 10/10

```text
Review the app as an independent senior UX designer and QA engineer on a 375px phone,
a tablet and a desktop, in light and dark mode and all three languages.
Score each role's main flows out of 10 with specific defects (screenshot + file + line).
Then fix them, re-run every test suite, and repeat until each flow scores 10 or you can
explain exactly what blocks it.
```

## Related files
00_START_HERE.md, 09_architecture_and_code.md, 14_status_gaps_roadmap.md, 16_working_with_the_owner.md
