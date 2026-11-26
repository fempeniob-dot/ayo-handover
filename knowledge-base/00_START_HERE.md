# 00. Start here: AYO handover

Purpose: the index to everything an incoming agent or teammate needs to continue AYO.

## AYO in one paragraph
AYO is a home rehabilitation coordination platform for the Philippines, starting in Metro Cebu. It connects patients (and their families, including OFW relatives abroad), referring physicians, physical and occupational therapists, clinics and the AYO network team on **one connected patient record**, each with an experience built for their job. The core journey is: referral, physician verification, therapist matching, initial assessment, home visits and home exercises, progress tracking, discharge. AYO earns from therapist and clinic subscriptions, enterprise contracts and practice services, **never** from paying physicians for referrals. The North Star is completed, clinically documented rehabilitation sessions.

## Current state in one paragraph
A complete, clickable prototype (single-file PWA built from `src/`, about 6,200 lines) with six roles, three patient languages, offline mode, simulated payments, family access, a smartwatch import CLI, and vital signs with smart escalation. All data is synthetic and lives in the browser. No backend, no real SMS, no real payments, no live license checks. About 255 automated checks across seven suites (plus six device-profile runs) pass. The claude.ai artifact has the newest version; the Netlify site (ayo-health.netlify.app) has the release before vitals.

## Reading order
| If you are... | Read |
|---|---|
| Any agent, first | `../AGENTS.md`, this file, 15, 16 |
| Building product or code | 06, 07, 08, 09, 10, 12, 14 |
| Working on strategy, sales or marketing | 01, 02, 03, 04, 05 |
| Touching anything clinical, data or legal | 11 (always), 07 |
| Deploying | 13 |

## Knowledge base files
| File | What it covers |
|---|---|
| 01_why_ayo.md | Origin, the problem, pain points per stakeholder, vision, mission, positioning, North Star, principles |
| 02_market_research.md | Philippine market figures, TAM/SAM/SOM, Cebu launch, competitors, SWOT, hurdles, validation plan (all unverified) |
| 03_business_model.md | NP Collaborator adaptation, revenue streams, pricing hypotheses, ethics, KPIs, roadmap, expansion gate |
| 04_marketing_and_gtm.md | Positioning, messaging per audience, channels, SEO and AEO, paid media, launch plan, health-marketing compliance |
| 05_personas_and_journeys.md | Personas (the demo characters) and end-to-end journeys |
| 06_product_spec.md | Every feature by role with status, rules and acceptance criteria; permission matrix; demo accounts |
| 07_vitals_and_escalation.md | Vitals, limits, re-check, escalation ladder, Bluetooth, Huawei watch, production plan |
| 08_design_system.md | Brand, tokens, type, components, motion, opening animation, device adaptation, accessibility, copy rules |
| 09_architecture_and_code.md | Repository map, build, runtime patterns, extension pattern, gotchas, production architecture |
| 10_data_model.md | Every collection and field, enums, relationships, ERD, production table mapping |
| 11_compliance_safety_ethics.md | Rules that never bend, privacy, regulation, ethics, security, counsel checklist |
| 12_testing_qa.md | Test suites, how to run, quality loop, manual QA, what is not tested |
| 13_deployment_and_environments.md | Netlify, artifact, PWA install, how to deploy safely |
| 14_status_gaps_roadmap.md | Built / simulated / missing, roadmap, open questions, next 10 tasks |
| 15_decision_log.md | History of every request and decision; standing decisions |
| 16_working_with_the_owner.md | How the owner works and what they expect |
| 17_glossary.md | Terms, acronyms, Philippine context |
| 18_prompts_for_next_agent.md | Copy-paste prompts to start the next agent |

## Other important files in this package
| Path | What it is |
|---|---|
| `docs/AYO_master_prompt_and_strategy_transcript.md` | The original ChatGPT strategy conversation: master design prompt, business model, market research. Primary source for 01 to 04. |
| `docs/FEATURE_SPEC.md` | Release 2 spec (22 features) with acceptance criteria. |
| `BUILD_PROMPT.md` | Full build brief: modules, rules, target architecture, quality loop. |
| `HANDOFF.md` | Technical handoff notes, kept up to date through release 3. |
| `PROMPT.md` | The original takeover prompt. |
| `app/ayo-app.html` | The built app. Open it in a browser. |
| `src/` | Source parts; `bash build.sh` rebuilds the app. |
| `site/` | Netlify deploy folder (release 2 build; refresh it from `app/` before deploying). |
| `cli/` | `ayo-vitals` Huawei Health Kit command-line tool with tests. |
| `tests/` | Playwright end-to-end suites. |
| `brand/` | Official logo and icons. |
| `remotion/` | Opening animation as a Remotion project and rendered MP4 (run `npm install` first). |
| `screenshots/` | Screens from the prototype. |

## Demo accounts (any password of 6+ characters)
| Email | Role |
|---|---|
| ramon@demo.ayo | Patient, post knee replacement |
| lourdes@demo.ayo | Patient, post stroke, blood pressure precaution (open vitals alert) |
| joy@demo.ayo | Family member (Ramon's daughter in Dubai) |
| pybanez@demo.ayo, cgo@demo.ayo | Referring physicians |
| krosales@demo.ayo, jalcoseba@demo.ayo | Therapists |
| admin@demo.ayo | AYO network team |
| frontdesk@demo.ayo | Clinic front desk |

## Five rules to remember even if you read nothing else
1. Never show "EHR"; never invent clinical measurements; AI never decides.
2. Physicians are never paid per referral.
3. The network team and clinic staff never see clinical data or vital readings.
4. No AYO subscription prices in the app until paid pilots confirm them.
5. Do not deploy or publish anywhere unless the owner asks; never handle secrets in chat or files.
