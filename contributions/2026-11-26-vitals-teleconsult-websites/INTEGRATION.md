# Session contribution: vitals CLI, breathing rate, video consultations, practice websites

This folder is a self-contained copy of work done in one Claude Code session (26 Nov 2026), with its own README, tests and docs.
It was built on the app as deployed at https://ayo-health.netlify.app (release 2), **not** on `src/` in this repo, so it is kept apart here rather than overwriting the newer app.

## What's inside
- `site/index.html`: the Netlify app plus, as add-on sections in the same style as `src/07x_*.js`:
  - breathing rate in vitals (entry, limits, alerts, charts, imports)
  - video consultations, care-team meetings, AI notetaker (demo engine), e-prescriptions, signed documents
  - practice website builder with two AYO templates and the "AYO certified MD" badge
- `cli/`: an `ayo-vitals` CLI (Huawei Health Kit, CSV, Huawei export, Bluetooth, demo data) with 33 tests.
- `e2e/`: Playwright tests for vitals, video consultations and websites (all passing at commit time).
- `docs/`: Huawei Health Kit notes and the website architecture template.

## To merge into `src/`
Each feature is one block in `site/index.html` that wraps existing views, so it maps onto a new `src/07x_*.js` file:
`/* ═══════════ VIDEO CONSULTATIONS AND CARE-TEAM MEETINGS` and `/* ═══════════ PRACTICE WEBSITES` (plus their CSS and translation blocks), and the breathing-rate edits in the vitals section.
Compare with this repo's own `cli/ayo-vitals.mjs` before choosing one CLI. Bump `DB_VERSION`, extend the boot check, run every suite in AGENTS.md, and record the standing decisions in `knowledge-base/15_decision_log.md`.

## Needs review before real use
Breathing-rate limits (clinical lead), telemedicine consent and e-prescriptions (legal), AI notetaker consent and retention, Bisaya and Tagalog drafts (native speakers). All people and credentials are demo data.
