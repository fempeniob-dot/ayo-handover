# CLAUDE.md

Read `AGENTS.md` first: it holds the rules that never bend, how to build and test, and how the code is organised.
Then read `knowledge-base/00_START_HERE.md` and the files it points to for your task.

Quick reference:
- Build: `cd src && bash build.sh` → `app/ayo-app.html`
- Test: the suites in `tests/` (see AGENTS.md) and `cli/test.mjs`
- Never deploy or publish unless the owner asks. Never handle secrets in chat or files.
