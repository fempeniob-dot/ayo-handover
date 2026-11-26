# Prompt to paste into Cowork (or Claude Code)

Open this folder (AYO-handoff) as your working folder, then paste everything below the line.

---

You are taking over the AYO app. AYO is a home rehabilitation platform for Cebu City, Philippines that connects three users on one shared patient record: patients, referring physicians, and physical therapists / care providers.

Read these files first, in this order, before doing anything else:
1. `HANDOFF.md` — current status, decisions already made, file map, known gaps.
2. `docs/AYO_master_prompt_and_strategy_transcript.md` — section 1 is the master prompt (the product and design spec). Sections 2–9 are the business model and market research.
3. `app/ayo-app.html` — the working prototype. Open it in a browser and sign in as each role (demo accounts are prefilled).
4. `screenshots/` — what each screen looks like now.

Then do the following:

**Step 1 — Confirm your understanding.** Summarize in a short list what the prototype already does, what is missing compared with the master prompt, and which decisions in HANDOFF.md you will keep. Ask me one question if anything is unclear. Do not rebuild what already works.

**Step 2 — If I give you the existing AYO codebase** (a repo or folder), inspect its stack, routes, components, data models and existing records first. Build the redesign on top of that code, using `app/ayo-app.html` and `src/` as the visual and behavioural reference. Preserve useful existing functionality. Never delete or overwrite real patient records; use clearly labelled demo data only where real data is missing.
**If there is no existing codebase,** continue improving the prototype in `src/` and rebuild with `src/build.sh`.

**Step 3 — Build the remaining items** from the "Still to build" list in HANDOFF.md, in that order.

**Step 4 — Test.** Run the three tests from master prompt section 11:
- Patient: log in, understand care status, check appointments, open permitted records.
- Physician: open a referral, review charts, read and add comments, verify or request information.
- Therapist: open an assigned patient, review history, document an assessment, record a session, monitor progress.
Use `tests/` if Playwright is available. Fix anything broken.

**Step 5 — Report back** with what you changed, what you tested, and anything that still needs my decision.

Rules that always apply:
- Keep the decisions in HANDOFF.md unless I tell you otherwise.
- Red and white AYO branding, Inter font, Lucide outline icons, glass effects only on hero cards, login and overlays.
- Never show the term "EHR" in the interface. Use "My Records" (patients) and "Clinical Records" (clinicians).
- Never invent clinical measurements or present AI output as clinical fact.
- Physicians are never paid per referral (Philippine Medical Association Code of Ethics). Do not add referral commissions.
- Treat market numbers, prices and legal points in the transcript as unverified until checked against primary sources.
