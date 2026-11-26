# 08. Design system

Purpose: the complete visual, interaction and copy language of AYO, taken from the code (`src/01_head.html`, `src/02_core.js`, `src/08_auth.js`) and the owner's decisions. Use this to rebuild the same look in any framework.

Direction in one line: **minimal, calm, trustworthy healthcare, red and white, white dominates, subtle glass only where it earns its place.** Inspired by the clarity of Apple Health and the usability of Linear, without copying either.

---

## 1. Brand

### 1.1 Logo
- The **official logo** is the owner's uploaded PNG: the lowercase wordmark "ayo" in white on a red vertical gradient. Stored as `brand/ayo-logo.png` (original), with vector traces `brand/ayo-logo-white.svg`, `brand/ayo-logo-red.svg` and `brand/ayo-app-icon.svg`.
- In the app the mark is drawn as vector paths (`POSE.LOGO` in `src/02_core.js`, rendered by `wordmark(h, color)` and `brandTile()`), so it scales and can animate.
- The A has a dot (drawn with a mask notch) that doubles as the wheelchair's front caster in the animation. The y is a rounded bent path.
- Brand gradient (logo tile and splash): `#E8434F` base with `linear-gradient(180deg, #F6AAAF 0%, #EF7782 20%, #EA4E61 36%, #EB4B5A 50%, #EE464F 66%, #DC4053 82%, #C13758 100%)`.
- Theme colour (browser chrome): `#E8434F`. Manifest `background_color` `#EA4E61`.
- Tagline: **"Move better. Live better."**

### 1.2 Icons, favicon, install and splash (decisions)
| File | Use | Decision |
|---|---|---|
| `favicon.ico`, `favicon-16/32/64.png` | Browser tab | The AYO logo, replacing an earlier heart icon (owner reported the heart) |
| `icon-180.png` | Apple home screen | Logo on the red gradient |
| `icon-192/512/1024.png` | General app icons | Logo on the red gradient |
| `maskable-192/512.png` | Android adaptive icon (`purpose: maskable`) | Flat `#EA4E61` with the white wordmark inside the safe zone, so Android masks cleanly |
| `splash-192/512.png` | Manifest `purpose: any`, used by Android for the launch screen | **Transparent background, white wordmark only.** The owner asked to remove the rounded tile seen on the Android launch screen, keeping just the "ayo" letters on the red background |

Users must reinstall the app to pick up new icons.

## 2. Colour tokens

Defined as CSS variables on `:root`. Dark values apply under `prefers-color-scheme: dark` (unless `data-theme="light"`) and under `[data-theme="dark"]`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--red` | `#D92D3E` | same | Primary actions, active states, brand |
| `--red-deep` | `#B42332` | `#F06473` | Text on soft red, hover |
| `--red-soft` | `#FFF0F1` | `rgba(217,45,62,.16)` | Selected and active backgrounds |
| `--coral` | `#F0705F` | same | Second stop of the red-to-coral gradient |
| `--bg` | `#F8F9FB` | `#15171C` | Page background |
| `--surface` | `#FFFFFF` | `#1C1F26` | Cards |
| `--surface-2` | `#F3F4F7` | `#232731` | Insets, hovers, vital tiles |
| `--text` | `#20242C` | `#ECEEF2` | Main text |
| `--muted` | `#6B7380` | `#A2A9B5` | Secondary text. **Chosen over the brief's `#737B88` to meet WCAG AA (4.78:1 vs 4.27:1)** |
| `--border` | `#E9EBF0` | `#2A2E37` | Dividers |
| `--border-strong` | `#D9DCE3` | `#353A45` | Inputs, buttons |
| `--success` / `-text` / `-soft` | `#16A36A` / `#117A50` / `#E8F6EF` | text `#4FCB95` | Done, acknowledged, normal |
| `--warning` / `-text` / `-soft` | `#D99A28` / `#9A6A12` / `#FBF3E4` | text `#E8B65A` | Watch, pending |
| `--info` / `-text` / `-soft` | `#377DB5` / `#2F6A9A` / `#EAF2F9` | text `#7FB3DD` | Information, family, secondary chart series |
| `--neutral-soft` | `#F0F1F4` | `#262A33` | Grey badges |
| `--glass` | `rgba(255,255,255,.66)` | `rgba(28,31,38,.62)` | Glass surfaces |
| `--ring` | `0 0 0 3px rgba(217,45,62,.28)` | same | Focus ring |

High contrast mode (Profile or account drawer) darkens secondary text and strengthens borders; in dark mode it lightens `--muted` to `#D9DDE3`.

Status colours have darker text variants so badges pass contrast.

## 3. Typography
- **Inter** (Google Fonts, 400, 500, 600, 700) with system fallbacks. Body 15 px, line-height 1.5, `cv11` and `ss01` features.
- Scale: `.h1` 26 px (30 px from 900 px wide), `.h2` 20 px, `.h3` 16 px, `.small` 13 px, labels 13 px weight 500. Letter-spacing -0.01 to -0.02 em on headings.
- Tabular numerals (`.num`) for every figure, time and amount.
- Text size preference: Standard, Large, Extra large (applied as zoom).

## 4. Icons
- **Lucide 0.383.0** (UMD from jsDelivr), outline, stroke 1.75, 18 px default, 22 px in the bottom navigation. No emoji, no mixed icon sets.

## 5. Spacing and radii
- 8-point spacing. Page padding 24 px desktop, 16 px phone.
- Radii: `--r-sm` 8 (small buttons, inputs inside controls), 10 (buttons, inputs), `--r` 12, `--r-lg` 16 (cards), `--r-xl` 24 (hero cards, sheets, modals), full pill for chips and badges.
- One primary action per screen. No cards inside cards. Whitespace and dividers before borders.

## 6. Glass and gradients
- Glass = translucent surface + 18 to 20 px backdrop blur + thin light border + soft shadow.
- **Only on:** sign-in card, patient care-status hero, bottom navigation, sticky top bars, sheets and overlays. **Never** on tables, forms, notes or charts.
- One soft red-to-coral gradient: journey progress, hero glow, live visit card, figure accents. Nothing else.

## 7. Component inventory

| Component | Class | Notes |
|---|---|---|
| Card | `.card`, `.card.pad` | White surface, 16 px radius, light shadow |
| Glass hero | `.card.glass.hero-glow` | Care status on patient Home |
| Appointment card | `.appt-card` with `.date-tile` | Date tile (month and day), title, time, status badge |
| Live visit card | `.card-live` | Brand red gradient, "Live" pill with pulse, 3-step progress (On the way, Arrived, Visit done) |
| Stat tile | `.stat` (`.stats`, `.four`, `.six`) | Label with icon and a large value; clickable variants scale on press |
| Icon tile | `.icon-tile` red, green, amber, blue | 40 px rounded square with an icon |
| Badge | `.badge` + `.b-red/.b-green/.b-amber/.b-blue/.b-grey`, `.nodot` | Pill with a status dot |
| Chip | `.chip`, `.chip.sm` | Selectable pill (checkbox inside), permission chips |
| Switch | `.switch` in `.switch-row` | Knob slides with a springy curve, track fills green |
| Segmented control | `.seg-ctl` (`.full`) | Sliding indicator moves between options |
| Tabs | `.tabs` | Sliding underline indicator, scroll cue when it overflows |
| Sidebar nav | `.nav` | Sliding active background; tablet shows short labels in an icon rail |
| Bottom nav | `.bottomnav` | Fixed, glass, sliding pill indicator |
| Modal and sheet | `.overlay` `.modal` (`.wide`, drawer) | Bottom sheet on phones, centred dialog on desktop, focus trapped, Escape closes |
| Toast | `.toast` | **At most 2 visible**; cleared on sign-out |
| Table | `.tbl` in `.table-wrap` | Becomes stacked cards on phones; scroll cue when wide |
| List row | `.li` | Icon, title, subtitle, chevron |
| Timeline | `.timeline` | Patient history with coloured event icons |
| Journey | `.journey` | 5-segment progress with labels (max 2 lines in Bisaya) |
| Line chart | `lineChart()` | Round axis ticks, optional goal line (green dashed), **limit lines** (amber or red dashed, labels alternate sides), thinned x labels for long ranges, hover tips, draws once inside `.view` |
| Sparkline, ring, bars | `sparkline()`, `ring()`, `bars()` | Small summaries |
| Callout | `.callout.red/.amber/.blue/.green` | Precautions, guidance |
| SOS card | `.sos-card` | 911 in 44 px numerals on a red gradient |
| Slider | `.slider` | Pain 0 to 10: large thumb, filled track, live value |
| Stars | `.stars` | Rating, pop on select |
| Vitals inputs | `.input.big`, `.vbp`, `.vin .unit` | 56 px, 24 px numerals, centred, unit inside, top / bottom number with a slash |
| Vital tiles | `.vital-tiles` | Watch card: 3 tiles, labels wrap |
| Gate card | `.gate-card.locked` | Red edge and soft gradient when exercises are paused; disabled done buttons are 35% opacity with dashed border |
| Alert row | `.alert-row` | Clinician and AYO alert lists |
| AI card | `.ai-card` | Blue-tinted, "AI summary · demo" badge |
| Skeleton | `.skel` | Shimmer placeholder; no full-page spinners |

States for every screen: loading, empty (icon, title, hint, action), error, unauthorized, success.

## 8. Motion
- Motion explains a change of state. If it cannot be justified in one sentence, remove it.
- Timings: 120 ms press feedback; 150 to 240 ms controls; 250 to 320 ms sheets, drawers and page changes. Easing `cubic-bezier(.2,.7,.2,1)`; springy curve `cubic-bezier(.3,1.2,.5,1)` for sliding indicators and switches.
- Page enter: fade and 6 px rise (`viewin`). Sheets slide up on phones; drawers slide from the right.
- Sliding indicators on tabs, segmented controls, sidebar and bottom bar (`slideIndicator`, `animateIndicators`).
- One-time feedback: check-off pop, chart lines and rings draw once, stars pop.
- Animate only transform and opacity. `prefers-reduced-motion` switches to instant or fade. Nothing loops except an exercise demo the user opened and live status pulses.

## 9. Opening animation
- Shown once per browser session (`sessionStorage 'ayo-intro'`), skippable, on the brand gradient.
- Story: the "ayo" wordmark becomes a person in a **wheelchair** drawn in the logo's letterforms: **A = legs** (the A's dot = front caster), **y = torso and arm**, **O = head**. The person leans forward, pushes up to standing, reaches out for balance, then settles back into the logo with a light sweep.
- Keyframes at 0, 420, 1100, 1280, 1540, 1780, 2100, 2380, 2540, 3080 ms (`INTRO` in `src/08_auth.js`), poses interpolated with follow-through (`poseAt`, `setPose`). Sheen then fade out; the app appears about 1.25 s after the sweep ends. Total roughly 3.3 s to 4.5 s including the tagline.
- Tagline animation: "Move better. Live better." in large type (`clamp(24px, 7vw, 34px)`), words step up one by one, then a rising curve draws underneath (the recovery line) ending in a dot that pops. Sized with the viewport variables so it stays centred on phones.
- Reduced motion: no movement, logo and tagline fade.
- Remotion version for video: `remotion/src/AyoIntro.tsx` (square and 16:9), rendered to `remotion/out/ayo-intro.mp4`.
- The same character, in red, demonstrates home exercises (sit-to-stand keeps an ordinary chair, as its instructions say).

## 10. Device adaptation
- `detectDevice()` classifies **phone, tablet or desktop** from user agent and Client Hints, coarse pointer, touch, screen size and a tall aspect ratio (phones in "desktop site" mode report wide windows). It sets `data-device` and `data-input` (`touch` or `mouse`) on `<html>` and re-runs on resize and rotation.
- **fitPhone:** when Chrome on a phone uses "Desktop site" (about 980 px layout viewport), the page is zoomed (`--fit`, `data-fit`) so it renders the mobile layout; `retargetMedia` keeps media queries matching.
- **Viewport variables:** all `vw`, `vh`, `dvh` sizes use `--vw`, `--vh`, `--dvh`, which are divided by `--fit` under `[data-fit]`. This fixed an off-centre splash and login on phones.
- Phone: stacked tables, full-width actions, bottom sheets, clinician drawer, patient bottom bar, single column.
- Tablet: clinician sidebar as an icon rail with short labels (`SHORT_NAV`), patient two-column Home with bottom bar, targets at least 44 px.
- Desktop: full sidebar, tables, patient rail on the left.
- Tested on 6 device profiles with no sideways scrolling; vitals screens tested at 375 px.

## 11. Accessibility
- WCAG 2.2 AA target: contrast (see `--muted` decision), keyboard access, visible focus ring, focus trapped in dialogs, labels on every input (no placeholder-only labels), `aria-label` on icon buttons and charts, `role="status"` on live results, `aria-pressed` and `aria-checked` on toggles.
- Large text, high contrast, dark mode, reduced motion, Save mobile data (no autoplay, fewer animations).
- Touch targets 44 px or more; vitals inputs 56 px.

## 12. Copy rules
- Never show **"EHR"**. Use **My Records** (patients), **Clinical Records** (clinicians), **Patient History**.
- Patients read plain words ("How far your knee bends", "Top number"); clinicians read clinical terms ("Knee flexion", "BP systolic").
- Statuses in sentence case ("Under review", "Awaiting information").
- Buttons say what happens ("Save reading", "Confirm visit"). Errors say what went wrong and how to fix it.
- **No em dashes in interface text.** Empty values read "Not provided" or "Not assigned".
- **No prices** for AYO subscriptions; plans show as pilot. Therapist fees set by therapists are shown to patients.
- Demo data is labelled (demo pill, "Demo data" badges, "Demo receipt. Not a tax invoice.").
- Family wording names the patient ("at Ramon's home", "Ramon's vitals").
- Safety lines stay visible: "AYO is not an emergency service", "Watch readings are not medical measurements".

## 13. Localisation
- English (`en`), Bisaya / Cebuano (`ceb`), Tagalog (`fil`) via `t('English text', vars)` with dictionaries in `src/02c_dict.js`, `src/07f_devices.js` and `src/07j_vitals_i18n.js`. Missing strings fall back to English.
- Translated: sign-in, onboarding, every patient and family screen, notifications text patterns (`eventT`), dates (`LOCALE()`).
- **Clinician, network team and clinic screens stay in English** (clinical English, as in PRC documentation).
- Medical abbreviations (BP, SpO2, mmHg, bpm) stay in English; Bisaya and Tagalog screens show "Some medical terms are shown in English until a reviewed translation is ready."
- All translations are **drafts** needing native-speaker and Cebuano-speaking therapist review. Layouts must hold at 390 px with longer Tagalog strings.

---

## Related files
- 00_START_HERE.md
- 01_why_ayo.md
- 05_personas_and_journeys.md
- 06_product_spec.md
- 09_architecture_and_code.md
- 10_data_model.md
- 12_testing_qa.md
- 14_status_gaps_roadmap.md
- 15_decision_log.md
- 17_glossary.md
