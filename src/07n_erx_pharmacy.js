/* ═══════════ CONNECTED e-PRESCRIPTION & ONLINE PHARMACY FULFILLMENT ═══════════
   Physician standalone RA 6675 e-Prescribing (PDEA S2 guardrail, advisory allergy/duplicate checks,
   2FA signature, QR verification, Cancel and Reissue), Patient and OFW Family Connected Pharmacy
   matcher (Metro Cebu stock/ETA/price, SC/PWD 20% VAT-exempt + CREATE Law, generic substitution
   consent, partial fills), Partner Pharmacist RA 10918 verification and packing portal, and
   operational-only AYO Admin pharmacy SLA metrics. Strictly zero physician commissions. */

/* ─── Role & privacy access guards (RA 10173) ─── */
function canViewRx(u, rx) {
  if (!u || !rx) return false;
  if (u.role === 'admin' || u.role === 'clinic') return false;
  if (u.role === 'patient') {
    if (u.patientId !== rx.patientId) return false;
    if (!u.caregiver) return true;
    const g = careGrant(u);
    return !!(g && (g.perms.progress || g.perms.pharmacy));
  }
  if (u.role === 'pharmacist') {
    return pharmacyOrders().some(o => o.rxId === rx.id && o.pharmacyId === u.pharmacyId);
  }
  return rx.doctorId === u.id
    || accessLevel(u, rx.patientId) === 'full'
    || (typeof recordShared === 'function' && recordShared(u, rx.patientId));
}

function canViewOrder(u, order) {
  if (!u || !order) return false;
  if (u.role === 'admin' || u.role === 'clinic') return false;
  if (u.role === 'patient') {
    if (u.patientId !== order.patientId) return false;
    if (!u.caregiver) return true;
    const g = careGrant(u);
    return !!(g && (g.perms.pharmacy || g.perms.pay || g.perms.progress));
  }
  if (u.role === 'pharmacist') return order.pharmacyId === u.pharmacyId;
  if (u.role === 'physician' || u.role === 'doctor') return accessLevel(u, order.patientId) === 'full';
  return false;
}

function rxTotalRemaining(rx) {
  return (rx && rx.items || []).reduce((s, it) => s + Math.max(0, Number(it.qtyRemaining || 0)), 0);
}
function rxTotalPrescribed(rx) {
  return (rx && rx.items || []).reduce((s, it) => s + Math.max(0, Number(it.qtyPrescribed || it.qty || 0)), 0);
}
function rxIsExpired(rx) {
  return !!(rx && rx.validUntil && Date.now() > new Date(rx.validUntil).getTime());
}

/* Deterministic 21x21 QR SVG for prescription verification */
function rxQrSvg(verifyCode, rxNo) {
  const N = 21;
  const hex = rxDemoSha256((verifyCode || '') + '|' + (rxNo || ''));
  const bits = [];
  for (let i = 0; i < hex.length; i++) {
    const v = parseInt(hex[i], 16);
    bits.push((v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1);
  }
  const inFinder = (r, c, r0, c0) => {
    const dr = r - r0, dc = c - c0;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return 1;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return 1;
    return 0;
  };
  const rects = [];
  let bi = 0;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      let on = inFinder(r, c, 0, 0);
      if (on === null) on = inFinder(r, c, 0, N - 7);
      if (on === null) on = inFinder(r, c, N - 7, 0);
      if (on === null) {
        const sep = (r === 7 && (c <= 7 || c >= N - 8)) || (c === 7 && (r <= 7 || r >= N - 8)) || (r === N - 8 && c <= 7) || (c === N - 8 && r <= 7);
        on = sep ? 0 : bits[(bi++) % bits.length];
      }
      if (on) rects.push(`<rect x="${c + 2}" y="${r + 2}" width="1" height="1"/>`);
    }
  }
  return `<svg viewBox="0 0 ${N + 4} ${N + 4}" width="88" height="88" role="img" aria-label="${esc(t('Verification QR code'))} ${esc(verifyCode)}" style="display:block;flex:none;background:#fff;border:1px solid #E3E5EA;border-radius:10px"><rect width="${N + 4}" height="${N + 4}" fill="#fff"/><g fill="#1B1D22">${rects.join('')}</g></svg>`;
}

/* ─── Upgraded MODALS.rx (preserves teleconsult e-Rx assertions + adds QR, ledger & 1-CTA ordering) ─── */
{
  const rx0 = MODALS.rx;
  MODALS.rx = m => {
    ensurePharmacyDB();
    let rx = rxById(m.id);
    if (!rx) {
      const cs = (DB.consults || []).find(x => x.id === m.id);
      if (cs && cs.rx && cs.rx.length) {
        rx = syncConsultRx(cs, DB);
        saveDB();
      }
    }
    if (!rx) return rx0 ? rx0(m) : { title: t('Prescription'), body: unauthorized() };
    if (!canViewRx(S.user, rx)) return { title: t('Prescription'), body: unauthorized() };

    const doc = user(rx.doctorId) || { name: 'Physician', title: '', license: {} };
    const lic = doc.license || {};
    const p = patient(rx.patientId);
    const isPat = S.user.role === 'patient';
    const isDoc = S.user.role === 'physician' || S.user.role === 'doctor';
    const cancelled = rx.status === 'cancelled';
    const expired = rxIsExpired(rx);
    const rem = rxTotalRemaining(rx);
    const presc = rxTotalPrescribed(rx);
    const replacedBy = rx.replacedByRxId ? rxById(rx.replacedByRxId) : null;
    const replaces = rx.replacesRxId ? rxById(rx.replacesRxId) : null;
    const activeOrders = pharmacyOrders().filter(o => o.rxId === rx.id && !['cancelled', 'rtp_quarantined'].includes(o.status));

    audit('Viewed e-Prescription ' + rx.rxNo, p.id);
    saveDB();

    const statusBadge = cancelled
      ? badge(t('Cancelled'), 'b-red')
      : expired
        ? badge(t('Expired'), 'b-grey')
        : rem === 0
          ? badge(t('Fully dispensed'), 'b-green')
          : badge(t('Active'), 'b-green');

    const wmText = cancelled
      ? `CANCELLED${replacedBy ? ' · REPLACED BY ' + replacedBy.rxNo : ''} · PROTOTYPE · NOT VALID FOR DISPENSING`
      : 'PROTOTYPE · NOT VALID FOR DISPENSING';

    const canOrderNow = isPat && !cancelled && !expired && rem > 0 && can('pharmacy') && NET.online;
    const verifyUrl = `verify.ayo.ph/rx/${rx.verifyCode}`;

    let foot = `<button class="btn" data-a="close">${t('Close')}</button>`;
    if (canOrderNow) {
      foot += `<button class="btn" data-a="printRx">${ic('printer')}${t('Print')}</button>`;
      foot += `<button class="btn primary" data-a="startRxOrder" data-id="${rx.id}">${ic('shopping-bag')}${t('Order from partner pharmacy')}</button>`;
    } else if (isDoc && !cancelled && rx.doctorId === S.user.id) {
      foot += `<button class="btn danger" data-a="modal" data-m="rxCancelReissue" data-id="${rx.id}">${ic('refresh-cw')}Cancel and reissue</button>`;
      foot += `<button class="btn primary" data-a="printRx">${ic('printer')}${t('Print')}</button>`;
    } else {
      foot += `<button class="btn primary" data-a="printRx">${ic('printer')}${t('Print')}</button>`;
    }

    return {
      title: t('Prescription'),
      sub: `${esc(rx.rxNo)} · ${statusBadge}`,
      wide: true,
      body: `<div class="stack">
        ${cancelled ? `<div class="callout red">${ic('circle-x')}<span class="txt"><b>${t('This prescription was cancelled.')}</b> ${esc(rx.cancelReason || '')}${replacedBy ? ` ${esc(t('Replaced by {rxNo}.', { rxNo: replacedBy.rxNo }))}` : ''}</span></div>` : ''}
        <div class="rx-sheet">
          <div class="rx-wm" aria-hidden="true">${esc(wmText)}</div>
          <div class="row wrap" style="justify-content:space-between;align-items:flex-start;gap:12px">
            <header style="flex:1;min-width:180px">
              <b style="font-size:17px">${esc(doc.name)}</b>
              <div class="small">${esc(doc.title || 'Physician')}</div>
              <div class="small num">PRC Lic. No. ${esc(rx.doctorPrc || lic.prc || 'Verified')} · PTR No. ${esc(rx.doctorPtr || lic.ptr || 'Verified')}</div>
              <div class="small">${esc(rx.source || 'AYO e-Prescription')} · ${esc(fmtDate(rx.signedAt, { month: 'long', day: 'numeric', year: 'numeric' }))}</div>
            </header>
            <div class="row" style="gap:10px;align-items:center">
              ${rxQrSvg(rx.verifyCode, rx.rxNo)}
              <div style="min-width:0">
                <div class="small muted">${t('Verification code')}</div>
                <b class="num" style="font-size:16px;letter-spacing:.06em">${esc(rx.verifyCode)}</b>
                <div class="small muted" style="font-size:11px;overflow-wrap:anywhere">${esc(verifyUrl)}</div>
                <button type="button" class="btn ghost sm" data-a="copyText" data-t="${esc(rx.verifyCode)}" style="padding:0 6px;margin-top:2px;height:26px;font-size:12px">${ic('copy')}${t('Copy code')}</button>
              </div>
            </div>
          </div>
          <hr class="divider">
          <div class="rx-pt">
            <span><b>${t('Patient')}:</b> ${esc(p.name)}</span>
            <span><b>${t('Age')}:</b> ${age(p.dob)}</span>
            <span><b>${t('Sex')}:</b> ${esc(t(p.sex))}</span>
            <span><b>${t('Address')}:</b> ${esc([p.address.brgy, p.address.city].filter(Boolean).join(', '))}</span>
            <span><b>${t('Valid until')}:</b> <span class="num">${esc(fmtDate(rx.validUntil))}</span></span>
          </div>
          <div class="rx-symbol" aria-hidden="true">℞</div>
          <ol class="rx-items">${rx.items.map(x => `<li>
            <div><b>${esc(x.generic)}</b>${x.brand ? ` (${esc(x.brand)})` : ''} ${esc(x.strength)} ${esc(t(x.form))} <span class="muted num">#${esc(x.qtyPrescribed)}</span>
              ${x.vatExemptLaw ? `<span class="badge b-blue nodot" style="margin-left:4px">${t('CREATE VAT-exempt')}</span>` : ''}
              ${x.tempSensitive ? `<span class="badge b-amber nodot" style="margin-left:4px">${t('Cold-chain')}</span>` : ''}
            </div>
            <div class="small">Sig: ${esc(x.dose)}, ${esc(x.freq)}${x.duration ? ', ' + esc(x.duration) : ''}${x.notes ? '. ' + esc(x.notes) : ''}</div>
            <div class="small muted num">${esc(t('Remaining: {rem} of {tot}', { rem: x.qtyRemaining, tot: x.qtyPrescribed }))} · ${x.substitutionAllowed ? t('Generic substitution allowed (RA 6675)') : t('Dispense as written')}</div>
          </li>`).join('')}</ol>
          <footer>
            <div class="rx-sign">${esc(doc.name)}<div class="small muted">${t('Signed electronically')} · ${esc(fmtStamp(rx.signedAt))}</div></div>
          </footer>
        </div>
        ${isPat && !cancelled && !expired && rem > 0 && !can('pharmacy') ? lockedNote('order medicines from prescriptions') : ''}
        ${isPat && !NET.online ? `<div class="callout amber">${ic('wifi-off')}<span class="txt">${t('You are offline. Your prescription remains viewable offline, and pharmacy ordering will open when you reconnect.')}</span></div>` : ''}
        ${activeOrders.length && isPat ? `<div class="callout blue">${ic('package')}<span class="txt">${esc(t('Active pharmacy order {no}: {status}.', { no: activeOrders[0].orderNo, status: t(RX_ORDER_LABELS[activeOrders[0].status] || activeOrders[0].status) }))} <button type="button" class="btn sm" data-a="go" data-v="p_orders" data-id="${activeOrders[0].id}" style="margin-left:6px">${t('Track order')}</button></span></div>` : ''}
        <details class="disclose">
          <summary>${t('Verification and dispensing ledger')}</summary>
          <dl class="kv kv-compact" style="margin-top:8px">
            <dt>${t('Prescription no.')}</dt><dd class="num">${esc(rx.rxNo)}</dd>
            <dt>${t('Public verification')}</dt><dd class="num">${esc(verifyUrl)}</dd>
            <dt>${t('Integrity hash')}</dt><dd class="num small" style="overflow-wrap:anywhere">${esc(rx.signatureHash)}</dd>
            <dt>${t('Dispensing balance')}</dt><dd class="num">${esc(t('{rem} of {tot} units remaining', { rem, tot: presc }))}</dd>
            ${replaces ? `<dt>${t('Replaces')}</dt><dd class="num">${esc(replaces.rxNo)}</dd>` : ''}
            <dt>${t('Physician commission')}</dt><dd class="num">₱0.00 (${t('Zero referral or prescription commissions')})</dd>
          </dl>
        </details>
        <p class="small muted">${t('Prototype only: not valid for buying medicines. E-prescriptions require regulatory and legal sign-off before live dispensing.')}</p>
      </div>`,
      foot
    };
  };
}

/* ─── Physician Standalone Write e-Prescription & Cancel/Reissue ─── */
function physicianCredIssue(doc) {
  if (!doc) return 'Physician profile not found.';
  const lic = doc.license || {};
  if (!lic.prc || !lic.ptr) return 'Your PRC License No. and PTR No. are required before signing an e-Prescription.';
  if (lic.prcExpiry && new Date(lic.prcExpiry) < new Date()) return 'Your PRC license expiry date has passed. Update your credentials before signing.';
  return '';
}

function openWriteRx(pid, preset) {
  S.rxWrite = Object.assign({ pid, items: [], replacesRxId: null, draftAlerts: [], errMsg: '' }, preset || {});
  openModal('writeRx', { pid });
}

MODALS.writeRx = m => {
  const pid = m.pid || (S.rxWrite && S.rxWrite.pid);
  const p = patient(pid);
  if (!p || !['physician', 'doctor'].includes(S.user.role) || accessLevel(S.user, pid) !== 'full') {
    return { title: 'Write e-Prescription', body: unauthorized() };
  }
  if (!S.rxWrite || S.rxWrite.pid !== pid) S.rxWrite = { pid, items: [], replacesRxId: null, draftAlerts: [], errMsg: '' };
  const dr = S.rxWrite;
  const credErr = physicianCredIssue(S.user);
  const lic = S.user.license || {};
  const medSugg = [...new Set(PNF_DRUG_CATALOG.map(d => d.generic).concat(String(p.meds || '').split(/[;,]/).map(s => s.trim().split(/\s+/)[0]).filter(Boolean)))];
  const allAlerts = dr.items.flatMap(it => checkRxClinicalAlerts(p, it));

  return {
    title: dr.replacesRxId ? 'Reissue e-Prescription' : 'Write e-Prescription',
    sub: `${esc(p.name)}, ${age(p.dob)} · PRC ${esc(lic.prc || 'Missing')} · PTR ${esc(lic.ptr || 'Missing')}`,
    wide: true,
    body: `<div class="stack">
      ${credErr ? `<div class="callout red">${ic('shield-alert')}<span class="txt"><b>Signing blocked:</b> ${esc(credErr)}</span></div>` : ''}
      ${dr.replacesRxId ? `<div class="callout amber">${ic('refresh-cw')}<span class="txt">Reissuing replacement for cancelled prescription <b>${esc((rxById(dr.replacesRxId) || {}).rxNo || '')}</b>. Review and sign with 2FA.</span></div>` : ''}
      <div class="callout blue small">${ic('info')}<span class="txt"><b>Patient profile:</b> Allergies: ${esc(p.allergies || 'None known')} · Current medicines: ${esc(p.meds || 'None listed')}</span></div>
      ${dr.items.length ? `<section class="card pad stack" style="gap:10px"><div class="section-head"><h3 class="h3">Medicines on this prescription (${dr.items.length})</h3><span class="small muted">RA 6675 generic-first</span></div>
        <ol class="rx-draft">${dr.items.map((x, i) => `<li><div class="row" style="gap:8px;align-items:flex-start"><div style="flex:1;min-width:0">
          <b>${esc(x.generic)}</b>${x.brand ? ` (${esc(x.brand)})` : ''} ${esc(x.strength)} ${esc(x.form)} <span class="num">#${esc(x.qtyPrescribed)}</span>
          ${x.vatExemptLaw ? ' <span class="badge b-blue nodot">CREATE VAT-exempt</span>' : ''}${x.tempSensitive ? ' <span class="badge b-amber nodot">Cold-chain</span>' : ''}
          <div class="small muted">${esc(x.dose)}, ${esc(x.freq)}${x.duration ? ', ' + esc(x.duration) : ''} · Refills: ${x.refillsAllowed} · ${x.substitutionAllowed ? 'Generic substitution allowed' : 'Dispense as written'}</div>
          ${x.notes ? `<div class="small">${esc(x.notes)}</div>` : ''}
        </div><button type="button" class="btn ghost sm" data-a="wrxRemove" data-i="${i}" aria-label="Remove ${esc(x.generic)}">${ic('trash-2')}</button></div></li>`).join('')}</ol>
        ${allAlerts.map(a => `<div class="callout ${a.level} small">${ic('triangle-alert')}<span class="txt">${esc(a.text)}</span></div>`).join('')}
      </section>` : ''}
      <form id="wrx-add" class="card pad stack" data-submit="wrxAdd" novalidate style="gap:12px">
        <h3 class="h3">Add medicine</h3>
        <div class="grid2">
          ${field({ name: 'generic', label: 'Generic name (INN, required)', required: true, attrs: 'list="pnf-sugg" autocomplete="off" data-input="wrxGeneric"', placeholder: 'e.g. Losartan potassium or Celecoxib' })}
          ${field({ name: 'brand', label: 'Brand name (optional)', placeholder: 'e.g. Cozaar or Celebrex' })}
        </div>
        <datalist id="pnf-sugg">${medSugg.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
        <div id="wrx-live-alerts" class="stack" style="gap:8px"></div>
        <div class="grid3">
          ${field({ name: 'strength', label: 'Strength', required: true, placeholder: 'e.g. 50 mg' })}
          ${field({ name: 'form', label: 'Dosage form', options: RX_FORMS, value: 'Tablet', required: true })}
          ${field({ name: 'qty', label: 'Quantity (numeric)', type: 'number', required: true, placeholder: 'e.g. 30', attrs: 'min="1" max="360" inputmode="numeric"' })}
        </div>
        <div class="grid3">
          ${field({ name: 'dose', label: 'Dose', required: true, placeholder: 'e.g. 1 tablet' })}
          ${field({ name: 'freq', label: 'Frequency', required: true, placeholder: 'e.g. once daily in the morning' })}
          ${field({ name: 'duration', label: 'Duration', placeholder: 'e.g. 30 days' })}
        </div>
        <div class="grid2">
          ${field({ name: 'refills', label: 'Refills allowed', options: [{ v: '0', l: '0 (Acute / no refills)' }, { v: '1', l: '1 refill' }, { v: '2', l: '2 refills' }, { v: '3', l: '3 refills (Maintenance)' }], value: '0', required: true })}
          ${field({ name: 'notes', label: 'Plain-language instructions', placeholder: 'e.g. Take after meals' })}
        </div>
        <div class="row wrap" style="gap:16px">
          <label class="check"><input type="checkbox" name="subOk" checked> <span>Allow generic substitution (RA 6675)</span></label>
          <label class="check"><input type="checkbox" name="coldChain"> <span>Temperature-sensitive (cold-chain delivery)</span></label>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button class="btn" type="submit">${ic('plus')}Add medicine to prescription</button>
        </div>
        <p class="small muted">PDEA S2 controlled drugs (opioids, benzodiazepines, barbiturates, stimulants, ketamine, and Tramadol combinations) are blocked under RA 9165 and require a physical yellow prescription outside AYO.</p>
      </form>
      <form id="wrx-sign" class="stack" data-submit="wrxSign" novalidate style="gap:10px">
        <div class="grid2" style="align-items:end">
          ${field({ name: 'pin', label: 'Clinician 2FA signing PIN (6 digits)', type: 'password', required: true, value: '', placeholder: '123456', hint: 'Demo: enter any 6 digits to sign and generate SHA-256 QR verification.', attrs: 'maxlength="6" inputmode="numeric" autocomplete="off"' })}
          <div class="lockline" style="padding-bottom:10px">${ic('shield-check')}Physician commission: ₱0.00. Immutable once signed.</div>
        </div>
      </form>
    </div>`,
    foot: `<button class="btn" data-a="close">Cancel</button><button class="btn primary" type="submit" form="wrx-sign" ${credErr || !dr.items.length ? 'disabled' : ''}>${ic('pen-line')}Sign and issue e-Prescription</button>`
  };
};

I.wrxGeneric = el => {
  const f = el.closest('form');
  if (!f || !S.rxWrite) return;
  const val = el.value.trim();
  const box = $('#wrx-live-alerts', f);
  const s2 = isControlledDrug(val, f.elements.brand ? f.elements.brand.value : '');
  const p = patient(S.rxWrite.pid);
  const cat = catalogLookup(val, '');
  if (cat) {
    if (f.elements.strength && !f.elements.strength.value) f.elements.strength.value = cat.strength;
    if (f.elements.form) f.elements.form.value = cat.form;
    if (f.elements.coldChain) f.elements.coldChain.checked = !!cat.tempSensitive;
    if (cat.antimicrobial && f.elements.refills) f.elements.refills.value = '0';
  }
  if (!box) return;
  if (s2.blocked) {
    box.innerHTML = `<div class="callout red small">${ic('ban')}<span class="txt"><b>PDEA S2 Controlled Drug Blocked:</b> ${esc(s2.message)}</span></div>`;
    if (window.lucide) lucide.createIcons();
    return;
  }
  const alerts = checkRxClinicalAlerts(p, { generic: val, brand: f.elements.brand ? f.elements.brand.value : '', strength: f.elements.strength ? f.elements.strength.value : '' });
  box.innerHTML = alerts.map(a => `<div class="callout ${a.level} small">${ic('triangle-alert')}<span class="txt">${esc(a.text)}</span></div>`).join('');
  if (window.lucide) lucide.createIcons();
};

F.wrxAdd = f => {
  if (!S.rxWrite || !['physician', 'doctor'].includes(S.user.role)) return;
  const genericRaw = (f.elements.generic.value || '').trim();
  const brandRaw = (f.elements.brand.value || '').trim();
  const abx = isAntimicrobialDrug(genericRaw, brandRaw);
  const fd = validate(f, {
    generic: v => { const c = isControlledDrug(v, brandRaw); return c.blocked ? c.message : ''; },
    brand: v => { const c = isControlledDrug(genericRaw, v); return c.blocked ? c.message : ''; },
    qty: v => (!/^\d+$/.test(v) || Number(v) < 1) ? 'Enter a numeric quantity of at least 1.' : '',
    duration: v => (abx && !v.trim()) ? 'Duration is required for antimicrobial prescriptions.' : ''
  });
  if (!fd) return;
  if (abx && !(fd.get('duration') || '').trim()) {
    const df = f.elements.duration.closest('.field');
    if (df) { df.classList.add('invalid'); df.querySelector('.err').textContent = 'Duration is required for antimicrobial stewardship.'; }
    return toast('Antimicrobial prescriptions require a specified duration.', 'err');
  }
  const g = k => (fd.get(k) || '').trim();
  const cat = catalogLookup(g('generic'), g('strength'));
  const item = normalizeRxItem({
    generic: g('generic'),
    brand: g('brand'),
    strength: g('strength'),
    form: fd.get('form') || 'Tablet',
    dose: g('dose'),
    freq: g('freq'),
    duration: g('duration'),
    qty: g('qty'),
    refillsAllowed: abx ? 0 : Number(fd.get('refills') || 0),
    substitutionAllowed: !!fd.get('subOk'),
    vatExemptLaw: !!(cat && cat.vatExemptLaw),
    tempSensitive: !!fd.get('coldChain') || !!(cat && cat.tempSensitive),
    notes: g('notes')
  }, S.rxWrite.items.length);
  S.rxWrite.items.push(item);
  openModal('writeRx', { pid: S.rxWrite.pid });
  toast('Medicine added to draft e-Prescription');
};

A.wrxRemove = d => {
  if (!S.rxWrite) return;
  S.rxWrite.items.splice(Number(d.i), 1);
  openModal('writeRx', { pid: S.rxWrite.pid });
};

F.wrxSign = f => {
  if (!S.rxWrite || !['physician', 'doctor'].includes(S.user.role)) return;
  const credErr = physicianCredIssue(S.user);
  if (credErr) return toast(credErr, 'err');
  if (!S.rxWrite.items.length) return toast('Add at least one medicine before signing.', 'err');
  const fd = validate(f, { pin: v => /^\d{6}$/.test(v) ? '' : 'Enter a 6-digit 2FA PIN to sign.' });
  if (!fd) return;

  const pid = S.rxWrite.pid;
  const p = patient(pid);
  const now = new Date().toISOString();
  const items = S.rxWrite.items.map((x, i) => normalizeRxItem(x, i));
  const acute = items.some(x => x.antimicrobial);
  const validUntil = new Date(Date.now() + (acute ? 30 : 90) * 864e5).toISOString();
  const rxNo = nextRxNo(now);
  const lic = S.user.license || {};
  const id = uid('rx');

  const rec = {
    id,
    consultId: null,
    patientId: pid,
    doctorId: S.user.id,
    doctorPrc: lic.prc,
    doctorPtr: lic.ptr,
    rxNo,
    verifyCode: makeVerifyCode(rxNo + '|' + pid + '|' + now),
    signedAt: now,
    validUntil,
    status: 'active',
    source: 'Physician e-Prescription',
    substitutionAllowed: items.every(x => x.substitutionAllowed),
    items,
    signatureHash: rxDemoSha256(rxNo + '|' + S.user.id + '|' + pid + '|' + JSON.stringify(items)),
    replacesRxId: S.rxWrite.replacesRxId || null,
    replacedByRxId: null,
    cancelReason: '',
    physicianCommission: 0,
    demo: true
  };
  prescriptions().push(rec);

  if (rec.replacesRxId) {
    const oldRx = rxById(rec.replacesRxId);
    if (oldRx) oldRx.replacedByRxId = rec.id;
  }

  const o = ownerOf(pid);
  if (o) notify(o.id, `New e-Prescription ${rxNo} signed by ${S.user.name}. You can order from a partner pharmacy in My Records.`, { v: 'p_records', tab: 'prescriptions' });
  logEvent(pid, 'rx', rec.replacesRxId ? `Prescription cancelled and reissued by ${S.user.name} (${rxNo})` : `Prescription issued by ${S.user.name}`, ['patient', 'physician', 'provider'], 'pill', 'blue');
  audit(`Signed e-Prescription ${rxNo} (2FA verified)`, pid);
  S.rxWrite = null;
  saveDB();
  render();
  openModal('rx', { id: rec.id });
  toast(`e-Prescription ${rxNo} signed and issued`);
};

MODALS.rxCancelReissue = m => {
  const rx = rxById(m.id);
  if (!rx || !['physician', 'doctor'].includes(S.user.role) || rx.doctorId !== S.user.id) {
    return { title: 'Cancel and reissue', body: unauthorized() };
  }
  const activeOrds = pharmacyOrders().filter(o => o.rxId === rx.id && !['delivered', 'cancelled', 'rtp_quarantined'].includes(o.status));
  return {
    title: 'Cancel and reissue prescription',
    sub: `${esc(rx.rxNo)} · ${esc(patient(rx.patientId).name)}`,
    body: `<form id="rxcr-f" class="stack" data-submit="rxCancelReissue" data-id="${rx.id}" novalidate>
      <div class="callout amber">${ic('triangle-alert')}<span class="txt">Signed prescriptions cannot be edited. Cancelling marks ${esc(rx.rxNo)} as superseded and opens a pre-filled draft to sign a new e-Prescription.</span></div>
      ${activeOrds.length ? `<div class="callout red">${ic('octagon-pause')}<span class="txt">This prescription has ${plural(activeOrds.length, 'active pharmacy order')}. Cancelling will halt the order immediately and initiate an automated refund if already paid.</span></div>` : ''}
      ${field({ name: 'reason', label: 'Clinical reason for cancellation', type: 'textarea', rows: 2, required: true, placeholder: 'e.g. Adjusted dosage strength based on home blood pressure trend', err: 'Enter a clinical reason for cancelling this prescription.' })}
    </form>`,
    foot: `<button class="btn" data-a="modal" data-m="rx" data-id="${rx.id}">Back</button><button class="btn primary" type="submit" form="rxcr-f">${ic('refresh-cw')}Cancel and draft replacement</button>`
  };
};

F.rxCancelReissue = f => {
  const rx = rxById(f.dataset.id);
  if (!rx || !['physician', 'doctor'].includes(S.user.role) || rx.doctorId !== S.user.id) return;
  const fd = validate(f); if (!fd) return;
  const reason = fd.get('reason').trim();
  const now = new Date().toISOString();
  rx.status = 'cancelled';
  rx.cancelReason = reason;
  rx.cancelledAt = now;

  /* Halt any in-flight pharmacy orders linked to this e-Rx */
  pharmacyOrders().filter(o => o.rxId === rx.id && !['delivered', 'cancelled', 'rtp_quarantined'].includes(o.status)).forEach(ord => {
    const wasPaid = ord.paymentStatus === 'paid';
    ord.status = 'cancelled';
    ord.cancelReason = `Halted: prescribing physician cancelled ${rx.rxNo} (${reason}).`;
    if (wasPaid) {
      ord.refundStatus = 'auto_refund_initiated';
      const pay = (DB.payments || []).find(x => x.id === ord.paymentId);
      if (pay) pay.refundStatus = 'Refunded (physician prescription revision)';
    }
    const del = deliveryByOrder(ord.id);
    if (del && del.status !== 'delivered') del.status = 'cancelled';
    const pu = ownerOf(ord.patientId);
    if (pu) notify(pu.id, `Order ${ord.orderNo} was halted because ${S.user.name} revised your prescription.${wasPaid ? ' An automated full refund has been initiated.' : ''}`, { v: 'p_orders' });
  });

  audit(`Cancelled e-Prescription ${rx.rxNo}: ${reason}`, rx.patientId);
  saveDB();

  const presetItems = rx.items.map((x, i) => normalizeRxItem(Object.assign({}, x, { qtyDispensed: 0, qtyReserved: 0, qtyRemaining: x.qtyPrescribed }), i));
  openWriteRx(rx.patientId, { items: presetItems, replacesRxId: rx.id });
  toast('Previous prescription cancelled. Edit and sign the replacement.');
};

/* ─── Mount e-Prescriptions into Physician Patient Profile (VIEWS.d_patient) ─── */
function docRxSection(pid) {
  const list = prescriptions().filter(r => r.patientId === pid).sort((a, b) => b.signedAt.localeCompare(a.signedAt));
  return `<section class="card" id="doc-rx-section"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">e-Prescriptions</h2><button class="btn ghost sm" data-a="modal" data-m="writeRx" data-pid="${pid}">${ic('plus')}Write e-Rx</button></div>
    ${list.length ? `<div class="list">${list.map(r => {
      const first = r.items[0] || {};
      const ord = pharmacyOrders().filter(o => o.rxId === r.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      const rem = rxTotalRemaining(r);
      const tone = r.status === 'cancelled' ? 'b-red' : rem === 0 ? 'b-green' : 'b-blue';
      const lbl = r.status === 'cancelled' ? 'Cancelled' : ord ? (RX_ORDER_LABELS[ord.status] || ord.status) : `${rem} remaining`;
      return `<button class="li" data-a="modal" data-m="rx" data-id="${r.id}">
        <span class="icon-tile ${r.status === 'cancelled' ? 'red' : 'blue'}">${ic('pill')}</span>
        <span class="grow"><span class="t" style="display:block">${esc(first.generic || 'Prescription')}${r.items.length > 1 ? ` + ${r.items.length - 1} more` : ''} · ${esc(r.rxNo)}</span>
        <span class="s" style="display:block">${esc(nameOf(r.doctorId))} · ${fmtDate(r.signedAt)} · Code ${esc(r.verifyCode)}</span></span>
        ${badge(lbl, tone)}</button>`;
    }).join('')}</div>` : `<div style="padding:0 16px 16px">${empty('pill', 'No e-Prescriptions yet', 'Signed generic-first e-Prescriptions with QR verification appear here.')}</div>`}</section>`;
}

{
  const r0 = VIEWS.d_patient.render;
  VIEWS.d_patient.render = p => {
    let html = r0(p);
    if (accessLevel(S.user, p.id) !== 'full') return html;
    html = html.replace(
      '<button class="btn" data-a="go" data-v="d_messages"',
      `<button class="btn" data-a="modal" data-m="writeRx" data-pid="${p.id}">${ic('pill')}Write e-Prescription</button><button class="btn" data-a="go" data-v="d_messages"`
    );
    if (p.tab && p.tab !== 'overview') return html;
    const marker = '<section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Documents</h2>';
    return html.includes(marker) ? html.replace(marker, docRxSection(p.id) + marker) : html;
  };
}

/* ─── Mount Prescriptions tab into Patient & OFW Family My Records (VIEWS.p_records) ─── */
{
  const r0 = VIEWS.p_records.render;
  VIEWS.p_records.render = p => {
    const pid = S.user.patientId;
    const mine = p.tab === 'prescriptions';
    const rxList = prescriptions().filter(r => r.patientId === pid).sort((a, b) => b.signedAt.localeCompare(a.signedAt));
    let html = r0(mine ? Object.assign({}, p, { tab: 'timeline' }) : p);
    const consultsBtn = 'data-tab="consults">';
    const cIdx = html.indexOf(consultsBtn);
    const tabBtn = `<button role="tab" aria-selected="${mine}" data-a="go" data-v="p_records" data-tab="prescriptions">${t('Prescriptions')} <span class="n">${rxList.length}</span></button>`;
    if (cIdx >= 0) {
      const endBtn = html.indexOf('</button>', cIdx);
      if (endBtn >= 0) html = html.slice(0, endBtn + 9) + tabBtn + html.slice(endBtn + 9);
    } else {
      const open = '<div class="tabs" role="tablist">', i = html.indexOf(open);
      if (i >= 0) html = html.slice(0, i + open.length) + tabBtn + html.slice(i + open.length);
    }
    if (!mine) return html;

    const tabsStart = html.indexOf('<div class="tabs" role="tablist">');
    const tabsEnd = html.indexOf('</div>', tabsStart) + 6;
    const head = html.slice(0, tabsEnd).replace('aria-selected="true" data-a="go" data-v="p_records" data-tab="timeline"', 'aria-selected="false" data-a="go" data-v="p_records" data-tab="timeline"');

    if (!can('progress') && !can('pharmacy')) {
      return head + `<div class="card pad">${lockedNote('order medicines from prescriptions')}</div>`;
    }
    const orders = pharmacyOrders().filter(o => o.patientId === pid).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const trackingBlock = typeof renderDeliveryCards === 'function' ? renderDeliveryCards(pid, { allowPrimary: false }) : '';
    const rxCards = rxList.length ? (() => { let rxPrimUsed = false; return `<section class="section"><div class="section-head"><h2 class="h3">${t('Digital prescriptions')}</h2>${orders.length ? `<button class="btn ghost sm" data-a="go" data-v="p_orders">${t('Pharmacy orders')} (${orders.length})</button>` : ''}</div>
      <div class="card list">${rxList.map(r => {
        const first = r.items[0] || {};
        const rem = rxTotalRemaining(r);
        const active = r.status === 'active' && !rxIsExpired(r) && rem > 0;
        const tone = r.status === 'cancelled' ? 'b-red' : active ? 'b-blue' : 'b-green';
        const statusTxt = r.status === 'cancelled' ? t('Cancelled') : active ? t('{n} remaining', { n: rem }) : t('Dispensed');
        const usePrim = active && can('pharmacy') && NET.online && !rxPrimUsed;
        if (usePrim) rxPrimUsed = true;
        return `<div class="li static" style="flex-wrap:wrap;gap:10px">
          <span class="icon-tile ${r.status === 'cancelled' ? 'red' : 'blue'}">${ic('pill')}</span>
          <span class="grow" style="min-width:160px"><span class="t" style="display:block;white-space:normal">${esc(first.generic || t('Prescription'))}${r.items.length > 1 ? ` + ${r.items.length - 1}` : ''}</span>
          <span class="s" style="display:block;white-space:normal">${esc(r.rxNo)} · ${esc(nameOf(r.doctorId))} · ${fmtDate(r.signedAt)}</span>
          <span class="when-badge">${badge(statusTxt, tone)}</span></span>
          <div class="row wrap" style="gap:6px">
            <button class="btn sm" data-a="modal" data-m="rx" data-id="${r.id}">${ic('qr-code')}${t('View e-Rx')}</button>
            ${active && can('pharmacy') && NET.online ? `<button class="btn sm${usePrim ? ' primary' : ''}" data-a="startRxOrder" data-id="${r.id}">${ic('shopping-bag')}${t('Order medicines')}</button>` : ''}
          </div></div>`;
      }).join('')}</div></section>`; })()
      : `<div class="card">${empty('pill', t('No prescriptions yet'), t('Signed prescriptions from your AYO doctor appear here.'))}</div>`;

    const ordersSummary = orders.length ? `<section class="section"><div class="section-head"><h2 class="h3">${t('Pharmacy orders')}</h2><button class="btn ghost sm" data-a="go" data-v="p_orders">${t('See all')}</button></div>
      <div class="card list">${orders.slice(0, 4).map(o => {
        const ph = pharmacyById(o.pharmacyId);
        return `<button class="li" data-a="go" data-v="p_orders" data-id="${o.id}">
          <span class="icon-tile ${o.status === 'delivered' ? 'green' : o.status === 'awaiting_patient_consent' ? 'red' : 'blue'}">${ic('package')}</span>
          <span class="grow"><span class="t" style="display:block">${esc(o.orderNo)} · ${esc(ph ? ph.name : t('Partner pharmacy'))}</span>
          <span class="s" style="display:block">${peso2(o.pricing.netTotal)} · ${esc(o.courier === 'JNT' ? 'J&T Express' : 'Lalamove')} · ${fmtDate(o.createdAt)}</span></span>
          ${badge(t(RX_ORDER_LABELS[o.status] || o.status), RX_ORDER_TONES[o.status] || 'b-grey')}</button>`;
      }).join('')}</div></section>` : '';

    return head + `<div class="stack">${trackingBlock}${rxCards}${ordersSummary}</div>`;
  };
}

/* ─── Patient & OFW Family Connected Pharmacy Ordering (VIEWS.p_orders) ─── */
A.startRxOrder = d => {
  const rx = rxById(d.id);
  if (!rx || S.user.role !== 'patient' || rx.patientId !== S.user.patientId) return;
  if (!can('pharmacy')) { toast(t('You do not have permission to order medicines.'), 'err'); return; }
  if (!NET.online) { toast(t('Connect to the internet to order medicines.'), 'err'); return; }
  const pt = me();
  const matches = matchPharmaciesForRx(rx, pt);
  const top = matches[0];
  const isSenior = age(pt.dob) >= 60;
  const needsCold = rx.items.some(i => i.tempSensitive);
  const qtys = {};
  rx.items.forEach(i => { if (i.qtyRemaining > 0) qtys[i.lineId] = i.qtyRemaining; });
  S.rxOrderDraft = {
    rxId: rx.id,
    pharmacyId: top ? top.pharmacy.id : 'ph_banilad',
    qtys,
    discountType: isSenior ? 'sc' : 'none',
    scPwdIdNo: isSenior ? 'OSCA-CEB-' + pt.dob.replace(/-/g, '').slice(2) : '',
    idFileName: '',
    bookletFileName: '',
    courier: 'Lalamove',
    provDest: PH_PROVINCIAL_DESTINATIONS[0],
    landmark: pt.address.landmark || 'Main gate near barangay hall',
    recipientName: isFamily() ? ((pt.emergency && pt.emergency.name) || pt.name) : pt.name,
    recipientPhone: isFamily() ? ((pt.emergency && pt.emergency.phone) || pt.phone) : pt.phone,
    needsCold
  };
  S.modal = null;
  go('p_orders', { f: 'new', id: rx.id });
};

I.rxDraftPickPharm = el => { if (S.rxOrderDraft) { S.rxOrderDraft.pharmacyId = el.value; render(); } };
I.rxDraftQty = el => {
  if (!S.rxOrderDraft) return;
  const max = Number(el.max || 1);
  const val = clamp(parseInt(el.value, 10) || 1, 1, max);
  S.rxOrderDraft.qtys[el.dataset.line] = val;
  render();
};
I.rxDraftDisc = el => { if (S.rxOrderDraft) { S.rxOrderDraft.discountType = el.value; render(); } };
I.rxDraftField = el => { if (S.rxOrderDraft) S.rxOrderDraft[el.dataset.k] = el.value; };
I.rxDraftFile = el => {
  if (!S.rxOrderDraft) return;
  const f = el.files && el.files[0];
  if (!f) return;
  if (f.size > 10 * 1048576) { el.value = ''; return toast(t('That file is larger than 10 MB.'), 'err'); }
  S.rxOrderDraft[el.dataset.k] = f.name;
  render();
};
A.rxDraftCourier = d => {
  if (!S.rxOrderDraft) return;
  const rx = rxById(S.rxOrderDraft.rxId);
  if (d.c === 'JNT' && rx && rx.items.some(i => i.tempSensitive || i.antimicrobial)) {
    return toast(t('J&T Express is available for ambient maintenance medicines only.'), 'info');
  }
  S.rxOrderDraft.courier = d.c;
  render();
};
A.rxDraftDemoId = () => {
  if (!S.rxOrderDraft) return;
  S.rxOrderDraft.idFileName = 'osca_pwd_id_verified.jpg';
  S.rxOrderDraft.bookletFileName = 'purchase_booklet_photo.jpg';
  if (!S.rxOrderDraft.scPwdIdNo) S.rxOrderDraft.scPwdIdNo = 'OSCA-CEB-DEMO-01';
  render();
  toast(t('Sample Senior Citizen / PWD ID attached (demo)'));
};

function renderOrderBuilder(pt) {
  const dr = S.rxOrderDraft;
  const rx = dr && rxById(dr.rxId);
  if (!rx || !can('pharmacy')) {
    return `<div class="page-head"><div><h1 class="h1">${t('Order medicines')}</h1></div></div><div class="card pad">${!can('pharmacy') ? lockedNote('order medicines from prescriptions') : empty('pill', t('Select a prescription first'))}</div>`;
  }
  const matches = matchPharmaciesForRx(rx, pt);
  const chosen = matches.find(m => m.pharmacy.id === dr.pharmacyId) || matches[0];
  const needsCold = rx.items.some(i => i.tempSensitive);
  const hasAcute = rx.items.some(i => i.antimicrobial);
  const jntBlocked = needsCold || hasAcute;
  if (jntBlocked && dr.courier === 'JNT') dr.courier = 'Lalamove';

  const isProvincial = dr.courier === 'JNT' && !/Cebu City|Mandaue|Lapu-Lapu|Talisay/i.test(dr.provDest || '');
  const deliveryFee = dr.courier === 'JNT' ? (isProvincial ? 145 : 85) : chosen.lalamoveFee;
  const activeLines = chosen.itemQuotes.map(q => {
    const requested = clamp(Number(dr.qtys[q.lineId] || q.qtyRemaining), 1, q.qtyRemaining);
    return Object.assign({}, q, { qty: requested });
  });
  const pricing = calcRxPricing(activeLines, { discountType: dr.discountType, deliveryFee, courier: dr.courier });
  const inMetroCebu = CEBU_METRO_LGUS.some(lgu => lgu.toLowerCase() === String(pt.address.city || 'Cebu City').toLowerCase());
  const isSenior = age(pt.dob) >= 60;

  return `<div><button class="btn ghost sm" data-a="go" data-v="p_records" data-tab="prescriptions" style="margin-left:-8px">${ic('chevron-left')}${t('Prescriptions')}</button></div>
  <div class="page-head"><div><h1 class="h1">${isFamily() ? esc(t('Order medicines for {name}', { name: firstName(pt.name) })) : t('Order from partner pharmacy')}</h1>
    <p class="sub">${esc(rx.rxNo)} · ${esc(nameOf(rx.doctorId))} · ${t('Verify first, pay after pharmacist approval')}</p></div></div>
  <form id="rxOrderForm" class="stack" data-submit="submitRxOrder" novalidate>
    <section class="card pad stack">
      <div class="section-head"><h2 class="h3">${t('1. Medicines and quantity')}</h2><span class="badge b-blue nodot">${t('Partial fill supported')}</span></div>
      <div class="list">${activeLines.map(q => `<div class="li static" style="padding:10px 0;flex-wrap:wrap;gap:10px">
        <span class="grow" style="min-width:170px"><b style="display:block">${esc(q.generic)}${q.brand ? ` (${esc(q.brand)})` : ''}</b>
        <span class="small muted">${esc(q.strength)} ${esc(t(q.form))} · ${peso2(q.unitPrice)} / unit · ${q.vatExemptLaw ? t('CREATE VAT-exempt') : t('12% VAT-inclusive')}</span></span>
        <div class="row" style="gap:8px"><label class="small muted" for="rq-${q.lineId}">${t('Qty')}</label>
          <input id="rq-${q.lineId}" class="input num" type="number" min="1" max="${q.qtyRemaining}" value="${q.qty}" data-line="${q.lineId}" data-change="rxDraftQty" style="width:76px;height:38px;text-align:center">
          <span class="small muted num">/ ${q.qtyRemaining}</span></div>
      </div>`).join('')}</div>
      <p class="small muted">${t('You may order fewer units now. Any remaining balance stays active on your prescription.')}</p>
    </section>

    <section class="card pad stack">
      <div class="section-head"><h2 class="h3">${t('2. Choose a Metro Cebu partner pharmacy')}</h2><span class="small muted">${t('FDA LTO verified')}</span></div>
      <p class="small muted">${t('Ranked objectively by stock availability, distance, and transparent subtotal. Physicians receive ₱0.00 commission.')}</p>
      <fieldset class="choice-group"><legend class="sr">${t('Partner pharmacy')}</legend>${matches.map(m => {
        const stLabel = m.stockState === 'full' ? t('All items in stock') : m.stockState === 'partial' ? t('Partial fill available') : t('Out of stock');
        const stTone = m.stockState === 'full' ? 'b-green' : m.stockState === 'partial' ? 'b-amber' : 'b-red';
        return `<label class="choice" style="align-items:flex-start"><input type="radio" name="pharmacyId" value="${m.pharmacy.id}" ${m.pharmacy.id === chosen.pharmacy.id ? 'checked' : ''} data-change="rxDraftPickPharm">
          <span class="choice-body" style="gap:4px">
            <span class="row wrap" style="justify-content:space-between;gap:6px"><span class="choice-title">${esc(m.pharmacy.name)}</span><b class="num">${peso2(m.subtotal)}</b></span>
            <span class="small muted">${esc(m.pharmacy.brgy)} · ${m.distKm} km · ${esc(t('About {n} min', { n: m.etaMin }))} · ${esc(m.pharmacy.openHours)}</span>
            <span class="row wrap" style="gap:6px;margin-top:2px">${badge(stLabel, stTone)}${m.pharmacy.coldChain ? badge(t('Cold-chain ready'), 'b-blue') : ''}<span class="small muted">LTO ${esc(m.pharmacy.fdaLto)} · ${t('Synced')} ${ago(m.pharmacy.lastSyncedAt).toLowerCase()}</span></span>
          </span></label>`;
      }).join('')}</fieldset>
    </section>

    <section class="card pad stack">
      <div class="section-head"><h2 class="h3">${t('3. Senior Citizen / PWD discount')}</h2><span class="small muted">RA 9994 / RA 10754</span></div>
      ${isSenior ? `<div class="callout green small">${ic('badge-check')}<span class="txt">${t('Patient is eligible for Senior Citizen 20% VAT-exempt medicine discount. Attach OSCA ID and purchase booklet for pharmacist verification.')}</span></div>` : ''}
      <div class="seg-ctl full" role="group" aria-label="${esc(t('Discount type'))}">
        ${[['none', 'Regular price'], ['sc', 'Senior Citizen (20%)'], ['pwd', 'PWD (20%)']].map(([k, l]) => `<button type="button" data-a="rxDraftSetDisc" data-k="${k}" aria-pressed="${dr.discountType === k}">${t(l)}</button>`).join('')}
      </div>
      ${dr.discountType !== 'none' ? `<div class="stack" style="gap:10px">
        ${field({ name: 'scPwdIdNo', label: dr.discountType === 'sc' ? t('OSCA Senior Citizen ID number') : t('NCDA PWD ID number'), value: dr.scPwdIdNo, required: true, placeholder: 'e.g. OSCA-CEB-670314', attrs: 'data-k="scPwdIdNo" data-input="rxDraftField"' })}
        <div class="grid2">
          <div class="field"><label for="rx-id-file">${t('OSCA / PWD ID photo (front and back)')}</label><input id="rx-id-file" class="input" type="file" accept=".jpg,.jpeg,.png,.pdf" data-k="idFileName" data-change="rxDraftFile" style="padding-top:8px">${dr.idFileName ? `<span class="hint">${ic('check')} ${esc(dr.idFileName)}</span>` : `<span class="hint">${t('JPG, PNG, or PDF up to 10 MB.')}</span>`}</div>
          <div class="field"><label for="rx-bk-file">${t('Purchase booklet photo')}</label><input id="rx-bk-file" class="input" type="file" accept=".jpg,.jpeg,.png,.pdf" data-k="bookletFileName" data-change="rxDraftFile" style="padding-top:8px">${dr.bookletFileName ? `<span class="hint">${ic('check')} ${esc(dr.bookletFileName)}</span>` : `<span class="hint">${t('Optional if using digital booklet review.')}</span>`}</div>
        </div>
        ${!dr.idFileName ? `<div><button type="button" class="btn sm" data-a="rxDraftDemoId">${ic('paperclip')}${t('Attach sample OSCA / PWD ID (demo)')}</button></div>` : ''}
      </div>` : ''}
    </section>

    <section class="card pad stack">
      <div class="section-head"><h2 class="h3">${t('4. Delivery courier and Cebu handoff')}</h2></div>
      <div class="grid2">
        <button type="button" class="choice" data-a="rxDraftCourier" data-c="Lalamove" style="text-align:left;${dr.courier === 'Lalamove' ? 'border-color:var(--red);background:var(--red-soft)' : ''}">
          <span class="icon-tile red">${ic('bike')}</span>
          <span class="choice-body"><span class="choice-title">Lalamove Express</span>
          <span class="small muted">${t('Metro Cebu same-day · live ETA · 6-digit OTP')}</span>
          <span class="small num" style="font-weight:600;margin-top:2px">${peso2(chosen.lalamoveFee)} · ${needsCold ? t('Cold-chain 60-min SLA') : t('Motorcycle + thermal bag')}</span></span>
        </button>
        <button type="button" class="choice" data-a="rxDraftCourier" data-c="JNT" ${jntBlocked ? 'disabled' : ''} style="text-align:left;${dr.courier === 'JNT' ? 'border-color:var(--red);background:var(--red-soft)' : ''};${jntBlocked ? 'opacity:.55;cursor:not-allowed' : ''}">
          <span class="icon-tile blue">${ic('truck')}</span>
          <span class="choice-body"><span class="choice-title">J&T Express</span>
          <span class="small muted">${jntBlocked ? t('Unavailable for cold-chain or urgent acute medicines') : t('Standard / provincial PH · ambient maintenance meds only')}</span>
          <span class="small num" style="font-weight:600;margin-top:2px">${jntBlocked ? t('Blocked by safety rule') : peso2(isProvincial ? 145 : 85) + ' · ' + t('1 to 3 days')}</span></span>
        </button>
      </div>
      ${dr.courier === 'Lalamove' && !inMetroCebu ? `<div class="callout red small">${ic('map-pin-off')}<span class="txt">${t('Address is outside the 8-LGU Metro Cebu Lalamove zone. Choose J&T Express for ambient maintenance medicines.')}</span></div>` : ''}
      ${dr.courier === 'JNT' ? field({ name: 'provDest', label: t('J&T Express destination'), options: PH_PROVINCIAL_DESTINATIONS, value: dr.provDest, required: true, attrs: 'data-k="provDest" data-change="rxDraftField"' }) : ''}
      <dl class="kv kv-compact">
        <dt>${t('Delivery address')}</dt><dd>${esc([pt.address.line, pt.address.brgy, pt.address.city].filter(Boolean).join(', '))} <span class="badge b-green nodot">${t('Pin confirmed')}</span></dd>
      </dl>
      ${field({ name: 'landmark', label: t('Gate note and landmark'), value: dr.landmark, required: true, placeholder: 'e.g. Cream gate beside Talamban Barangay Hall', attrs: 'data-k="landmark" data-input="rxDraftField"' })}
      <div class="grid2">
        ${field({ name: 'recipientName', label: isFamily() ? t('Local Cebu recipient') : t('Recipient name'), value: dr.recipientName, required: true, attrs: 'data-k="recipientName" data-input="rxDraftField"' })}
        ${field({ name: 'recipientPhone', label: t('Philippine mobile number'), type: 'tel', value: dr.recipientPhone, required: true, attrs: 'data-k="recipientPhone" data-input="rxDraftField"' })}
      </div>
      ${isFamily() ? `<div class="callout blue small">${ic('globe')}<span class="txt">${esc(t('OFW family order: {who} is recorded as authorized representative. All delivery updates are shown in Philippine Time (PHT).', { who: S.user.name }))}</span></div>` : ''}
      <div class="lockline">${ic('lock')}${t('RA 10173 privacy: zero medicine names or diagnoses are shared with the courier or printed on the outer pouch.')}</div>
    </section>

    <section class="card pad stack">
      <div class="section-head"><h2 class="h3">${t('Estimated summary')}</h2><span class="small muted">${t('No payment taken yet')}</span></div>
      <dl class="kv kv-compact">
        <dt>${t('Medicines subtotal')}</dt><dd class="num">${peso2(pricing.grossSubtotal)}</dd>
        ${pricing.vatExemption > 0 ? `<dt>${t('12% VAT exemption')}</dt><dd class="num" style="color:var(--success-text)">-${peso2(pricing.vatExemption)}</dd>` : ''}
        ${pricing.scPwdDiscount > 0 ? `<dt>${dr.discountType === 'sc' ? t('20% Senior Citizen discount') : t('20% PWD discount')}</dt><dd class="num" style="color:var(--success-text)">-${peso2(pricing.scPwdDiscount)}</dd>` : ''}
        <dt>${dr.courier === 'JNT' ? t('J&T Express delivery fee') : t('Lalamove delivery fee')}</dt><dd class="num">${peso2(pricing.deliveryFee)} <span class="small muted">(${t('pass-through, excluded from 20% discount')})</span></dd>
        <dt>${t('AYO platform fee')}</dt><dd class="num">₱0 <span class="small muted">(${t('Cebu pilot')})</span></dd>
        <dt><b>${t('Estimated total')}</b></dt><dd><b class="h3 num">${peso2(pricing.netTotal)}</b></dd>
      </dl>
      <p class="small muted">${t('The partner pharmacist verifies your prescription, stock, and discount first. You pay only after approval (online prepaid only, no COD).')}</p>
      <div class="row wrap" style="justify-content:flex-end;gap:8px">
        <button type="button" class="btn" data-a="go" data-v="p_records" data-tab="prescriptions">${t('Cancel')}</button>
        <button class="btn primary" type="submit">${ic('send')}${t('Send order to pharmacist')}</button>
      </div>
    </section>
  </form>`;
}

A.rxDraftSetDisc = d => {
  if (!S.rxOrderDraft) return;
  S.rxOrderDraft.discountType = d.k;
  render();
};

F.submitRxOrder = f => {
  if (!S.rxOrderDraft || !can('pharmacy')) return;
  const dr = S.rxOrderDraft;
  const rx = rxById(dr.rxId);
  const pt = me();
  if (!rx || rx.status !== 'active') return toast(t('This prescription is no longer active.'), 'err');
  const fd = validate(f, { recipientPhone: isPHMobile });
  if (!fd) return;
  if (dr.discountType !== 'none' && !dr.idFileName) {
    return toast(t('Attach your Senior Citizen or PWD ID photo, or tap the demo attachment button.'), 'err');
  }
  const matches = matchPharmaciesForRx(rx, pt);
  const chosen = matches.find(m => m.pharmacy.id === dr.pharmacyId) || matches[0];
  const needsCold = rx.items.some(i => i.tempSensitive);
  if (dr.courier === 'JNT' && (needsCold || rx.items.some(i => i.antimicrobial))) {
    return toast(t('J&T Express is available for ambient maintenance medicines only.'), 'err');
  }
  if (dr.courier === 'Lalamove' && !CEBU_METRO_LGUS.some(l => l.toLowerCase() === String(pt.address.city || 'Cebu City').toLowerCase())) {
    return toast(t('Lalamove is limited to the 8 Metro Cebu LGUs.'), 'err');
  }

  const isProvincial = dr.courier === 'JNT' && !/Cebu City|Mandaue|Lapu-Lapu|Talisay/i.test(fd.get('provDest') || dr.provDest || '');
  const deliveryFee = dr.courier === 'JNT' ? (isProvincial ? 145 : 85) : chosen.lalamoveFee;
  const orderItems = chosen.itemQuotes.map(q => {
    const qty = clamp(Number(dr.qtys[q.lineId] || q.qtyRemaining), 1, q.qtyRemaining);
    const rxLine = rx.items.find(x => x.lineId === q.lineId);
    if (rxLine) {
      rxLine.qtyReserved = (rxLine.qtyReserved || 0) + qty;
      rxLine.qtyRemaining = Math.max(0, rxLine.qtyPrescribed - rxLine.qtyDispensed - rxLine.qtyReserved);
    }
    return {
      lineId: q.lineId,
      generic: q.generic,
      brand: q.brand || '',
      strength: q.strength,
      form: q.form,
      qty,
      unitPrice: q.unitPrice,
      genericUnitPrice: q.genericUnitPrice,
      genericLabel: q.genericLabel,
      vatExemptLaw: q.vatExemptLaw,
      tempSensitive: q.tempSensitive,
      stockQty: q.stockQty
    };
  });

  const pricing = calcRxPricing(orderItems, { discountType: dr.discountType, deliveryFee, courier: dr.courier });
  const now = new Date().toISOString();
  const id = uid('ord');
  const orderNo = nextOrderNo();
  const ord = {
    id,
    orderNo,
    rxId: rx.id,
    rxNo: rx.rxNo,
    patientId: pt.id,
    orderedBy: S.user.id,
    pharmacyId: chosen.pharmacy.id,
    status: 'pending_pharmacist_review',
    courier: dr.courier,
    coldChain: needsCold,
    items: orderItems,
    discount: {
      type: dr.discountType,
      idNo: (fd.get('scPwdIdNo') || dr.scPwdIdNo || '').trim(),
      idFile: dr.idFileName || '',
      bookletFile: dr.bookletFileName || '',
      verified: false,
      representativeAuth: isFamily() ? `${S.user.name} (${S.user.relation || 'Family'}, authorized caregiver)` : ''
    },
    pricing,
    deliveryAddress: {
      line: pt.address.line,
      brgy: pt.address.brgy,
      city: dr.courier === 'JNT' ? (fd.get('provDest') || dr.provDest || pt.address.city) : pt.address.city,
      landmark: fd.get('landmark').trim(),
      recipientName: fd.get('recipientName').trim(),
      recipientPhone: fd.get('recipientPhone').trim(),
      backupContactPhone: (pt.emergency && pt.emergency.phone) || pt.phone
    },
    pharmacistReview: null,
    substitutionProposal: null,
    consentRequest: null,
    consentLog: [],
    paymentStatus: 'unpaid',
    paymentId: null,
    sealCode: '',
    packPhotoUrl: '',
    createdAt: now,
    reservationExpiresAt: new Date(Date.now() + 15 * 60e3).toISOString(),
    slaDueAt: new Date(Date.now() + 20 * 60e3).toISOString(),
    physicianCommission: 0,
    demo: true
  };

  pharmacyOrders().push(ord);
  notify(chosen.pharmacy.pharmacistId || 'u_pharm1', `New e-Rx order ${orderNo} awaiting RA 10918 verification`, { v: 'ph_queue' });
  logEvent(pt.id, 'pharmacy', `Pharmacy order ${orderNo} sent to ${chosen.pharmacy.name}`, ['patient', 'physician'], 'shopping-bag', 'blue');
  audit(`Submitted pharmacy order ${orderNo} to ${chosen.pharmacy.name}`, pt.id);
  S.rxOrderDraft = null;
  saveDB();
  go('p_orders', { id: ord.id });
  toast(t('Order sent to partner pharmacist for verification'));
};

/* Switch pharmacy fallback (20-min SLA or declined substitution) */
A.switchPharmacy = d => {
  const ord = orderById(d.id);
  if (!ord || !canViewOrder(S.user, ord) || !['pending_pharmacist_review', 'awaiting_patient_consent'].includes(ord.status)) return;
  const rx = rxById(ord.rxId);
  const pt = patient(ord.patientId);
  const candidates = matchPharmaciesForRx(rx, pt).filter(m => m.pharmacy.id !== ord.pharmacyId && m.stockState !== 'out');
  if (!candidates.length) return toast(t('No other nearby partner pharmacy has stock right now.'), 'info');
  const next = candidates[0];
  ord.pharmacyId = next.pharmacy.id;
  ord.status = 'pending_pharmacist_review';
  ord.consentRequest = null;
  ord.substitutionProposal = null;
  ord.slaDueAt = new Date(Date.now() + 20 * 60e3).toISOString();
  ord.items.forEach(it => {
    const q = branchQuoteForItem(next.pharmacy.id, it);
    it.unitPrice = it.brand && q.brandInStock !== false ? q.unitPrice : q.genericUnitPrice;
  });
  const fee = ord.courier === 'JNT' ? ord.pricing.deliveryFee : next.lalamoveFee;
  ord.pricing = calcRxPricing(ord.items, { discountType: ord.discount.type, deliveryFee: fee, courier: ord.courier });
  audit(`Switched pharmacy order ${ord.orderNo} to ${next.pharmacy.name}`, ord.patientId);
  saveDB();
  closeModal();
  toast(t('Order switched to {name}', { name: next.pharmacy.name }));
};

/* ─── Patient / OFW Consent Modal: Generic Substitution, Partial Fill, or SC/PWD Re-upload ─── */
MODALS.rxConsent = m => {
  const ord = orderById(m.id);
  if (!ord || !canViewOrder(S.user, ord) || !ord.consentRequest) return { title: t('Confirmation needed'), body: unauthorized() };
  const cr = ord.consentRequest;
  const ph = pharmacyById(ord.pharmacyId);

  if (cr.kind === 'substitution') {
    const savings = round2((cr.oldUnitPrice - cr.newUnitPrice) * cr.qty);
    return {
      title: t('Generic substitution request'),
      sub: `${esc(ord.orderNo)} · ${esc(ph ? ph.name : '')}`,
      body: `<div class="stack">
        <p>${esc(t('The pharmacist proposed an FDA-registered bioequivalent generic medicine under RA 6675 and RA 10918.'))}</p>
        <div class="grid2">
          <div class="card pad" style="background:var(--surface-2)"><div class="small muted">${t('Prescribed')}</div><b>${esc(cr.prescribedLabel)}</b><div class="num small muted">${peso2(cr.oldUnitPrice)} × ${cr.qty} = ${peso2(cr.oldUnitPrice * cr.qty)}</div></div>
          <div class="card pad" style="border-color:var(--success)"><div class="small" style="color:var(--success-text)">${t('Proposed bioequivalent generic')}</div><b>${esc(cr.proposedLabel)}</b><div class="num small">${peso2(cr.newUnitPrice)} × ${cr.qty} = <b>${peso2(cr.newUnitPrice * cr.qty)}</b></div></div>
        </div>
        <div class="callout green">${ic('piggy-bank')}<span class="txt"><b>${esc(t('You save {amt}', { amt: peso2(savings) }))}</b> · ${esc(cr.reason || t('Same active ingredient and strength'))}</span></div>
        <p class="small muted">${t('Your decision and timestamp are permanently recorded in this order.')}</p>
      </div>`,
      foot: `<button class="btn" data-a="switchPharmacy" data-id="${ord.id}">${t('Decline and switch pharmacy')}</button><button class="btn primary" data-a="approveConsent" data-id="${ord.id}">${ic('check')}${t('Approve and continue')}</button>`
    };
  }
  if (cr.kind === 'partial') {
    return {
      title: t('Partial fill confirmation'),
      sub: `${esc(ord.orderNo)} · ${esc(ph ? ph.name : '')}`,
      body: `<div class="stack">
        <p>${esc(t('The pharmacy currently has {avail} of {req} units of {med} in stock.', { avail: cr.availableQty, req: cr.requestedQty, med: cr.medLabel }))}</p>
        <div class="callout blue">${ic('info')}<span class="txt">${esc(t('The remaining {rem} units stay active on your prescription so you can order them later.', { rem: cr.requestedQty - cr.availableQty }))}</span></div>
      </div>`,
      foot: `<button class="btn" data-a="switchPharmacy" data-id="${ord.id}">${t('Switch pharmacy')}</button><button class="btn primary" data-a="approveConsent" data-id="${ord.id}">${ic('check')}${t('Approve partial fill')}</button>`
    };
  }
  return {
    title: t('Senior Citizen / PWD ID needs a clearer photo'),
    sub: `${esc(ord.orderNo)} · ${esc(ph ? ph.name : '')}`,
    body: `<form id="reup-f" class="stack" data-submit="reuploadScId" data-id="${ord.id}" novalidate>
      <p>${esc(cr.reason || t('The pharmacist could not clearly read the ID number or photo. Upload a clearer photo, or continue at the regular price without restarting.'))}</p>
      <div class="field"><label for="reup-file">${t('Clearer OSCA / PWD ID photo')}</label><input id="reup-file" class="input" type="file" name="file" accept=".jpg,.jpeg,.png,.pdf" style="padding-top:8px"></div>
    </form>`,
    foot: `<button class="btn" data-a="continueRegularPrice" data-id="${ord.id}">${t('Continue at regular price')}</button><button class="btn primary" type="submit" form="reup-f">${ic('upload')}${t('Send clearer ID photo')}</button>`
  };
};

A.approveConsent = d => {
  const ord = orderById(d.id);
  if (!ord || !canViewOrder(S.user, ord) || !ord.consentRequest) return;
  const cr = ord.consentRequest;
  const now = new Date().toISOString();
  const rx = rxById(ord.rxId);

  if (cr.kind === 'substitution') {
    const it = ord.items.find(x => x.lineId === cr.lineId) || ord.items[0];
    if (it) {
      it.brand = '';
      it.substitutedFrom = cr.prescribedLabel;
      it.substitutedTo = cr.proposedLabel;
      it.unitPrice = cr.newUnitPrice;
    }
    ord.consentLog.push({ kind: 'substitution', decision: 'approved', by: S.user.id, at: now, detail: `${cr.prescribedLabel} -> ${cr.proposedLabel}` });
    logEvent(ord.patientId, 'pharmacy', `Generic substitution approved for ${ord.orderNo}`, ['patient'], 'check-circle', 'green');
  } else if (cr.kind === 'partial') {
    const it = ord.items.find(x => x.lineId === cr.lineId) || ord.items[0];
    if (it) {
      const diff = Math.max(0, it.qty - cr.availableQty);
      it.qty = cr.availableQty;
      const rxl = rx && rx.items.find(x => x.lineId === it.lineId);
      if (rxl && diff > 0) {
        rxl.qtyReserved = Math.max(0, (rxl.qtyReserved || 0) - diff);
        rxl.qtyRemaining = Math.max(0, rxl.qtyPrescribed - rxl.qtyDispensed - rxl.qtyReserved);
      }
    }
    ord.consentLog.push({ kind: 'partial', decision: 'approved', by: S.user.id, at: now, detail: `Approved ${cr.availableQty} of ${cr.requestedQty}` });
  }
  ord.pricing = calcRxPricing(ord.items, { discountType: ord.discount.type, deliveryFee: ord.pricing.deliveryFee, courier: ord.courier });
  ord.consentRequest = null;
  ord.status = 'approved_awaiting_payment';
  ord.verifiedAt = ord.verifiedAt || now;
  const ph = pharmacyById(ord.pharmacyId);
  ord.pharmacistReview = ord.pharmacistReview || {
    verifiedByPharmacistId: 'u_pharm1',
    pharmacistName: ph ? ph.pharmacistName : 'Supervising Pharmacist',
    pharmacistPrcNo: ph ? ph.pharmacistPrc : '0064819 (demo)',
    verifiedAt: now,
    checklist: { rxValid: true, allergyChecked: true, stockExpiryChecked: true, discountVerified: true }
  };
  audit(`Approved pharmacist ${cr.kind} request for ${ord.orderNo}`, ord.patientId);
  saveDB();
  closeModal();
  toast(t('Confirmed. Your order is ready for payment.'));
};

F.reuploadScId = f => {
  const ord = orderById(f.dataset.id);
  if (!ord || !canViewOrder(S.user, ord)) return;
  const file = f.elements.file && f.elements.file.files && f.elements.file.files[0];
  if (file && file.size > 10 * 1048576) return toast(t('That file is larger than 10 MB.'), 'err');
  ord.discount.idFile = file ? file.name : 'osca_pwd_id_clear_reupload.jpg';
  ord.discount.verified = true;
  ord.consentLog.push({ kind: 'sc_id_reupload', decision: 'reuploaded', by: S.user.id, at: new Date().toISOString(), detail: ord.discount.idFile });
  ord.consentRequest = null;
  ord.status = 'pending_pharmacist_review';
  audit(`Re-uploaded SC/PWD ID for ${ord.orderNo}`, ord.patientId);
  saveDB();
  closeModal();
  toast(t('Updated ID sent to the pharmacist'));
};

A.continueRegularPrice = d => {
  const ord = orderById(d.id);
  if (!ord || !canViewOrder(S.user, ord)) return;
  ord.discount.type = 'none';
  ord.discount.verified = false;
  ord.pricing = calcRxPricing(ord.items, { discountType: 'none', deliveryFee: ord.pricing.deliveryFee, courier: ord.courier });
  ord.consentLog.push({ kind: 'sc_id_reupload', decision: 'regular_price', by: S.user.id, at: new Date().toISOString(), detail: 'Continued at regular price' });
  ord.consentRequest = null;
  ord.status = 'approved_awaiting_payment';
  ord.verifiedAt = new Date().toISOString();
  audit(`Continued order ${ord.orderNo} at regular price`, ord.patientId);
  saveDB();
  closeModal();
  toast(t('Updated to regular price. Ready for payment.'));
};

/* ─── Patient / OFW Family Orders View (VIEWS.p_orders) ─── */
VIEWS.p_orders = {
  role: 'patient',
  render(p) {
    ensurePharmacyDB();
    const pt = me();
    if (p.f === 'new' && S.rxOrderDraft) return renderOrderBuilder(pt);
    const list = pharmacyOrders().filter(o => o.patientId === pt.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const openRx = prescriptions().filter(r => r.patientId === pt.id && r.status === 'active' && !rxIsExpired(r) && rxTotalRemaining(r) > 0);
    let primaryUsed = false;
    const takePrimary = () => { if (primaryUsed) return ''; primaryUsed = true; return ' primary'; };

    return `<div><button class="btn ghost sm" data-a="go" data-v="p_records" data-tab="prescriptions" style="margin-left:-8px">${ic('chevron-left')}${t('My Records')}</button></div>
    <div class="page-head"><div><h1 class="h1">${isFamily() ? esc(t('{name}’s pharmacy orders', { name: firstName(pt.name) })) : t('Pharmacy orders')}</h1>
      <p class="sub">${t('Verified by Metro Cebu FDA-licensed partner pharmacists. Zero physician commissions.')}</p></div>
      ${openRx.length && can('pharmacy') && NET.online ? `<button class="btn sm${list.some(o => ['awaiting_patient_consent', 'approved_awaiting_payment'].includes(o.status)) ? '' : takePrimary()}" data-a="startRxOrder" data-id="${openRx[0].id}">${ic('plus')}${t('New order')}</button>` : ''}
    </div>
    ${list.length ? `<div class="stack">${list.map(o => {
      const ph = pharmacyById(o.pharmacyId);
      const del = deliveryByOrder(o.id);
      const hasTrack = del && ['pack_ready', 'delivery_assigning', 'driver_assigned', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'delivery_failed_no_show', 'return_to_pharmacy', 'rtp_quarantined'].includes(o.status);
      const trackHtml = hasTrack && typeof deliveryTrackingCard === 'function' ? deliveryTrackingCard(o, del, { allowPrimary: false, showDemoControls: true }) : '';
      return `<section class="card pad stack" id="ord-card-${o.id}">
        <div class="row wrap" style="justify-content:space-between;gap:8px">
          <div style="min-width:0"><b class="num">${esc(o.orderNo)}</b> · <span>${esc(ph ? ph.name : t('Partner pharmacy'))}</span>
            <div class="small muted">${esc(o.rxNo)} · ${fmtStamp(o.createdAt)} · ${esc(o.courier === 'JNT' ? 'J&T Express' : 'Lalamove Express')}</div></div>
          ${badge(t(RX_ORDER_LABELS[o.status] || o.status), RX_ORDER_TONES[o.status] || 'b-grey')}
        </div>
        ${o.status === 'pending_pharmacist_review' ? `<div class="callout amber small">${ic('clock')}<span class="txt">${t('Under RA 10918 pharmacist review. Target turnaround: under 20 minutes. No payment is charged until verified.')}</span></div>` : ''}
        ${o.status === 'awaiting_patient_consent' && o.consentRequest ? `<div class="callout red small">${ic('circle-alert')}<span class="txt"><b>${t('Action required before payment:')}</b> ${esc(o.consentRequest.kind === 'substitution' ? t('Pharmacist proposed a bioequivalent generic substitution.') : o.consentRequest.kind === 'partial' ? t('Partial fill available for your approval.') : t('A clearer Senior Citizen / PWD ID photo was requested.'))}</span></div>` : ''}
        ${o.status === 'approved_awaiting_payment' ? `<div class="callout green small">${ic('badge-check')}<span class="txt">${esc(t('Verified by {name} (PRC {prc}). Ready for online payment.', { name: (o.pharmacistReview && o.pharmacistReview.pharmacistName) || 'Partner Pharmacist', prc: (o.pharmacistReview && o.pharmacistReview.pharmacistPrcNo) || 'Verified' }))}</span></div>` : ''}
        ${o.status === 'paid_packing' ? `<div class="callout blue small">${ic('package')}<span class="txt">${t('Payment confirmed in escrow. Partner pharmacist is dispensing and sealing your opaque parcel.')}</span></div>` : ''}
        ${o.status === 'cancelled' && o.cancelReason ? `<div class="callout amber small">${ic('info')}<span class="txt">${esc(o.cancelReason)}${o.refundStatus ? ' · ' + t('Automated refund initiated') : ''}</span></div>` : ''}
        ${trackHtml}
        <details class="disclose">
          <summary>${t('Items and transparent pricing')} · <span class="num">${peso2(o.pricing.netTotal)}</span></summary>
          <div class="stack" style="gap:8px;margin-top:8px">
            ${o.items.map(it => `<div class="row" style="justify-content:space-between;gap:8px;font-size:14px"><span><b>${esc(it.generic)}</b>${it.brand ? ` (${esc(it.brand)})` : ''} ${esc(it.strength)} × ${it.qty}</span><span class="num">${peso2(it.unitPrice * it.qty)}</span></div>`).join('')}
            <hr class="divider">
            <dl class="kv kv-compact">
              ${o.pricing.vatExemption > 0 ? `<dt>${t('12% VAT exemption')}</dt><dd class="num">-${peso2(o.pricing.vatExemption)}</dd>` : ''}
              ${o.pricing.scPwdDiscount > 0 ? `<dt>${o.discount.type === 'sc' ? t('20% Senior Citizen discount') : t('20% PWD discount')}</dt><dd class="num">-${peso2(o.pricing.scPwdDiscount)}</dd>` : ''}
              <dt>${t('Delivery fee')}</dt><dd class="num">${peso2(o.pricing.deliveryFee)}</dd>
              <dt>${t('AYO platform fee')}</dt><dd class="num">₱0</dd>
              <dt><b>${t('Total')}</b></dt><dd><b class="num">${peso2(o.pricing.netTotal)}</b></dd>
              <dt>${t('Recipient')}</dt><dd>${esc(o.deliveryAddress.recipientName)} · <span class="num">${esc(o.deliveryAddress.recipientPhone)}</span></dd>
              <dt>${t('Physician commission')}</dt><dd class="num">₱0.00</dd>
            </dl>
          </div>
        </details>
        <div class="row wrap" style="gap:8px;justify-content:flex-end">
          ${o.status === 'pending_pharmacist_review' ? `<button class="btn sm" data-a="switchPharmacy" data-id="${o.id}">${ic('refresh-cw')}${t('Switch pharmacy')}</button><button class="btn sm" data-a="modal" data-m="pharmPortal" data-id="${o.id}">${ic('shield-check')}${t('Pharmacist portal (demo)')}</button>` : ''}
          ${o.status === 'awaiting_patient_consent' ? `<button class="btn sm${takePrimary()}" data-a="modal" data-m="rxConsent" data-id="${o.id}">${ic('check-circle')}${t('Review pharmacist request')}</button>` : ''}
          ${o.status === 'approved_awaiting_payment' ? `<button class="btn sm" data-a="createSharePayLink" data-id="${o.id}">${ic('share-2')}${t('Ask family to pay')}</button>${can('pay') ? `<button class="btn sm${takePrimary()}" data-a="modal" data-m="payOrder" data-id="${o.id}">${ic('credit-card')}${t('Pay now')} (${peso2(o.pricing.netTotal)})</button>` : ''}` : ''}
          ${o.status === 'paid_packing' ? `<button class="btn sm" data-a="modal" data-m="pharmPortal" data-id="${o.id}">${ic('package-check')}${t('Pharmacist pack gate (demo)')}</button>` : ''}
          ${o.status === 'return_to_pharmacy' ? `<button class="btn sm" data-a="modal" data-m="pharmPortal" data-id="${o.id}">${ic('shield-alert')}${t('Pharmacist seal check (demo)')}</button>` : ''}
          ${o.paymentId ? `<button class="btn sm" data-a="modal" data-m="receipt" data-id="${o.paymentId}">${ic('receipt')}${t('View receipt')}</button>` : ''}
        </div>
      </section>`;
    }).join('')}</div>` : `<div class="card">${empty('shopping-bag', t('No pharmacy orders yet'), t('Open a signed prescription in My Records to order from a nearby Metro Cebu partner pharmacy.'))}</div>`}`;
  }
};

/* ─── Partner Pharmacist Verification & Packing Portal (role: 'pharmacist' + Demo Simulator Modal) ─── */
if (typeof NAVS !== 'undefined' && !NAVS.pharmacist) {
  NAVS.pharmacist = [['ph_queue', 'Verification Queue', 'clipboard-check', () => pharmacyOrders().filter(o => ['pending_pharmacist_review', 'paid_packing', 'return_to_pharmacy'].includes(o.status)).length]];
}
if (typeof ROLE_LABEL !== 'undefined' && !ROLE_LABEL.pharmacist) {
  ROLE_LABEL.pharmacist = 'Partner pharmacist';
}
{
  const hv0 = homeView;
  homeView = function () {
    if (S.user && S.user.role === 'pharmacist') return 'ph_queue';
    return hv0();
  };
}

function pharmPortalBody(ord, usePrimary = true) {
  const rx = rxById(ord.rxId);
  const pt = patient(ord.patientId);
  const ph = pharmacyById(ord.pharmacyId);
  const first = ord.items[0];
  const cat = first && catalogLookup(first.generic, first.strength);
  const canProposeSub = rx && rx.substitutionAllowed && first && (first.brand || (cat && first.unitPrice > cat.genericPrice));
  const primCls = usePrimary ? ' primary' : '';

  if (ord.status === 'pending_pharmacist_review') {
    return `<div class="stack">
      <div class="callout blue small">${ic('shield-check')}<span class="txt"><b>RA 10918 Partner Pharmacist Verification</b> · ${esc(ph ? ph.name : '')} (FDA LTO ${esc(ph ? ph.fdaLto : '')}). Scoped to this prescription and patient-shared allergies only.</span></div>
      <dl class="kv kv-compact">
        <dt>Patient</dt><dd>${esc(pt.name)}, ${age(pt.dob)} · Allergies: <b>${esc(pt.allergies || 'None known')}</b></dd>
        <dt>e-Prescription</dt><dd class="num">${esc(rx ? rx.rxNo : ord.rxNo)} · Code ${esc(rx ? rx.verifyCode : '')} · SHA-256 verified</dd>
        <dt>Medicines</dt><dd>${ord.items.map(it => `<div><b>${esc(it.generic)}</b>${it.brand ? ` (${esc(it.brand)})` : ''} ${esc(it.strength)} × ${it.qty} (${peso2(it.unitPrice)}/unit)</div>`).join('')}</dd>
        <dt>Discount claim</dt><dd>${ord.discount.type === 'none' ? 'Regular price' : `${ord.discount.type.toUpperCase()} 20% VAT-exempt · ID ${esc(ord.discount.idNo || 'Pending')} (${esc(ord.discount.idFile || 'attached')})`}</dd>
      </dl>
      <form id="ph-ver-f" class="stack" data-submit="pharmApprove" data-id="${ord.id}" novalidate style="gap:10px">
        <h3 class="h3">Mandatory RA 10918 verification checklist</h3>
        <label class="check field check-wrap"><input type="checkbox" name="c1" checked required><span>Verified e-Prescription SHA-256 integrity, prescriber PRC/PTR, expiry, and remaining quantity.</span></label>
        <label class="check field check-wrap"><input type="checkbox" name="c2" checked required><span>Reviewed patient-shared allergies (${esc(pt.allergies || 'None known')}) and dosage instructions.</span></label>
        <label class="check field check-wrap"><input type="checkbox" name="c3" checked required><span>Confirmed physical branch stock and batch expiry (at least 6 months remaining, or acute course).</span></label>
        <label class="check field check-wrap"><input type="checkbox" name="c4" checked required><span>${ord.discount.type !== 'none' ? 'Verified OSCA / PWD ID and purchase booklet eligibility for 20% VAT-exempt discount.' : 'Confirmed regular itemized medicine pricing.'}</span></label>
        ${field({ name: 'prcNo', label: 'Supervising Pharmacist PRC Lic. No.', value: (ph && ph.pharmacistPrc) || '0064819 (demo)', required: true })}
        <div class="row wrap" style="gap:8px;justify-content:space-between;margin-top:4px">
          <div class="row wrap" style="gap:6px">
            ${canProposeSub ? `<button type="button" class="btn sm" data-a="pharmProposeSub" data-id="${ord.id}">${ic('repeat')}Propose generic substitution</button>` : ''}
            ${first && first.qty > 2 ? `<button type="button" class="btn sm" data-a="pharmProposePartial" data-id="${ord.id}">${ic('split')}Propose partial fill</button>` : ''}
            ${ord.discount.type !== 'none' ? `<button type="button" class="btn sm" data-a="pharmAskReupload" data-id="${ord.id}">${ic('image')}Request clearer SC/PWD ID</button>` : ''}
          </div>
          <button class="btn${primCls}" type="submit">${ic('badge-check')}Approve and lock quote</button>
        </div>
      </form>
    </div>`;
  }

  if (ord.status === 'paid_packing') {
    const defSeal = 'AYO-SEAL-' + String(Math.floor(1000 + Math.random() * 8999));
    return `<div class="stack">
      <div class="callout green small">${ic('package-check')}<span class="txt"><b>Payment confirmed in escrow (${peso2(ord.pricing.netTotal)}).</b> Complete chain-of-custody sealing to unlock the ${esc(ord.courier === 'JNT' ? 'J&T Express' : 'Lalamove')} dispatch gate.</span></div>
      <form id="ph-pack-f" class="stack" data-submit="pharmPackReady" data-id="${ord.id}" novalidate>
        ${field({ name: 'sealCode', label: 'Tamper-evident seal code', value: defSeal, required: true, hint: 'Printed on the numbered security seal attached to the opaque outer pouch.' })}
        ${field({ name: 'birInvoice', label: 'Official BIR Sales Invoice no. (RA 11976)', value: 'SI-CEB-' + String(Math.floor(100000 + Math.random() * 899999)), required: true, hint: 'Enclosed inside the sealed parcel and recorded in My Records.' })}
        <div class="field"><label for="ph-pack-img">Sealed pack photo (required for dispatch gate)</label><input id="ph-pack-img" class="input" type="file" name="packPhoto" accept=".jpg,.jpeg,.png" style="padding-top:8px"></div>
        <label class="check field check-wrap"><input type="checkbox" name="opaqueOk" checked required><span>Opaque pouch sealed with zero medicine names or diagnoses on the outer label (RA 10173). Demo pack photo verified if no file uploaded.</span></label>
        <div class="row" style="justify-content:flex-end"><button class="btn${primCls}" type="submit">${ic('send')}Mark pack ready and dispatch ${esc(ord.courier === 'JNT' ? 'J&T Express' : 'Lalamove')}</button></div>
      </form>
    </div>`;
  }

  if (ord.status === 'return_to_pharmacy') {
    return `<div class="stack">
      <div class="callout amber">${ic('shield-alert')}<span class="txt"><b>Returned parcel inspection (RA 10918):</b> Inspect the tamper-evident seal (${esc(ord.sealCode)}) and cold-chain log before deciding disposition.</span></div>
      <div class="row wrap" style="gap:8px;justify-content:flex-end">
        <button class="btn danger" data-a="pharmQuarantine" data-id="${ord.id}">${ic('ban')}Seal broken / cold-chain breach: Quarantine</button>
        <button class="btn${primCls}" data-a="pharmHoldIntact" data-id="${ord.id}">${ic('check')}Seal intact (ambient): Hold 24h for redelivery</button>
      </div>
    </div>`;
  }

  return `<p class="small muted">Order ${esc(ord.orderNo)} is currently in state: <b>${esc(RX_ORDER_LABELS[ord.status] || ord.status)}</b>.</p>`;
}

MODALS.pharmPortal = m => {
  const ord = orderById(m.id);
  if (!ord) return { title: 'Partner Pharmacist Portal', body: unauthorized() };
  return {
    title: 'Partner Pharmacist Portal (RA 10918)',
    sub: `${esc(ord.orderNo)} · ${esc(RX_ORDER_LABELS[ord.status] || ord.status)}`,
    wide: true,
    body: pharmPortalBody(ord),
    foot: `<button class="btn" data-a="close">Close</button>`
  };
};

VIEWS.ph_queue = {
  role: 'pharmacist',
  render() {
    ensurePharmacyDB();
    const ph = pharmacyById(S.user.pharmacyId || 'ph_banilad');
    const mine = pharmacyOrders().filter(o => !S.user.pharmacyId || o.pharmacyId === S.user.pharmacyId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const actionable = mine.filter(o => ['pending_pharmacist_review', 'paid_packing', 'return_to_pharmacy'].includes(o.status));
    return `<div class="page-head"><div><h1 class="h1">Pharmacist Verification Queue</h1>
      <p class="sub">${esc(ph ? ph.name : 'Partner Pharmacy')} · FDA LTO ${esc(ph ? ph.fdaLto : '')} · PRC ${esc((S.user.license && S.user.license.prc) || 'Verified')}</p></div></div>
    <div class="stats four">
      <div class="stat accent" style="cursor:default"><span class="k">${ic('clock')}Pending review</span><div class="v">${mine.filter(o => o.status === 'pending_pharmacist_review').length}</div></div>
      <div class="stat" style="cursor:default"><span class="k">${ic('package')}Paid to pack</span><div class="v">${mine.filter(o => o.status === 'paid_packing').length}</div></div>
      <div class="stat" style="cursor:default"><span class="k">${ic('truck')}In transit</span><div class="v">${mine.filter(o => ['driver_assigned', 'picked_up', 'in_transit', 'out_for_delivery'].includes(o.status)).length}</div></div>
      <div class="stat" style="cursor:default"><span class="k">${ic('shield-alert')}Returns / Quarantine</span><div class="v">${mine.filter(o => ['return_to_pharmacy', 'rtp_quarantined'].includes(o.status)).length}</div></div>
    </div>
    ${actionable.length ? `<div class="stack">${actionable.map((o, idx) => `<section class="card pad stack"><div class="section-head"><h2 class="h3 num">${esc(o.orderNo)} · ${esc(o.rxNo)}</h2>${badge(RX_ORDER_LABELS[o.status] || o.status, RX_ORDER_TONES[o.status])}</div>${pharmPortalBody(o, idx === 0)}</section>`).join('')}</div>`
      : `<div class="card">${empty('circle-check', 'No orders waiting for pharmacist action', 'New prescriptions routed to this branch appear here for RA 10918 verification.')}</div>`}
    <section class="card"><div class="section-head" style="padding:16px 16px 4px"><h2 class="h3">Recent branch orders</h2></div>
      <div class="list">${mine.map(o => `<div class="li static"><span class="grow"><span class="t" style="display:block">${esc(o.orderNo)} · ${esc(patient(o.patientId).name)}</span><span class="s" style="display:block">${esc(o.rxNo)} · ${esc(o.courier)} · ${peso2(o.pricing.netTotal)}</span></span>${badge(RX_ORDER_LABELS[o.status] || o.status, RX_ORDER_TONES[o.status])}</div>`).join('')}</div></section>`;
  }
};

F.pharmApprove = f => {
  const ord = orderById(f.dataset.id);
  if (!ord || ord.status !== 'pending_pharmacist_review') return;
  const fd = validate(f); if (!fd) return;
  const now = new Date().toISOString();
  const ph = pharmacyById(ord.pharmacyId);
  ord.status = 'approved_awaiting_payment';
  ord.verifiedAt = now;
  ord.discount.verified = ord.discount.type !== 'none';
  ord.pharmacistReview = {
    verifiedByPharmacistId: S.user.role === 'pharmacist' ? S.user.id : 'u_pharm1',
    pharmacistName: S.user.role === 'pharmacist' ? S.user.name : (ph ? ph.pharmacistName : 'RPh. Clarissa Ouano'),
    pharmacistPrcNo: fd.get('prcNo').trim(),
    verifiedAt: now,
    checklist: { rxValid: true, allergyChecked: true, stockExpiryChecked: true, discountVerified: true }
  };
  if (typeof LALAMOVE_ADAPTER !== 'undefined' && ord.courier === 'Lalamove') {
    const q = LALAMOVE_ADAPTER.getQuote(ph, ord.deliveryAddress, ord.items);
    if (q && q.ok) {
      ord.deliveryQuote = q;
      ord.pricing = calcRxPricing(ord.items, { discountType: ord.discount.type, deliveryFee: q.fee, courier: 'Lalamove' });
    }
  }
  const pu = ownerOf(ord.patientId);
  if (pu) notify(pu.id, `Pharmacist verified order ${ord.orderNo}. Ready to pay ${peso2(ord.pricing.netTotal)}.`, { v: 'p_orders', id: ord.id });
  logEvent(ord.patientId, 'pharmacy', `Pharmacist verified prescription for ${ord.orderNo}`, ['patient'], 'badge-check', 'green');
  audit(`Pharmacist PRC ${ord.pharmacistReview.pharmacistPrcNo} verified order ${ord.orderNo}`, ord.patientId);
  saveDB();
  closeModal();
  toast(`Order ${ord.orderNo} verified and ready for payment`);
};

A.pharmProposeSub = d => {
  const ord = orderById(d.id);
  if (!ord || ord.status !== 'pending_pharmacist_review') return;
  const it = ord.items[0];
  const cat = catalogLookup(it.generic, it.strength);
  const newPrice = Math.max(1, Math.min(it.unitPrice - 5, (it.genericUnitPrice || (cat && cat.genericPrice) || Math.round(it.unitPrice * 0.45))));
  ord.status = 'awaiting_patient_consent';
  ord.consentRequest = {
    kind: 'substitution',
    lineId: it.lineId,
    qty: it.qty,
    prescribedLabel: `${it.generic}${it.brand ? ' (' + it.brand + ')' : ''} ${it.strength}`,
    proposedLabel: it.genericLabel || (cat && cat.genericLabel) || `${it.generic} ${it.strength} (FDA Bioequivalent Generic)`,
    oldUnitPrice: it.unitPrice,
    newUnitPrice: newPrice,
    reason: 'FDA-registered bioequivalent generic with immediate branch stock and lower cost.'
  };
  const pu = ownerOf(ord.patientId);
  if (pu) notify(pu.id, `Action needed on ${ord.orderNo}: pharmacist proposed a lower-cost generic equivalent.`, { v: 'p_orders', id: ord.id });
  audit(`Pharmacist proposed generic substitution on ${ord.orderNo}`, ord.patientId);
  saveDB();
  closeModal();
  toast('Generic substitution proposal sent to patient');
};

A.pharmProposePartial = d => {
  const ord = orderById(d.id);
  if (!ord || ord.status !== 'pending_pharmacist_review') return;
  const it = ord.items[0];
  const avail = Math.max(1, Math.floor(it.qty / 2));
  ord.status = 'awaiting_patient_consent';
  ord.consentRequest = {
    kind: 'partial',
    lineId: it.lineId,
    medLabel: `${it.generic} ${it.strength}`,
    requestedQty: it.qty,
    availableQty: avail
  };
  const pu = ownerOf(ord.patientId);
  if (pu) notify(pu.id, `Action needed on ${ord.orderNo}: partial fill of ${avail} units available now.`, { v: 'p_orders', id: ord.id });
  audit(`Pharmacist proposed partial fill on ${ord.orderNo}`, ord.patientId);
  saveDB();
  closeModal();
  toast('Partial fill request sent to patient');
};

A.pharmAskReupload = d => {
  const ord = orderById(d.id);
  if (!ord || ord.status !== 'pending_pharmacist_review') return;
  ord.status = 'awaiting_patient_consent';
  ord.consentRequest = {
    kind: 'sc_id_reupload',
    reason: 'The OSCA / PWD ID photo was slightly blurred. Upload a clearer photo or continue at regular price.'
  };
  const pu = ownerOf(ord.patientId);
  if (pu) notify(pu.id, `Action needed on ${ord.orderNo}: please upload a clearer Senior Citizen / PWD ID photo.`, { v: 'p_orders', id: ord.id });
  audit(`Pharmacist requested clearer SC/PWD ID photo on ${ord.orderNo}`, ord.patientId);
  saveDB();
  closeModal();
  toast('ID re-upload request sent to patient');
};

F.pharmPackReady = f => {
  const ord = orderById(f.dataset.id);
  if (!ord || ord.status !== 'paid_packing' || ord.paymentStatus !== 'paid') {
    return toast('Order must be paid before packing and dispatch.', 'err');
  }
  const fd = validate(f); if (!fd) return;
  const sealCode = fd.get('sealCode').trim();
  const birInvoice = fd.get('birInvoice').trim();
  const file = f.elements.packPhoto && f.elements.packPhoto.files && f.elements.packPhoto.files[0];
  const now = new Date().toISOString();

  ord.sealCode = sealCode;
  ord.birInvoiceNo = birInvoice;
  ord.packPhotoUrl = (file && file.name) || `pack_${ord.orderNo}_${sealCode}.jpg`;
  ord.packedAt = now;
  ord.status = 'pack_ready';

  /* Commit atomic dispensing ledger on e-Rx */
  const rx = rxById(ord.rxId);
  if (rx) {
    ord.items.forEach(it => {
      const rxl = rx.items.find(x => x.lineId === it.lineId);
      if (rxl) {
        rxl.qtyReserved = Math.max(0, (rxl.qtyReserved || 0) - it.qty);
        rxl.qtyDispensed = (rxl.qtyDispensed || 0) + it.qty;
        rxl.qtyRemaining = Math.max(0, rxl.qtyPrescribed - rxl.qtyDispensed - rxl.qtyReserved);
      }
    });
  }

  /* Attach digital BIR Sales Invoice reference in My Records (RA 11976) */
  DB.documents.push({
    id: uid('doc'),
    patientId: ord.patientId,
    name: `BIR Sales Invoice ${birInvoice} (${ord.orderNo}).pdf`,
    size: '128 KB',
    by: 'u_pharm1',
    at: now,
    vis: 'shared',
    kind: 'BIR Sales Invoice (RA 11976)'
  });

  audit(`Packed order ${ord.orderNo} with seal ${sealCode} (pack_ready)`, ord.patientId);

  /* Invoke courier hard dispatch gate (Lalamove or J&T Express) */
  if (ord.courier === 'JNT' && typeof JNT_ADAPTER !== 'undefined') {
    JNT_ADAPTER.bookPickup(ord);
  } else if (typeof LALAMOVE_ADAPTER !== 'undefined') {
    LALAMOVE_ADAPTER.dispatchOrder(ord);
  }

  saveDB();
  closeModal();
  toast(`Order ${ord.orderNo} sealed (${sealCode}) and dispatched via ${ord.courier === 'JNT' ? 'J&T Express' : 'Lalamove'}`);
};

A.pharmHoldIntact = d => {
  const ord = orderById(d.id);
  if (!ord || ord.status !== 'return_to_pharmacy') return;
  const del = deliveryByOrder(ord.id);
  ord.rtpDisposition = 'intact_hold_24h';
  if (del) {
    del.rtpStatus = 'intact_hold_24h';
    del.milestones.push({ state: 'return_to_pharmacy', label: 'Seal intact (ambient): held 24 hours for redelivery or pickup', at: new Date().toISOString() });
  }
  const pu = ownerOf(ord.patientId);
  if (pu) notify(pu.id, `Returned parcel ${ord.orderNo} passed seal inspection and is held for 24 hours for redelivery.`, { v: 'p_orders', id: ord.id });
  audit(`Returned parcel ${ord.orderNo} inspected intact and held 24h`, ord.patientId);
  saveDB();
  closeModal();
  toast('Parcel marked intact and held 24 hours');
};

A.pharmQuarantine = d => {
  const ord = orderById(d.id);
  if (!ord || ord.status !== 'return_to_pharmacy') return;
  const del = deliveryByOrder(ord.id);
  ord.status = 'rtp_quarantined';
  ord.rtpDisposition = 'quarantined_ra10918';
  ord.refundStatus = 'auto_refund_initiated';
  if (del) {
    del.status = 'rtp_quarantined';
    del.rtpStatus = 'quarantined_ra10918';
    del.milestones.push({ state: 'rtp_quarantined', label: 'Quarantined per RA 10918 (broken seal or cold-chain breach; never re-dispensed)', at: new Date().toISOString() });
  }
  const pu = ownerOf(ord.patientId);
  if (pu) notify(pu.id, `Returned parcel ${ord.orderNo} was quarantined for safety under RA 10918. A replacement or refund is being processed.`, { v: 'p_orders', id: ord.id });
  audit(`Quarantined returned parcel ${ord.orderNo} per RA 10918`, ord.patientId);
  saveDB();
  closeModal();
  toast('Parcel quarantined under RA 10918 (never re-dispensed)');
};

/* ─── AYO Admin Operational-Only Pharmacy & Courier SLA Card (VIEWS.a_overview) ─── */
{
  const r0 = VIEWS.a_overview.render;
  VIEWS.a_overview.render = p => {
    const html = r0(p);
    if (!S.user || S.user.role !== 'admin') return html;
    const ops = pharmacyOrders().map(opsOrderView).filter(Boolean);
    const active = ops.filter(x => !['delivered', 'cancelled', 'rtp_quarantined'].includes(x.status));
    const pendingRev = ops.filter(x => x.status === 'pending_pharmacist_review');
    const inTransit = ops.filter(x => ['delivery_assigning', 'driver_assigned', 'picked_up', 'in_transit', 'out_for_delivery'].includes(x.status));
    const verifiedMins = ops.filter(x => x.verifiedAt).map(x => x.verificationMins);
    const medMin = verifiedMins.length ? verifiedMins.slice().sort((a, b) => a - b)[Math.floor(verifiedMins.length / 2)] : null;
    const lalaN = ops.filter(x => x.courier === 'Lalamove').length;
    const jntN = ops.filter(x => x.courier === 'JNT').length;

    const card = `<section class="card pad stack" id="admin-pharmacy-sla" style="margin-top:16px">
      <div class="section-head"><h2 class="h3">Pharmacy and courier operations</h2><span class="small muted">Operational counts and SLA only</span></div>
      <div class="stats four">
        <div class="stat" style="cursor:default"><span class="k">${ic('package')}Active orders</span><div class="v">${active.length}</div></div>
        <div class="stat ${pendingRev.some(x => x.slaBreached) ? 'accent' : ''}" style="cursor:default"><span class="k">${ic('clock')}Pending review</span><div class="v">${pendingRev.length}</div></div>
        <div class="stat" style="cursor:default"><span class="k">${ic('timer')}Median verify SLA</span><div class="v">${medMin != null ? medMin + ' min' : '0 min'}</div><span class="small muted">Target under 25 min</span></div>
        <div class="stat" style="cursor:default"><span class="k">${ic('truck')}In transit</span><div class="v">${inTransit.length}</div><span class="small muted">Lalamove ${lalaN} · J&T ${jntN}</span></div>
      </div>
      ${ops.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Order ref</th><th>Partner pharmacy</th><th>Area</th><th>Courier</th><th>Stage</th><th>Verify SLA</th></tr></thead><tbody>
        ${ops.slice(0, 8).map(o => `<tr class="static"><td class="num"><b>${esc(o.orderNo)}</b></td><td class="small">${esc(o.pharmacyName)}</td><td class="small">${esc(o.barangay)}</td><td class="small">${esc(o.courier === 'JNT' ? 'J&T Express' : 'Lalamove')}</td><td>${badge(o.statusLabel, RX_ORDER_TONES[o.status] || 'b-grey')}</td><td class="num small">${o.verificationMins} min${o.slaBreached ? ' <span class="badge b-red nodot">SLA alert</span>' : ''}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
      <div class="lockline">${ic('lock')}RA 10173 privacy: network coordinators see operational order counts and SLA timers only. Prescriptions, medicine names, and clinical details stay with the patient, physician, and dispensing pharmacist.</div>
    </section>`;
    return html + card;
  };
}
