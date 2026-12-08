/* ═══════════ DUAL-COURIER DELIVERY (LALAMOVE PH & J&T EXPRESS) & UNIFIED PH PAYMENTS ═══════════
   Lalamove API v3 simulator (Metro Cebu 8-LGU express and cold-chain, 60-min SLA, 6-digit OTP +
   Photo POD, RTP seal inspection), J&T Express PH simulator (standard / provincial ambient
   medicines only, auto waybill + milestones), 375px Live 4-Step Delivery Tracking Card, and
   Unified PH Payments (GCash, Maya, Visa & Mastercard Debit/Credit with PCI-DSS SAQ A + 3DS2,
   privacy-safe 2-hour Ask Family to Pay link, RA 11976 BIR Sales Invoice disclosure, and T+1
   escrow split-settlement with strictly physicianCommission: 0). */

/* ─── Dual-Courier Adapters (Strict RA 10173 Opaque Manifests & pack_ready Dispatch Gate) ─── */
const LALAMOVE_ADAPTER = {
  getQuote(pharmacy, address, items) {
    const city = (address && address.city) || 'Cebu City';
    const inZone = CEBU_METRO_LGUS.some(l => l.toLowerCase() === city.toLowerCase());
    if (!inZone) {
      return { ok: false, error: 'Delivery address is outside the 8-LGU Metro Cebu Lalamove service zone.' };
    }
    const brgy = (address && address.brgy) || 'Talamban';
    const ptCoord = (typeof BRGY !== 'undefined' && BRGY[brgy]) || [10.3333, 123.8984];
    const phCoord = (pharmacy && pharmacy.coords) || (typeof BRGY !== 'undefined' && pharmacy && BRGY[pharmacy.brgy]) || [10.3417, 123.9132];
    const distKm = typeof km === 'function' ? Math.round(km(phCoord, ptCoord) * 10) / 10 : 3.5;
    const driveMin = typeof travelMin === 'function' ? travelMin(phCoord, ptCoord) : 18;
    const coldChain = (items || []).some(i => i.tempSensitive);
    const vehicleType = coldChain && driveMin > 25 ? 'SEDAN' : 'MOTORCYCLE';
    const fee = Math.round((vehicleType === 'SEDAN' ? 165 : 65) + distKm * 12);
    return {
      ok: true,
      quoteId: uid('lmq'),
      provider: 'Lalamove',
      market: 'PH',
      vehicleType,
      thermalBag: true,
      coldChain,
      maxTransitMin: coldChain ? 60 : 90,
      etaMin: driveMin + 10,
      distKm,
      fee,
      microVarianceCap: 25,
      expiresAt: new Date(Date.now() + 5 * 60e3).toISOString(),
      opaqueManifest: 'AYO Sealed Parcel (RA 10173 opaque manifest)'
    };
  },

  dispatchOrder(order) {
    /* Hard dispatch gate: strictly requires pack_ready + paid + tamper-evident seal + pack photo */
    if (!order || order.status !== 'pack_ready' || order.paymentStatus !== 'paid' || !order.sealCode || !order.packPhotoUrl) {
      return { ok: false, error: 'Dispatch blocked: order must be paid, sealed, photographed, and marked pack_ready.' };
    }
    const ph = pharmacyById(order.pharmacyId);
    const quote = order.deliveryQuote || this.getQuote(ph, order.deliveryAddress, order.items);
    const now = new Date().toISOString();
    const del = {
      id: uid('del'),
      orderId: order.id,
      orderNo: order.orderNo,
      patientId: order.patientId,
      provider: 'Lalamove',
      status: 'delivery_assigning',
      vehicleType: (quote && quote.vehicleType) || 'MOTORCYCLE',
      thermalBag: true,
      coldChain: !!order.coldChain,
      maxTransitMin: order.coldChain ? 60 : 90,
      etaMin: (quote && quote.etaMin) || 22,
      fee: order.pricing.deliveryFee,
      riderName: '',
      riderPlate: '',
      sealCode: order.sealCode,
      deliveryOtp: '',
      otpVerified: false,
      isPODEnabled: true,
      podPhoto: '',
      shareLink: 'https://track.ayo.ph/lalamove/' + order.orderNo,
      opaqueManifest: `AYO Sealed Parcel - Ref ${order.orderNo} (Do not open if seal is broken)`,
      dispatchedAt: now,
      pickedUpAt: null,
      deliveredAt: null,
      rtpStatus: null,
      milestones: [
        { state: 'pack_ready', label: `Packed and sealed (${order.sealCode}) by partner pharmacist`, at: order.packedAt || now },
        { state: 'delivery_assigning', label: 'Lalamove PH booking created (opaque RA 10173 manifest)', at: now }
      ],
      demo: true
    };
    deliveries().push(del);
    order.status = 'delivery_assigning';
    order.deliveryId = del.id;
    audit(`Dispatched order ${order.orderNo} via Lalamove PH (${del.vehicleType})`, order.patientId);
    return { ok: true, delivery: del };
  },

  advanceDemo(deliveryId, targetState, otpInput) {
    const del = deliveryById(deliveryId);
    const ord = del && orderById(del.orderId);
    if (!del || !ord || del.provider !== 'Lalamove') return { ok: false, error: 'Delivery not found.' };
    const now = new Date().toISOString();
    const pu = ownerOf(ord.patientId);

    if (targetState === 'driver_assigned') {
      del.status = 'driver_assigned';
      del.riderName = del.riderName || 'Marco D.';
      del.riderPlate = del.riderPlate || '724-CEB';
      del.etaMin = 18;
      ord.status = 'driver_assigned';
      del.milestones.push({ state: 'driver_assigned', label: `Lalamove rider assigned (${del.riderName}, plate ${del.riderPlate})`, at: now });
      if (pu) notify(pu.id, `Lalamove rider ${del.riderName} is assigned to order ${ord.orderNo}.`, { v: 'p_orders', id: ord.id });
      logEvent(ord.patientId, 'delivery', `Lalamove rider assigned for ${ord.orderNo}`, ['patient'], 'bike', 'blue');
    } else if (targetState === 'picked_up') {
      del.status = 'picked_up';
      del.pickedUpAt = now;
      del.deliveryOtp = del.deliveryOtp || String(Math.floor(100000 + Math.random() * 899999));
      del.etaMin = 14;
      ord.status = 'picked_up';
      del.milestones.push({ state: 'picked_up', label: `Picked up from pharmacy · 6-digit Delivery OTP issued`, at: now });
      if (pu) notify(pu.id, `Order ${ord.orderNo} picked up by Lalamove. Delivery OTP: ${del.deliveryOtp}. Seal: ${del.sealCode}.`, { v: 'p_orders', id: ord.id });
    } else if (targetState === 'in_transit') {
      del.status = 'in_transit';
      del.etaMin = 9;
      if (!del.deliveryOtp) del.deliveryOtp = String(Math.floor(100000 + Math.random() * 899999));
      ord.status = 'in_transit';
      del.milestones.push({ state: 'in_transit', label: `On the way to ${ord.deliveryAddress.brgy} (about ${del.etaMin} min)`, at: now });
    } else if (targetState === 'delivered') {
      if (otpInput != null && del.deliveryOtp && String(otpInput).trim() !== String(del.deliveryOtp)) {
        return { ok: false, error: 'The 6-digit Delivery OTP does not match. Check the code on your tracking card.' };
      }
      del.status = 'delivered';
      del.otpVerified = true;
      del.deliveredAt = now;
      del.podPhoto = `Lalamove_POD_${ord.orderNo}.jpg`;
      ord.status = 'delivered';
      del.milestones.push({ state: 'delivered', label: `Delivered · Intact seal ${del.sealCode}, 6-digit OTP verified, Photo POD archived`, at: now });
      DB.documents.push({
        id: uid('doc'),
        patientId: ord.patientId,
        name: del.podPhoto,
        size: '245 KB',
        by: null,
        at: now,
        vis: 'shared',
        kind: 'Delivery Proof of Delivery (POD)'
      });
      releasePharmacyEscrow(ord);
      if (pu) notify(pu.id, `Order ${ord.orderNo} delivered. Photo POD and receipt are saved in My Records.`, { v: 'p_records', tab: 'prescriptions' });
      logEvent(ord.patientId, 'delivery', `Medicines delivered for ${ord.orderNo} (OTP and Photo POD verified)`, ['patient', 'physician'], 'circle-check', 'green');
      audit(`Completed Lalamove delivery ${ord.orderNo} with OTP and Photo POD (T+1 escrow released, physicianCommission: 0)`, ord.patientId);
    } else if (targetState === 'delivery_failed_no_show') {
      del.status = 'return_to_pharmacy';
      del.rtpStatus = 'pending_pharmacist_inspection';
      ord.status = 'return_to_pharmacy';
      del.milestones.push(
        { state: 'delivery_failed_no_show', label: 'Recipient unreachable after 15-minute wait · Emergency contact and OFW family alerted', at: now },
        { state: 'return_to_pharmacy', label: 'Returning sealed parcel to partner pharmacy for RA 10918 seal inspection', at: now }
      );
      if (pu) notify(pu.id, `Delivery attempt for ${ord.orderNo} timed out after 15 minutes. Parcel is returning to the partner pharmacy.`, { v: 'p_orders', id: ord.id });
      audit(`Lalamove delivery ${ord.orderNo} entered return_to_pharmacy after 15-min no-show`, ord.patientId);
    }
    saveDB();
    return { ok: true, delivery: del };
  }
};

const JNT_ADAPTER = {
  checkEligibility(items) {
    const blocked = (items || []).some(i => i.tempSensitive || i.antimicrobial);
    return blocked
      ? { ok: false, reason: 'J&T Express is limited to ambient, non-urgent maintenance medicines only.' }
      : { ok: true, reason: '' };
  },

  getRate(pharmacy, destination) {
    const isProvincial = !/Cebu City|Mandaue|Lapu-Lapu|Talisay/i.test(destination || '');
    return {
      ok: true,
      provider: 'JNT',
      service: isProvincial ? 'J&T Express Provincial Parcel (Ambient)' : 'J&T Express Standard Parcel (Ambient)',
      fee: isProvincial ? 145 : 85,
      etaText: isProvincial ? '2 to 4 business days' : '1 to 2 business days',
      opaqueManifest: 'AYO Sealed Parcel (Ambient maintenance pouch)'
    };
  },

  bookPickup(order) {
    if (!order || order.status !== 'pack_ready' || order.paymentStatus !== 'paid' || !order.sealCode || !order.packPhotoUrl) {
      return { ok: false, error: 'J&T pickup blocked: order must be paid, sealed, photographed, and marked pack_ready.' };
    }
    const elig = this.checkEligibility(order.items);
    if (!elig.ok) return elig;
    const now = new Date().toISOString();
    const waybillNo = 'JT-PH-' + String(Math.floor(7800000000 + Math.random() * 1999999999));
    const del = {
      id: uid('del'),
      orderId: order.id,
      orderNo: order.orderNo,
      patientId: order.patientId,
      provider: 'JNT',
      status: 'picked_up',
      service: 'J&T Standard Parcel (Ambient)',
      waybillNo,
      txlogisticid: order.orderNo,
      fee: order.pricing.deliveryFee,
      etaText: 'Expected within 1 to 3 business days',
      sealCode: order.sealCode,
      podPhoto: '',
      opaqueManifest: `AYO Sealed Parcel - Ref ${order.orderNo} (Ambient sealed pouch)`,
      dispatchedAt: now,
      pickedUpAt: now,
      deliveredAt: null,
      rtpStatus: null,
      milestones: [
        { state: 'pack_ready', label: `Packed and sealed (${order.sealCode}) · J&T waybill ${waybillNo} generated`, at: order.packedAt || now },
        { state: 'picked_up', label: `Picked up by J&T Express Cebu from partner pharmacy`, at: now }
      ],
      demo: true
    };
    deliveries().push(del);
    order.status = 'picked_up';
    order.deliveryId = del.id;
    const pu = ownerOf(order.patientId);
    if (pu) notify(pu.id, `J&T Express picked up order ${order.orderNo}. Waybill: ${waybillNo}.`, { v: 'p_orders', id: order.id });
    logEvent(order.patientId, 'delivery', `J&T Express parcel picked up for ${order.orderNo} (${waybillNo})`, ['patient'], 'truck', 'blue');
    audit(`Booked J&T Express pickup ${waybillNo} for ${order.orderNo}`, order.patientId);
    return { ok: true, delivery: del };
  },

  advanceDemo(deliveryId, targetState) {
    const del = deliveryById(deliveryId);
    const ord = del && orderById(del.orderId);
    if (!del || !ord || del.provider !== 'JNT') return { ok: false, error: 'J&T parcel not found.' };
    const now = new Date().toISOString();
    const pu = ownerOf(ord.patientId);

    if (targetState === 'in_transit') {
      del.status = 'in_transit';
      ord.status = 'in_transit';
      del.milestones.push({ state: 'in_transit', label: 'Sorted at J&T Cebu Distribution Hub', at: now });
    } else if (targetState === 'out_for_delivery') {
      del.status = 'out_for_delivery';
      ord.status = 'out_for_delivery';
      del.milestones.push({ state: 'out_for_delivery', label: `Out for delivery to ${ord.deliveryAddress.brgy}`, at: now });
      if (pu) notify(pu.id, `J&T Express parcel ${del.waybillNo} is out for delivery today.`, { v: 'p_orders', id: ord.id });
    } else if (targetState === 'delivered') {
      del.status = 'delivered';
      del.deliveredAt = now;
      del.podPhoto = `JNT_Signed_POD_${del.waybillNo}.jpg`;
      ord.status = 'delivered';
      del.milestones.push({ state: 'delivered', label: `Delivered by J&T Express · Signed POD archived (${del.waybillNo})`, at: now });
      DB.documents.push({
        id: uid('doc'),
        patientId: ord.patientId,
        name: del.podPhoto,
        size: '218 KB',
        by: null,
        at: now,
        vis: 'shared',
        kind: 'Delivery Proof of Delivery (POD)'
      });
      releasePharmacyEscrow(ord);
      if (pu) notify(pu.id, `J&T Express delivered order ${ord.orderNo}. Signed POD is saved in My Records.`, { v: 'p_records', tab: 'prescriptions' });
      logEvent(ord.patientId, 'delivery', `Medicines delivered via J&T Express for ${ord.orderNo}`, ['patient', 'physician'], 'circle-check', 'green');
      audit(`Completed J&T Express delivery ${del.waybillNo} (T+1 escrow released, physicianCommission: 0)`, ord.patientId);
    } else if (targetState === 'return_to_pharmacy') {
      del.status = 'return_to_pharmacy';
      del.rtpStatus = 'pending_pharmacist_inspection';
      ord.status = 'return_to_pharmacy';
      del.milestones.push({ state: 'return_to_pharmacy', label: 'J&T Return-to-Sender (RTS) initiated · Returning to partner pharmacy for RA 10918 inspection', at: now });
      if (pu) notify(pu.id, `J&T Express parcel ${del.waybillNo} is returning to the partner pharmacy after unsuccessful delivery.`, { v: 'p_orders', id: ord.id });
      audit(`J&T Express parcel ${del.waybillNo} returned to pharmacy (RTS)`, ord.patientId);
    }
    saveDB();
    return { ok: true, delivery: del };
  }
};

function releasePharmacyEscrow(ord) {
  const pay = (DB.payments || []).find(x => x.id === ord.paymentId);
  if (pay && pay.settlement) {
    pay.settlement.escrowStatus = 'released_t1';
    pay.settlement.releasedAt = new Date().toISOString();
    pay.settlement.physicianCommission = 0;
  }
}

/* ─── 375px Live 4-Step Delivery Tracking Card (Home, My Records & Pharmacy Orders) ─── */
function deliveryStepIndex(del) {
  if (!del) return 0;
  if (del.provider === 'JNT') {
    if (del.status === 'delivered') return 3;
    if (['in_transit', 'out_for_delivery'].includes(del.status)) return 2;
    if (del.status === 'picked_up') return 1;
    return 0;
  }
  if (del.status === 'delivered') return 3;
  if (['picked_up', 'in_transit', 'out_for_delivery'].includes(del.status)) return 2;
  if (del.status === 'driver_assigned') return 1;
  return 0;
}

function nextDemoDeliveryStep(del) {
  if (!del) return null;
  if (del.provider === 'JNT') {
    return { pack_ready: 'picked_up', picked_up: 'in_transit', in_transit: 'out_for_delivery', out_for_delivery: 'delivered' }[del.status] || null;
  }
  return { pack_ready: 'driver_assigned', delivery_assigning: 'driver_assigned', driver_assigned: 'picked_up', picked_up: 'in_transit', in_transit: 'delivered' }[del.status] || null;
}

function deliveryTrackingCard(order, del, opts = {}) {
  if (!order || !del) return '';
  const isJnt = del.provider === 'JNT';
  const live = !['delivered', 'return_to_pharmacy', 'rtp_quarantined', 'cancelled'].includes(del.status);
  const steps = isJnt
    ? [t('Packed'), t('Picked up'), t('In transit'), t('Delivered')]
    : [t('Packed'), t('Rider assigned'), t('On the way'), t('Delivered')];
  const cur = deliveryStepIndex(del);
  const nextStep = nextDemoDeliveryStep(del);

  if (live) {
    const headline = isJnt
      ? (del.status === 'out_for_delivery' ? t('J&T parcel is out for delivery') : del.status === 'in_transit' ? t('J&T parcel is in transit') : t('Picked up by J&T Express'))
      : (del.status === 'in_transit' || del.status === 'picked_up'
        ? t('Medicines on the way ({min} min)', { min: del.etaMin || 14 })
        : del.status === 'driver_assigned' ? t('Lalamove rider assigned') : t('Assigning Lalamove rider'));

    const subline = isJnt
      ? `${t('Waybill')} ${del.waybillNo} · ${del.etaText || t('Standard parcel')}`
      : `${del.riderName ? del.riderName + ' (' + del.riderPlate + ') · ' : ''}${del.coldChain ? t('Cold-chain 60-min SLA') : t('Thermal bag')} · ${esc(order.deliveryAddress.brgy)}`;

    return `<section class="card-live rx-track-card" data-del-id="${del.id}" aria-live="polite">
      <div class="row" style="justify-content:space-between;align-items:flex-start;gap:10px">
        <div class="stack" style="gap:4px;min-width:0;flex:1">
          <div class="row wrap" style="gap:6px">
            <span class="live-pill"><span class="pulse"></span>${isJnt ? 'J&T Express' : 'Lalamove Express'}</span>
            ${del.coldChain ? `<span class="live-pill">${ic('thermometer')}${t('Cold-chain')}</span>` : ''}
          </div>
          <h2 class="h2" style="font-size:18px">${esc(headline)}</h2>
          <p class="small" style="overflow-wrap:anywhere">${esc(subline)}</p>
        </div>
        <span class="avatar on-brand">${ic(isJnt ? 'truck' : 'bike')}</span>
      </div>
      <ol class="live-steps" style="grid-template-columns:repeat(4,1fr);gap:6px;font-size:11px">${steps.map((s, i) => `<li class="${i < cur ? 'done' : i === cur ? 'now' : ''}"><span></span>${esc(s)}</li>`).join('')}</ol>
      <div class="row wrap" style="gap:8px;justify-content:space-between;align-items:center">
        <div class="row wrap" style="gap:8px;font-size:12px">
          <span class="live-pill num">${ic('shield-check')}${t('Seal')}: ${esc(del.sealCode)}</span>
          ${!isJnt && del.deliveryOtp ? `<button type="button" class="btn sm on-brand num" data-a="copyText" data-t="${esc(del.deliveryOtp)}" style="height:28px;padding:0 10px;font-size:12px">${ic('key-round')}${t('OTP')}: ${esc(del.deliveryOtp)}</button>` : ''}
        </div>
        <div class="row wrap" style="gap:6px">
          ${opts.onHome ? `<button class="btn sm on-brand" data-a="go" data-v="p_orders" data-id="${order.id}">${ic('map-pin')}${t('Track delivery')}</button>`
            : `<button class="btn sm on-brand" data-a="modal" data-m="deliveryTrack" data-id="${del.id}">${ic('map-pin')}${t('Tracking details')}</button>
               ${!isJnt && del.deliveryOtp && del.status !== 'delivered' ? `<button class="btn sm on-brand" data-a="modal" data-m="confirmDeliveryOtp" data-id="${del.id}">${ic('check')}${t('Confirm with OTP')}</button>` : ''}
               ${opts.showDemoControls && nextStep ? `<button class="btn sm on-brand" data-a="advanceDelivery" data-id="${del.id}" data-s="${nextStep}">${ic('fast-forward')}${t('Next milestone (demo)')}</button>` : ''}`}
        </div>
      </div>
    </section>`;
  }

  /* Completed or returned parcel summary card */
  const isDone = del.status === 'delivered';
  return `<section class="card pad stack rx-track-card" data-del-id="${del.id}" style="gap:10px">
    <div class="row wrap" style="justify-content:space-between;gap:8px">
      <div class="row" style="gap:10px;min-width:0">
        <span class="icon-tile ${isDone ? 'green' : 'red'}">${ic(isDone ? 'package-check' : 'shield-alert')}</span>
        <div style="min-width:0">
          <b>${isDone ? t('Medicines delivered') : del.status === 'rtp_quarantined' ? t('Returned parcel quarantined (RA 10918)') : t('Parcel returned to partner pharmacy')}</b>
          <div class="small muted">${isJnt ? 'J&T Express · ' + esc(del.waybillNo) : 'Lalamove Express'} · ${t('Seal')} ${esc(del.sealCode)}</div>
        </div>
      </div>
      ${badge(t(RX_ORDER_LABELS[del.status] || del.status), RX_ORDER_TONES[del.status] || 'b-grey')}
    </div>
    <div class="row wrap" style="gap:8px;justify-content:flex-end">
      <button class="btn sm" data-a="modal" data-m="deliveryTrack" data-id="${del.id}">${ic('list')}${t('View milestones and POD')}</button>
    </div>
  </section>`;
}

function renderDeliveryCards(pid, opts = {}) {
  const activeOrders = pharmacyOrders()
    .filter(o => o.patientId === pid && ['pack_ready', 'delivery_assigning', 'driver_assigned', 'picked_up', 'in_transit', 'out_for_delivery'].includes(o.status))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!activeOrders.length) return '';
  return activeOrders.slice(0, opts.limit || 2).map(o => {
    const del = deliveryByOrder(o.id);
    return del ? deliveryTrackingCard(o, del, opts) : '';
  }).join('');
}

/* Mount 375px Live Delivery Tracking Card on Patient & OFW Home (strictly zero extra .btn.primary!) */
{
  const r0 = VIEWS.p_home.render;
  VIEWS.p_home.render = p => {
    const html = r0(p);
    if (!S.user || S.user.role !== 'patient') return html;
    const pid = S.user.patientId;
    if (!can('progress') && !can('pharmacy') && !can('pay')) return html;
    const cards = renderDeliveryCards(pid, { onHome: true, limit: 1 });
    if (!cards) return html;
    const heroClose = '</section>';
    const heroIdx = html.indexOf('class="card glass hero-glow hero-card"');
    if (heroIdx >= 0) {
      const end = html.indexOf(heroClose, heroIdx);
      if (end >= 0) return html.slice(0, end + heroClose.length) + cards + html.slice(end + heroClose.length);
    }
    return cards + html;
  };
}

/* ─── Delivery Tracking Detail & 6-Digit OTP Confirmation Modals ─── */
MODALS.deliveryTrack = m => {
  const del = deliveryById(m.id);
  const ord = del && orderById(del.orderId);
  if (!del || !ord || !canViewOrder(S.user, ord)) return { title: t('Delivery tracking'), body: unauthorized() };
  const isJnt = del.provider === 'JNT';
  const ph = pharmacyById(ord.pharmacyId);
  const nextStep = nextDemoDeliveryStep(del);
  const canFailDemo = !['delivered', 'return_to_pharmacy', 'rtp_quarantined', 'cancelled'].includes(del.status);

  return {
    title: isJnt ? t('J&T Express tracking') : t('Lalamove live delivery'),
    sub: `${esc(ord.orderNo)} · ${badge(t(RX_ORDER_LABELS[del.status] || del.status), RX_ORDER_TONES[del.status] || 'b-grey')}`,
    wide: true,
    body: `<div class="stack">
      <dl class="kv kv-compact">
        <dt>${t('Courier')}</dt><dd>${isJnt ? 'J&T Express PH (' + esc(del.service || 'Ambient') + ')' : 'Lalamove PH (' + esc(del.vehicleType) + (del.thermalBag ? ' + Thermal bag' : '') + ')'}</dd>
        ${isJnt ? `<dt>${t('Waybill no.')}</dt><dd class="num"><b>${esc(del.waybillNo)}</b> <button type="button" class="btn ghost sm" data-a="copyText" data-t="${esc(del.waybillNo)}" style="height:24px;padding:0 6px">${ic('copy')}</button></dd>`
          : `<dt>${t('Rider')}</dt><dd>${del.riderName ? esc(del.riderName) + ' · ' + esc(del.riderPlate) : t('Assigning rider')}</dd>`}
        <dt>${t('Tamper-evident seal')}</dt><dd class="num"><b>${esc(del.sealCode)}</b></dd>
        ${!isJnt && del.deliveryOtp ? `<dt>${t('6-digit Delivery OTP')}</dt><dd class="num"><b>${esc(del.deliveryOtp)}</b> ${del.otpVerified ? badge(t('Verified'), 'b-green') : badge(t('Share only at handoff'), 'b-amber')}</dd>` : ''}
        <dt>${t('Recipient')}</dt><dd>${esc(ord.deliveryAddress.recipientName)} · <span class="num">${esc(ord.deliveryAddress.recipientPhone)}</span></dd>
        <dt>${t('Dropoff')}</dt><dd>${esc([ord.deliveryAddress.line, ord.deliveryAddress.brgy, ord.deliveryAddress.city].filter(Boolean).join(', '))}${ord.deliveryAddress.landmark ? ' · ' + esc(ord.deliveryAddress.landmark) : ''}</dd>
        <dt>${t('Partner pharmacy')}</dt><dd>${esc(ph ? ph.name : '')}</dd>
        ${del.podPhoto ? `<dt>${t('Proof of Delivery')}</dt><dd>${ic('image')} ${esc(del.podPhoto)} (${t('Saved in My Records')})</dd>` : ''}
      </dl>
      <div class="callout blue small">${ic('lock')}<span class="txt"><b>${t('RA 10173 courier manifest')}:</b> ${esc(del.opaqueManifest)}. ${t('Zero medicine names or diagnoses are shared with the courier.')}</span></div>
      <section class="card pad stack" style="gap:10px">
        <h3 class="h3">${t('Delivery milestones')}</h3>
        <ol class="timeline">${(del.milestones || []).slice().reverse().map(ms => `<li><span class="ic ${ms.state === 'delivered' ? 'green' : ms.state === 'rtp_quarantined' ? 'red' : 'blue'}">${ic(ms.state === 'delivered' ? 'check' : 'map-pin')}</span><div><div style="font-size:14px">${esc(ms.label)}</div><div class="meta">${fmtStamp(ms.at)} PHT</div></div></li>`).join('')}</ol>
      </section>
      ${canFailDemo ? `<div class="row wrap" style="gap:8px">
        ${nextStep ? `<button class="btn sm" data-a="advanceDelivery" data-id="${del.id}" data-s="${nextStep}">${ic('fast-forward')}${t('Simulate next milestone (demo)')}</button>` : ''}
        <button class="btn sm danger" data-a="simulateNoShow" data-id="${del.id}">${ic('alert-triangle')}${t('Simulate recipient unreachable / RTP (demo)')}</button>
      </div>` : ''}
    </div>`,
    foot: `<button class="btn" data-a="close">${t('Close')}</button>${!isJnt && del.deliveryOtp && del.status !== 'delivered' && del.status !== 'return_to_pharmacy' && del.status !== 'rtp_quarantined' ? `<button class="btn primary" data-a="modal" data-m="confirmDeliveryOtp" data-id="${del.id}">${ic('check')}${t('Confirm delivery with OTP')}</button>` : `<button class="btn primary" data-a="close">${t('Done')}</button>`}`
  };
};

MODALS.confirmDeliveryOtp = m => {
  const del = deliveryById(m.id);
  const ord = del && orderById(del.orderId);
  if (!del || !ord || !canViewOrder(S.user, ord)) return { title: t('Confirm delivery'), body: unauthorized() };
  return {
    title: t('Confirm medicine delivery'),
    sub: `${esc(ord.orderNo)} · ${t('Seal')} ${esc(del.sealCode)}`,
    body: `<form id="otp-del-f" class="stack" data-submit="confirmDeliveryOtp" data-id="${del.id}" novalidate>
      <div class="callout blue small">${ic('shield-check')}<span class="txt">${esc(t('Verify that tamper-evident seal {seal} is intact before giving your 6-digit Delivery OTP to the rider.', { seal: del.sealCode }))}</span></div>
      ${field({ name: 'otp', label: t('Enter 6-digit Delivery OTP'), value: del.deliveryOtp || '', required: true, hint: esc(t('Issued OTP for this delivery: {code}', { code: del.deliveryOtp })), attrs: 'maxlength="6" inputmode="numeric"' })}
      <label class="check field check-wrap"><input type="checkbox" name="sealIntact" checked required><span>${esc(t('I confirm that the tamper-evident seal {seal} is intact and unopened.', { seal: del.sealCode }))}</span></label>
    </form>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="otp-del-f">${ic('check')}${t('Verify OTP and archive Photo POD')}</button>`
  };
};

F.confirmDeliveryOtp = f => {
  const del = deliveryById(f.dataset.id);
  if (!del) return;
  const fd = validate(f); if (!fd) return;
  const res = LALAMOVE_ADAPTER.advanceDemo(del.id, 'delivered', fd.get('otp'));
  if (!res.ok) return toast(t(res.error), 'err');
  closeModal();
  toast(t('Delivery confirmed. Photo POD archived in My Records.'));
};

A.advanceDelivery = d => {
  const del = deliveryById(d.id);
  if (!del) return;
  const res = del.provider === 'JNT'
    ? JNT_ADAPTER.advanceDemo(del.id, d.s)
    : LALAMOVE_ADAPTER.advanceDemo(del.id, d.s, del.deliveryOtp);
  if (!res.ok) return toast(t(res.error), 'err');
  if (S.modal && S.modal.type === 'deliveryTrack') openModal('deliveryTrack', { id: del.id });
  else render();
  toast(t('Courier status updated (demo)'));
};

A.simulateNoShow = d => {
  const del = deliveryById(d.id);
  if (!del) return;
  const res = del.provider === 'JNT'
    ? JNT_ADAPTER.advanceDemo(del.id, 'return_to_pharmacy')
    : LALAMOVE_ADAPTER.advanceDemo(del.id, 'delivery_failed_no_show');
  if (!res.ok) return toast(t(res.error), 'err');
  closeModal();
  toast(t('Parcel returning to partner pharmacy for RA 10918 seal inspection'));
};

/* ─── Unified Philippine Payments (GCash, Maya, Visa & Mastercard Debit/Credit 3DS2, Shareable Link) ─── */
const PH_PAY_RAILS = [
  ['GCash', 'wallet', 'blue', 'Approve in the GCash app or scan QR Ph'],
  ['Maya', 'smartphone', 'green', 'Approve in the Maya app or scan QR'],
  ['Visa', 'credit-card', 'grey', 'Visa Debit or Credit card (PCI-DSS SAQ A + 3DS2)'],
  ['Mastercard', 'credit-card', 'grey', 'Mastercard Debit or Credit card (PCI-DSS SAQ A + 3DS2)']
];

const PAY_ADAPTER = {
  createOrderPaymentIntent(order, rail, opts = {}) {
    const now = new Date().toISOString();
    const idempotencyKey = `idem_${order.id}_${rail}_${Date.now()}`;
    const intent = {
      id: uid('pi'),
      idempotencyKey,
      orderId: order.id,
      orderNo: order.orderNo,
      patientId: order.patientId,
      payerId: opts.payerId || (S.user && S.user.id) || null,
      payerLabel: opts.payerLabel || (S.user && S.user.name) || 'Family payer',
      rail,
      cardLast4: opts.cardLast4 || '',
      cardKind: opts.cardKind || '',
      amount: order.pricing.netTotal,
      currency: 'PHP',
      gateway: 'Xendit PH (XenPlatform)',
      opaqueDescription: `AYO Partner Pharmacy Order ${order.orderNo}`,
      requires3ds2: rail === 'Visa' || rail === 'Mastercard',
      status: 'pending',
      createdAt: now,
      physicianCommission: 0
    };
    paymentIntents().push(intent);
    return intent;
  },

  completeOrderPayment(intent, threeDsMeta = null) {
    const ord = orderById(intent.orderId);
    if (!ord || ord.paymentStatus === 'paid') return null;
    const ph = pharmacyById(ord.pharmacyId);
    const now = new Date().toISOString();
    const payId = uid('pay');
    const receiptNo = 'AYO-RX-' + String((DB.payments || []).length + 1043).padStart(5, '0');
    const methodLabel = intent.requires3ds2
      ? `${intent.rail} ${intent.cardKind || 'Card'}${intent.cardLast4 ? ' •••• ' + intent.cardLast4 : ''} (3DS2)`
      : intent.rail;

    intent.status = 'paid';
    intent.paidAt = now;
    if (threeDsMeta) intent.threeDs = threeDsMeta;

    /* Strictly providerId: null so pharmacy payments NEVER leak into therapist t_earnings or clinic c_payments */
    const paymentRecord = {
      id: payId,
      category: 'pharmacy',
      orderId: ord.id,
      orderNo: ord.orderNo,
      pharmacyId: ord.pharmacyId,
      pharmacyName: ph ? ph.name : 'Partner pharmacy',
      pharmacyLto: ph ? ph.fdaLto : '',
      courier: ord.courier,
      patientId: ord.patientId,
      payerId: intent.payerId,
      payerName: intent.payerLabel,
      providerId: null,
      items: [
        { orderId: ord.id, label: `Partner pharmacy order ${ord.orderNo}`, amount: ord.pricing.medicineNet },
        { orderId: ord.id, label: `${ord.courier === 'JNT' ? 'J&T Express' : 'Lalamove Express'} delivery (pass-through)`, amount: ord.pricing.deliveryFee }
      ],
      total: ord.pricing.netTotal,
      method: methodLabel,
      rail: intent.rail,
      gateway: intent.gateway,
      idempotencyKey: intent.idempotencyKey,
      opaqueDescription: intent.opaqueDescription,
      threeDs: threeDsMeta,
      breakdown: ord.pricing,
      settlement: Object.assign({}, ord.pricing.settlement, {
        escrowStatus: 'held_until_pod',
        physicianCommission: 0
      }),
      physicianCommission: 0,
      status: 'paid',
      receiptNo,
      at: now,
      demo: true
    };
    DB.payments.push(paymentRecord);

    ord.paymentStatus = 'paid';
    ord.paymentId = payId;
    ord.paidAt = now;
    ord.status = 'paid_packing';

    notify((ph && ph.pharmacistId) || 'u_pharm1', `Payment confirmed in escrow for ${ord.orderNo}. Proceed to dispense and seal.`, { v: 'ph_queue' });
    const pu = ownerOf(ord.patientId);
    if (pu) notify(pu.id, `Payment of ${peso2(paymentRecord.total)} confirmed for ${ord.orderNo} (${methodLabel}). Pharmacy is now packing.`, { v: 'p_orders', id: ord.id });
    logEvent(ord.patientId, 'payment', `Pharmacy order ${ord.orderNo} paid (${peso2(paymentRecord.total)}, ${intent.rail})`, ['patient'], 'receipt', 'green');
    audit(`Paid pharmacy order ${ord.orderNo} (${peso2(paymentRecord.total)} via ${methodLabel}; physicianCommission: 0)`, ord.patientId);
    saveDB();
    return paymentRecord;
  }
};

/* Keep therapy MODALS.pay 100% compatible with existing tests, and delegate if orderId is passed */
{
  const pay0 = MODALS.pay;
  MODALS.pay = m => {
    if (m && m.orderId) return MODALS.payOrder({ id: m.orderId, token: m.token });
    const res = pay0(m);
    if (res && res.body) {
      res.body = res.body.replace(
        '<span class="choice-title">Card</span>',
        '<span class="choice-title">Visa / Mastercard (Debit or Credit)</span>'
      );
    }
    return res;
  };
}

MODALS.payOrder = m => {
  const ord = orderById(m.id);
  const link = m.token ? sharePayLinks().find(l => l.token === m.token && l.orderId === (ord && ord.id) && !l.used && Date.now() < new Date(l.expiresAt).getTime()) : null;
  if (!ord || (!link && (!canViewOrder(S.user, ord) || !can('pay')))) {
    return { title: t('Pay for medicines'), body: !can('pay') ? lockedNote('pay for sessions') : unauthorized() };
  }
  const ph = pharmacyById(ord.pharmacyId);
  const pr = ord.pricing;
  const selRail = (S.orderPayRail) || 'GCash';
  const isCard = selRail === 'Visa' || selRail === 'Mastercard';

  return {
    title: t('Pay pharmacy order'),
    sub: `${esc(ord.orderNo)} · ${esc(ph ? ph.name : '')}`,
    wide: true,
    body: `<form id="payOrderForm" class="stack" data-submit="payOrder" data-id="${ord.id}" data-token="${esc(m.token || '')}" novalidate>
      <div class="callout blue small">${ic('shield-check')}<span class="txt">${t('Online prepaid checkout only (no COD). Funds are held in escrow until intact delivery with OTP and Photo POD.')}</span></div>
      <section class="card pad stack" style="gap:8px;background:var(--surface-2)">
        <div class="row" style="justify-content:space-between"><span class="small muted">${t('Medicines subtotal')}</span><span class="num small">${peso2(pr.grossSubtotal)}</span></div>
        ${pr.vatExemption > 0 ? `<div class="row" style="justify-content:space-between"><span class="small muted">${t('12% VAT exemption')}</span><span class="num small" style="color:var(--success-text)">-${peso2(pr.vatExemption)}</span></div>` : ''}
        ${pr.scPwdDiscount > 0 ? `<div class="row" style="justify-content:space-between"><span class="small muted">${ord.discount.type === 'sc' ? t('20% Senior Citizen discount') : t('20% PWD discount')}</span><span class="num small" style="color:var(--success-text)">-${peso2(pr.scPwdDiscount)}</span></div>` : ''}
        <div class="row" style="justify-content:space-between"><span class="small muted">${ord.courier === 'JNT' ? t('J&T Express delivery fee') : t('Lalamove delivery fee')}</span><span class="num small">${peso2(pr.deliveryFee)}</span></div>
        <div class="row" style="justify-content:space-between"><span class="small muted">${t('AYO platform fee')}</span><span class="num small">₱0</span></div>
        <hr class="divider">
        <div class="row" style="justify-content:space-between"><b>${t('Total to pay (PHP)')}</b><b class="h3 num">${peso2(pr.netTotal)}</b></div>
      </section>
      <fieldset class="choice-group"><legend class="label">${t('Choose payment method')}</legend>
        ${PH_PAY_RAILS.map(([rail, icon, tone, hint]) => `<label class="choice">
          <input type="radio" name="rail" value="${rail}" ${selRail === rail ? 'checked' : ''} data-change="orderPayRail" data-id="${ord.id}" data-token="${esc(m.token || '')}">
          <span class="icon-tile ${tone}">${ic(icon)}</span>
          <span class="choice-body"><span class="choice-title">${esc(rail === 'Visa' || rail === 'Mastercard' ? rail + ' (Debit / Credit)' : rail)}</span><span class="small muted">${esc(t(hint))}</span></span>
        </label>`).join('')}
      </fieldset>
      ${isCard ? `<section class="card pad stack" style="gap:10px">
        <div class="section-head"><b class="small">${esc(selRail)} ${t('hosted tokenization (PCI-DSS SAQ A)')}</b><span class="badge b-blue nodot">EMV 3DS2</span></div>
        <div class="grid2">
          ${field({ name: 'cardKind', label: t('Card type'), options: ['Debit', 'Credit'], value: 'Debit', required: true })}
          ${field({ name: 'cardLast4', label: t('Demo last 4 digits'), value: selRail === 'Visa' ? '4242' : '5454', required: true, attrs: 'maxlength="4" inputmode="numeric"' })}
        </div>
        ${field({ name: 'cardHolder', label: t('Cardholder name'), value: link ? 'Joy Cabahug (OFW Family)' : S.user.name, required: true })}
        <p class="small muted">${t('Billed in Philippine Pesos (PHP). International OFW cards may apply your issuing bank exchange rate. AYO never receives or stores full card numbers or CVV.')}</p>
      </section>` : ''}
      <div class="lockline">${ic('lock')}${t('Opaque gateway description:')} <span class="num">${esc('AYO Partner Pharmacy Order ' + ord.orderNo)}</span> · ${t('Zero medicine names shared with payment gateway.')}</div>
    </form>`,
    foot: `<button class="btn" data-a="createSharePayLink" data-id="${ord.id}">${ic('share-2')}${t('Ask family to pay')}</button><button class="btn primary" type="submit" form="payOrderForm">${ic('lock')}${t('Pay now')} (${peso2(pr.netTotal)})</button>`
  };
};

I.orderPayRail = el => {
  S.orderPayRail = el.value;
  openModal('payOrder', { id: el.dataset.id, token: el.dataset.token || '' });
};

F.payOrder = f => {
  const ord = orderById(f.dataset.id);
  if (!ord || ord.paymentStatus === 'paid') return;
  const token = f.dataset.token || '';
  const fd = validate(f); if (!fd) return;
  const rail = fd.get('rail') || 'GCash';
  const intent = PAY_ADAPTER.createOrderPaymentIntent(ord, rail, {
    payerId: token ? 'u_fam1' : S.user.id,
    payerLabel: token ? (fd.get('cardHolder') || 'Joy Cabahug (Family link)') : S.user.name,
    cardLast4: (fd.get('cardLast4') || '').slice(-4),
    cardKind: fd.get('cardKind') || 'Debit'
  });
  S.activePayIntent = { intentId: intent.id, token };

  if (intent.requires3ds2) {
    openModal('pay3ds', { intentId: intent.id, token });
    return;
  }
  openModal('payingOrder', { intentId: intent.id });
  setTimeout(() => {
    if (S.modal && S.modal.type === 'payingOrder' && S.modal.intentId === intent.id) {
      finalizeOrderPayment(intent.id, token, null);
    }
  }, REDUCED ? 250 : 900);
};

MODALS.payingOrder = m => {
  const intent = paymentIntents().find(x => x.id === m.intentId);
  if (!intent) return { title: t('Processing payment'), body: '' };
  return {
    title: t('Waiting for {method}', { method: intent.rail }),
    body: `<div class="empty"><div class="spinner" aria-hidden="true"></div><b>${esc(t(intent.rail === 'GCash' ? 'Approve in the GCash app or scan QR Ph' : 'Approve in the Maya app or scan QR'))}</b><p class="small num">${peso2(intent.amount)} · ${esc(intent.opaqueDescription)}</p><p class="small muted">${t('Demo: confirming payment webhook automatically.')}</p></div>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button>`
  };
};

MODALS.pay3ds = m => {
  const intent = paymentIntents().find(x => x.id === m.intentId);
  if (!intent) return { title: '3DS2 Verification', body: unauthorized() };
  const scheme = intent.rail === 'Visa' ? 'Visa Secure (EMV 3DS2)' : 'Mastercard ID Check (EMV 3DS2)';
  return {
    title: scheme,
    sub: `${esc(intent.opaqueDescription)} · ${peso2(intent.amount)}`,
    body: `<form id="tds-f" class="stack" data-submit="confirm3ds" data-id="${intent.id}" data-token="${esc(m.token || '')}" novalidate>
      <div class="callout blue small">${ic('shield-check')}<span class="txt">${t('Your bank requires a one-time 3DS2 security code to authorize this card payment. Zero medicine details are sent to the card network.')}</span></div>
      <dl class="kv kv-compact">
        <dt>${t('Merchant')}</dt><dd>AYO Health PH (Xendit PH)</dd>
        <dt>${t('Amount')}</dt><dd class="num"><b>${peso2(intent.amount)} PHP</b></dd>
        <dt>${t('Card')}</dt><dd class="num">${esc(intent.rail)} ${esc(intent.cardKind)} •••• ${esc(intent.cardLast4 || '4242')}</dd>
      </dl>
      ${field({ name: 'otp3ds', label: t('6-digit bank 3DS2 OTP'), value: '123456', required: true, hint: t('Demo: enter any 6 digits to pass EMV 3DS2 authentication.'), attrs: 'maxlength="6" inputmode="numeric"' })}
    </form>`,
    foot: `<button class="btn" data-a="close">${t('Cancel')}</button><button class="btn primary" type="submit" form="tds-f">${ic('lock')}${t('Verify and authorize payment')}</button>`
  };
};

F.confirm3ds = f => {
  const intent = paymentIntents().find(x => x.id === f.dataset.id);
  if (!intent) return;
  const fd = validate(f, { otp3ds: v => /^\d{6}$/.test(v) ? '' : t('Enter all 6 digits.') });
  if (!fd) return;
  const meta = {
    status: 'authenticated',
    protocol: 'EMV 3DS2',
    eci: intent.rail === 'Visa' ? '05' : '02',
    cavv: 'DEMO-CAVV-' + rxDemoSha256(intent.id + '|' + fd.get('otp3ds')).slice(0, 12).toUpperCase()
  };
  finalizeOrderPayment(intent.id, f.dataset.token || '', meta);
};

function finalizeOrderPayment(intentId, token, threeDsMeta) {
  const intent = paymentIntents().find(x => x.id === intentId);
  if (!intent) return;
  if (token) {
    const link = sharePayLinks().find(l => l.token === token);
    if (link) link.used = true;
  }
  const pay = PAY_ADAPTER.completeOrderPayment(intent, threeDsMeta);
  S.activePayIntent = null;
  S.modal = null;
  render();
  if (pay) {
    openModal('receipt', { id: pay.id });
    toast(t('Payment confirmed. Partner pharmacy is now packing your order.'));
  }
}

/* ─── Privacy-Safe 2-Hour Shareable Payment Link ("Ask Family to Pay") ─── */
A.createSharePayLink = d => {
  const ord = orderById(d.id);
  if (!ord || !canViewOrder(S.user, ord) || ord.paymentStatus === 'paid') return;
  const pt = patient(ord.patientId);
  const ph = pharmacyById(ord.pharmacyId);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 2 * 3600e3).toISOString();
  const token = 'pay_' + rxDemoSha256(ord.id + '|' + now.toISOString()).slice(0, 14);
  const ptInitials = pt.name.split(/\s+/).map(w => w[0] + '.').join('');
  const linkObj = {
    token,
    url: `https://pay.ayo.ph/link/${token}`,
    orderId: ord.id,
    orderNo: ord.orderNo,
    patientInitials: ptInitials,
    pharmacyName: ph ? ph.name : 'Partner pharmacy',
    deliveryBarangay: `${ord.deliveryAddress.brgy}, ${ord.deliveryAddress.city}`,
    courier: ord.courier === 'JNT' ? 'J&T Express' : 'Lalamove Express',
    medicineNet: ord.pricing.medicineNet,
    deliveryFee: ord.pricing.deliveryFee,
    platformFee: 0,
    totalPhp: ord.pricing.netTotal,
    physicianCommission: 0,
    createdAt: now.toISOString(),
    expiresAt,
    used: false
  };
  sharePayLinks().push(linkObj);
  audit(`Generated 2-hour privacy-safe payment link for ${ord.orderNo}`, ord.patientId);
  saveDB();
  openModal('sharePayLink', { token });
};

MODALS.sharePayLink = m => {
  const link = sharePayLinks().find(l => l.token === m.token);
  if (!link) return { title: t('Ask family to pay'), body: unauthorized() };
  return {
    title: t('Ask family to pay'),
    sub: `${esc(link.orderNo)} · ${t('Valid for 2 hours (single-use)')}`,
    body: `<div class="stack">
      <div class="callout green small">${ic('shield-check')}<span class="txt">${t('RA 10173 privacy-safe link: shows only patient initials, partner pharmacy, delivery barangay, and PHP total. Zero medicine names or diagnoses are exposed.')}</span></div>
      <section class="card pad stack" style="gap:8px;background:var(--surface-2)">
        <div class="small muted">${t('What your family member sees on the link')}</div>
        <dl class="kv kv-compact">
          <dt>${t('Patient initials')}</dt><dd><b>${esc(link.patientInitials)}</b></dd>
          <dt>${t('Partner pharmacy')}</dt><dd>${esc(link.pharmacyName)}</dd>
          <dt>${t('Delivery area')}</dt><dd>${esc(link.deliveryBarangay)}</dd>
          <dt>${t('Courier')}</dt><dd>${esc(link.courier)}</dd>
          <dt>${t('Medicines net')}</dt><dd class="num">${peso2(link.medicineNet)}</dd>
          <dt>${t('Delivery fee')}</dt><dd class="num">${peso2(link.deliveryFee)}</dd>
          <dt><b>${t('Total to pay')}</b></dt><dd><b class="num">${peso2(link.totalPhp)} PHP</b></dd>
          <dt>${t('Expires')}</dt><dd class="num">${fmtStamp(link.expiresAt)} PHT</dd>
        </dl>
      </section>
      <div class="field"><label for="spl-url">${t('Single-use payment link')}</label><input id="spl-url" class="input num" readonly value="${esc(link.url)}"></div>
      <div class="row wrap" style="gap:8px">
        <button class="btn sm" data-a="copyText" data-t="${esc(link.url)}">${ic('copy')}${t('Copy payment link')}</button>
        <button class="btn sm" data-a="modal" data-m="payOrder" data-id="${link.orderId}" data-token="${esc(link.token)}">${ic('external-link')}${t('Open family checkout (demo)')}</button>
      </div>
    </div>`,
    foot: `<button class="btn primary" data-a="close">${t('Done')}</button>`
  };
};

/* ─── Upgraded MODALS.receipt (Transparent Itemized Pharmacy Receipt + RA 11976 + Zero Commission) ─── */
{
  const rc0 = MODALS.receipt;
  MODALS.receipt = m => {
    const x = (DB.payments || []).find(y => y.id === m.id);
    if (!x || x.category !== 'pharmacy') return rc0(m);
    const allowed = ['self', 'full'].includes(accessLevel(S.user, x.patientId))
      || (S.user.role === 'pharmacist' && x.pharmacyId === S.user.pharmacyId);
    if (!allowed) return { title: t('Receipt'), body: unauthorized() };

    const br = x.breakdown || {};
    const st = x.settlement || { pharmacyEscrow: x.total, deliveryReserve: 0, platformFee: 0, physicianCommission: 0, escrowStatus: 'held_until_pod' };
    const ord = x.orderId ? orderById(x.orderId) : null;
    const isRefunded = !!x.refundStatus;

    return {
      title: t('Pharmacy payment confirmation'),
      sub: esc(x.receiptNo),
      wide: true,
      body: `<div class="stack">
        <div class="receipt">
          <div class="row" style="justify-content:space-between;align-items:center">${wordmark(20)}<span class="badge ${isRefunded ? 'b-amber' : 'b-green'}">${isRefunded ? esc(x.refundStatus) : t('Paid')}</span></div>
          <div class="receipt-amt num">${peso2(x.total)}</div>
          <dl class="kv kv-compact">
            <dt>${t('Date')}</dt><dd>${fmtStamp(x.at)} PHT</dd>
            <dt>${t('Order reference')}</dt><dd class="num">${esc(x.orderNo || '')}</dd>
            <dt>${t('Patient')}</dt><dd>${esc(patient(x.patientId).name)}</dd>
            <dt>${t('Paid by')}</dt><dd>${esc(x.payerName || (x.payerId ? nameOf(x.payerId) : t('Family member')))}</dd>
            <dt>${t('Partner pharmacy')}</dt><dd>${esc(x.pharmacyName || '')}${x.pharmacyLto ? ` <span class="small muted">(FDA ${esc(x.pharmacyLto)})</span>` : ''}</dd>
            <dt>${t('Courier')}</dt><dd>${esc(x.courier === 'JNT' ? 'J&T Express PH' : 'Lalamove Express PH')}</dd>
            <dt>${t('Method')}</dt><dd>${esc(x.method)}${x.gateway ? ` · ${esc(x.gateway)}` : ''}</dd>
            ${x.birInvoiceNo || (ord && ord.birInvoiceNo) ? `<dt>${t('Pharmacy BIR SI')}</dt><dd class="num">${esc(x.birInvoiceNo || ord.birInvoiceNo)}</dd>` : ''}
          </dl>
          <div class="receipt-items">
            ${br.grossSubtotal != null ? `<div class="row" style="justify-content:space-between"><span>${t('Medicines gross subtotal')}</span><span class="num">${peso2(br.grossSubtotal)}</span></div>` : ''}
            ${br.vatExemption > 0 ? `<div class="row" style="justify-content:space-between"><span>${t('12% VAT exemption')}</span><span class="num" style="color:var(--success-text)">-${peso2(br.vatExemption)}</span></div>` : ''}
            ${br.scPwdDiscount > 0 ? `<div class="row" style="justify-content:space-between"><span>${t('20% Senior Citizen / PWD discount')}</span><span class="num" style="color:var(--success-text)">-${peso2(br.scPwdDiscount)}</span></div>` : ''}
            <div class="row" style="justify-content:space-between"><span>${esc(x.courier === 'JNT' ? t('J&T Express delivery fee') : t('Lalamove delivery fee'))}</span><span class="num">${peso2(br.deliveryFee || 0)}</span></div>
            <div class="row" style="justify-content:space-between"><span>${t('AYO platform fee')}</span><span class="num">₱0</span></div>
            <div class="row" style="justify-content:space-between;font-weight:600;padding-top:6px;border-top:1px solid var(--border)"><span>${t('Total paid (PHP)')}</span><span class="num">${peso2(x.total)}</span></div>
          </div>
          <p class="small muted">${t('BIR RA 11976 notice: this AYO receipt is a payment confirmation, not an official tax invoice. The partner pharmacy encloses the official BIR Sales Invoice inside the sealed parcel and uploads a digital copy to My Records.')}</p>
        </div>
        <details class="disclose">
          <summary>${t('Split-settlement and compliance ledger')}</summary>
          <dl class="kv kv-compact" style="margin-top:8px">
            <dt>${t('Partner pharmacy share')}</dt><dd class="num">${peso2(st.pharmacyEscrow)} (${st.escrowStatus === 'released_t1' ? t('Released T+1 after POD') : t('Held in escrow until OTP + Photo POD')})</dd>
            <dt>${t('Delivery pass-through')}</dt><dd class="num">${peso2(st.deliveryReserve)} (0% markup)</dd>
            <dt>${t('Physician commission')}</dt><dd class="num"><b>₱0.00</b> (${t('PMA Code of Ethics compliant')})</dd>
            <dt>${t('Gateway reference')}</dt><dd class="num small">${esc(x.opaqueDescription || x.orderNo)} (${t('Zero medicine names')})</dd>
            ${x.threeDs ? `<dt>EMV 3DS2</dt><dd class="num small">${esc(x.threeDs.status)} · ECI ${esc(x.threeDs.eci)} · ${esc(x.threeDs.cavv)}</dd>` : ''}
          </dl>
        </details>
      </div>`,
      foot: `<button class="btn" data-a="copyText" data-t="${esc(x.receiptNo + ' · ' + peso2(x.total) + ' · ' + fmtDate(x.at))}">${ic('copy')}${t('Copy details')}</button><button class="btn primary" data-a="close">${t('Done')}</button>`
    };
  };
}
