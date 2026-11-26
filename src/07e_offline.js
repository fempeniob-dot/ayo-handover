/* ═══════════ Low-data and offline mode ═══════════
   Detects lost connection (or a demo "no signal" switch), autosaves notes on the device,
   and holds signed notes in an outbox until the connection returns. */
const NET = { online: true, simulated: false };
function initNet() {
  NET.online = navigator.onLine !== false;
  window.addEventListener('online', () => setOnline(true));
  window.addEventListener('offline', () => setOnline(false));
}
function setOnline(on) {
  const was = NET.online; NET.online = on && !NET.simulated;
  if (NET.online && !was) flushOutbox();
  renderNetBanner();
}
I.simOffline = el => { NET.simulated = el.checked; setOnline(navigator.onLine !== false); if (S.modal) renderModal(); };
function renderNetBanner() {
  let b = $('#netbar');
  const pending = (DB && DB.outbox || []).length;
  if (NET.online && !NET.flash) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'netbar'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.className = 'netbar ' + (NET.online ? 'ok' : 'off');
  b.innerHTML = NET.online ? `${ic('wifi')}<span>${esc(NET.flash)}</span>` : `${ic('wifi-off')}<span>${esc(t('You’re offline. Your work is saved on this device and will send when you reconnect.'))}${pending ? ' ' + esc(t('{n} waiting to send.', { n: pending })) : ''}</span>`;
  if (window.lucide) lucide.createIcons();
}
function queueSign(ps) { DB.outbox.push({ id: uid('ob'), kind: 'sign', payload: ps, at: new Date().toISOString() }); saveDB(); }
function flushOutbox() {
  const items = DB.outbox.splice(0); let sent = 0;
  items.forEach(it => { if (it.kind === 'sign') { finalizeSign(it.payload, it.at); sent++; } });
  saveDB();
  if (sent) { NET.flash = t('Back online. {n} sent.', { n: plural(sent, 'note') }); render(); setTimeout(() => { NET.flash = ''; renderNetBanner(); }, 3500); }
}

/* Autosave: the open note is saved on the device a moment after each change. */
let autoT = 0;
document.addEventListener('input', e => {
  const f = e.target.closest && e.target.closest('#notef'); if (!f) return;
  clearTimeout(autoT); autoT = setTimeout(() => autosaveNote(f), 1200);
});
function autosaveNote(f) {
  if (!document.contains(f) || S.view !== 't_note') return;
  const pid = f.dataset.pid, { data } = collectNote(f);
  let n = f.dataset.draft ? DB.notes.find(x => x.id === f.dataset.draft) : null;
  if (!n) { n = Object.assign({ id: uid('n'), patientId: pid, status: 'draft', authorId: S.user.id, createdAt: new Date().toISOString(), signedAt: null, amendments: [], demo: true }, data); DB.notes.push(n); f.dataset.draft = n.id; S.p.tab = n.id; }
  else Object.assign(n, data);
  n.savedAt = new Date().toISOString(); saveDB();
  const s = $('#autosave'); if (s) { s.textContent = 'Saved on this device, ' + fmtTime(n.savedAt); s.classList.add('pulse-once'); setTimeout(() => s.classList.remove('pulse-once'), 600); }
}
/* Clinical Records shows notes signed offline and waiting to send */
{ const r = VIEWS.t_records.render; VIEWS.t_records.render = p => {
  const html = r(p), q = (DB.outbox || []).filter(o => o.kind === 'sign' && o.payload.data);
  if (!q.length) return html;
  const sec = `<section class="card pad stack outbox"><div class="row" style="gap:12px">${ic('cloud-upload')}<div style="flex:1"><b>${plural(q.length, 'note')} waiting to send</b><div class="small muted">Signed on this device while offline. They are added to the record when the connection returns.</div></div></div>
    <div class="list">${q.map(o => `<div class="li static"><span class="icon-tile amber">${ic('clock')}</span><span class="grow"><span class="t" style="display:block">${esc(patient(o.payload.pid).name)} · ${o.payload.data.type === 'assessment' ? 'Initial assessment' : o.payload.data.type === 'discharge' ? 'Discharge summary' : 'Session note'}</span><span class="s" style="display:block">Signed ${fmtStamp(o.at)}</span></span>${badge('Waiting to send', 'b-amber')}</div>`).join('')}</div></section>`;
  const i = html.indexOf('<div class="row wrap"'); return i < 0 ? sec + html : html.slice(0, i) + sec + html.slice(i);
}; }
