/* ═══════════ Language and display preferences ═══════════
   t('English text', {vars}) returns the text in the current language, falling back to English.
   Patient, family, sign-in and onboarding screens are translated; clinician workspaces stay in clinical English.
   Dictionaries live in 02c_dict.js. Translations are drafts awaiting native-speaker and clinical review. */
const LANGS = [['en', 'English', 'English'], ['ceb', 'Bisaya', 'Cebuano'], ['fil', 'Tagalog', 'Filipino']];
let LANG = 'en';
function t(s, vars) {
  let out = (LANG !== 'en' && DICT[LANG] && DICT[LANG][s]) || s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => vars[k] != null ? vars[k] : m);
  return out;
}
function LOCALE() {
  if (LANG === 'fil') return 'fil-PH';
  if (LANG === 'ceb') { try { if (Intl.DateTimeFormat.supportedLocalesOf(['ceb']).length) return 'ceb'; } catch (e) { } return 'fil-PH'; }
  return 'en-PH';
}
/* Device-level preferences survive sign-out; the patient's language is also saved on their account. */
function PREFS() { try { return JSON.parse(localStorage.getItem('ayo-prefs') || '{}'); } catch (e) { return {}; } }
function savePrefs(p) { try { localStorage.setItem('ayo-prefs', JSON.stringify(p)); } catch (e) { } }
function setLang(l, persist = true) {
  LANG = ['en', 'ceb', 'fil'].includes(l) ? l : 'en';
  document.documentElement.lang = LANG === 'en' ? 'en' : LANG === 'fil' ? 'fil' : 'ceb';
  if (persist) { const p = PREFS(); p.lang = LANG; savePrefs(p); if (S.user && S.user.role === 'patient') { S.user.lang = LANG; saveDB(); } }
}
function applyPrefs() {
  const p = PREFS(), root = document.documentElement;
  let lang = p.lang;
  if (!lang) { const nav = (navigator.languages || [navigator.language || 'en']).join(',').toLowerCase(); lang = /(^|,)ceb/.test(nav) ? 'ceb' : /(^|,)(fil|tl)/.test(nav) ? 'fil' : 'en'; }
  setLang(lang, false);
  if (p.text) root.dataset.text = p.text; else delete root.dataset.text;
  const hc = p.contrast === 'high' || (p.contrast == null && window.matchMedia && matchMedia('(prefers-contrast: more)').matches);
  if (hc) root.dataset.contrast = 'high'; else delete root.dataset.contrast;
  if (p.saver === 'on') root.dataset.saver = 'on'; else delete root.dataset.saver;
}
A.setLang = d => {
  setLang(d.l); render();
  if (S.modal) renderModal();
};
A.setPref = (d, el) => { const p = PREFS(); p[d.k] = d.v || null; savePrefs(p); applyPrefs(); render(); if (S.modal) renderModal(); };
I.prefSwitch = el => { const p = PREFS(); p[el.dataset.k] = el.checked ? el.dataset.on : 'off'; savePrefs(p); applyPrefs(); setTimeout(() => { render(); if (S.modal) renderModal(); }, 180); };
