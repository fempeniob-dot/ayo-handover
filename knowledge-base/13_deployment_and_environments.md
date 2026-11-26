# 13. Deployment and environments

Purpose: where AYO is published, which version is where, how to deploy safely, how the installable app behaves, and what the environment does and does not provide.

**Rule:** deploy or publish only when the owner asks. Never put tokens, passwords or API keys in files, commits, chat or the knowledge base.

---

## 1. Where the app lives

| Place | Address | Version there | Notes |
|---|---|---|---|
| Netlify (public demo site) | https://ayo-health.netlify.app | Release before vitals: release 2 plus device adaptation, new splash and tagline, centring fix, maskable icons (deployed 26 Nov 2026) | Site name `ayo-health`. The owner authorised overwriting this site. The site is **locked to manual publishing** (see section 3). Vitals and smart escalation are **not** deployed here yet. The owner said not to deploy to Netlify until asked. |
| claude.ai artifact (current) | https://claude.ai/code/artifact/53e9197e-9951-4b10-9586-816291234e5e (the same artifact is also shown as https://claude.ai/artifact/BMyXiVM4hhz6BiLqGZHPbs) | Latest: includes vitals, smart escalation, watch import | Shared with the owner's organisation; viewers see updates at once. Published files: `index.html` (the page), `manifest.webmanifest`, `icons/*`. No `sw.js` on purpose. |
| claude.ai artifact (older) | https://claude.ai/artifact/CwZV2i3arX9UKjkWQrLx94 | First prototype round | Historical reference only. |
| Local | `app/ayo-app.html` opened in a browser | Whatever was last built | Works from `file://`; the service worker does not register there. |
| Handover zip | `source/` inside the handover package | Latest source | Rebuild with `src/build.sh`. |

---

## 2. Preparing a deployable folder

`site/` is the static bundle for Netlify or any static host:

```
site/
  index.html             copy of app/ayo-app.html
  manifest.webmanifest   copy of app/manifest.webmanifest
  sw.js                  copy of app/sw.js (bump CACHE first)
  icons/                 copy of app/icons/
  _headers               Netlify headers (no-cache for sw.js and index.html, manifest content type)
```

Steps:

```bash
cd src && bash build.sh && cd ..
# 1. bump the cache name in app/sw.js, for example ayo-v5 -> ayo-v6
# 2. refresh the bundle
cp app/ayo-app.html site/index.html
cp app/manifest.webmanifest app/sw.js site/
cp -r app/icons/. site/icons/
# 3. zip it
(cd site && zip -qr ../AYO-site.zip .)
```

Check before deploying: run all test suites (12_testing_qa.md); open `site/index.html` locally; confirm `sw.js` cache name changed.

---

## 3. Deploying to Netlify (API)

The site is set to **manual publishing** (auto-publish locked to an earlier deploy). A new deploy is uploaded but **not live** until it is published. Earlier attempts looked successful but the old July version stayed live until the restore step was added.

1. Get a Netlify personal access token from the owner **through a secure method** (an environment secret or the platform's credential form, injected by the network proxy). Never ask for it in chat, never write it to a file or commit, never echo it.
2. Find the site id: `GET https://api.netlify.com/api/v1/sites?name=ayo-health` (or the owner's site settings).
3. Upload the zip as a new deploy:
   ```bash
   curl -sS -X POST "https://api.netlify.com/api/v1/sites/$SITE_ID/deploys" \
     -H "Authorization: Bearer $NETLIFY_TOKEN" \
     -H "Content-Type: application/zip" \
     --data-binary @AYO-site.zip
   ```
   Note the returned deploy `id` and wait until its `state` is `ready` (`GET /api/v1/deploys/$DEPLOY_ID`).
4. Publish it (needed because the site is locked):
   ```bash
   curl -sS -X POST "https://api.netlify.com/api/v1/sites/$SITE_ID/deploys/$DEPLOY_ID/restore" \
     -H "Authorization: Bearer $NETLIFY_TOKEN"
   ```
5. Verify: fetch `https://ayo-health.netlify.app/` and check a string unique to the new build (for example a new view name or `CACHE` value in `/sw.js`). Check installability in Chrome DevTools (Application, Manifest) or with Playwright via CDP `Page.getInstallabilityErrors`.
6. Only deploy to the `ayo-health` site. Do not create or modify other sites.

Alternative: the owner can drag `site/` onto the Netlify dashboard, then click "Publish deploy" on the new deploy.

---

## 4. Publishing the claude.ai artifact

- Publish the built `app/ayo-app.html` to the **same artifact URL** (pass the URL; read the artifact first in a new session). Supporting files are kept unless replaced.
- Do not upload `sw.js` to the artifact host.
- The page keeps the app's existing `<title>` (AYO, Home Rehab & Care in Cebu City, written with a dash in `src/01_head.html`) across republishes.

---

## 5. The installable app (PWA)

| Item | Detail |
|---|---|
| Manifest | `id`, `start_url`, `scope` = `./`; `display: standalone`; portrait; background `#EA4E61`; theme `#E8434F` |
| Icons | `any`: `icons/splash-192.png`, `splash-512.png` (white AYO wordmark on transparent); `maskable`: `icons/maskable-192.png`, `maskable-512.png` (flat red with wordmark). Favicons 16, 32, 64, `favicon.ico`; Apple touch icon 180 |
| Service worker | `sw.js`, cache name `ayo-v5`, network-first, falls back to cache when offline, removes old caches on activate. Registered only over http(s) |
| Android | Chrome menu, Add to home screen, Install. It opens standalone in the phone layout |
| iPhone | Safari Share, Add to Home Screen. Bluetooth is not available in iPhone browsers; the app explains to type readings |
| Icon refresh | Phones cache icons. After an icon change, **uninstall and reinstall** the app to see new icons |
| Splash | Android builds the launch screen from the manifest background colour and `any` icon |

---

## 6. CLI distribution

- `dist/ayo-vitals-cli.zip` contains `cli/` (tool, README, tests). Node 18 or newer, no dependencies.
- Huawei credentials come from environment variables on the machine running it, never from the zip.
- Not published to npm.

---

## 7. Environment facts

| Topic | Fact |
|---|---|
| Backend | None. No server, database, auth service, SMS provider, payment gateway or AI model is connected |
| Data | `localStorage` per browser and device (`ayo-demo-db`). Every viewer has their own copy; nothing syncs |
| Demo reset | Account menu "Reset demo data", or automatic when `DB_VERSION` changes or data is older than 3 days |
| Time | Demo data is generated relative to today; the seeded "unanswered alert" for Lourdes is 58 minutes old at seed time |
| CDNs | Lucide 0.383.0 (jsDelivr) and Inter (Google Fonts). Offline after first load works through the service worker on Netlify |
| Secrets | The Netlify token is held by the owner as an environment secret; it is not in this package |
| Cloud container | Development happened in an ephemeral cloud container. Anything not in the handover zip is lost when it ends |

---

## Related files

- 00_START_HERE.md
- 06_product_spec.md
- 07_vitals_and_escalation.md
- 08_design_system.md
- 11_compliance_safety_ethics.md
- 15_decision_log.md
- 18_prompts_for_next_agent.md
