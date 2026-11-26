# AYO: codebase and knowledge base

Home rehabilitation coordination for Metro Cebu, Philippines. One patient, one connected record, an experience for every role: patient, family, referring physician, therapist, clinic front desk and the AYO network team.

## Start here
1. **AI agent?** Read `AGENTS.md`, then `knowledge-base/00_START_HERE.md`. Starter prompts: `knowledge-base/18_prompts_for_next_agent.md`.
2. **Person?** Open `app/ayo-app.html` in Chrome or Safari and sign in with a demo account (for example `ramon@demo.ayo`, any 6+ character password). Then read `knowledge-base/00_START_HERE.md`.

## What's inside
| Folder / file | Contents |
|---|---|
| `knowledge-base/` | 19 handover documents: why AYO exists, market, business model, marketing, personas, product spec, vitals, design system, architecture, data model, compliance, testing, deployment, roadmap, decision history, how the owner works, glossary, prompts |
| `app/` | The built app (single HTML file) with icons, manifest and service worker |
| `src/` | Source parts and `build.sh` |
| `tests/` | Playwright end-to-end suites |
| `cli/` | `ayo-vitals` Huawei Health Kit tool with tests |
| `site/` | Netlify deploy folder (refresh from `app/` before deploying) |
| `brand/` | Official logo and icons |
| `remotion/` | Opening animation project and rendered MP4 |
| `docs/` | Original strategy transcript and release 2 feature spec |
| `screenshots/` | Screens from the prototype |
| `BUILD_PROMPT.md`, `HANDOFF.md`, `PROMPT.md` | Build brief, technical handoff notes, original takeover prompt |

## Status
Complete clickable prototype with synthetic data in the browser. No backend yet; SMS, payments, PRC license checks, Bluetooth hardware and translations are simulated or unverified. See `knowledge-base/14_status_gaps_roadmap.md`.

## Live copies
- Newest version (with vitals): https://claude.ai/code/artifact/53e9197e-9951-4b10-9586-816291234e5e (shared within the owner's organization)
- Netlify: https://ayo-health.netlify.app (release 2, before vitals)
