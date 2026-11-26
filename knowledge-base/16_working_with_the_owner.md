# 16. Working with the owner

Purpose: how the AYO owner likes to work, so the next agent can be useful from the first message.

## Who the owner is
- Founder-side product owner for AYO, based around Cebu, Philippines.
- Background and interests: product management, UI/UX design, research, marketing of all kinds, SEO, AEO (answer engine optimisation), paid advertising and media buying, user experience.
- Thinks in outcomes and user experience first, then implementation. Expects the agent to bring expert judgment, not just execute.

## How requests arrive
- Short messages, often typed quickly on a phone, sometimes with typos ("netlifty", "hwuawei", "reasearch"). Read for intent.
- Screenshots and screen recordings of the app on a phone, sometimes with areas marked in red. Analyse frame by frame; the problem is usually layout, centering or desktop-vs-mobile rendering.
- Messages sometimes arrive mid-task ("Also after that..."). Fold them into the current work.
- Often asks for a loop "until 10 out of 10". That means: build, review critically (ideally with an independent reviewer), fix, test, repeat, and report honestly what still falls short.

## What the owner values
- **Mobile first.** Patients and families use phones. The app must look like a mobile app on a phone, even in Chrome's "Desktop site" mode, and install as a proper home-screen app.
- **Polish and motion.** Minimal red-and-white glassmorphism, sliding indicators, toggle animations, card variety, a memorable opening animation.
- **Ease of use.** Clear next action, few taps, plain language, three languages.
- **Brand consistency.** The official logo everywhere (favicon, install icon, splash).
- **Honest status.** Asks "is this done?" and "is this published already?" Answer exactly: what is live where, what is simulated, what is untested.
- **Strategy and marketing depth.** Welcomes suggestions ("what are your other suggestions?") and expects ranked, opinionated recommendations with a clear "build now vs later".

## Explicit instructions the owner has given
- Build on top of existing code; do not restart from scratch.
- Answer questions before starting work when asked ("BEFORE STARTING ANSWER THIS FIRST").
- **Do not deploy to Netlify unless asked.** The last instruction was "DON'T DEPLOY FIRST TO NETLIFY". The live Netlify site does not yet have vitals.
- Update the **same** artifact URL rather than creating a new one when asked.
- Overwrite the old Netlify site (ayo-health) when deploying; the owner does not want to keep old versions there.
- Provide downloadable bundles when the owner wants to move work elsewhere.

## Working agreements to keep
- Never ask for tokens or passwords in chat. Use a secure credential mechanism; the owner will supply secrets that way.
- Never include the owner's personal details in external requests.
- Confirm before outward-facing or irreversible actions (deploys, publishing to new places, deleting).
- When an answer depends on current facts (APIs, laws, prices), research and cite sources.
- Keep standing decisions (see 15_decision_log.md) unless the owner changes them.
- Report outcomes faithfully: tests that fail are reported with output; simulated features are called simulated.

## Communication style that works
- Lead with the answer or the result, then the details.
- Use short sections, tables and bullets. Name files and links.
- Give one recommendation instead of a long survey; mention trade-offs briefly.
- End with the single decision you need from the owner, if any.

## Related files
00_START_HERE.md, 15_decision_log.md, 18_prompts_for_next_agent.md
