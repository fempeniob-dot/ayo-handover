/* ═══════════ CONNECTED e-PRESCRIPTION, ONLINE PHARMACY & DELIVERY DATA LAYER ═══════════
   Data schema, Metro Cebu FDA-licensed partner pharmacies, PNF drug catalog, PDEA S2 guardrails,
   RA 9994 / RA 10754 + CREATE Law VAT-exempt pricing engine, privacy-safe operational projections,
   and synthetic demonstration seeds. Strictly zero physician commissions (physicianCommission: 0). */

if (Array.isArray(CARE_PERMS) && !CARE_PERMS.some(x => x[0] === 'pharmacy')) {
  CARE_PERMS.push(['pharmacy', 'Order medicines from prescriptions']);
}
if (typeof RX_FORMS !== 'undefined' && Array.isArray(RX_FORMS)) {
  ['Patch', 'Gel', 'Injection/Pen', 'Powder/Sachet'].forEach(fm => {
    if (!RX_FORMS.includes(fm)) RX_FORMS.splice(RX_FORMS.length - 1, 0, fm);
  });
}

const RX_ORDER_STATES = [
  'rx_issued',
  'draft_cart',
  'pending_pharmacist_review',
  'awaiting_patient_consent',
  'approved_awaiting_payment',
  'paid_packing',
  'pack_ready',
  'delivery_assigning',
  'driver_assigned',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'delivery_failed_no_show',
  'return_to_pharmacy',
  'rtp_quarantined',
  'cancelled'
];

const RX_ORDER_LABELS = {
  rx_issued: 'Prescription issued',
  draft_cart: 'Draft order',
  pending_pharmacist_review: 'Under pharmacist review',
  awaiting_patient_consent: 'Awaiting your confirmation',
  approved_awaiting_payment: 'Ready for payment',
  paid_packing: 'Paid and packing',
  pack_ready: 'Packed and ready for courier',
  delivery_assigning: 'Assigning courier',
  driver_assigned: 'Rider assigned',
  picked_up: 'Picked up from pharmacy',
  in_transit: 'In transit',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  delivery_failed_no_show: 'Recipient unreachable',
  return_to_pharmacy: 'Returned to pharmacy',
  rtp_quarantined: 'Quarantined per RA 10918',
  cancelled: 'Cancelled'
};

const RX_ORDER_TONES = {
  rx_issued: 'b-blue',
  draft_cart: 'b-grey',
  pending_pharmacist_review: 'b-amber',
  awaiting_patient_consent: 'b-red',
  approved_awaiting_payment: 'b-blue',
  paid_packing: 'b-blue',
  pack_ready: 'b-blue',
  delivery_assigning: 'b-blue',
  driver_assigned: 'b-blue',
  picked_up: 'b-blue',
  in_transit: 'b-blue',
  out_for_delivery: 'b-blue',
  delivered: 'b-green',
  delivery_failed_no_show: 'b-amber',
  return_to_pharmacy: 'b-amber',
  rtp_quarantined: 'b-red',
  cancelled: 'b-grey'
};

const CEBU_METRO_LGUS = [
  'Cebu City', 'Mandaue', 'Mandaue City', 'Lapu-Lapu', 'Lapu-Lapu City',
  'Talisay', 'Talisay City', 'Consolacion', 'Minglanilla', 'Liloan', 'Cordova'
];

const PH_PROVINCIAL_DESTINATIONS = [
  'Cebu City (Standard J&T)',
  'Mandaue City, Cebu',
  'Lapu-Lapu City, Cebu',
  'Talisay City, Cebu',
  'Carcar City, Cebu',
  'Danao City, Cebu',
  'Toledo City, Cebu',
  'Tagbilaran City, Bohol',
  'Dumaguete City, Negros Oriental',
  'Iloilo City, Iloilo',
  'Bacolod City, Negros Occidental',
  'Cagayan de Oro City, Misamis Oriental',
  'Davao City, Davao del Sur'
];

/* PDEA S2 / RA 9165 Controlled & Dangerous Drugs blocklist (INN generics, brands, and combinations) */
const PDEA_S2_BLOCK = /\b(morphine|oxycodone|oxycontin|percocet|hydrocodone|vicodin|hydromorphone|fentanyl|durogesic|codeine|tramadol|algesia|dolcet|ultracet|tramal|zydol|tapentadol|pethidine|meperidine|demerol|methadone|buprenorphine|nalbuphine|nubain|diazepam|valium|alprazolam|xanax|clonazepam|rivotril|lorazepam|ativan|midazolam|dormicum|bromazepam|lexotan|phenobarbital|luminal|zolpidem|stilnox|methylphenidate|ritalin|concerta|ketamine|amphetamine|adderall|ephedrine|pseudoephedrine)\b/i;

const ANTIMICROBIAL_RE = /\b(amoxicillin|co-amoxiclav|augmentin|azithromycin|cefuroxime|cefalexin|ciprofloxacin|levofloxacin|clindamycin|metronidazole|doxycycline|clarithromycin|erythromycin|penicillin|nitrofurantoin|sulfamethoxazole|trimethoprim|cotrimoxazole)\b/i;

function isControlledDrug(generic, brand) {
  const combined = `${generic || ''} ${brand || ''}`.trim();
  const m = PDEA_S2_BLOCK.exec(combined);
  if (!m) return { blocked: false, matched: '', message: '' };
  return {
    blocked: true,
    matched: m[1],
    message: `Controlled medicines under PDEA S2 (${m[1]}) require a physical yellow prescription outside AYO and cannot be prescribed digitally.`
  };
}

function isAntimicrobialDrug(generic, brand) {
  return ANTIMICROBIAL_RE.test(`${generic || ''} ${brand || ''}`);
}

/* Curated Philippine National Formulary (PNF) & FDA-registered catalog for home rehabilitation and chronic care.
   vatExemptLaw: true reflects CREATE / TRAIN Law VAT-exempt maintenance medicines (hypertension, diabetes, high cholesterol). */
const PNF_DRUG_CATALOG = [
  { code: 'PNF-LOS-50', generic: 'Losartan potassium', brand: 'Cozaar', strength: '50 mg', form: 'Tablet', unitPrice: 42, genericPrice: 12, genericLabel: 'Losartan potassium 50 mg (FDA Generic)', vatExemptLaw: true, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-LOS-100', generic: 'Losartan potassium', brand: 'Cozaar', strength: '100 mg', form: 'Tablet', unitPrice: 54, genericPrice: 18, genericLabel: 'Losartan potassium 100 mg (FDA Generic)', vatExemptLaw: true, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-AML-5', generic: 'Amlodipine besilate', brand: 'Norvasc', strength: '5 mg', form: 'Tablet', unitPrice: 30, genericPrice: 8, genericLabel: 'Amlodipine besilate 5 mg (FDA Generic)', vatExemptLaw: true, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-CEL-200', generic: 'Celecoxib', brand: 'Celebrex', strength: '200 mg', form: 'Capsule', unitPrice: 58, genericPrice: 18, genericLabel: 'Celecoxib 200 mg (FDA Bioequivalent Generic)', vatExemptLaw: false, tempSensitive: false, antimicrobial: false, allergyClass: 'sulfa' },
  { code: 'PNF-MET-500', generic: 'Metformin hydrochloride', brand: 'Glucophage', strength: '500 mg', form: 'Tablet', unitPrice: 16, genericPrice: 6, genericLabel: 'Metformin HCl 500 mg (FDA Generic)', vatExemptLaw: true, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-CLO-75', generic: 'Clopidogrel', brand: 'Plavix', strength: '75 mg', form: 'Tablet', unitPrice: 65, genericPrice: 19, genericLabel: 'Clopidogrel 75 mg (FDA Generic)', vatExemptLaw: true, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-ATO-20', generic: 'Atorvastatin calcium', brand: 'Lipitor', strength: '20 mg', form: 'Tablet', unitPrice: 52, genericPrice: 15, genericLabel: 'Atorvastatin 20 mg (FDA Generic)', vatExemptLaw: true, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-PAR-500', generic: 'Paracetamol', brand: 'Biogesic', strength: '500 mg', form: 'Tablet', unitPrice: 6, genericPrice: 3, genericLabel: 'Paracetamol 500 mg (FDA Generic)', vatExemptLaw: false, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-EPE-50', generic: 'Eperisone hydrochloride', brand: 'Myonal', strength: '50 mg', form: 'Tablet', unitPrice: 34, genericPrice: 16, genericLabel: 'Eperisone HCl 50 mg (FDA Generic)', vatExemptLaw: false, tempSensitive: false, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-INS-100', generic: 'Insulin glargine', brand: 'Lantus SoloStar', strength: '100 IU/mL', form: 'Injection/Pen', unitPrice: 780, genericPrice: 610, genericLabel: 'Insulin glargine 100 IU/mL Pen (FDA Biosimilar)', vatExemptLaw: true, tempSensitive: true, antimicrobial: false, allergyClass: '' },
  { code: 'PNF-AMX-500', generic: 'Amoxicillin', brand: 'Amoxil', strength: '500 mg', form: 'Capsule', unitPrice: 18, genericPrice: 8, genericLabel: 'Amoxicillin 500 mg (FDA Generic)', vatExemptLaw: false, tempSensitive: false, antimicrobial: true, allergyClass: 'penicillin' }
];

function catalogLookup(generic, strength) {
  const g = String(generic || '').trim().toLowerCase();
  const st = String(strength || '').trim().toLowerCase();
  if (!g) return null;
  return PNF_DRUG_CATALOG.find(d => d.generic.toLowerCase() === g && (!st || d.strength.toLowerCase() === st))
    || PNF_DRUG_CATALOG.find(d => g.includes(d.generic.toLowerCase().split(' ')[0]) && (!st || d.strength.toLowerCase() === st))
    || PNF_DRUG_CATALOG.find(d => g.includes(d.generic.toLowerCase().split(' ')[0]))
    || null;
}

/* Advisory clinical safety checks (clinician decides; never auto-modifies physician input) */
function checkRxClinicalAlerts(p, item) {
  const alerts = [];
  if (!p || !item) return alerts;
  const g = String(item.generic || '').trim().toLowerCase();
  const b = String(item.brand || '').trim().toLowerCase();
  const cat = catalogLookup(item.generic, item.strength);
  const allergies = String(p.allergies || '').toLowerCase();
  const meds = String(p.meds || '').toLowerCase();

  if (allergies && !/none|no known|nka/i.test(allergies)) {
    const firstWord = g.split(/\s+/)[0];
    const directHit = (firstWord && firstWord.length > 3 && allergies.includes(firstWord))
      || (b && b.length > 3 && allergies.includes(b));
    const classHit = cat && cat.allergyClass && (
      (cat.allergyClass === 'penicillin' && /penicillin|amoxicillin|beta.?lactam/i.test(allergies))
      || (cat.allergyClass === 'sulfa' && /sulfa|sulfonamide/i.test(allergies))
    );
    if (directHit || classHit) {
      alerts.push({
        level: 'red',
        kind: 'allergy',
        text: `Allergy advisory: patient record lists "${p.allergies}". Review cross-reactivity for ${item.generic} before signing.`
      });
    }
  }
  if (meds && !/none|to be confirmed|not yet/i.test(meds)) {
    const firstWord = g.split(/\s+/)[0];
    if (firstWord && firstWord.length > 3 && meds.includes(firstWord)) {
      alerts.push({
        level: 'amber',
        kind: 'duplicate',
        text: `Duplicate therapy advisory: ${item.generic} appears in the patient's current medication list (${p.meds}).`
      });
    }
  }
  if (isAntimicrobialDrug(item.generic, item.brand)) {
    alerts.push({
      level: 'blue',
      kind: 'stewardship',
      text: 'Antimicrobial stewardship: duration and numeric quantity are mandatory, and refills are locked to 0.'
    });
  }
  return alerts;
}

/* Deterministic 64-hex-char SHA-256 formatted demo digest (synchronous, zero external dependencies) */
function rxDemoSha256(input) {
  const s = String(input || '');
  const seeds = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const out = seeds.map((h0, lane) => {
    let h = (h0 ^ (lane * 0x9e3779b1)) >>> 0;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
      h = ((h << 13) | (h >>> 19)) >>> 0;
      h = (h + ((i + 1) * (lane + 17))) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  });
  return out.join('');
}

function makeVerifyCode(seedStr) {
  const alpha = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const hex = rxDemoSha256(seedStr);
  let code = 'AY';
  for (let i = 0; i < 6; i++) {
    const n = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    code += alpha[n % alpha.length];
  }
  return code;
}

function nextRxNo(nowIso) {
  const d = (nowIso || new Date().toISOString()).slice(0, 10).replace(/-/g, '');
  const seq = String((DB && DB.prescriptions ? DB.prescriptions.length : 0) + 521).padStart(4, '0');
  return `RX-${d}-${seq}`;
}

function nextOrderNo() {
  const seq = String((DB && DB.pharmacyOrders ? DB.pharmacyOrders.length : 0) + 1043).padStart(4, '0');
  return `ORD-CEB-${seq}`;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function peso2(n) {
  const v = round2(n);
  return '₱' + v.toLocaleString('en-PH', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

/* RA 9994 (Senior Citizen) & RA 10754 (PWD) + CREATE / TRAIN Act VAT-exempt pricing engine.
   Delivery fees are excluded from the 20% medicine discount and itemized separately.
   Strictly enforces physicianCommission: 0 per PMA Code of Ethics. */
function calcRxPricing(items, opts = {}) {
  const discountType = opts.discountType === 'sc' || opts.discountType === 'pwd' ? opts.discountType : 'none';
  const applyDiscount = discountType !== 'none';
  const deliveryFee = round2(opts.deliveryFee || 0);
  const platformFee = 0;
  let grossSubtotal = 0;
  let vatExemption = 0;
  let scPwdDiscount = 0;
  let medicineNet = 0;

  const lines = (items || []).map(it => {
    const qty = Math.max(0, Number(it.qty) || 0);
    const unitPrice = round2(it.unitPrice || 0);
    const vatExemptLaw = !!it.vatExemptLaw;
    const gross = round2(qty * unitPrice);
    let vatEx = gross;
    let vatSaved = 0;
    let disc20 = 0;
    let net = gross;
    if (applyDiscount && gross > 0) {
      if (vatExemptLaw) {
        vatEx = gross;
        vatSaved = 0;
        disc20 = round2(vatEx * 0.20);
        net = round2(vatEx - disc20);
      } else {
        vatEx = round2(gross / 1.12);
        vatSaved = round2(gross - vatEx);
        disc20 = round2(vatEx * 0.20);
        net = round2(vatEx - disc20);
      }
    }
    grossSubtotal = round2(grossSubtotal + gross);
    vatExemption = round2(vatExemption + vatSaved);
    scPwdDiscount = round2(scPwdDiscount + disc20);
    medicineNet = round2(medicineNet + net);
    return {
      generic: it.generic,
      brand: it.brand || '',
      strength: it.strength || '',
      form: it.form || 'Tablet',
      qty,
      unitPrice,
      vatExemptLaw,
      gross,
      vatEx,
      vatSaved,
      disc20,
      net
    };
  });

  const netTotal = round2(medicineNet + deliveryFee + platformFee);
  return {
    discountType,
    lines,
    grossSubtotal,
    vatExemption,
    scPwdDiscount,
    medicineNet,
    deliveryFee,
    platformFee,
    netTotal,
    physicianCommission: 0,
    settlement: {
      pharmacyEscrow: medicineNet,
      deliveryReserve: deliveryFee,
      platformFee: 0,
      physicianCommission: 0,
      releaseRule: 'T+1 after OTP and Photo POD delivery confirmation'
    }
  };
}

/* Operational-only projection for AYO Network Team (admin) and Clinic roles.
   RA 10173 Data Privacy Act: strictly ZERO drug names, diagnoses, prescriptions, or SC/PWD ID images. */
function opsOrderView(order) {
  if (!order) return null;
  const ph = (DB.pharmacies || []).find(x => x.id === order.pharmacyId);
  const del = (DB.deliveries || []).find(x => x.orderId === order.id);
  const createdMs = new Date(order.createdAt).getTime();
  const refMs = order.verifiedAt ? new Date(order.verifiedAt).getTime() : Date.now();
  const verificationMins = Math.max(0, Math.round((refMs - createdMs) / 60e3));
  const pendingReview = order.status === 'pending_pharmacist_review';
  return {
    id: order.id,
    orderNo: order.orderNo,
    status: order.status,
    statusLabel: RX_ORDER_LABELS[order.status] || order.status,
    pharmacyId: order.pharmacyId,
    pharmacyName: ph ? ph.name : 'Partner pharmacy',
    barangay: (order.deliveryAddress && order.deliveryAddress.brgy) || 'Cebu City',
    city: (order.deliveryAddress && order.deliveryAddress.city) || 'Cebu City',
    courier: order.courier || 'Lalamove',
    coldChain: !!order.coldChain,
    itemCount: (order.items || []).length,
    createdAt: order.createdAt,
    verifiedAt: order.verifiedAt || null,
    dispatchedAt: del ? del.dispatchedAt || null : null,
    deliveredAt: del ? del.deliveredAt || null : null,
    verificationMins,
    slaBreached: pendingReview && verificationMins > 20,
    physicianCommission: 0
  };
}

/* Defensive getters so modules work cleanly even on cached pre-upgrade storage */
function ensurePharmacyDB() {
  if (!DB) return;
  if (!DB.pharmacies || !DB.pharmacies.length || !DB.prescriptions || !DB.pharmacyOrders || !DB.deliveries) {
    seedPharmacy(DB);
    saveDB();
  }
}
function pharmacies() { ensurePharmacyDB(); return DB.pharmacies; }
function prescriptions() { ensurePharmacyDB(); return DB.prescriptions; }
function pharmacyOrders() { ensurePharmacyDB(); return DB.pharmacyOrders; }
function deliveries() { ensurePharmacyDB(); return DB.deliveries; }
function paymentIntents() { ensurePharmacyDB(); return (DB.paymentIntents ||= []); }
function sharePayLinks() { ensurePharmacyDB(); return (DB.sharePayLinks ||= []); }

function pharmacyById(id) { return pharmacies().find(x => x.id === id); }
function rxById(id) { return prescriptions().find(x => x.id === id || x.consultId === id || x.rxNo === id); }
function orderById(id) { return pharmacyOrders().find(x => x.id === id || x.orderNo === id); }
function deliveryByOrder(orderId) { return deliveries().find(x => x.orderId === orderId); }
function deliveryById(id) { return deliveries().find(x => x.id === id); }

/* Normalize a line item into canonical atomic dispensing ledger shape */
function normalizeRxItem(x, idx) {
  const qtyNum = Math.max(1, parseInt(String(x.qty || '1').replace(/[^\d]/g, ''), 10) || 1);
  const cat = catalogLookup(x.generic, x.strength);
  const dispensed = Number(x.qtyDispensed || 0);
  const reserved = Number(x.qtyReserved || 0);
  return {
    lineId: x.lineId || ('rxl_' + (idx + 1)),
    generic: String(x.generic || '').trim(),
    brand: String(x.brand || '').trim(),
    strength: String(x.strength || '').trim(),
    form: x.form || 'Tablet',
    dose: String(x.dose || '').trim(),
    freq: String(x.freq || '').trim(),
    route: x.route || 'Oral',
    duration: String(x.duration || '').trim(),
    qty: String(qtyNum),
    qtyPrescribed: qtyNum,
    qtyDispensed: dispensed,
    qtyReserved: reserved,
    qtyRemaining: x.qtyRemaining != null ? Number(x.qtyRemaining) : Math.max(0, qtyNum - dispensed - reserved),
    refillsAllowed: isAntimicrobialDrug(x.generic, x.brand) ? 0 : Math.max(0, Math.min(3, Number(x.refillsAllowed || 0))),
    substitutionAllowed: x.substitutionAllowed !== false,
    vatExemptLaw: x.vatExemptLaw != null ? !!x.vatExemptLaw : !!(cat && cat.vatExemptLaw),
    tempSensitive: x.tempSensitive != null ? !!x.tempSensitive : !!(cat && cat.tempSensitive),
    antimicrobial: isAntimicrobialDrug(x.generic, x.brand),
    notes: String(x.notes || '').trim()
  };
}

/* Convert a signed DB.consults record into an immutable DB.prescriptions record (idempotent) */
function syncConsultRx(cs, targetDb) {
  const db = targetDb || DB;
  if (!cs || !cs.rx || !cs.rx.length) return null;
  db.prescriptions ||= [];
  const existing = db.prescriptions.find(r => r.consultId === cs.id || (cs.rxNo && r.rxNo === cs.rxNo));
  if (existing) return existing;
  const doc = (db.users || []).find(u => u.id === cs.doctorId) || {};
  const lic = doc.license || {};
  const signedAt = cs.signedAt || new Date().toISOString();
  const items = cs.rx.map((x, i) => normalizeRxItem(x, i));
  const acute = items.some(x => x.antimicrobial);
  const validMs = new Date(signedAt).getTime() + (acute ? 30 : 90) * 864e5;
  const rxNo = cs.rxNo || nextRxNo(signedAt);
  const rec = {
    id: 'rx_' + cs.id,
    consultId: cs.id,
    patientId: cs.patientId,
    doctorId: cs.doctorId,
    doctorPrc: lic.prc || 'Verified (demo)',
    doctorPtr: lic.ptr || 'Verified (demo)',
    rxNo,
    verifyCode: makeVerifyCode(rxNo + '|' + cs.patientId + '|' + signedAt),
    signedAt,
    validUntil: new Date(validMs).toISOString(),
    status: 'active',
    source: 'Online consultation',
    substitutionAllowed: items.every(x => x.substitutionAllowed),
    items,
    signatureHash: rxDemoSha256(rxNo + '|' + cs.doctorId + '|' + cs.patientId + '|' + JSON.stringify(items)),
    replacesRxId: null,
    replacedByRxId: null,
    cancelReason: '',
    physicianCommission: 0,
    demo: true
  };
  db.prescriptions.push(rec);
  return rec;
}

/* Inventory price & stock lookup for a partner pharmacy branch */
function branchQuoteForItem(pharmacyId, item) {
  const inv = (DB.pharmacyInventory || []).find(x =>
    x.pharmacyId === pharmacyId
    && x.generic.toLowerCase() === String(item.generic || '').toLowerCase()
    && (!x.strength || x.strength.toLowerCase() === String(item.strength || '').toLowerCase())
  );
  const cat = catalogLookup(item.generic, item.strength);
  if (inv) return inv;
  return {
    pharmacyId,
    generic: item.generic,
    brand: item.brand || (cat ? cat.brand : ''),
    strength: item.strength,
    unitPrice: cat ? (item.brand ? cat.unitPrice : cat.genericPrice) : 25,
    genericUnitPrice: cat ? cat.genericPrice : 15,
    genericLabel: cat ? cat.genericLabel : (item.generic + ' (FDA Generic)'),
    stockQty: 40,
    vatExemptLaw: item.vatExemptLaw || !!(cat && cat.vatExemptLaw),
    tempSensitive: item.tempSensitive || !!(cat && cat.tempSensitive),
    batchExpiry: '2028-06-30'
  };
}

/* Objective Metro Cebu partner pharmacy matcher (zero steering, zero physician commissions).
   Ranks by: (1) full-basket stock, (2) cold-chain match, (3) proximity/ETA, (4) transparent subtotal. */
function matchPharmaciesForRx(rx, p) {
  const items = (rx.items || []).filter(i => i.qtyRemaining > 0);
  const needsCold = items.some(i => i.tempSensitive);
  const brgy = (p && p.address && p.address.brgy) || 'Talamban';
  const ptCoord = (typeof BRGY !== 'undefined' && BRGY[brgy]) || [10.3333, 123.8984];

  return pharmacies().map(ph => {
    const phCoord = ph.coords || (typeof BRGY !== 'undefined' && BRGY[ph.brgy]) || [10.3333, 123.8984];
    const distKm = typeof km === 'function' ? Math.round(km(phCoord, ptCoord) * 10) / 10 : 3.2;
    const driveMin = typeof travelMin === 'function' ? travelMin(phCoord, ptCoord) : 18;
    const coldOk = !needsCold || !!ph.coldChain;

    let fullStock = true;
    let anyStock = false;
    const itemQuotes = items.map(it => {
      const q = branchQuoteForItem(ph.id, it);
      const avail = Math.min(it.qtyRemaining, q.stockQty);
      if (avail > 0) anyStock = true;
      if (avail < it.qtyRemaining) fullStock = false;
      const useBrandPrice = !!(it.brand && q.brandInStock !== false);
      const unitPrice = useBrandPrice ? q.unitPrice : (q.genericUnitPrice || q.unitPrice);
      return {
        lineId: it.lineId,
        generic: it.generic,
        brand: it.brand || '',
        strength: it.strength,
        form: it.form,
        qtyRequested: avail > 0 ? avail : it.qtyRemaining,
        qtyRemaining: it.qtyRemaining,
        stockQty: q.stockQty,
        brandInStock: q.brandInStock !== false,
        unitPrice,
        genericUnitPrice: q.genericUnitPrice || q.unitPrice,
        genericLabel: q.genericLabel || (it.generic + ' (FDA Generic)'),
        vatExemptLaw: it.vatExemptLaw,
        tempSensitive: it.tempSensitive,
        batchExpiry: q.batchExpiry || '2028-06-30'
      };
    });

    const lalamoveFee = Math.round((needsCold && driveMin > 25 ? 165 : 65) + distKm * 12);
    const pricing = calcRxPricing(
      itemQuotes.map(q => ({ generic: q.generic, brand: q.brand, strength: q.strength, form: q.form, qty: q.qtyRequested, unitPrice: q.unitPrice, vatExemptLaw: q.vatExemptLaw })),
      { discountType: 'none', deliveryFee: lalamoveFee }
    );
    const stockState = !anyStock ? 'out' : fullStock ? 'full' : 'partial';
    return {
      pharmacy: ph,
      distKm,
      etaMin: driveMin + 15,
      driveMin,
      lalamoveFee,
      coldOk,
      stockState,
      itemQuotes,
      subtotal: pricing.grossSubtotal,
      estimatedTotal: pricing.netTotal
    };
  }).sort((a, b) => {
    const rank = s => s === 'full' ? 0 : s === 'partial' ? 1 : 2;
    return (b.coldOk - a.coldOk)
      || (rank(a.stockState) - rank(b.stockState))
      || (a.distKm - b.distKm)
      || (a.subtotal - b.subtotal);
  });
}

/* ─── Synthetic Demonstration Seed (chained onto seedCalls) ─── */
function seedPharmacy(db) {
  const nowIso = new Date().toISOString();

  /* Add demo Partner Pharmacist account (idempotent) */
  if (!db.users.some(u => u.id === 'u_pharm1')) {
    db.users.push({
      id: 'u_pharm1',
      role: 'pharmacist',
      name: 'RPh. Clarissa Ouano',
      title: 'Supervising Pharmacist, Cebu Care Pharmacy Banilad',
      email: 'pharmacist@demo.ayo',
      prc: 'Verified',
      license: { prc: '0064819 (demo)' },
      pharmacyId: 'ph_banilad'
    });
  }

  /* Ensure physician credentials include PRC expiry for e-Rx validation */
  db.users.filter(u => u.role === 'physician').forEach(u => {
    u.license = Object.assign({ prc: '0098231 (demo)', prcExpiry: '2028-12-31', ptr: '5532107 (demo)' }, u.license || {});
    if (!u.license.prcExpiry) u.license.prcExpiry = '2028-12-31';
  });

  /* Grant Joy Cabahug (OFW family caregiver on p1) pharmacy ordering permission alongside pay */
  const p1 = (db.patients || []).find(p => p.id === 'p1');
  if (p1 && Array.isArray(p1.careCircle)) {
    const joy = p1.careCircle.find(c => c.userId === 'u_fam1');
    if (joy && joy.perms && joy.perms.pharmacy == null) joy.perms.pharmacy = true;
    const elena = p1.careCircle.find(c => !c.userId && c.name === 'Elena Cabahug');
    if (elena && elena.perms && elena.perms.pharmacy == null) elena.perms.pharmacy = false;
  }

  /* Metro Cebu FDA-licensed partner pharmacies */
  db.pharmacies = [
    {
      id: 'ph_banilad',
      name: 'Cebu Care Pharmacy - Banilad',
      brgy: 'Banilad',
      city: 'Cebu City',
      address: 'Gov. M. Cuenco Ave., Banilad, Cebu City',
      coords: [10.3417, 123.9132],
      fdaLto: 'LTO-3000008412-DEMO',
      pharmacistId: 'u_pharm1',
      pharmacistName: 'RPh. Clarissa Ouano',
      pharmacistPrc: '0064819 (demo)',
      coldChain: true,
      jntEnabled: true,
      openHours: '7:00 AM to 10:00 PM',
      phone: '032 555 0141',
      lastSyncedAt: new Date(Date.now() - 4 * 60e3).toISOString(),
      demo: true
    },
    {
      id: 'ph_talamban',
      name: 'MedCore Community Pharmacy - Talamban',
      brgy: 'Talamban',
      city: 'Cebu City',
      address: 'Talamban Road, Talamban, Cebu City',
      coords: [10.3606, 123.9141],
      fdaLto: 'LTO-3000009124-DEMO',
      pharmacistId: 'u_pharm1',
      pharmacistName: 'RPh. Miguel Dizon',
      pharmacistPrc: '0071244 (demo)',
      coldChain: true,
      jntEnabled: true,
      openHours: '8:00 AM to 9:00 PM',
      phone: '032 555 0182',
      lastSyncedAt: new Date(Date.now() - 7 * 60e3).toISOString(),
      demo: true
    },
    {
      id: 'ph_mabolo',
      name: 'Sugbo Wellness Pharmacy - Mabolo',
      brgy: 'Mabolo',
      city: 'Cebu City',
      address: 'Pope John Paul II Ave., Mabolo, Cebu City',
      coords: [10.3168, 123.9137],
      fdaLto: 'LTO-3000007785-DEMO',
      pharmacistId: 'u_pharm1',
      pharmacistName: 'RPh. Hannah Velasco',
      pharmacistPrc: '0059301 (demo)',
      coldChain: false,
      jntEnabled: true,
      openHours: '8:00 AM to 8:00 PM',
      phone: '032 555 0165',
      lastSyncedAt: new Date(Date.now() - 11 * 60e3).toISOString(),
      demo: true
    },
    {
      id: 'ph_lahug',
      name: 'Cebu Care Pharmacy - IT Park Lahug',
      brgy: 'Lahug',
      city: 'Cebu City',
      address: 'Salinas Drive, Lahug, Cebu City',
      coords: [10.3333, 123.8984],
      fdaLto: 'LTO-3000008419-DEMO',
      pharmacistId: 'u_pharm1',
      pharmacistName: 'RPh. Paolo Yap',
      pharmacistPrc: '0068910 (demo)',
      coldChain: true,
      jntEnabled: true,
      openHours: 'Open 24 hours',
      phone: '032 555 0199',
      lastSyncedAt: new Date(Date.now() - 2 * 60e3).toISOString(),
      demo: true
    }
  ];

  /* Branch-level inventory supporting full-stock, generic substitution, and partial-fill testing */
  db.pharmacyInventory = [
    { pharmacyId: 'ph_banilad', generic: 'Celecoxib', strength: '200 mg', unitPrice: 58, genericUnitPrice: 18, genericLabel: 'Celecoxib 200 mg (FDA Bioequivalent Generic)', stockQty: 60, brandInStock: true, vatExemptLaw: false, tempSensitive: false, batchExpiry: '2028-04-30' },
    { pharmacyId: 'ph_banilad', generic: 'Amlodipine besilate', strength: '5 mg', unitPrice: 30, genericUnitPrice: 8, genericLabel: 'Amlodipine besilate 5 mg (FDA Generic)', stockQty: 120, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-08-31' },
    { pharmacyId: 'ph_banilad', generic: 'Losartan potassium', strength: '100 mg', unitPrice: 18, genericUnitPrice: 18, genericLabel: 'Losartan potassium 100 mg (FDA Generic)', stockQty: 90, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-09-30' },
    { pharmacyId: 'ph_banilad', generic: 'Losartan potassium', strength: '50 mg', unitPrice: 12, genericUnitPrice: 12, genericLabel: 'Losartan potassium 50 mg (FDA Generic)', stockQty: 150, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-10-31' },
    { pharmacyId: 'ph_banilad', generic: 'Insulin glargine', strength: '100 IU/mL', unitPrice: 780, genericUnitPrice: 610, genericLabel: 'Insulin glargine 100 IU/mL Pen (FDA Biosimilar)', stockQty: 10, brandInStock: true, vatExemptLaw: true, tempSensitive: true, batchExpiry: '2027-11-30' },
    { pharmacyId: 'ph_talamban', generic: 'Celecoxib', strength: '200 mg', unitPrice: 56, genericUnitPrice: 17, genericLabel: 'Celecoxib 200 mg (FDA Bioequivalent Generic)', stockQty: 10, brandInStock: false, vatExemptLaw: false, tempSensitive: false, batchExpiry: '2028-03-31' },
    { pharmacyId: 'ph_talamban', generic: 'Amlodipine besilate', strength: '5 mg', unitPrice: 28, genericUnitPrice: 8, genericLabel: 'Amlodipine besilate 5 mg (FDA Generic)', stockQty: 80, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-07-31' },
    { pharmacyId: 'ph_talamban', generic: 'Losartan potassium', strength: '50 mg', unitPrice: 13, genericUnitPrice: 13, genericLabel: 'Losartan potassium 50 mg (FDA Generic)', stockQty: 100, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-09-30' },
    { pharmacyId: 'ph_mabolo', generic: 'Metformin hydrochloride', strength: '500 mg', unitPrice: 6, genericUnitPrice: 6, genericLabel: 'Metformin HCl 500 mg (FDA Generic)', stockQty: 240, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-12-31' },
    { pharmacyId: 'ph_mabolo', generic: 'Losartan potassium', strength: '50 mg', unitPrice: 12, genericUnitPrice: 12, genericLabel: 'Losartan potassium 50 mg (FDA Generic)', stockQty: 120, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-11-30' },
    { pharmacyId: 'ph_mabolo', generic: 'Celecoxib', strength: '200 mg', unitPrice: 59, genericUnitPrice: 19, genericLabel: 'Celecoxib 200 mg (FDA Bioequivalent Generic)', stockQty: 30, brandInStock: true, vatExemptLaw: false, tempSensitive: false, batchExpiry: '2028-05-31' },
    { pharmacyId: 'ph_lahug', generic: 'Celecoxib', strength: '200 mg', unitPrice: 57, genericUnitPrice: 18, genericLabel: 'Celecoxib 200 mg (FDA Bioequivalent Generic)', stockQty: 90, brandInStock: true, vatExemptLaw: false, tempSensitive: false, batchExpiry: '2028-08-31' },
    { pharmacyId: 'ph_lahug', generic: 'Amlodipine besilate', strength: '5 mg', unitPrice: 29, genericUnitPrice: 8, genericLabel: 'Amlodipine besilate 5 mg (FDA Generic)', stockQty: 100, brandInStock: true, vatExemptLaw: true, tempSensitive: false, batchExpiry: '2028-10-31' }
  ];

  /* Seed immutable DB.prescriptions (synced from DB.consults + standalone e-Rx records) */
  db.prescriptions = [];
  (db.consults || []).forEach(cs => { if (cs.rx && cs.rx.length) syncConsultRx(cs, db); });

  const rxP1LosartanItems = [
    normalizeRxItem({
      lineId: 'rxl_p1_los100',
      generic: 'Losartan potassium',
      brand: '',
      strength: '100 mg',
      form: 'Tablet',
      dose: '1 tablet',
      freq: 'once daily in the morning',
      duration: '30 days',
      qty: '30',
      qtyDispensed: 30,
      qtyRemaining: 0,
      refillsAllowed: 2,
      substitutionAllowed: true,
      vatExemptLaw: true,
      notes: 'Updated from 50 mg for morning blood pressure control.'
    }, 0)
  ];
  const rxP1OpenItems = [
    normalizeRxItem({
      lineId: 'rxl_p1_cel200',
      generic: 'Celecoxib',
      brand: 'Celebrex',
      strength: '200 mg',
      form: 'Capsule',
      dose: '1 capsule',
      freq: 'once daily after dinner when needed for knee pain',
      duration: '14 days',
      qty: '14',
      qtyDispensed: 0,
      qtyRemaining: 14,
      refillsAllowed: 0,
      substitutionAllowed: true,
      vatExemptLaw: false,
      notes: 'Take after a meal. Stop and contact your physician if stomach upset occurs.'
    }, 0),
    normalizeRxItem({
      lineId: 'rxl_p1_aml5',
      generic: 'Amlodipine besilate',
      brand: 'Norvasc',
      strength: '5 mg',
      form: 'Tablet',
      dose: '1 tablet',
      freq: 'once daily in the morning',
      duration: '30 days',
      qty: '30',
      qtyDispensed: 0,
      qtyRemaining: 30,
      refillsAllowed: 2,
      substitutionAllowed: true,
      vatExemptLaw: true,
      notes: 'Continue daily for blood pressure maintenance.'
    }, 1)
  ];
  const rxP2MetforminItems = [
    normalizeRxItem({
      lineId: 'rxl_p2_met500',
      generic: 'Metformin hydrochloride',
      brand: '',
      strength: '500 mg',
      form: 'Tablet',
      dose: '1 tablet',
      freq: 'twice daily with meals',
      duration: '30 days',
      qty: '60',
      qtyDispensed: 60,
      qtyRemaining: 0,
      refillsAllowed: 2,
      substitutionAllowed: true,
      vatExemptLaw: true,
      notes: 'Take with breakfast and dinner for blood sugar control.'
    }, 0)
  ];

  const tTodayRx = dAt(0, 10, 45);
  const tOpenRx = dAt(-1, 16, 15);
  const tP2Rx = dAt(-2, 11, 20);

  db.prescriptions.push(
    {
      id: 'rx_p1_losartan',
      consultId: null,
      patientId: 'p1',
      doctorId: 'u_doc1',
      doctorPrc: '0098231 (demo)',
      doctorPtr: '5532107 (demo)',
      rxNo: 'RX-DEMO-0412',
      verifyCode: makeVerifyCode('RX-DEMO-0412|p1'),
      signedAt: tTodayRx,
      validUntil: new Date(new Date(tTodayRx).getTime() + 90 * 864e5).toISOString(),
      status: 'active',
      source: 'Physician e-Prescription',
      substitutionAllowed: true,
      items: rxP1LosartanItems,
      signatureHash: rxDemoSha256('RX-DEMO-0412|u_doc1|p1|' + JSON.stringify(rxP1LosartanItems)),
      replacesRxId: null,
      replacedByRxId: null,
      cancelReason: '',
      physicianCommission: 0,
      demo: true
    },
    {
      id: 'rx_p1_open',
      consultId: null,
      patientId: 'p1',
      doctorId: 'u_doc1',
      doctorPrc: '0098231 (demo)',
      doctorPtr: '5532107 (demo)',
      rxNo: 'RX-DEMO-0518',
      verifyCode: makeVerifyCode('RX-DEMO-0518|p1'),
      signedAt: tOpenRx,
      validUntil: new Date(new Date(tOpenRx).getTime() + 90 * 864e5).toISOString(),
      status: 'active',
      source: 'Physician e-Prescription',
      substitutionAllowed: true,
      items: rxP1OpenItems,
      signatureHash: rxDemoSha256('RX-DEMO-0518|u_doc1|p1|' + JSON.stringify(rxP1OpenItems)),
      replacesRxId: null,
      replacedByRxId: null,
      cancelReason: '',
      physicianCommission: 0,
      demo: true
    },
    {
      id: 'rx_p2_metformin',
      consultId: null,
      patientId: 'p2',
      doctorId: 'u_doc2',
      doctorPrc: '0104476 (demo)',
      doctorPtr: '5532891 (demo)',
      rxNo: 'RX-DEMO-0520',
      verifyCode: makeVerifyCode('RX-DEMO-0520|p2'),
      signedAt: tP2Rx,
      validUntil: new Date(new Date(tP2Rx).getTime() + 90 * 864e5).toISOString(),
      status: 'active',
      source: 'Physician e-Prescription',
      substitutionAllowed: true,
      items: rxP2MetforminItems,
      signatureHash: rxDemoSha256('RX-DEMO-0520|u_doc2|p2|' + JSON.stringify(rxP2MetforminItems)),
      replacesRxId: null,
      replacedByRxId: null,
      cancelReason: '',
      physicianCommission: 0,
      demo: true
    }
  );

  /* Seed active Lalamove (p1) & J&T Express (p2) pharmacy orders */
  const ord1Pricing = calcRxPricing(
    [{ generic: 'Losartan potassium', brand: '', strength: '100 mg', form: 'Tablet', qty: 30, unitPrice: 18, vatExemptLaw: true }],
    { discountType: 'sc', deliveryFee: 89, courier: 'Lalamove' }
  );
  const ord2Pricing = calcRxPricing(
    [{ generic: 'Metformin hydrochloride', brand: '', strength: '500 mg', form: 'Tablet', qty: 60, unitPrice: 6, vatExemptLaw: true }],
    { discountType: 'sc', deliveryFee: 85, courier: 'JNT' }
  );

  const ord1Created = new Date(Date.now() - 48 * 60e3).toISOString();
  const ord1Verified = new Date(Date.now() - 34 * 60e3).toISOString();
  const ord1Paid = new Date(Date.now() - 28 * 60e3).toISOString();
  const ord1Packed = new Date(Date.now() - 18 * 60e3).toISOString();

  const ord2Created = dAt(-1, 14, 10);
  const ord2Verified = dAt(-1, 14, 24);
  const ord2Paid = dAt(-1, 14, 35);
  const ord2Packed = dAt(-1, 15, 0);

  db.pharmacyOrders = [
    {
      id: 'ord_demo1',
      orderNo: 'ORD-CEB-1042',
      rxId: 'rx_p1_losartan',
      rxNo: 'RX-DEMO-0412',
      patientId: 'p1',
      orderedBy: 'u_fam1',
      pharmacyId: 'ph_banilad',
      status: 'in_transit',
      courier: 'Lalamove',
      coldChain: false,
      items: [
        { lineId: 'rxl_p1_los100', generic: 'Losartan potassium', brand: '', strength: '100 mg', form: 'Tablet', qty: 30, unitPrice: 18, vatExemptLaw: true, tempSensitive: false }
      ],
      discount: { type: 'sc', idNo: 'OSCA-CEB-670314', idFile: 'osca_id_cabahug.jpg', bookletFile: 'purchase_booklet_p1.jpg', verified: true, representativeAuth: 'Joy Cabahug (Daughter, OFW representative)' },
      pricing: ord1Pricing,
      deliveryAddress: {
        line: 'Blk 4 Lot 12, Mahogany St.',
        brgy: 'Talamban',
        city: 'Cebu City',
        landmark: 'Near Talamban Barangay Hall, cream gate',
        recipientName: 'Elena Cabahug',
        recipientPhone: '0918 555 0199',
        backupContactPhone: '0917 555 0141'
      },
      pharmacistReview: {
        verifiedByPharmacistId: 'u_pharm1',
        pharmacistName: 'RPh. Clarissa Ouano',
        pharmacistPrcNo: '0064819 (demo)',
        verifiedAt: ord1Verified,
        checklist: { rxValid: true, allergyChecked: true, stockExpiryChecked: true, discountVerified: true }
      },
      substitutionProposal: null,
      consentLog: [],
      paymentStatus: 'paid',
      paymentId: 'pay_rx_1042',
      sealCode: 'AYO-SEAL-8842',
      packPhotoUrl: 'pack_ORD-CEB-1042_sealed.jpg',
      packedAt: ord1Packed,
      birInvoiceNo: 'SI-CEB-004812',
      createdAt: ord1Created,
      verifiedAt: ord1Verified,
      paidAt: ord1Paid,
      physicianCommission: 0,
      demo: true
    },
    {
      id: 'ord_demo2',
      orderNo: 'ORD-CEB-1039',
      rxId: 'rx_p2_metformin',
      rxNo: 'RX-DEMO-0520',
      patientId: 'p2',
      orderedBy: 'u_pat2',
      pharmacyId: 'ph_mabolo',
      status: 'in_transit',
      courier: 'JNT',
      coldChain: false,
      items: [
        { lineId: 'rxl_p2_met500', generic: 'Metformin hydrochloride', brand: '', strength: '500 mg', form: 'Tablet', qty: 60, unitPrice: 6, vatExemptLaw: true, tempSensitive: false }
      ],
      discount: { type: 'sc', idNo: 'OSCA-CEB-550802', idFile: 'osca_id_abellana.jpg', bookletFile: 'purchase_booklet_p2.jpg', verified: true, representativeAuth: '' },
      pricing: ord2Pricing,
      deliveryAddress: {
        line: '18 Pope John Paul II Ave. area',
        brgy: 'Mabolo',
        city: 'Cebu City',
        landmark: 'Across Mabolo church gate',
        recipientName: 'Lourdes Abellana',
        recipientPhone: '0927 555 0192',
        backupContactPhone: '0917 555 0110'
      },
      pharmacistReview: {
        verifiedByPharmacistId: 'u_pharm1',
        pharmacistName: 'RPh. Hannah Velasco',
        pharmacistPrcNo: '0059301 (demo)',
        verifiedAt: ord2Verified,
        checklist: { rxValid: true, allergyChecked: true, stockExpiryChecked: true, discountVerified: true }
      },
      substitutionProposal: null,
      consentLog: [],
      paymentStatus: 'paid',
      paymentId: 'pay_rx_1039',
      sealCode: 'AYO-SEAL-8819',
      packPhotoUrl: 'pack_ORD-CEB-1039_sealed.jpg',
      packedAt: ord2Packed,
      birInvoiceNo: 'SI-CEB-004799',
      createdAt: ord2Created,
      verifiedAt: ord2Verified,
      paidAt: ord2Paid,
      physicianCommission: 0,
      demo: true
    }
  ];

  /* Seed dual-courier deliveries (Lalamove PH + J&T Express) with strictly opaque RA 10173 manifests */
  db.deliveries = [
    {
      id: 'del_demo1',
      orderId: 'ord_demo1',
      orderNo: 'ORD-CEB-1042',
      patientId: 'p1',
      provider: 'Lalamove',
      status: 'in_transit',
      vehicleType: 'MOTORCYCLE',
      thermalBag: true,
      coldChain: false,
      maxTransitMin: 90,
      etaMin: 14,
      fee: 89,
      riderName: 'Marco D.',
      riderPlate: '724-CEB',
      sealCode: 'AYO-SEAL-8842',
      deliveryOtp: '482915',
      otpVerified: false,
      podPhoto: '',
      shareLink: 'https://track.ayo.ph/lalamove/ORD-CEB-1042',
      opaqueManifest: 'AYO Sealed Parcel - Ref ORD-CEB-1042 (Do not open if seal is broken)',
      dispatchedAt: new Date(Date.now() - 16 * 60e3).toISOString(),
      pickedUpAt: new Date(Date.now() - 10 * 60e3).toISOString(),
      deliveredAt: null,
      rtpStatus: null,
      milestones: [
        { state: 'pack_ready', label: 'Packed and sealed by pharmacist', at: ord1Packed },
        { state: 'driver_assigned', label: 'Lalamove rider assigned (Marco D.)', at: new Date(Date.now() - 15 * 60e3).toISOString() },
        { state: 'picked_up', label: 'Picked up from Banilad pharmacy · 6-digit OTP issued', at: new Date(Date.now() - 10 * 60e3).toISOString() },
        { state: 'in_transit', label: 'On the way to Talamban (about 14 min)', at: new Date(Date.now() - 4 * 60e3).toISOString() }
      ],
      demo: true
    },
    {
      id: 'del_demo2',
      orderId: 'ord_demo2',
      orderNo: 'ORD-CEB-1039',
      patientId: 'p2',
      provider: 'JNT',
      status: 'in_transit',
      service: 'J&T Standard Parcel (Ambient)',
      waybillNo: 'JT-PH-7841029384',
      fee: 85,
      etaText: 'Expected today, 2:00 PM to 5:00 PM',
      sealCode: 'AYO-SEAL-8819',
      podPhoto: '',
      opaqueManifest: 'AYO Sealed Parcel - Ref ORD-CEB-1039 (Ambient sealed pouch)',
      dispatchedAt: dAt(-1, 15, 20),
      pickedUpAt: dAt(-1, 17, 10),
      deliveredAt: null,
      rtpStatus: null,
      milestones: [
        { state: 'pack_ready', label: 'Packed and J&T waybill generated', at: ord2Packed },
        { state: 'picked_up', label: 'Picked up by J&T Express Cebu City', at: dAt(-1, 17, 10) },
        { state: 'in_transit', label: 'Sorted at J&T Mandaue Distribution Hub', at: dAt(0, 6, 30) }
      ],
      demo: true
    }
  ];

  /* Seed privacy-safe pharmacy receipts in DB.payments (providerId: null -> never leaks into t_earnings!) */
  db.payments ||= [];
  if (!db.payments.some(x => x.id === 'pay_rx_1042')) {
    db.payments.push({
      id: 'pay_rx_1042',
      category: 'pharmacy',
      orderId: 'ord_demo1',
      orderNo: 'ORD-CEB-1042',
      pharmacyId: 'ph_banilad',
      pharmacyName: 'Cebu Care Pharmacy - Banilad',
      pharmacyLto: 'LTO-3000008412-DEMO',
      courier: 'Lalamove',
      patientId: 'p1',
      payerId: 'u_fam1',
      providerId: null,
      items: [
        { orderId: 'ord_demo1', label: 'Partner pharmacy order ORD-CEB-1042', amount: ord1Pricing.medicineNet },
        { orderId: 'ord_demo1', label: 'Lalamove Express delivery (pass-through)', amount: ord1Pricing.deliveryFee }
      ],
      total: ord1Pricing.netTotal,
      method: 'GCash',
      gateway: 'Xendit PH (XenPlatform)',
      idempotencyKey: 'idem_ord_demo1_01',
      opaqueDescription: 'AYO Partner Pharmacy Order ORD-CEB-1042',
      breakdown: ord1Pricing,
      settlement: Object.assign({}, ord1Pricing.settlement, { escrowStatus: 'held_until_pod' }),
      physicianCommission: 0,
      status: 'paid',
      receiptNo: 'AYO-RX-01042',
      birInvoiceNo: 'SI-CEB-004812',
      at: ord1Paid,
      demo: true
    });
  }
  if (!db.payments.some(x => x.id === 'pay_rx_1039')) {
    db.payments.push({
      id: 'pay_rx_1039',
      category: 'pharmacy',
      orderId: 'ord_demo2',
      orderNo: 'ORD-CEB-1039',
      pharmacyId: 'ph_mabolo',
      pharmacyName: 'Sugbo Wellness Pharmacy - Mabolo',
      pharmacyLto: 'LTO-3000007785-DEMO',
      courier: 'JNT',
      patientId: 'p2',
      payerId: 'u_pat2',
      providerId: null,
      items: [
        { orderId: 'ord_demo2', label: 'Partner pharmacy order ORD-CEB-1039', amount: ord2Pricing.medicineNet },
        { orderId: 'ord_demo2', label: 'J&T Express delivery (pass-through)', amount: ord2Pricing.deliveryFee }
      ],
      total: ord2Pricing.netTotal,
      method: 'Maya',
      gateway: 'Xendit PH (XenPlatform)',
      idempotencyKey: 'idem_ord_demo2_01',
      opaqueDescription: 'AYO Partner Pharmacy Order ORD-CEB-1039',
      breakdown: ord2Pricing,
      settlement: Object.assign({}, ord2Pricing.settlement, { escrowStatus: 'held_until_pod' }),
      physicianCommission: 0,
      status: 'paid',
      receiptNo: 'AYO-RX-01039',
      birInvoiceNo: 'SI-CEB-004799',
      at: ord2Paid,
      demo: true
    });
  }

  db.paymentIntents = [];
  db.sharePayLinks = [];
  return db;
}

{ const s0 = seedCalls; seedCalls = db => seedPharmacy(s0(db)); }

/* Wrap F.cSign so newly signed teleconsult prescriptions automatically sync into immutable DB.prescriptions */
{
  const cSign0 = F.cSign;
  F.cSign = f => {
    const before = (DB.consults || []).length;
    const res = cSign0(f);
    if ((DB.consults || []).length > before) {
      const cs = DB.consults[DB.consults.length - 1];
      if (cs && cs.rx && cs.rx.length) {
        syncConsultRx(cs, DB);
        saveDB();
      }
    }
    return res;
  };
}
