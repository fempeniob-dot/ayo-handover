/* ═══════════ PRACTICE WEBSITES (template builder) ═══════════
   Doctors and therapists in the AYO network build their own public practice website from AYO's two templates:
   "Clinic white" (white field, AYO red accent) and "AYO red" (the inverse). Content comes from the profile AYO already
   verified (name, PRC licence, specialties, service areas, consultation hours) plus what the clinician writes.
   The page is a self-contained document rendered into an iframe: in the builder's live preview and in the public view.
   Booking requests from the page reach the clinician in the builder and as a notification. Prototype: sites stay in
   this browser like the rest of the demo data; the web address is a preview of where it would live. */

/* The site's architecture: every section, what it is for, and the details it needs. Required sections can't be hidden. */
const SITE_SECTIONS = [
  { key: 'hero', label: 'Introduction', required: true, purpose: 'Who you are and the one thing you help with, in the first screen. Carries the AYO certified badge and the main booking button.', needs: ['Name and title (from your AYO profile)', 'Headline: what you help patients with', 'One or two sentences of introduction', 'Languages you consult in', 'Years in practice', 'Portrait photo (optional; initials are used without one)'] },
  { key: 'about', label: 'About', required: false, purpose: 'Why patients can trust you: your background and how you work with them and their families.', needs: ['Short biography', 'How you work with patients and families'] },
  { key: 'services', label: 'Services', required: true, purpose: 'What patients can book, how long it takes and where it happens.', needs: ['At least one service', 'For each: name, one-line description, length, and online, clinic or home visit'] },
  { key: 'conditions', label: 'Conditions', required: false, purpose: 'Helps patients recognise their own problem in plain words.', needs: ['Conditions you treat, separated by commas'] },
  { key: 'booking', label: 'Booking', required: true, purpose: 'Turns a visit to the page into an appointment request.', needs: ['Doctors: online consultation hours set in Consultations', 'Therapists: service areas and the home-visit services above', 'Patient fills in name, mobile number and reason'] },
  { key: 'credentials', label: 'Credentials', required: true, purpose: 'Proof of qualification, with the licence AYO has verified.', needs: ['PRC licence (verified by AYO)', 'Education and training', 'Hospital or clinic affiliations', 'Professional memberships'] },
  { key: 'location', label: 'Location and hours', required: true, purpose: 'Where and when patients can see you.', needs: ['Clinic name and address (doctors)', 'Service areas (therapists, from your AYO profile)', 'Hours, one line per schedule'] },
  { key: 'faq', label: 'Questions', required: false, purpose: 'Answers the questions patients ask before booking: fees, PhilHealth and HMOs, what to prepare.', needs: ['Two to five questions and answers'] },
  { key: 'contact', label: 'Contact and footer', required: true, purpose: 'A way to reach the practice, the emergency reminder, and the AYO privacy note.', needs: ['Clinic phone number', 'Clinic email (optional)'] }
];
const SITE_TEMPLATES = [
  { key: 'light', name: 'Clinic white', desc: 'White page, AYO red for actions and the recovery line.' },
  { key: 'inverse', name: 'AYO red', desc: 'The inverse: AYO red page, white type and white buttons.' }
];
const SERVICE_MODES = [['online', 'Online consultation'], ['clinic', 'At the clinic'], ['home', 'Home visit']];
const isTherapist = u => u && u.role === 'provider';
function certLabel(u) { return u.role === 'physician' ? 'AYO certified MD' : /occupational/i.test(u.title || '') ? 'AYO certified OT' : 'AYO certified PT'; }
function slugify(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/,.*$/, '').replace(/\bdr\.?\s*/, 'dr ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

function siteDefaults(u) {
  const doc = u.role === 'physician', av = doc && typeof availOf === 'function' ? availOf(u) : null;
  return {
    owner: u.id, slug: slugify(u.name), template: 'light', published: false, order: SITE_SECTIONS.map(s => s.key), hidden: {},
    headline: '', intro: '', about: '', approach: '', languages: 'English, Cebuano, Tagalog', years: '', photo: '',
    services: doc ? [{ name: 'Online consultation', desc: 'A video call from home, with your AYO record if you choose to share it.', mins: av ? av.slot : 30, mode: 'online' }]
      : [{ name: 'Home therapy session', desc: 'Assessment and exercise treatment at home, with a program to keep doing between visits.', mins: 60, mode: 'home' }],
    conditions: '', education: '', affiliations: '', memberships: '',
    clinicName: '', address: '', hours: doc && av ? `Online consultations: ${daysText(av.days)}, ${av.from} to ${av.to}` : 'Home visits: Monday to Saturday, 8:00 AM to 5:00 PM',
    faq: [{ q: 'How much does it cost?', a: doc ? 'Online consultations are free during the AYO pilot.' : 'Fees are shown before your first visit. Session packages cost less per visit.' }],
    phone: '0949 166 8104', email: '', bookings: []
  };
}
function siteOf(uid_) { DB.sites ||= {}; const u = user(uid_); if (!u) return null; return DB.sites[uid_] ||= siteDefaults(u); }
/* What's still missing before the site can go live */
function siteChecks(s) {
  const u = user(s.owner), miss = [];
  if (!s.headline.trim()) miss.push(['hero', 'Add a headline']);
  if (!s.intro.trim()) miss.push(['hero', 'Add a short introduction']);
  if (!s.services.some(x => x.name.trim())) miss.push(['services', 'Add at least one service']);
  if (!isTherapist(u) && !(s.clinicName.trim() || s.address.trim()) && !s.services.every(x => x.mode === 'online')) miss.push(['location', 'Add your clinic name and address']);
  if (!s.hours.trim()) miss.push(['location', 'Add your hours']);
  if (!s.phone.trim()) miss.push(['contact', 'Add a clinic phone number']);
  if (u.role === 'physician' && !availOf(u).on) miss.push(['booking', 'Turn on online consultation hours in Consultations so patients can book']);
  if (!/^[a-z0-9-]{3,60}$/.test(s.slug)) miss.push(['design', 'Use 3 to 60 lowercase letters, numbers or dashes for the web address']);
  else if (Object.values(DB.sites || {}).some(o => o !== s && o.slug === s.slug)) miss.push(['design', 'That web address is taken']);
  return miss;
}
const siteUrl = s => 'ayo.health/' + s.slug;
const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

/* ─── The website document ─── */
const SITE_CSS = `
:root{--bg:#fff;--ink:#1D2027;--soft:#5F6673;--line:#E8E9ED;--accent:#D92D3E;--accent-ink:#B42332;--panel:#FBF1F2;--btn-bg:#D92D3E;--btn-ink:#fff;--btn2-line:#D9DBE1;--seal-bg:#D92D3E;--seal-ink:#fff;--focus:#B42332}
.t-inverse{--bg:#C42538;--ink:#fff;--soft:rgba(255,255,255,.84);--line:rgba(255,255,255,.24);--accent:#fff;--accent-ink:#fff;--panel:#A81E2F;--btn-bg:#fff;--btn-ink:#B42332;--btn2-line:rgba(255,255,255,.5);--seal-bg:#fff;--seal-ink:#C42538;--focus:#fff}
*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.6 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;font-feature-settings:"cv11","ss01"}
a{color:inherit}a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--focus);outline-offset:3px}
.wrap{max-width:1120px;margin:0 auto;padding:0 32px}
.top{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:1px solid transparent;transition:border-color .2s}
.top.scrolled{border-bottom-color:var(--line)}
.top .wrap{display:flex;align-items:center;gap:28px;height:72px}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none;font-weight:600;font-size:16px;letter-spacing:-.01em;white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}.brand .mono{flex:none}.brand .bn{overflow:hidden;text-overflow:ellipsis;min-width:0}
.mono{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--bg);font-size:13px;font-weight:600;letter-spacing:.02em}
.nav{display:flex;gap:26px;margin-left:auto;font-size:15px}
.nav a{text-decoration:none;color:var(--soft)}.nav a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:48px;padding:0 22px;border-radius:999px;border:1px solid var(--btn-bg);background:var(--btn-bg);color:var(--btn-ink);font:600 15px/1 Inter,system-ui,sans-serif;text-decoration:none;cursor:pointer;transition:filter .15s}
.btn:hover{filter:brightness(1.06)}.btn.sm{height:40px;padding:0 18px;font-size:14px;white-space:nowrap;flex:none}
.btn.quiet{background:transparent;color:var(--ink);border-color:var(--btn2-line)}
.hero{padding:88px 0 0}
.hero-grid{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:64px;align-items:end}
.seal{display:inline-flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;border:1px solid var(--line);border-radius:999px;font-size:14px;font-weight:600;letter-spacing:-.005em;text-decoration:none}
.seal-mark{width:30px;height:30px;border-radius:50%;background:var(--seal-bg);display:grid;place-items:center}
.seal small{font-weight:400;color:var(--soft);font-size:13px;margin-left:2px}
h1{margin:28px 0 0;font-size:clamp(46px,7.4vw,92px);line-height:.98;font-weight:600;letter-spacing:-.04em;max-width:11ch}
.role{margin:18px 0 0;font-size:22px;line-height:1.35;color:var(--soft);letter-spacing:-.01em}
.lede{margin:36px 0 0;font-size:24px;line-height:1.38;letter-spacing:-.015em;max-width:30ch;font-weight:500}
.intro{margin:16px 0 0;color:var(--soft);max-width:54ch}
.cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:36px}
.portrait{aspect-ratio:4/5;border-radius:150px 150px 24px 24px;overflow:hidden;background:var(--panel);display:grid;place-items:center;position:relative}
.portrait img{width:100%;height:100%;object-fit:cover;display:block}
.portrait .ini{font-size:84px;font-weight:600;letter-spacing:-.04em;color:var(--accent-ink);opacity:.9}
.t-inverse .portrait .ini{color:#fff}
.curve{display:block;width:100%;height:auto;margin-top:64px;overflow:visible}
.curve path{fill:none;stroke:var(--accent);stroke-width:2.25;stroke-linecap:round;stroke-dasharray:1200;stroke-dashoffset:1200;animation:draw 1.8s cubic-bezier(.6,0,.2,1) .25s forwards}
.curve circle{fill:var(--accent);opacity:0;animation:land .3s ease-out 1.95s forwards}
@keyframes draw{to{stroke-dashoffset:0}}@keyframes land{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.curve path{animation:none;stroke-dashoffset:0}.curve circle{animation:none;opacity:1}html{scroll-behavior:auto}}
.facts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:32px;margin:0;padding:28px 0 0}
.facts dt{font-size:14px;color:var(--soft)}.facts dd{margin:4px 0 0;font-size:17px;font-weight:500}
section.block{padding:104px 0 0}
.split{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,8fr);gap:48px;border-top:1px solid var(--line);padding-top:32px}
h2{margin:0;font-size:34px;line-height:1.12;font-weight:600;letter-spacing:-.025em}
.split .side p{margin:12px 0 0;color:var(--soft);font-size:15px;max-width:30ch}
.prose p{margin:0 0 16px;max-width:62ch}.prose p:last-child{margin-bottom:0}
.prose h3{margin:28px 0 8px;font-size:17px;font-weight:600}
.svc{list-style:none;margin:0;padding:0}
.svc li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 24px;padding:22px 0;border-bottom:1px solid var(--line)}
.svc li:first-child{padding-top:0}
.svc b{font-size:19px;font-weight:600;letter-spacing:-.01em}
.svc p{margin:0;color:var(--soft);grid-column:1;max-width:56ch}
.svc .meta{grid-row:1/3;grid-column:2;text-align:right;font-size:15px;color:var(--soft);white-space:nowrap}
.svc .meta span{display:block;color:var(--ink);font-weight:500}
.conds{margin:0;font-size:24px;line-height:1.5;letter-spacing:-.015em;max-width:40ch}
.conds span{white-space:nowrap}
.book{background:var(--panel);border-radius:28px;padding:40px;display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:48px;margin-top:0}
.t-inverse .book{box-shadow:inset 0 0 0 1px var(--line)}
.book h2{color:var(--accent-ink)}
.steps{margin:24px 0 0;padding:0;list-style:none;counter-reset:s}
.steps li{counter-increment:s;display:grid;grid-template-columns:28px 1fr;gap:12px;padding:10px 0;color:var(--soft);font-size:15px}
.steps li::before{content:counter(s);width:24px;height:24px;border-radius:50%;border:1px solid var(--accent-ink);color:var(--accent-ink);display:grid;place-items:center;font-size:12px;font-weight:600}
.book form{display:grid;gap:18px}
.lab{font-size:14px;font-weight:600;margin-bottom:8px;display:block}
.days,.times{display:flex;flex-wrap:wrap;gap:8px}
.chip{height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--btn2-line);background:var(--bg);color:var(--ink);font:500 14px/1 Inter,system-ui,sans-serif;cursor:pointer}
.chip[aria-pressed="true"]{background:var(--btn-bg);border-color:var(--btn-bg);color:var(--btn-ink)}
.chip:disabled{opacity:.4;cursor:not-allowed}
.row2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.in{width:100%;height:46px;border-radius:12px;border:1px solid var(--btn2-line);background:var(--bg);color:var(--ink);padding:0 14px;font:400 16px Inter,system-ui,sans-serif}
textarea.in{height:auto;padding:12px 14px;resize:vertical}
.in::placeholder{color:var(--soft);opacity:.8}
.check{display:flex;gap:10px;align-items:flex-start;font-size:14px;color:var(--soft)}
.check input{margin-top:3px;accent-color:var(--btn-bg)}
.err{color:var(--accent-ink);font-size:14px;font-weight:600;min-height:0}
.t-inverse .err{color:#fff}
.done{display:none;text-align:left}.done.on{display:block}.done h3{font-size:24px;margin:0 0 8px;letter-spacing:-.015em}
.cred{min-width:0}.side .cert{margin-top:28px;max-width:280px}
.cred dl{margin:0;display:grid;grid-template-columns:200px minmax(0,1fr);gap:16px 32px}
.cred dt{color:var(--soft);font-size:15px}.cred dd{margin:0}
.cert{border:1px solid var(--line);border-radius:24px;padding:24px;display:grid;gap:12px;justify-items:start}
.cert .seal-mark{width:52px;height:52px}
.cert b{font-size:18px;letter-spacing:-.01em}.cert p{margin:0;font-size:14px;color:var(--soft)}
.loc{display:grid;gap:28px;max-width:62ch}.loc .hours p{display:flex;gap:16px}
.loc p{margin:0 0 6px}.loc .soft{color:var(--soft)}
.areas{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.areas span{border:1px solid var(--line);border-radius:999px;padding:4px 12px;font-size:14px}
.faq details{border-bottom:1px solid var(--line);padding:18px 0}.faq details:first-child{padding-top:0}
.faq summary{cursor:pointer;font-weight:600;font-size:18px;list-style:none;display:flex;justify-content:space-between;gap:16px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";color:var(--accent);font-weight:400;font-size:22px;line-height:1}
.faq details[open] summary::after{content:"\\2212"}
.faq p{margin:10px 0 0;color:var(--soft);max-width:62ch}
footer{margin-top:120px;border-top:1px solid var(--line);padding:40px 0 48px;font-size:14px;color:var(--soft)}
footer .wrap{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:end}
footer b{color:var(--ink);font-size:16px}
footer .pw{display:flex;align-items:center;gap:8px;justify-content:flex-end}
.sos{margin-top:10px}
@media (max-width:860px){
  .wrap{padding:0 22px}.nav{display:none}.top .wrap{height:64px}.top .btn{margin-left:auto}
  .hero{padding-top:36px}.hero-grid{grid-template-columns:1fr;gap:28px}.portrait{width:112px;order:-1;border-radius:56px 56px 16px 16px}.portrait .ini{font-size:38px}h1{margin-top:20px}.role{font-size:19px}.curve{margin-top:44px}
  .lede{font-size:21px}.facts{grid-template-columns:1fr 1fr;gap:20px}
  section.block{padding-top:72px}.split{grid-template-columns:1fr;gap:20px}h2{font-size:28px}
  .book{grid-template-columns:1fr;padding:26px 22px;gap:28px;border-radius:22px}
  .svc li{grid-template-columns:1fr}.svc .meta{grid-row:auto;grid-column:1;text-align:left}.svc .meta span{display:inline;margin-right:8px}
  .conds{font-size:20px}.days{flex-wrap:nowrap;overflow-x:auto;margin:0 -22px;padding:2px 22px 6px;scrollbar-width:none}.days .chip{flex:none}.cred{grid-template-columns:1fr}.cred dl{grid-template-columns:1fr;gap:2px 0}.cred dd{margin-bottom:12px}
  .loc{grid-template-columns:1fr;gap:24px}.row2{grid-template-columns:1fr}
  footer .wrap{grid-template-columns:1fr}footer .pw{justify-content:flex-start}
}`;

/* Booking runs inside the page: picks a time, checks the form, and hands the request to AYO */
const SITE_JS = `
(function(){
  var data = JSON.parse(document.getElementById('book-data').textContent);
  var top = document.querySelector('.top'); addEventListener('scroll', function(){ top.classList.toggle('scrolled', scrollY > 8); }, { passive: true });
  document.addEventListener('click', function(e){
    var a = e.target.closest('a[href^="#"]'); if (a) { var t = document.querySelector(a.getAttribute('href')); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }
    var d = e.target.closest('[data-day]'); if (d) pickDay(d.dataset.day);
    var s = e.target.closest('[data-slot]'); if (s) { document.querySelectorAll('[data-slot]').forEach(function(b){ b.setAttribute('aria-pressed', b === s); }); form.slot.value = s.dataset.slot; }
    var w = e.target.closest('[data-win]'); if (w) { document.querySelectorAll('[data-win]').forEach(function(b){ b.setAttribute('aria-pressed', b === w); }); form.win.value = w.dataset.win; }
  });
  var form = document.getElementById('book-form'); if (!form) return;
  function pickDay(k){
    document.querySelectorAll('[data-day]').forEach(function(b){ b.setAttribute('aria-pressed', b.dataset.day === k); });
    var box = document.getElementById('times'); if (!box || !data.slots) return; form.slot.value = '';
    box.innerHTML = data.slots.filter(function(x){ return x.day === k; }).map(function(x){ return '<button type="button" class="chip" data-slot="' + x.iso + '" aria-pressed="false">' + x.time + '</button>'; }).join('');
  }
  var first = document.querySelector('[data-day]'); if (first) pickDay(first.dataset.day);
  form.addEventListener('submit', function(e){
    e.preventDefault(); var err = document.getElementById('book-err'), f = form;
    var need = data.kind === 'consult' ? (!f.slot.value && 'Choose a time.') : (!f.win.value && 'Choose a time of day.');
    need = need || (!f.name.value.trim() && 'Enter your name.') || (!/^(\\+?63|0)9\\d{2}[\\s-]?\\d{3}[\\s-]?\\d{4}$/.test(f.phone.value.trim()) && 'Enter a Philippine mobile number, like 0917 123 4567.') || (!f.reason.value.trim() && 'Tell us briefly what you need help with.') || (!f.ok.checked && 'Agree to the privacy note to send your request.');
    if (need) { err.textContent = need; return; } err.textContent = '';
    var req = { ayo: 'site-book', site: data.site, kind: data.kind, slot: f.slot ? f.slot.value : '', win: f.win ? f.win.value : '', day: f.pday ? f.pday.value : '', area: f.area ? f.area.value : '', service: f.service ? f.service.value : '', name: f.name.value.trim(), phone: f.phone.value.trim(), reason: f.reason.value.trim() };
    try { parent.postMessage(req, '*'); } catch (x) {}
    form.hidden = true; var ok = document.getElementById('book-done'); ok.classList.add('on'); ok.querySelector('[data-when]').textContent = data.kind === 'consult' ? (document.querySelector('[data-slot][aria-pressed="true"]') || {}).textContent || '' : f.win.value; ok.focus();
  });
})();`;

function curveSVG() {
  return `<svg class="curve" viewBox="0 0 1000 90" preserveAspectRatio="none" aria-hidden="true"><path d="M2 82 C 180 82, 280 80, 390 66 S 560 26, 700 20 L 968 14" pathLength="1200"/><circle cx="972" cy="14" r="6.5"/></svg>`;
}
function sealHTML(u, big) {
  const mark = `<span class="seal-mark">${wordmark(big ? 15 : 9, 'var(--seal-ink)')}</span>`;
  return big ? `<div class="cert" id="certified">${mark}<b>${esc(certLabel(u))}</b><p>AYO checked ${esc(u.role === 'physician' ? 'Dr. ' + u.name.replace(/,.*$/, '').trim().split(/\s+/).pop() : firstName(u.name))}’s PRC licence and credentials before listing them in the AYO network, and reviews them every year.</p></div>`
    : `<a class="seal" href="#certified">${mark}<span>${esc(certLabel(u))}</span><small>PRC licence verified</small></a>`;
}
function siteDocument(s, { preview = false } = {}) {
  const u = user(s.owner), doc = u.role === 'physician', name = esc(u.name), first = esc(doc ? 'Dr. ' + u.name.replace(/,.*$/, '').trim().split(/\s+/).pop() : firstName(u.name));
  const show = k => !s.hidden[k] && s.order.includes(k);
  const svcs = s.services.filter(x => x.name.trim()), modeL = Object.fromEntries(SERVICE_MODES);
  const bookLabel = doc ? 'Book a consultation' : 'Request a home visit';
  const years = String(s.years || '').trim(), langs = String(s.languages || '').trim();
  const where = doc ? (s.clinicName || s.address || 'Online, anywhere in the Philippines') : (u.areas || []).join(', ');
  /* Booking data: real open slots for doctors (from their AYO consultation hours), service areas for therapists */
  let book;
  if (doc) {
    const slots = (availOf(u).on ? openSlots(u, 10) : []).map(iso => ({ iso, day: dayKey(iso), dayL: fmtDate(iso, { weekday: 'short', month: 'short', day: 'numeric' }), time: fmtTime(iso) }));
    const days = [...new Map(slots.map(x => [x.day, x.dayL])).entries()].slice(0, 7);
    book = { kind: 'consult', site: s.slug, slots, html: slots.length ? `<div><span class="lab" id="l-day">Day</span><div class="days" role="group" aria-labelledby="l-day">${days.map(([k, l]) => `<button type="button" class="chip" data-day="${k}" aria-pressed="false">${esc(l)}</button>`).join('')}</div></div>
      <div><span class="lab" id="l-time">Time</span><div class="times" id="times" role="group" aria-labelledby="l-time"></div><input type="hidden" name="slot"></div>`
      : `<p class="soft">No online times are open right now. Call the clinic to book.</p><input type="hidden" name="slot">` };
  } else {
    const hs = svcs.filter(x => x.mode === 'home');
    book = { kind: 'visit', site: s.slug, html: `<div class="row2"><div><label class="lab" for="b-svc">Service</label><select class="in" id="b-svc" name="service">${(hs.length ? hs : svcs).map(x => `<option>${esc(x.name)}</option>`).join('')}</select></div>
      <div><label class="lab" for="b-area">Barangay</label><select class="in" id="b-area" name="area">${(u.areas || []).map(a => `<option>${esc(a)}</option>`).join('')}<option>Another barangay in Cebu City</option></select></div></div>
      <div class="row2"><div><label class="lab" for="b-day">Preferred day</label><select class="in" id="b-day" name="pday">${['Any weekday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map(d => `<option>${d}</option>`).join('')}</select></div>
      <div><span class="lab" id="l-win">Time of day</span><div class="times" role="group" aria-labelledby="l-win">${['Morning', 'Afternoon'].map(w => `<button type="button" class="chip" data-win="${w}" aria-pressed="false">${w}</button>`).join('')}</div><input type="hidden" name="win"></div></div>` };
  }
  const nav = [['about', 'About'], ['services', 'Services'], ['booking', 'Book'], ['location', 'Location']].filter(([k]) => show(k));
  const S = {
    hero: () => `<header class="hero" id="top"><div class="wrap"><div class="hero-grid"><div>
        ${sealHTML(u)}
        <h1>${name}</h1>
        <p class="role">${esc(u.title)} in Cebu City</p>
        ${s.headline ? `<p class="lede">${esc(s.headline)}</p>` : ''}${s.intro ? `<p class="intro">${esc(s.intro)}</p>` : ''}
        <div class="cta"><a class="btn" href="#booking">${bookLabel}</a>${show('services') ? `<a class="btn quiet" href="#services">See services</a>` : ''}</div></div>
      <div class="portrait">${s.photo ? `<img src="${esc(s.photo)}" alt="Portrait of ${name}">` : `<span class="ini" aria-hidden="true">${esc(initials(u.name))}</span>`}</div></div>
      ${curveSVG()}
      <dl class="facts">${[langs && ['Languages', langs], years && ['In practice', years + (/^\d+$/.test(years) ? ' years' : '')], where && [doc ? 'Clinic' : 'Home visits in', where]].filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></header>`,
    about: () => s.about || s.approach ? `<section class="block" id="about"><div class="wrap"><div class="split"><div class="side"><h2>About ${first}</h2></div><div class="prose">${lines(s.about).map(p => `<p>${esc(p)}</p>`).join('')}${s.approach ? `<h3>How ${first} works with patients</h3>${lines(s.approach).map(p => `<p>${esc(p)}</p>`).join('')}` : ''}</div></div></div></section>` : '',
    services: () => svcs.length ? `<section class="block" id="services"><div class="wrap"><div class="split"><div class="side"><h2>Services</h2><p>${doc ? 'Book online consultations here. For clinic visits, call the clinic.' : 'All sessions happen at your home, with a program to keep doing between visits.'}</p></div>
      <ul class="svc">${svcs.map(x => `<li><b>${esc(x.name)}</b><span class="meta"><span>${esc(modeL[x.mode] || '')}</span>${x.mins ? esc(x.mins) + ' minutes' : ''}</span>${x.desc ? `<p>${esc(x.desc)}</p>` : ''}</li>`).join('')}</ul></div></div></section>` : '',
    conditions: () => s.conditions.trim() ? `<section class="block" id="conditions"><div class="wrap"><div class="split"><div class="side"><h2>Conditions ${first} treats</h2></div><p class="conds">${s.conditions.split(',').map(x => x.trim()).filter(Boolean).map((x, i, a) => `<span>${esc(x)}${i < a.length - 1 ? ',' : ''}</span>`).join(' ')}</p></div></div></section>` : '',
    booking: () => `<section class="block" id="booking"><div class="wrap"><div class="book"><div><h2>${bookLabel}</h2>
        <ol class="steps">${(doc ? ['Choose a time that suits you.', 'Tell ' + first + ' what you need help with.', 'The clinic texts you to confirm, with the video call link.'] : ['Tell ' + first + ' where you live and when suits you.', first + ' texts you to agree on a date and time.', 'The first visit starts with an assessment at your home.']).map(x => `<li>${esc(x)}</li>`).join('')}</ol>
        ${doc ? `<p class="intro" style="font-size:15px">Online consultations are free during the AYO pilot.</p>` : u.fee ? `<p class="intro" style="font-size:15px">Home visit: ${esc(peso(u.fee))}${(u.packages || [])[0] ? `. Package of ${u.packages[0].visits} visits: ${esc(peso(u.packages[0].price))}.` : '.'}</p>` : ''}</div>
      <div><form id="book-form" novalidate>${book.html}
        <div class="row2"><div><label class="lab" for="b-name">Your name</label><input class="in" id="b-name" name="name" autocomplete="name"></div><div><label class="lab" for="b-phone">Mobile number</label><input class="in" id="b-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="0917 123 4567"></div></div>
        <div><label class="lab" for="b-reason">What do you need help with?</label><textarea class="in" id="b-reason" name="reason" rows="3" placeholder="${doc ? 'For example: knee pain after walking' : 'For example: walking again after a stroke'}"></textarea></div>
        <label class="check"><input type="checkbox" name="ok"><span>${first} and AYO may use these details to contact me about this request, under the Data Privacy Act of 2012.</span></label>
        <p class="err" id="book-err" role="alert"></p>
        <div><button class="btn" type="submit">${doc ? 'Request this time' : 'Send request'}</button></div></form>
        <div class="done" id="book-done" tabindex="-1" role="status"><h3>Request sent</h3><p class="intro">${doc ? 'You asked for <b data-when></b>. The clinic will text you to confirm.' : 'You asked for a <b data-when></b> visit. ' + first + ' will text you to agree on a time.'}</p></div></div></div></div></section>`,
    credentials: () => `<section class="block" id="credentials"><div class="wrap"><div class="split"><div class="side"><h2>Credentials</h2>${sealHTML(u, true)}</div><div class="cred"><dl>
        <dt>PRC licence</dt><dd>Verified by AYO</dd>
        ${[['Education and training', s.education], ['Affiliations', s.affiliations], ['Memberships', s.memberships]].filter(([, v]) => v.trim()).map(([k, v]) => `<dt>${k}</dt><dd>${lines(v).map(esc).join('<br>')}</dd>`).join('')}
        ${(u.specialties || []).length ? `<dt>Focus</dt><dd>${esc(u.specialties.join(', '))}</dd>` : ''}</dl></div></div></div></section>`,
    location: () => `<section class="block" id="location"><div class="wrap"><div class="split"><div class="side"><h2>${doc ? 'Clinic and hours' : 'Where and when'}</h2></div><div class="loc">
        <div>${doc ? `${s.clinicName ? `<p><b>${esc(s.clinicName)}</b></p>` : ''}${s.address ? `<p class="soft">${esc(s.address)}</p>` : ''}${!s.clinicName && !s.address ? '<p class="soft">Online consultations only.</p>' : ''}`
          : `<p><b>Home visits in Cebu City</b></p><div class="areas">${(u.areas || []).map(a => `<span>${esc(a)}</span>`).join('')}</div>`}</div>
        <div class="hours">${lines(s.hours).map(h => `<p>${esc(h)}</p>`).join('')}</div></div></div></div></section>`,
    faq: () => s.faq.some(x => x.q.trim()) ? `<section class="block" id="faq"><div class="wrap"><div class="split"><div class="side"><h2>Questions</h2></div><div class="faq">${s.faq.filter(x => x.q.trim()).map(x => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}</div></div></div></section>` : '',
    contact: () => ''
  };
  const body = s.order.filter(show).map(k => S[k]()).join('');
  const brandName = doc ? (s.clinicName || u.name) : u.name;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name} · ${esc(u.title)} in Cebu City</title><meta name="description" content="${esc(s.headline || u.title)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>${SITE_CSS}</style></head><body class="${s.template === 'inverse' ? 't-inverse' : ''}">
<nav class="top" aria-label="Site"><div class="wrap"><a class="brand" href="#top"><span class="mono" aria-hidden="true">${esc(initials(u.name))}</span><span class="bn">${esc(brandName)}</span></a>
  <div class="nav">${nav.map(([k, l]) => `<a href="#${k}">${l}</a>`).join('')}</div><a class="btn sm" href="#booking">${doc ? 'Book' : 'Request a visit'}</a></div></nav>
<main>${body}</main>
<footer><div class="wrap"><div><b>${name}</b><div>${esc(u.title)}${s.clinicName && doc ? ', ' + esc(s.clinicName) : ''}</div><div>${esc(s.phone)}${s.email ? ' &nbsp; ' + esc(s.email) : ''}</div>
  <div class="sos">In an emergency, call 911. Online consultations are not for emergencies.</div></div>
  <div><div class="pw">Part of the AYO care network ${wordmark(14, 'var(--accent)')}</div><div style="text-align:right;margin-top:6px">Your details are handled under the Data Privacy Act of 2012.</div></div></div></footer>
<script type="application/json" id="book-data">${JSON.stringify({ kind: book.kind, site: book.site, slots: book.slots || null }).replace(/</g, '\\u003c')}<\/script>
<script>${SITE_JS}<\/script></body></html>`;
}

/* ─── The builder (doctors and therapists) ─── */
NAVS.physician.splice(NAVS.physician.length, 0, ['d_site', 'My website', 'globe', () => (siteOf(S.user.id).bookings || []).filter(b => b.status === 'new').length]);
NAVS.provider.splice(NAVS.provider.length - 1, 0, ['t_site', 'My website', 'globe', () => (siteOf(S.user.id).bookings || []).filter(b => b.status === 'new').length]);
SHORT_NAV['My website'] = 'Website';
function siteField(k, label, { type = 'text', rows = 3, hint = '', placeholder = '', req = false } = {}) {
  const s = siteOf(S.user.id), v = k.split('.').reduce((o, p) => o == null ? '' : o[p], s) ?? '', id = 'ws-' + k.replace(/\./g, '-');
  const ctl = type === 'textarea' ? `<textarea class="input" id="${id}" rows="${rows}" data-input="wsSet" data-k="${k}" placeholder="${esc(placeholder)}">${esc(v)}</textarea>`
    : `<input class="input" id="${id}" type="${type}" value="${esc(v)}" data-input="wsSet" data-k="${k}" placeholder="${esc(placeholder)}">`;
  return `<div class="field"><label for="${id}">${esc(label)}${req ? '' : ' <span class="muted">(optional)</span>'}</label>${ctl}${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
}
function siteEditorHTML(p) {
  const u = S.user, s = siteOf(u.id), tab = p.tab || 'design', miss = siteChecks(s), doc = u.role === 'physician', newB = (s.bookings || []).filter(b => b.status === 'new').length;
  const tabs = [['design', 'Design'], ['content', 'Content'], ['structure', 'Structure'], ['bookings', 'Booking requests' + (newB ? ` (${newB})` : '')]];
  const v = doc ? 'd_site' : 't_site';
  let pane = '';
  if (tab === 'design') pane = `
    <section class="stack"><h2 class="h3">Template</h2><div class="ws-tpls" role="radiogroup" aria-label="Template">${SITE_TEMPLATES.map(tp => `<button class="ws-tpl ${tp.key}" role="radio" aria-checked="${s.template === tp.key}" data-a="wsTpl" data-k="${tp.key}"><span class="ws-sw" aria-hidden="true"><i></i><i></i><i></i></span><b>${tp.name}</b><span class="small muted">${tp.desc}</span></button>`).join('')}</div></section>
    <section class="stack"><div class="section-head"><h2 class="h3">Sections</h2><span class="small muted">Shown in this order</span></div><div class="card list">${s.order.map((k, i) => { const d = SITE_SECTIONS.find(x => x.key === k); return `<div class="li static ws-sec"><span class="grow"><span class="t" style="display:block">${d.label}</span><span class="s" style="display:block">${d.required ? 'Required' : s.hidden[k] ? 'Hidden' : 'Shown'}</span></span>
      <button class="btn ghost icon sm" data-a="wsMove" data-k="${k}" data-d="-1" aria-label="Move ${d.label} up" ${i === 0 || k === 'hero' || k === 'contact' || s.order[i - 1] === 'hero' ? 'disabled' : ''}>${ic('arrow-up')}</button><button class="btn ghost icon sm" data-a="wsMove" data-k="${k}" data-d="1" aria-label="Move ${d.label} down" ${i >= s.order.length - 2 || k === 'hero' || k === 'contact' ? 'disabled' : ''}>${ic('arrow-down')}</button>
      ${d.required ? `<span class="ws-lock" title="Required">${ic('lock')}</span>` : `<input type="checkbox" role="switch" class="switch" aria-label="Show ${d.label}" ${s.hidden[k] ? '' : 'checked'} data-change="wsShow" data-k="${k}">`}</div>`; }).join('')}</div></section>
    <section class="stack"><h2 class="h3">Web address</h2>${siteField('slug', 'Address', { req: true, hint: 'ayo.health/' + s.slug + ' (preview address in this prototype)' })}</section>`;
  if (tab === 'content') pane = `
    <details class="disclose ws-grp" open><summary>Introduction</summary><div class="stack">${siteField('headline', 'Headline', { req: true, placeholder: doc ? 'Knee, hip and shoulder care that continues at home.' : 'Rehab at home after surgery or a stroke.', hint: 'What you help patients with, in one sentence.' })}${siteField('intro', 'Introduction', { type: 'textarea', rows: 3, req: true })}
      <div class="grid2">${siteField('languages', 'Languages')}${siteField('years', 'Years in practice', { type: 'number' })}</div>
      <div class="field"><label for="ws-photo">Portrait photo <span class="muted">(optional)</span></label><div class="row" style="gap:10px;flex-wrap:wrap"><input id="ws-photo" class="input" type="file" accept="image/*" data-change="wsPhoto" style="padding-top:8px;flex:1;min-width:200px">${s.photo ? '<button class="btn sm" data-a="wsPhotoOff">Remove</button>' : ''}</div><span class="hint">Resized on this device to keep the page fast. Your initials are shown without a photo.</span></div></div></details>
    <details class="disclose ws-grp"><summary>About</summary><div class="stack">${siteField('about', 'Biography', { type: 'textarea', rows: 4, hint: 'A new line starts a new paragraph.' })}${siteField('approach', 'How you work with patients and families', { type: 'textarea', rows: 3 })}</div></details>
    <details class="disclose ws-grp"><summary>Services (${s.services.length})</summary><div class="stack">${s.services.map((x, i) => `<fieldset class="ws-item"><legend class="label">Service ${i + 1}</legend>${siteField(`services.${i}.name`, 'Name', { req: true })}${siteField(`services.${i}.desc`, 'One-line description')}
      <div class="grid2"><div class="field"><label for="ws-m${i}">Where</label><select class="input" id="ws-m${i}" data-change="wsSel" data-k="services.${i}.mode">${SERVICE_MODES.map(([k, l]) => `<option value="${k}" ${x.mode === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>${siteField(`services.${i}.mins`, 'Minutes', { type: 'number' })}</div>
      ${s.services.length > 1 ? `<div><button class="btn sm ghost danger" data-a="wsDel" data-l="services" data-i="${i}">Remove service</button></div>` : ''}</fieldset>`).join('')}
      ${s.services.length < 8 ? `<div><button class="btn sm" data-a="wsAdd" data-l="services">${ic('plus')}Add a service</button></div>` : ''}</div></details>
    <details class="disclose ws-grp"><summary>Conditions</summary>${siteField('conditions', 'Conditions you treat', { type: 'textarea', rows: 3, hint: 'Separate with commas. Use the words patients use.' })}</details>
    <details class="disclose ws-grp"><summary>Credentials</summary><div class="stack"><div class="callout green">${ic('badge-check')}<span class="txt">Your PRC licence is verified by AYO. The page shows the “${certLabel(u)}” badge.</span></div>${siteField('education', 'Education and training', { type: 'textarea', rows: 2, hint: 'One per line.' })}${siteField('affiliations', 'Hospital or clinic affiliations', { type: 'textarea', rows: 2, hint: 'One per line.' })}${siteField('memberships', 'Professional memberships', { type: 'textarea', rows: 2, hint: 'One per line.' })}</div></details>
    <details class="disclose ws-grp"><summary>Location and hours</summary><div class="stack">${doc ? siteField('clinicName', 'Clinic name') + siteField('address', 'Clinic address') : `<p class="small muted">Service areas come from your AYO profile: ${esc((u.areas || []).join(', '))}. Change them in Settings.</p>`}${siteField('hours', 'Hours', { type: 'textarea', rows: 2, req: true, hint: 'One line per schedule.' })}</div></details>
    <details class="disclose ws-grp"><summary>Questions (${s.faq.length})</summary><div class="stack">${s.faq.map((x, i) => `<fieldset class="ws-item"><legend class="label">Question ${i + 1}</legend>${siteField(`faq.${i}.q`, 'Question', { req: true })}${siteField(`faq.${i}.a`, 'Answer', { type: 'textarea', rows: 2, req: true })}<div><button class="btn sm ghost danger" data-a="wsDel" data-l="faq" data-i="${i}">Remove question</button></div></fieldset>`).join('')}${s.faq.length < 5 ? `<div><button class="btn sm" data-a="wsAdd" data-l="faq">${ic('plus')}Add a question</button></div>` : ''}</div></details>
    <details class="disclose ws-grp"><summary>Contact</summary><div class="grid2">${siteField('phone', 'Clinic phone', { req: true })}${siteField('email', 'Clinic email', { type: 'email' })}</div></details>`;
  if (tab === 'structure') pane = `<p class="small muted">Every AYO practice website follows this structure. Required sections can’t be hidden, so every page answers who you are, what you offer, how to book, and why to trust you.</p>
    <ol class="ws-arch">${s.order.map(k => { const d = SITE_SECTIONS.find(x => x.key === k), m = miss.filter(x => x[0] === k); return `<li><div class="row" style="justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${d.label}</b>${d.required ? badge('Required', 'b-blue') : badge(s.hidden[k] ? 'Hidden' : 'Optional', 'b-grey')}${m.length ? badge('Needs details', 'b-amber') : d.required ? badge('Ready', 'b-green') : ''}</div><p class="small">${esc(d.purpose)}</p><ul class="small muted">${d.needs.map(n => `<li>${esc(n)}</li>`).join('')}</ul></li>`; }).join('')}</ol>`;
  if (tab === 'bookings') { const list = (s.bookings || []).slice().reverse();
    pane = list.length ? `<div class="card list">${list.map(b => `<div class="li static ws-bk"><span class="grow" style="white-space:normal"><span class="t" style="display:block">${esc(b.name)} · ${esc(b.phone)}</span><span class="s" style="display:block">${esc(b.kind === 'consult' ? 'Online consultation, ' + fmtStamp(b.slot) : `${b.service}, ${b.area}, ${b.day}, ${b.win.toLowerCase()}`)}</span><span class="small" style="display:block;margin-top:4px">${esc(b.reason)}</span><span class="small muted">Sent ${ago(b.at)}</span></span>
      ${b.status === 'new' ? `<button class="btn sm" data-a="wsBk" data-id="${b.id}" data-s="declined">Decline</button><button class="btn sm primary" data-a="wsBk" data-id="${b.id}" data-s="contacted">Mark contacted</button>` : badge(b.status === 'contacted' ? 'Contacted' : 'Declined', b.status === 'contacted' ? 'b-green' : 'b-grey')}</div>`).join('')}</div>
      <p class="small muted">Requests from your website. Call or text the patient to confirm, then mark the request as contacted.</p>` : `<div class="card">${empty('inbox', 'No requests yet', 'Requests from your website’s booking section appear here.')}</div>`; }
  return `<div class="page-head"><div><h1 class="h1">My website</h1><p class="sub">${s.published ? `Live at <b>${esc(siteUrl(s))}</b>` : 'Draft. Only you can see it until you publish.'}</p></div>
    <div class="row wrap">${s.published ? badge('Published', 'b-green') : badge('Draft', 'b-grey')}<button class="btn" data-a="wsView">${ic('eye')}View site</button>${s.published ? `<button class="btn" data-a="wsPub" data-on="0">Unpublish</button>` : `<button class="btn primary" data-a="wsPub" data-on="1">${ic('globe')}Publish</button>`}</div></div>
  ${miss.length ? `<div class="callout amber">${ic('list-checks')}<span class="txt"><b>Before you publish:</b> ${miss.map(x => esc(x[1])).join('; ')}.</span></div>` : ''}
  <div class="ws">
    <div class="ws-edit"><div class="tabs" role="tablist" aria-label="Website builder">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" data-a="go" data-v="${v}" data-tab="${k}">${l}</button>`).join('')}</div><div class="stack">${pane}</div></div>
    <div class="ws-prev"><div class="ws-bar"><div class="seg-ctl" role="group" aria-label="Preview size">${[['desktop', 'Desktop', 'monitor'], ['phone', 'Phone', 'smartphone']].map(([k, l, i]) => `<button data-a="wsDev" data-k="${k}" aria-pressed="${(S.wsDev || 'desktop') === k}">${ic(i)}${l}</button>`).join('')}</div><span class="small muted ws-url">${ic('lock')}${esc(siteUrl(s))}</span></div>
      <div class="ws-frame ${S.wsDev === 'phone' ? 'phone' : ''}"><iframe id="ws-iframe" title="Website preview" loading="lazy"></iframe></div></div>
  </div>`;
}
VIEWS.d_site = { role: 'physician', render: p => { onNext(wsPreview); return siteEditorHTML(p); } };
VIEWS.t_site = { role: 'provider', render: p => { onNext(wsPreview); return siteEditorHTML(p); } };
/* The preview keeps its scroll position as you edit */
function wsPreview() {
  const f = $('#ws-iframe'); if (!f || !S.user) return; const s = siteOf(S.user.id);
  let y = 0; try { y = f.contentWindow ? f.contentWindow.scrollY : 0; } catch (e) { }
  f.onload = () => { try { if (y) f.contentWindow.scrollTo(0, y); } catch (e) { } };
  f.srcdoc = siteDocument(s, { preview: true }); wsFit();
}
/* Desktop preview renders the real 1280px page, scaled to fit the frame */
function wsFit() {
  const f = $('#ws-iframe'), box = f && f.parentElement; if (!f) return;
  if (box.classList.contains('phone')) { f.style.cssText = ''; return; }
  const k = Math.min(1, box.clientWidth / 1280);
  f.style.cssText = `width:${1280}px;height:${Math.ceil(box.clientHeight / k)}px;transform:scale(${k});transform-origin:0 0`;
}
window.addEventListener('resize', () => { if ($('#ws-iframe')) wsFit(); });
let _wsT = 0;
function wsChanged(full) { saveDB(); clearTimeout(_wsT); _wsT = setTimeout(() => { if (full) render(); else wsPreview(); }, 350); }
I.wsSet = el => {
  const s = siteOf(S.user.id), path = el.dataset.k.split('.'), last = path.pop(), obj = path.reduce((o, p) => o[p], s);
  obj[last] = el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.dataset.k === 'slug' ? el.value.toLowerCase().replace(/[^a-z0-9-]/g, '') : el.value;
  if (el.dataset.k === 'slug' && el.value !== obj[last]) el.value = obj[last];
  wsChanged();
};
I.wsSel = el => { const s = siteOf(S.user.id), path = el.dataset.k.split('.'), last = path.pop(); path.reduce((o, p) => o[p], s)[last] = el.value; wsChanged(); };
I.wsShow = el => { const s = siteOf(S.user.id); if (SITE_SECTIONS.find(x => x.key === el.dataset.k).required) return; if (el.checked) delete s.hidden[el.dataset.k]; else s.hidden[el.dataset.k] = true; wsChanged(true); };
A.wsTpl = d => { siteOf(S.user.id).template = d.k; saveDB(); render(); };
A.wsDev = d => { S.wsDev = d.k; render(); };
A.wsMove = d => {
  const s = siteOf(S.user.id), i = s.order.indexOf(d.k), j = i + Number(d.d);
  if (j < 1 || j > s.order.length - 2 || ['hero', 'contact'].includes(d.k)) return;
  [s.order[i], s.order[j]] = [s.order[j], s.order[i]]; saveDB(); render();
  const b = $(`[data-a="wsMove"][data-k="${d.k}"][data-d="${d.d}"]`); if (b && !b.disabled) b.focus();
};
A.wsAdd = d => { const s = siteOf(S.user.id); s[d.l].push(d.l === 'faq' ? { q: '', a: '' } : { name: '', desc: '', mins: 30, mode: S.user.role === 'physician' ? 'clinic' : 'home' }); saveDB(); render(); };
A.wsDel = d => { const s = siteOf(S.user.id); s[d.l].splice(Number(d.i), 1); saveDB(); render(); };
I.wsPhoto = el => {
  const f = el.files && el.files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast('Choose a photo (JPG or PNG).', 'err');
  const img = new Image(), url = URL.createObjectURL(f);
  img.onload = () => { const sc = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    siteOf(S.user.id).photo = c.toDataURL('image/jpeg', .82); saveDB(); render(); toast('Photo added'); };
  img.onerror = () => toast('That photo couldn’t be read.', 'err'); img.src = url;
};
A.wsPhotoOff = () => { siteOf(S.user.id).photo = ''; saveDB(); render(); };
A.wsPub = d => {
  const s = siteOf(S.user.id);
  if (d.on === '1') { const miss = siteChecks(s); if (miss.length) return toast('Add the missing details first: ' + miss[0][1].toLowerCase() + '.', 'err'); s.published = true; s.publishedAt = new Date().toISOString(); audit('Published practice website ' + siteUrl(s)); toast('Published at ' + siteUrl(s)); }
  else { s.published = false; audit('Unpublished practice website'); toast('Unpublished. The page is hidden from patients.'); }
  saveDB(); render();
};
A.wsBk = d => { const s = siteOf(S.user.id), b = (s.bookings || []).find(x => x.id === d.id); if (!b) return; b.status = d.s; audit(`Marked a website booking request as ${d.s}`); saveDB(); render(); toast(d.s === 'contacted' ? 'Marked contacted' : 'Request declined'); };

/* The public page: full screen, the way patients see it */
A.wsView = d => openSitePage(d && d.id ? d.id : S.user.id);
function openSitePage(ownerId) {
  const s = siteOf(ownerId); if (!s) return;
  let r = document.getElementById('site-root'); if (!r) { r = document.createElement('div'); r.id = 'site-root'; document.body.insertBefore(r, document.getElementById('modal-root')); }
  r.innerHTML = `<div class="site-view" role="dialog" aria-modal="true" aria-label="${esc(user(ownerId).name)} website"><div class="site-bar"><span class="small">${ic('lock')}${esc(siteUrl(s))}</span>${s.published ? '' : '<span class="badge b-amber">Draft preview</span>'}<span class="spacer"></span><button class="btn sm" data-a="wsClose">${ic('x')}Close</button></div><iframe id="site-iframe" title="${esc(user(ownerId).name)} website"></iframe></div>`;
  $('#site-iframe').srcdoc = siteDocument(s); if (window.lucide) lucide.createIcons(); document.documentElement.classList.add('in-call');
  $('#site-root [data-a="wsClose"]').focus();
}
A.wsClose = () => { const r = document.getElementById('site-root'); if (r) r.innerHTML = ''; document.documentElement.classList.remove('in-call'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('#site-root .site-view') && !S.modal) A.wsClose(); });
/* Booking requests from a practice website (preview or public page) */
window.addEventListener('message', e => {
  const m = e.data; if (!m || m.ayo !== 'site-book') return;
  const frames = ['ws-iframe', 'site-iframe'].map(id => document.getElementById(id)).filter(Boolean);
  if (!frames.some(f => f.contentWindow === e.source)) return;
  const s = Object.values(DB.sites || {}).find(x => x.slug === m.site); if (!s) return;
  const clean = k => String(m[k] || '').slice(0, 400);
  const b = { id: uid('wb'), kind: m.kind === 'consult' ? 'consult' : 'visit', slot: clean('slot'), win: clean('win'), day: clean('day'), area: clean('area'), service: clean('service'), name: clean('name'), phone: clean('phone'), reason: clean('reason'), at: new Date().toISOString(), status: 'new' };
  (s.bookings ||= []).push(b);
  notify(s.owner, `New booking request from your website: ${b.name}, ${b.kind === 'consult' ? fmtStamp(b.slot) : b.area}`, { v: user(s.owner).role === 'physician' ? 'd_site' : 't_site', tab: 'bookings' });
  saveDB();
});
/* Patients and other clinicians reach a published site from the clinician's name */
{ const r = VIEWS.d_overview.render; VIEWS.d_overview.render = p => { const html = r(p), s = siteOf(S.user.id);
  const card = `<section class="card pad row wrap" style="gap:12px;justify-content:space-between;margin-bottom:16px"><div class="row" style="gap:12px;min-width:0"><span class="icon-tile ${s.published ? 'green' : 'grey'}">${ic('globe')}</span><div style="min-width:0"><b>${s.published ? 'Your website is live' : 'Your practice website is a draft'}</b><div class="small muted">${s.published ? esc(siteUrl(s)) + ((s.bookings || []).some(b => b.status === 'new') ? ' · ' + plural(s.bookings.filter(b => b.status === 'new').length, 'new request') : '') : 'Publish it so patients can book you from your own page.'}</div></div></div><button class="btn" data-a="go" data-v="d_site">Open builder</button></section>`;
  const i = html.indexOf('<div class="stats six">'); return i < 0 ? html + card : html.slice(0, i) + card + html.slice(i); }; }

/* ─── Demo data: Dr. Ybañez's site is live on Clinic white; Kyla's is a draft on AYO red ─── */
function seedSites(db) {
  const prev = DB; DB = db;   // siteDefaults reads the users and consultation hours being seeded
  try {
    const a = siteDefaults(user('u_doc1')), b = siteDefaults(user('u_pt1'));
    Object.assign(a, { published: true, publishedAt: dAt(-12, 10), years: 15,
      headline: 'Knee, hip and shoulder care that continues at home.',
      intro: 'I see patients before and after joint surgery, and keep them moving through recovery with AYO’s home therapists.',
      about: 'Orthopedic surgeon in Cebu City for 15 years, with most of my work in knee and hip replacement and sports injuries.\nI refer patients to AYO therapists so rehab happens at home, and I follow their progress between visits.',
      approach: 'Families are welcome in every consultation. I explain the plan in English, Cebuano or Tagalog, and I write it down so you can check it later.',
      services: [
        { name: 'Online follow-up consultation', desc: 'A video call from home to review pain, progress and medicines.', mins: 30, mode: 'online' },
        { name: 'Pre- and post-surgery consultation', desc: 'Planning before knee or hip surgery, and checks after.', mins: 30, mode: 'clinic' },
        { name: 'Home rehab plan with AYO therapists', desc: 'A referral and plan so your therapy happens at home.', mins: 20, mode: 'online' }],
      conditions: 'Knee osteoarthritis, knee and hip replacement, ACL and meniscus injuries, shoulder pain, rotator cuff tears, fractures, low back pain',
      education: 'Doctor of Medicine (demo)\nResidency in Orthopedic Surgery, Cebu City (demo)', affiliations: 'Talamban Orthopedic Clinic (demo)', memberships: 'Orthopedic specialty society (demo)',
      clinicName: 'Talamban Orthopedic Clinic', address: 'Gov. M. Cuenco Avenue, Talamban, Cebu City (demo address)',
      hours: 'Clinic: Monday to Friday, 9:00 AM to 12:00 PM\nOnline consultations: Monday to Saturday, 5:00 PM to 8:00 PM',
      faq: [{ q: 'How much does an online consultation cost?', a: 'Online consultations are free during the AYO pilot. Clinic consultation fees are shared when you call.' },
        { q: 'Do you accept PhilHealth and HMOs?', a: 'Clinic visits accept PhilHealth and most HMOs. Bring your card and a valid ID.' },
        { q: 'What should I prepare for an online consultation?', a: 'A quiet room, your medicines, and any X-ray or lab results. A family member can join the call.' }],
      phone: '0917 555 0160', email: 'clinic@demo.ayo',
      bookings: [{ id: 'wb_demo1', kind: 'consult', slot: dAt(2, 17, 30), win: '', day: '', area: '', service: '', name: 'Marites Lim (demo)', phone: '0917 555 0177', reason: 'Right knee pain when climbing stairs for 3 months', at: dAt(0, 9, 12), status: 'new' }] });
    Object.assign(b, { template: 'inverse', years: 7,
      headline: 'Rehab at home after surgery, a stroke or a fall.',
      intro: 'I bring therapy to your home in Talamban, Banilad, Mabolo and Lahug, so you practise where you actually live.',
      about: 'Licensed physical therapist for 7 years, in hospital wards and now in patients’ homes.\nMost of my patients are recovering from knee replacement or a stroke.',
      approach: 'We set goals together, like walking to church or cooking again, and I teach your family how to help safely.',
      services: [{ name: 'Home assessment', desc: 'A full assessment at home and a plan with goals you choose.', mins: 75, mode: 'home' },
        { name: 'Home therapy session', desc: 'Exercise, walking and balance training, with a program to keep doing.', mins: 60, mode: 'home' },
        { name: 'Caregiver training', desc: 'Safe transfers, walking support and exercises for the family.', mins: 45, mode: 'home' }],
      conditions: 'Knee and hip replacement, stroke, Parkinson’s disease, falls and poor balance, back pain, weakness after a hospital stay',
      education: 'BS Physical Therapy (demo)', memberships: 'Physical therapy professional association (demo)',
      faq: [{ q: 'How much is a home visit?', a: 'A home visit is ₱1,200. A package of 6 visits is ₱6,600.' }, { q: 'Do I need a doctor’s referral?', a: 'Yes. AYO asks a partner doctor to check your referral before the first visit.' }],
      phone: '0917 555 0133' });
    db.sites = { u_doc1: a, u_pt1: b };
  } finally { DB = prev; }
  return db;
}
{ const s0 = seedCalls; seedCalls = db => seedSites(s0(db)); }
