/* ═══════════ ADMIN-ONLY THERAPIST PROXIMITY MAP & ADVISORY AI 7-DAY WATCH DRIFT BRIEF ═══════════
   1. AYO Network Operations (admin role ONLY): Metro Cebu SVG proximity map and operational trip list
      showing active on-duty therapist distance (km) and estimated travel time (min) to the scheduled
      patient barangay. Strict RA 10173 guardrails: zero clinical data (no diagnoses, vital values,
      notes, or Case Story content); GPS telemetry operates strictly while en route and stops
      automatically on arrival/checkout or off duty. Never rendered in non-admin workspaces.
   2. Therapist preview (provider role): minimalist privacy indicator pill on active trips only,
      confirming GPS is shared with AYO Ops during active trips and turns off automatically at checkout.
   3. Clinician preview (physician/doctor & provider roles with full patient access): Advisory AI
      7-Day Smartwatch Drift Brief analyzing shared DB.watchDays, recent DB.vitals, and daily pain
      check-ins. Strictly advisory; never alters deterministic classify() limits or exercise locks. */

/* ─── Scoped minimalist styling (uses AYO's existing design tokens only) ─── */
(function injectGeoWatchStyles() {
  if (typeof document === 'undefined' || document.getElementById('ayo-gw-styles')) return;
  const st = document.createElement('style');
  st.id = 'ayo-gw-styles';
  st.textContent = `
.gw-map-svg{width:100%;height:auto;display:block;border-radius:12px;border:1px solid var(--border);background:var(--surface-2)}
.gw-pulse{transform-box:fill-box;transform-origin:center;animation:gwPulse 2s var(--ease) infinite}
@keyframes gwPulse{0%{transform:scale(1);opacity:.45}70%{transform:scale(1.85);opacity:0}100%{transform:scale(1.85);opacity:0}}
.gw-legend{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;font-size:12px;color:var(--muted)}
.gw-leg-item{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.gw-leg-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}
.gw-leg-ring{width:9px;height:9px;border-radius:50%;border:2px solid var(--red);background:var(--surface);display:inline-block;flex:none}
.gw-geo-list{display:flex;flex-direction:column;gap:8px;min-width:0}
.gw-geo-item{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border-radius:var(--r);border:1px solid var(--border);background:var(--surface);text-align:left;width:100%;cursor:pointer;color:inherit;transition:border-color .15s,background .15s;min-width:0}
.gw-geo-item:hover{border-color:var(--border-strong);background:var(--surface-2)}
.gw-geo-item[aria-pressed="true"]{border-color:var(--red);background:var(--red-soft)}
.gw-geo-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;min-width:0}
.gw-geo-who{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
.gw-geo-who > div{min-width:0}
.gw-geo-name{font-size:14px;font-weight:600;color:var(--text);overflow-wrap:anywhere}
.gw-geo-sub{font-size:12px;color:var(--muted);overflow-wrap:anywhere}
.gw-geo-metrics{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;font-size:12.5px;color:var(--text);min-width:0}
.gw-geo-metrics svg{width:14px;height:14px;color:var(--muted);flex:none}
.gw-geo-metric{display:inline-flex;align-items:center;gap:5px;min-width:0}
.gw-gps-pill{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 14px;border-radius:12px;border:1px solid var(--border);background:var(--surface);box-shadow:var(--shadow-sm);font-size:13px;color:var(--text);min-width:0}
.gw-gps-left{display:flex;align-items:center;gap:8px;min-width:0;flex:1}
.gw-gps-left span{min-width:0;overflow-wrap:anywhere}
.gw-gps-dot{width:8px;height:8px;border-radius:50%;background:var(--red);flex:none;box-shadow:0 0 0 3px var(--red-soft)}
.gw-drift-card{border-color:var(--border);background:var(--surface)}
.gw-drift-advisory{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:var(--info-soft);color:var(--info-text);font-size:12px;font-weight:500;line-height:1.35;max-width:100%}
.gw-drift-advisory svg{width:14px;height:14px;flex:none}
.gw-drift-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;min-width:0}
.gw-drift-tile{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);min-width:0}
.gw-drift-k{font-size:12px;color:var(--muted);line-height:1.25}
.gw-drift-v{font-size:16px;font-weight:600;color:var(--text);line-height:1.25;overflow-wrap:anywhere}
.gw-drift-list{margin:8px 0 0;padding-left:18px;display:grid;gap:6px;font-size:13px;color:var(--text)}
.gw-drift-list li{overflow-wrap:anywhere}
@media (max-width:760px){.gw-drift-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}}
[data-device="mobile"] .gw-drift-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
[data-device="mobile"] .gw-drift-tile{padding:9px 10px}
[data-device="mobile"] .gw-drift-v{font-size:15px}
:root[data-contrast="high"] .gw-geo-item,:root[data-contrast="high"] .gw-gps-pill,:root[data-contrast="high"] .gw-drift-tile,:root[data-contrast="high"] .gw-map-svg{border-color:var(--border-strong)}
@media (prefers-reduced-motion: reduce){.gw-pulse{animation:none!important}}
[data-saver="on"] .gw-pulse{animation:none!important}
`;
  document.head.appendChild(st);
})();

/* ─── Strict role gates ─── */
function isAdminOps(u) {
  return !!(u && u.role === 'admin');
}
function canSeeWatchDrift(u, pid) {
  return !!(u && pid && ['physician', 'doctor', 'provider'].includes(u.role) && accessLevel(u, pid) === 'full');
}

/* ─── Metro Cebu coordinates & proximity math (reuses BRGY, km(), travelMin() from 07c_provider_plus.js) ─── */
const GEO_FALLBACK_BRGY = {
  Talamban: [10.3606, 123.9141],
  Banilad: [10.3417, 123.9132],
  Mabolo: [10.3168, 123.9137],
  Lahug: [10.3333, 123.8984],
  Guadalupe: [10.3197, 123.8856],
  'Capitol Site': [10.3157, 123.8919],
  Labangon: [10.2975, 123.8838],
  Pardo: [10.2860, 123.8616]
};
function geoBrgyMap() {
  return (typeof BRGY !== 'undefined' && BRGY) ? BRGY : GEO_FALLBACK_BRGY;
}
function geoPoint(brgy) {
  const m = geoBrgyMap();
  return m[brgy] || m.Lahug || [10.3333, 123.8984];
}
function geoCalcKm(a, b) {
  if (!a || !b) return null;
  const d = typeof km === 'function' ? km(a, b) : 0;
  return Math.max(0.2, Math.round(d * 10) / 10);
}
function geoCalcMin(a, b) {
  if (!a || !b) return null;
  if (typeof travelMin === 'function') return Math.max(2, travelMin(a, b));
  const d = geoCalcKm(a, b) || 0;
  return Math.max(2, Math.round(d / 18 * 60) + 5);
}
function geoInterpolate(fromBrgy, toBrgy, progress) {
  const a = geoPoint(fromBrgy), b = geoPoint(toBrgy);
  const t = clamp(Number(progress) || 0.45, 0.12, 0.94);
  if (fromBrgy === toBrgy) {
    return [a[0] + (1 - t) * 0.0042, a[1] - (1 - t) * 0.0036];
  }
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/* ─── Operational telemetry state (zero clinical data; GPS active strictly while en-route) ─── */
function seedGeoTelemetry(db) {
  const now = Date.now();
  const b5 = (db.appointments || []).find(a => a.id === 'b5' && a.providerId === 'u_pt1' && !['completed', 'cancelled', 'no-show'].includes(a.status));
  if (b5 && (!b5.trip || !b5.trip.state)) {
    b5.trip = {
      state: 'en-route',
      startedAt: new Date(now - 9 * 60e3).toISOString(),
      eta: 12,
      etaAt: new Date(now + 12 * 60e3).toISOString(),
      demo: true
    };
  }
  db.geoTelemetry = {
    pingSeq: 1,
    lastRefreshAt: new Date(now - 60e3).toISOString(),
    // Progress fraction (0..1) keyed by providerId for active trips; cleared on checkout/off-duty
    progress: {
      u_pt1: 0.52,
      u_rn1: 0.44
    },
    // Synthetic operational dispatch entries for additional allied providers without modifying patient appointments
    demoTrips: {
      u_rn1: {
        providerId: 'u_rn1',
        state: 'en-route',
        fromBrgy: 'Banilad',
        toBrgy: 'Talamban',
        windowLabel: '11:00 AM scheduled visit',
        startedAt: new Date(now - 7 * 60e3).toISOString(),
        lastPingAt: new Date(now - 45e3).toISOString(),
        demo: true
      },
      u_ot1: {
        providerId: 'u_ot1',
        state: 'arrived',
        fromBrgy: 'Mabolo',
        toBrgy: 'Banilad',
        windowLabel: '10:00 AM scheduled visit',
        arrivedAt: new Date(now - 18 * 60e3).toISOString(),
        lastPingAt: null,
        demo: true
      }
    }
  };
  return db;
}
{
  const s0 = seedCalls;
  seedCalls = db => seedGeoTelemetry(s0(db));
}

function ensureGeoTelemetry() {
  if (!DB) return null;
  if (!DB.geoTelemetry) seedGeoTelemetry(DB);
  return DB.geoTelemetry;
}

/* Active real trips for a given provider today */
function providerActiveTrips(uid_) {
  if (!DB || !DB.appointments || !uid_) return [];
  const today = new Date().toISOString();
  return DB.appointments.filter(a =>
    a.providerId === uid_
    && sameDay(a.start, today)
    && !['completed', 'cancelled', 'no-show'].includes(a.status)
    && a.trip
    && ['en-route', 'arrived'].includes(a.trip.state)
  );
}

/* Sync telemetry lifecycle with real therapist trip actions (auto-off on arrival/checkout) */
{
  const f0 = F.tripStart;
  F.tripStart = f => {
    f0(f);
    const gt = ensureGeoTelemetry();
    if (!gt || !S.user) return;
    gt.progress[S.user.id] = 0.36;
    gt.lastRefreshAt = new Date().toISOString();
    saveDB();
  };
}
{
  const a0 = A.tripArrive;
  A.tripArrive = d => {
    a0(d);
    const gt = ensureGeoTelemetry();
    if (!gt || !S.user) return;
    delete gt.progress[S.user.id];
    gt.lastRefreshAt = new Date().toISOString();
    saveDB();
  };
}
{
  const a0 = A.tripCheckout;
  A.tripCheckout = d => {
    const gt = ensureGeoTelemetry();
    if (gt && S.user) {
      delete gt.progress[S.user.id];
      if (gt.demoTrips && gt.demoTrips[S.user.id]) delete gt.demoTrips[S.user.id];
      gt.lastRefreshAt = new Date().toISOString();
    }
    a0(d);
  };
}
{
  const s0 = finalizeSign;
  finalizeSign = function (ps, signedAt) {
    const out = s0(ps, signedAt);
    const gt = ensureGeoTelemetry();
    if (gt && S.user && providerActiveTrips(S.user.id).length === 0) {
      delete gt.progress[S.user.id];
      saveDB();
    }
    return out;
  };
}

/* Build strictly operational proximity rows for AYO Admin ONLY. Zero clinical fields ever read. */
function buildGeoRows() {
  if (!isAdminOps(S.user)) return [];
  const gt = ensureGeoTelemetry();
  const list = providers().filter(u => u.prc === 'Verified');
  const today = new Date().toISOString();

  return list.map(u => {
    const baseBrgy = u.base || (u.areas && u.areas[0]) || 'Lahug';
    const realTrips = providerActiveTrips(u.id);
    const realEnRoute = realTrips.find(a => a.trip.state === 'en-route');
    const realArrived = realTrips.find(a => a.trip.state === 'arrived');
    const demo = gt && gt.demoTrips ? gt.demoTrips[u.id] : null;

    if (realEnRoute) {
      const pt = patient(realEnRoute.patientId);
      const toBrgy = (pt && pt.address && pt.address.brgy) || baseBrgy;
      const prog = gt.progress[u.id] != null ? gt.progress[u.id] : 0.45;
      const coords = geoInterpolate(baseBrgy, toBrgy, prog);
      const destCoords = geoPoint(toBrgy);
      return {
        providerId: u.id,
        name: u.name,
        title: u.title || 'Therapist',
        status: 'en-route',
        statusLabel: 'En route',
        badgeTone: 'b-red',
        gpsActive: true,
        fromBrgy: baseBrgy,
        toBrgy,
        windowLabel: fmtTime(realEnRoute.start) + ' scheduled visit',
        coords,
        destCoords,
        distanceKm: geoCalcKm(coords, destCoords),
        etaMin: geoCalcMin(coords, destCoords),
        lastPingAt: gt.lastRefreshAt || realEnRoute.trip.startedAt || today,
        progress: prog
      };
    }

    if (realArrived) {
      const pt = patient(realArrived.patientId);
      const toBrgy = (pt && pt.address && pt.address.brgy) || baseBrgy;
      const destCoords = geoPoint(toBrgy);
      return {
        providerId: u.id,
        name: u.name,
        title: u.title || 'Therapist',
        status: 'arrived',
        statusLabel: 'Arrived',
        badgeTone: 'b-green',
        gpsActive: false,
        fromBrgy: baseBrgy,
        toBrgy,
        windowLabel: fmtTime(realArrived.start) + ' scheduled visit',
        coords: destCoords,
        destCoords,
        distanceKm: 0,
        etaMin: 0,
        lastPingAt: realArrived.trip.arrivedAt || today,
        progress: 1
      };
    }

    if (demo && demo.state === 'en-route') {
      const prog = gt.progress[u.id] != null ? gt.progress[u.id] : 0.44;
      const coords = geoInterpolate(demo.fromBrgy || baseBrgy, demo.toBrgy, prog);
      const destCoords = geoPoint(demo.toBrgy);
      return {
        providerId: u.id,
        name: u.name,
        title: u.title || 'Therapist',
        status: 'en-route',
        statusLabel: 'En route',
        badgeTone: 'b-red',
        gpsActive: true,
        fromBrgy: demo.fromBrgy || baseBrgy,
        toBrgy: demo.toBrgy,
        windowLabel: demo.windowLabel || 'Scheduled visit',
        coords,
        destCoords,
        distanceKm: geoCalcKm(coords, destCoords),
        etaMin: geoCalcMin(coords, destCoords),
        lastPingAt: demo.lastPingAt || gt.lastRefreshAt || today,
        progress: prog
      };
    }

    if (demo && demo.state === 'arrived') {
      const destCoords = geoPoint(demo.toBrgy);
      return {
        providerId: u.id,
        name: u.name,
        title: u.title || 'Therapist',
        status: 'arrived',
        statusLabel: 'Arrived',
        badgeTone: 'b-green',
        gpsActive: false,
        fromBrgy: demo.fromBrgy || baseBrgy,
        toBrgy: demo.toBrgy,
        windowLabel: demo.windowLabel || 'Scheduled visit',
        coords: destCoords,
        destCoords,
        distanceKm: 0,
        etaMin: 0,
        lastPingAt: demo.arrivedAt || today,
        progress: 1
      };
    }

    /* Off duty: strictly zero GPS coordinates collected or displayed */
    return {
      providerId: u.id,
      name: u.name,
      title: u.title || 'Therapist',
      status: 'off-duty',
      statusLabel: 'Off duty - GPS off',
      badgeTone: 'b-grey',
      gpsActive: false,
      fromBrgy: baseBrgy,
      toBrgy: null,
      windowLabel: 'No active home visit trip',
      coords: null,
      destCoords: null,
      distanceKm: null,
      etaMin: null,
      lastPingAt: null,
      progress: 0
    };
  }).sort((a, b) => {
    const rank = { 'en-route': 0, arrived: 1, 'off-duty': 2 };
    return (rank[a.status] - rank[b.status]) || a.name.localeCompare(b.name);
  });
}

function activeGeoTrips() {
  return buildGeoRows().filter(r => r.status === 'en-route');
}

/* ─── Metro Cebu SVG Proximity Map (Admin ONLY) ─── */
function adminProximitySvg(rows, focusId) {
  if (!isAdminOps(S.user)) return '';
  const m = geoBrgyMap();
  const pts = Object.values(m);
  const la = pts.map(p => p[0]), lo = pts.map(p => p[1]);
  const a0 = Math.min(...la), a1 = Math.max(...la), o0 = Math.min(...lo), o1 = Math.max(...lo);
  const W = 420, H = 260, padX = 56, padY = 28;
  const xy = c => [
    padX + ((c[1] - o0) / (o1 - o0 || 1)) * (W - padX * 2),
    padY + (1 - (c[0] - a0) / (a1 - a0 || 1)) * (H - padY * 2)
  ];

  // Explicit label offsets prevent overlapping labels across all 8 Metro Cebu barangays
  const labelOffset = {
    Talamban: [-10, 3, 'end'],
    Banilad: [-10, 3, 'end'],
    Mabolo: [-10, 3, 'end'],
    Lahug: [-10, 3, 'end'],
    Guadalupe: [-10, -4, 'end'],
    'Capitol Site': [10, 8, 'start'],
    Labangon: [10, 3, 'start'],
    Pardo: [10, 3, 'start']
  };

  const gridLines = [0.25, 0.5, 0.75].map(f =>
    `<line x1="16" y1="${(H * f).toFixed(1)}" x2="${W - 16}" y2="${(H * f).toFixed(1)}" stroke="var(--border)" stroke-width="0.75"/>` +
    `<line x1="${(W * f).toFixed(1)}" y1="16" x2="${(W * f).toFixed(1)}" y2="${H - 16}" stroke="var(--border)" stroke-width="0.75"/>`
  ).join('');

  const brgyNodes = Object.entries(m).map(([name, c]) => {
    const [x, y] = xy(c);
    const [dx, dy, anchor] = labelOffset[name] || (x > W * 0.6 ? [-10, 3, 'end'] : [10, 3, 'start']);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="var(--border-strong)"/>` +
      `<text x="${(x + dx).toFixed(1)}" y="${(y + dy).toFixed(1)}" class="map-lbl" text-anchor="${anchor}">${esc(name)}</text>`;
  }).join('');

  const activeRows = rows.filter(r => r.status === 'en-route' && r.coords && r.destCoords);
  const arrivedRows = rows.filter(r => r.status === 'arrived' && r.coords);

  const routesSvg = activeRows.map(r => {
    const [x1, y1] = xy(r.coords), [x2, y2] = xy(r.destCoords);
    const isSel = !focusId || focusId === r.providerId;
    const op = isSel ? '1' : '0.32';
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    // Offset distance pill slightly perpendicular to route (to the right on near-vertical east corridor, above on diagonal)
    const isVertEast = Math.abs(dx) < Math.abs(dy) * 0.6 && mx > W * 0.65;
    const px = clamp(isVertEast ? mx + 26 : mx + (dy / len) * 14, 28, W - 28);
    const py = clamp(isVertEast ? my : my - Math.abs(dx / len) * 14, 24, H - 14);
    const tag = `${r.distanceKm.toFixed(1)} km`;
    return `<g opacity="${op}">
      <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="var(--red)" stroke-width="${isSel ? '2.4' : '1.6'}" stroke-dasharray="5 4" stroke-linecap="round"/>
      <circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="6" fill="var(--surface)" stroke="var(--red)" stroke-width="2"/>
      <rect x="${(px - 22).toFixed(1)}" y="${(py - 8).toFixed(1)}" width="44" height="16" rx="8" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="0.8"/>
      <text x="${px.toFixed(1)}" y="${(py + 3).toFixed(1)}" text-anchor="middle" style="font-size:8px;font-weight:600;fill:var(--text);font-family:var(--font)">${esc(tag)}</text>
    </g>`;
  }).join('');

  const arrivedSvg = arrivedRows.map(r => {
    const [x, y] = xy(r.coords);
    const isSel = !focusId || focusId === r.providerId;
    return `<g opacity="${isSel ? '1' : '0.35'}">
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="10" fill="var(--success)" stroke="var(--surface)" stroke-width="2"/>
      <text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" class="map-pin" style="font-size:8.5px">${esc(initials(r.name))}</text>
    </g>`;
  }).join('');

  const enRoutePinsSvg = activeRows.map(r => {
    const [x, y] = xy(r.coords);
    const isSel = !focusId || focusId === r.providerId;
    return `<g opacity="${isSel ? '1' : '0.4'}">
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="var(--red)" opacity="0.22" class="gw-pulse"/>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="var(--red)" stroke="var(--surface)" stroke-width="2"/>
      <text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle" class="map-pin" style="font-size:9px">${esc(initials(r.name))}</text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="gw-map-svg" role="img" aria-label="Metro Cebu therapist live proximity map" data-admin-geo-map="1">
    ${gridLines}
    ${brgyNodes}
    ${routesSvg}
    ${arrivedSvg}
    ${enRoutePinsSvg}
    <text x="14" y="18" style="font-size:8.5px;font-weight:600;fill:var(--muted);font-family:var(--font)">METRO CEBU · APPROXIMATE BARANGAY PROXIMITY</text>
    <text x="${W - 14}" y="18" text-anchor="end" style="font-size:8.5px;font-weight:600;fill:var(--muted);font-family:var(--font)">N ↑</text>
  </svg>`;
}

function geoRowCardHTML(r, focusId) {
  const pressed = focusId === r.providerId;
  const distLine = r.status === 'en-route'
    ? `<span class="gw-geo-metric num">${ic('navigation')}<b>${r.distanceKm.toFixed(1)} km</b> to ${esc(r.toBrgy)}</span>
       <span class="gw-geo-metric num">${ic('clock')}Est. ${r.etaMin} min</span>
       <span class="gw-geo-metric muted">GPS ping ${esc(fmtTime(r.lastPingAt))}</span>`
    : r.status === 'arrived'
      ? `<span class="gw-geo-metric num">${ic('map-pin')}0.0 km · At ${esc(r.toBrgy)}</span>
         <span class="gw-geo-metric muted">GPS paused at arrival · Auto-off on checkout</span>`
      : `<span class="gw-geo-metric muted">${ic('shield-off')}No location telemetry collected while off duty</span>`;

  return `<button type="button" class="gw-geo-item" data-a="geoFocus" data-id="${esc(r.providerId)}" aria-pressed="${pressed}">
    <div class="gw-geo-top">
      <div class="gw-geo-who">
        ${avatar(r.name, r.status === 'en-route' ? 'sm' : r.status === 'arrived' ? 'sm blue' : 'sm grey')}
        <div>
          <div class="gw-geo-name">${esc(r.name)}</div>
          <div class="gw-geo-sub">${esc(r.title)} · ${esc(r.windowLabel)}</div>
        </div>
      </div>
      ${badge(r.statusLabel, r.badgeTone)}
    </div>
    <div class="gw-geo-metrics">${distLine}</div>
  </button>`;
}

function adminOverviewGeoSection() {
  if (!isAdminOps(S.user)) return '';
  const rows = buildGeoRows();
  const enRouteN = rows.filter(r => r.status === 'en-route').length;
  const gt = ensureGeoTelemetry();
  const focusId = S.geoFocus || '';

  return `<section class="card pad stack" data-admin-geo-section="1" aria-label="Therapist live proximity">
    <div class="section-head" style="flex-wrap:wrap">
      <div style="min-width:0">
        <h2 class="h3">Therapist live proximity</h2>
        <p class="small muted">${plural(enRouteN, 'active en-route trip')} in Metro Cebu · Last ping ${gt && gt.lastRefreshAt ? esc(fmtTime(gt.lastRefreshAt)) : 'just now'}</p>
      </div>
      <div class="row wrap" style="gap:8px">
        <button type="button" class="btn sm" data-a="geoRefresh">${ic('refresh-cw')}Refresh GPS ping</button>
        <button type="button" class="btn ghost sm" data-a="go" data-v="a_proximity">Open proximity map</button>
      </div>
    </div>
    <div class="route-grid">
      <div class="stack" style="gap:10px;min-width:0">
        ${adminProximitySvg(rows, focusId)}
        <div class="gw-legend">
          <span class="gw-leg-item"><span class="gw-leg-dot" style="background:var(--red)"></span>En route (GPS active)</span>
          <span class="gw-leg-item"><span class="gw-leg-dot" style="background:var(--success)"></span>Arrived (GPS paused)</span>
          <span class="gw-leg-item"><span class="gw-leg-ring"></span>Scheduled barangay</span>
        </div>
      </div>
      <div class="gw-geo-list">
        ${rows.map(r => geoRowCardHTML(r, focusId)).join('')}
      </div>
    </div>
    <div class="lockline">${ic('shield-check')}RA 10173 operational view: GPS runs only during active en-route trips, auto-stops on checkout or off duty, and contains zero clinical records.</div>
  </section>`;
}

/* ─── Dedicated Admin View: VIEWS.a_proximity ─── */
VIEWS.a_proximity = {
  role: 'admin',
  render(p) {
    if (!isAdminOps(S.user)) {
      audit('Blocked proximity map access attempt');
      saveDB();
      return unauthorized('Live therapist proximity is restricted to the AYO network operations team.');
    }
    const gt = ensureGeoTelemetry();
    const allRows = buildGeoRows();
    const flt = p.f || 'all';
    const match = r => flt === 'all' ? true : r.status === flt;
    const shown = allRows.filter(match);
    const enRoute = allRows.filter(r => r.status === 'en-route');
    const arrived = allRows.filter(r => r.status === 'arrived');
    const offDuty = allRows.filter(r => r.status === 'off-duty');
    const focusId = S.geoFocus && allRows.some(r => r.providerId === S.geoFocus) ? S.geoFocus : '';

    const filters = [
      ['all', 'All', allRows.length],
      ['en-route', 'En route', enRoute.length],
      ['arrived', 'Arrived', arrived.length],
      ['off-duty', 'Off duty', offDuty.length]
    ];

    return `<div class="page-head">
      <div>
        <h1 class="h1">Therapist live proximity</h1>
        <p class="sub">Operational dispatch overview across Metro Cebu. Last GPS refresh: <span class="num">${gt && gt.lastRefreshAt ? esc(fmtTime(gt.lastRefreshAt)) : 'Just now'}</span>.</p>
      </div>
      <button type="button" class="btn primary" data-a="geoRefresh">${ic('refresh-cw')}Refresh GPS ping</button>
    </div>

    <div class="callout blue" data-geo-guardrail="1">
      ${ic('shield-check')}
      <span class="txt"><b>AYO Operations only (RA 10173).</b> Location telemetry runs strictly while a therapist is en route to a scheduled home visit and stops automatically at checkout or off duty. All clinical patient records remain restricted to the assigned care team.</span>
    </div>

    <div class="stats">
      <div class="stat ${enRoute.length ? 'accent' : ''}" style="cursor:default"><span class="k">${ic('navigation')}En route (GPS active)</span><div class="v">${enRoute.length}</div></div>
      <div class="stat" style="cursor:default"><span class="k">${ic('map-pin')}Arrived at visit</span><div class="v">${arrived.length}</div></div>
      <div class="stat" style="cursor:default"><span class="k">${ic('shield-off')}Off duty - GPS off</span><div class="v">${offDuty.length}</div></div>
    </div>

    <div class="row wrap" style="justify-content:space-between">
      <div class="seg-ctl" role="group" aria-label="Filter therapists by trip status">
        ${filters.map(([k, lbl, n]) => `<button data-a="go" data-v="a_proximity" data-f="${k}" aria-pressed="${flt === k}">${esc(lbl)} <span class="muted num">${n}</span></button>`).join('')}
      </div>
      ${focusId ? `<button type="button" class="btn ghost sm" data-a="geoFocus" data-id="">Show all on map</button>` : ''}
    </div>

    <section class="card pad stack" data-admin-geo-section="1">
      <div class="section-head">
        <h2 class="h3">Metro Cebu proximity map</h2>
        <span class="badge b-grey nodot">Demo telemetry · Ping #${gt ? gt.pingSeq : 1}</span>
      </div>
      <div class="route-grid">
        <div class="stack" style="gap:10px;min-width:0">
          ${adminProximitySvg(shown, focusId)}
          <div class="gw-legend">
            <span class="gw-leg-item"><span class="gw-leg-dot" style="background:var(--red)"></span>En route (GPS active)</span>
            <span class="gw-leg-item"><span class="gw-leg-dot" style="background:var(--success)"></span>Arrived (GPS paused)</span>
            <span class="gw-leg-item"><span class="gw-leg-ring"></span>Scheduled barangay</span>
          </div>
        </div>
        <div class="gw-geo-list">
          ${shown.length ? shown.map(r => geoRowCardHTML(r, focusId)).join('') : empty('map-pin', 'No therapists in this status', 'Select another filter to view active or off-duty therapists.')}
        </div>
      </div>
      <details class="disclose">
        <summary>Telemetry scope and RA 10173 safeguards</summary>
        <ul class="gw-drift-list">
          <li><b>Active-trip scope:</b> Live coordinates transmit only after a therapist taps Start trip (En route) and pause on arrival.</li>
          <li><b>Automatic termination:</b> Coordinates clear immediately upon visit checkout or when off duty; no background location history is retained.</li>
          <li><b>Strict clinical separation:</b> Operational proximity displays scheduled barangay, approximate distance, and travel time only.</li>
          <li><b>Role isolation:</b> Patients, family members, physicians, therapists, and clinic front desk staff cannot view this proximity map.</li>
        </ul>
      </details>
    </section>`;
  }
};

/* Admin-only actions for proximity map */
A.geoRefresh = () => {
  if (!isAdminOps(S.user)) {
    audit('Blocked proximity refresh attempt');
    saveDB();
    return toast('Access restricted to the AYO network team.', 'err');
  }
  const gt = ensureGeoTelemetry();
  const now = new Date().toISOString();
  const active = buildGeoRows().filter(r => r.status === 'en-route');
  active.forEach(r => {
    const cur = gt.progress[r.providerId] != null ? gt.progress[r.providerId] : 0.45;
    const next = cur >= 0.86 ? 0.34 : Math.round((cur + 0.18) * 100) / 100;
    gt.progress[r.providerId] = next;
    if (gt.demoTrips && gt.demoTrips[r.providerId]) gt.demoTrips[r.providerId].lastPingAt = now;
  });
  gt.pingSeq = (gt.pingSeq || 1) + 1;
  gt.lastRefreshAt = now;
  audit('Refreshed therapist live proximity telemetry');
  saveDB();
  render();
  toast(active.length ? `GPS ping #${gt.pingSeq} updated for ${plural(active.length, 'active trip')} (demo)` : 'No en-route trips active; off-duty GPS remains off', 'ok');
};

A.geoFocus = d => {
  if (!isAdminOps(S.user)) return;
  S.geoFocus = (!d.id || S.geoFocus === d.id) ? '' : d.id;
  render();
};

/* Wire Admin navigation tab & Overview widget (Admin ONLY) */
SHORT_NAV['Live proximity'] = 'Proximity';
if (NAVS && NAVS.admin && !NAVS.admin.some(x => x[0] === 'a_proximity')) {
  const alertIdx = NAVS.admin.findIndex(x => x[0] === 'a_alerts');
  NAVS.admin.splice(alertIdx >= 0 ? alertIdx + 1 : 1, 0, ['a_proximity', 'Live proximity', 'map-pin', () => activeGeoTrips().length]);
}
{
  const r0 = VIEWS.a_overview.render;
  VIEWS.a_overview.render = p => {
    const html = r0(p);
    if (!isAdminOps(S.user)) return html;
    const sec = adminOverviewGeoSection();
    const marker = '<section class="card"><div class="section-head" style="padding:16px 16px 8px"><h2 class="h3">Therapist workload</h2>';
    return html.includes(marker) ? html.replace(marker, sec + marker) : html + sec;
  };
}

/* ─── Therapist Preview: minimalist privacy indicator pill on active trips ONLY (raw map hidden) ─── */
function therapistGpsPrivacyPill() {
  if (!S.user || S.user.role !== 'provider') return '';
  ensureGeoTelemetry();
  const trips = providerActiveTrips(S.user.id);
  if (!trips.length) return '';
  const enRoute = trips.some(a => a.trip && a.trip.state === 'en-route');
  return `<div class="gw-gps-pill" role="status" data-gps-privacy-pill="1">
    <div class="gw-gps-left">
      <span class="gw-gps-dot" aria-hidden="true"></span>
      <span>On-duty GPS shared with AYO Ops only · Auto-off on checkout</span>
    </div>
    <span class="badge ${enRoute ? 'b-blue' : 'b-green'} nodot">${enRoute ? 'En route' : 'Arrived'}</span>
  </div>`;
}

{
  const r0 = VIEWS.t_overview.render;
  VIEWS.t_overview.render = p => {
    const html = r0(p);
    if (!S.user || S.user.role !== 'provider') return html;
    const pill = therapistGpsPrivacyPill();
    if (!pill) return html;
    const marker = '<div class="stats four">';
    return html.includes(marker) ? html.replace(marker, pill + marker) : pill + html;
  };
}
{
  const r0 = VIEWS.t_schedule.render;
  VIEWS.t_schedule.render = p => {
    const html = r0(p);
    if (!S.user || S.user.role !== 'provider') return html;
    const pill = therapistGpsPrivacyPill();
    if (!pill) return html;
    const marker = '<div class="week-strip"';
    return html.includes(marker) ? html.replace(marker, pill + marker) : pill + html;
  };
}
{
  const m0 = MODALS.appt;
  MODALS.appt = m => {
    const res = m0(m);
    if (!S.user || S.user.role !== 'provider' || !res || !res.body) return res;
    const a = (DB.appointments || []).find(x => x.id === m.id);
    if (!a || a.providerId !== S.user.id || !a.trip || !['en-route', 'arrived'].includes(a.trip.state)) return res;
    res.body += `<div class="lockline" style="margin-top:12px" data-gps-privacy-pill="1">${ic('shield-check')}On-duty GPS shared with AYO Ops only · Auto-off on checkout</div>`;
    return res;
  };
}

/* ─── Advisory AI 7-Day Smartwatch Drift Brief (Clinicians ONLY: Physician & Therapist) ───
   Read-only synthesis of shared DB.watchDays, recent DB.vitals, and daily pain check-ins.
   Never alters classify(), DEFAULT_LIMITS, DB.vitalLimits, DB.alerts, or exerciseGate(). */
function gwMean(arr) {
  return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
}

function computeWatchDriftBrief(pid) {
  if (!canSeeWatchDrift(S.user, pid)) return null;
  const dev = typeof deviceOf === 'function' ? deviceOf(pid) : null;
  const watchShared = !!(dev && dev.share);
  const wAll = watchShared && typeof watchDaysOf === 'function' ? watchDaysOf(pid, 14) : [];
  const w7 = wAll.slice(-7);
  const wBase = wAll.length > 7 ? wAll.slice(0, wAll.length - 7) : wAll.slice(0, Math.max(0, wAll.length - 3));
  const vAll = (typeof readingsOf === 'function' ? readingsOf(pid, 14) : []).filter(r => !r.recheckOf);
  const v7 = (typeof readingsOf === 'function' ? readingsOf(pid, 7) : []).filter(r => !r.recheckOf);
  const vBase = vAll.filter(r => !v7.includes(r));
  const cks = (typeof checkinsOf === 'function' ? checkinsOf(pid) : []).slice(-7);

  if (!w7.length && !v7.length && !cks.length) return null;

  const L = typeof limitsOf === 'function' ? limitsOf(pid) : { rrWatchHi: 24, spo2Watch: 94 };
  const metrics = [];
  const findings = [];

  // 1. Resting HR drift (prefer shared smartwatch restingHr; fall back to recent home HR readings)
  const wHr7 = w7.map(d => d.restingHr).filter(v => v != null);
  const wHrRecent = w7.slice(-3).map(d => d.restingHr).filter(v => v != null);
  const wHrBase = (wBase.length >= 3 ? wBase : w7.slice(0, -3)).map(d => d.restingHr).filter(v => v != null);
  const vHrRecent = v7.slice(-3).map(r => r.hr).filter(v => v != null);
  const vHrBase = (vBase.length >= 3 ? vBase : v7.slice(0, -3)).map(r => r.hr).filter(v => v != null);
  const vHr7 = v7.map(r => r.hr).filter(v => v != null);

  if (wHr7.length) {
    const avg7 = Math.round(gwMean(wHr7));
    const rAvg = gwMean(wHrRecent), bAvg = gwMean(wHrBase);
    const delta = (rAvg != null && bAvg != null) ? Math.round(rAvg - bAvg) : 0;
    const rising = delta >= 6;
    const lower = delta <= -6;
    metrics.push({
      key: 'hr',
      label: 'Resting HR drift',
      value: `${avg7} bpm`,
      status: rising ? 'Rising' : lower ? 'Lower' : 'Stable',
      tone: rising ? 'b-amber' : lower ? 'b-blue' : 'b-green',
      detail: bAvg != null
        ? `Smartwatch 3-day resting HR average ${Math.round(rAvg)} bpm vs prior baseline ${Math.round(bAvg)} bpm (${delta >= 0 ? '+' : ''}${delta} bpm).`
        : `Smartwatch 7-day resting HR average ${avg7} bpm across ${plural(wHr7.length, 'day')}.`
    });
    if (rising) findings.push(`resting heart rate drifted up by +${delta} bpm`);
  } else if (vHr7.length) {
    const avg7 = Math.round(gwMean(vHr7));
    const rAvg = gwMean(vHrRecent), bAvg = gwMean(vHrBase);
    const delta = (rAvg != null && bAvg != null) ? Math.round(rAvg - bAvg) : 0;
    const rising = delta >= 6;
    metrics.push({
      key: 'hr',
      label: 'Heart rate trend',
      value: `${avg7} bpm`,
      status: rising ? 'Rising' : 'Stable',
      tone: rising ? 'b-amber' : 'b-green',
      detail: bAvg != null
        ? `Home vitals recent heart rate average ${Math.round(rAvg)} bpm vs prior baseline ${Math.round(bAvg)} bpm (${delta >= 0 ? '+' : ''}${delta} bpm).`
        : `Home vitals 7-day heart rate average ${avg7} bpm across ${plural(vHr7.length, 'reading')}.`
    });
    if (rising) findings.push(`home heart rate increased by +${delta} bpm`);
  } else {
    metrics.push({ key: 'hr', label: 'Resting HR drift', value: 'No data', status: 'Pending', tone: 'b-grey', detail: 'No heart rate values recorded in the last 7 days.' });
  }

  // 2. SpO2 trend (shared smartwatch spo2Avg/spo2Min + home vitals spo2)
  const wSpo2 = w7.map(d => d.spo2Avg).filter(v => v != null);
  const vSpo2 = v7.map(r => r.spo2).filter(v => v != null);
  const allSpo2Avg = wSpo2.length ? Math.round(gwMean(wSpo2) * 10) / 10 : (vSpo2.length ? Math.round(gwMean(vSpo2) * 10) / 10 : null);
  const minCandidates = w7.filter(d => d.spo2Min != null).map(d => ({ v: d.spo2Min, at: d.at, src: 'smartwatch' }))
    .concat(v7.filter(r => r.spo2 != null).map(r => ({ v: r.spo2, at: r.at, src: 'home reading' })));
  const minSpo2 = minCandidates.length ? minCandidates.sort((a, b) => a.v - b.v)[0] : null;

  if (allSpo2Avg != null) {
    const dip = minSpo2 && minSpo2.v < 92;
    const border = !dip && minSpo2 && minSpo2.v < (L.spo2Watch || 94);
    metrics.push({
      key: 'spo2',
      label: 'SpO2 trend',
      value: `${allSpo2Avg}% avg`,
      status: dip ? 'Transient dip' : border ? 'Borderline' : 'Steady',
      tone: dip || border ? 'b-amber' : 'b-green',
      detail: minSpo2
        ? `7-day SpO2 average ${allSpo2Avg}%; lowest recorded ${minSpo2.v}% (${minSpo2.src}, ${fmtDate(minSpo2.at, { month: 'short', day: 'numeric' })}).${dip ? ' Verify with a clinical pulse oximeter.' : ''}`
        : `7-day SpO2 average ${allSpo2Avg}%.`
    });
    if (dip) findings.push(`a transient SpO2 dip to ${minSpo2.v}% was logged on ${fmtDate(minSpo2.at, { month: 'short', day: 'numeric' })}`);
    else if (border) findings.push(`SpO2 touched ${minSpo2.v}%, below the ${L.spo2Watch || 94}% watch threshold`);
  } else {
    metrics.push({ key: 'spo2', label: 'SpO2 trend', value: 'No data', status: 'Pending', tone: 'b-grey', detail: 'No blood oxygen values recorded in the last 7 days.' });
  }

  // 3. Breathing rate trend (shared smartwatch rrAvg/rrMax + home vitals rr)
  const wRr = w7.map(d => d.rrAvg).filter(v => v != null);
  const vRr = v7.map(r => r.rr).filter(v => v != null);
  const rrSeries = wRr.length ? wRr : vRr;
  const rrBaseSeries = wRr.length
    ? (wBase.length >= 3 ? wBase : w7.slice(0, -3)).map(d => d.rrAvg).filter(v => v != null)
    : (vBase.length >= 3 ? vBase : v7.slice(0, -3)).map(r => r.rr).filter(v => v != null);
  const rrMaxVals = w7.map(d => d.rrMax).filter(v => v != null).concat(vRr);

  if (rrSeries.length) {
    const avgRr = Math.round(gwMean(rrSeries) * 10) / 10;
    const recRr = gwMean(rrSeries.slice(-3));
    const basRr = gwMean(rrBaseSeries);
    const deltaRr = (recRr != null && basRr != null) ? Math.round((recRr - basRr) * 10) / 10 : 0;
    const peakRr = rrMaxVals.length ? Math.max(...rrMaxVals) : avgRr;
    const elevated = deltaRr >= 3 || peakRr > (L.rrWatchHi || 24);
    metrics.push({
      key: 'rr',
      label: 'Breathing rate',
      value: `${avgRr}/min`,
      status: elevated ? 'Elevated' : 'Steady',
      tone: elevated ? 'b-amber' : 'b-green',
      detail: `7-day breathing rate average ${avgRr}/min (peak ${peakRr}/min${basRr != null ? `, change ${deltaRr >= 0 ? '+' : ''}${deltaRr}/min vs baseline` : ''}).`
    });
    if (elevated) findings.push(`breathing rate trended up (average ${avgRr}/min, peak ${peakRr}/min)`);
  } else {
    metrics.push({ key: 'rr', label: 'Breathing rate', value: 'No data', status: 'Pending', tone: 'b-grey', detail: 'No breathing rate values recorded in the last 7 days.' });
  }

  // 4. Daily pain trend (patient-reported DB.checkins)
  if (cks.length >= 2) {
    const first = cks[0], last = cks[cks.length - 1];
    const dp = last.pain - first.pain;
    const rising = last.pain >= 7 || dp >= 2;
    const improving = !rising && dp <= -2;
    metrics.push({
      key: 'pain',
      label: 'Daily pain trend',
      value: `${first.pain} → ${last.pain}/10`,
      status: rising ? 'Increasing' : improving ? 'Improving' : 'Stable',
      tone: rising ? 'b-amber' : improving ? 'b-green' : 'b-grey',
      detail: `Patient-reported daily pain moved from ${first.pain}/10 to ${last.pain}/10 across ${plural(cks.length, 'check-in')}.`
    });
    if (rising) findings.push(`daily pain rose from ${first.pain}/10 to ${last.pain}/10`);
  } else if (cks.length === 1) {
    const last = cks[0];
    metrics.push({
      key: 'pain',
      label: 'Daily pain trend',
      value: `${last.pain}/10`,
      status: last.pain >= 7 ? 'Elevated' : 'Single entry',
      tone: last.pain >= 7 ? 'b-amber' : 'b-grey',
      detail: `One patient-reported pain check-in (${last.pain}/10) recorded in the last 7 days.`
    });
    if (last.pain >= 7) findings.push(`latest daily pain was reported at ${last.pain}/10`);
  } else {
    metrics.push({ key: 'pain', label: 'Daily pain trend', value: 'No data', status: 'Pending', tone: 'b-grey', detail: 'No daily pain check-ins recorded in the last 7 days.' });
  }

  const flagged = findings.length > 0;
  const sourceBits = [
    w7.length ? `${plural(w7.length, 'shared smartwatch day')}` : (dev && !dev.share ? 'smartwatch sharing disabled by patient' : ''),
    v7.length ? `${plural(v7.length, 'home vital reading')}` : '',
    cks.length ? `${plural(cks.length, 'daily pain check-in')}` : ''
  ].filter(Boolean);

  const summary = flagged
    ? `Over the last 7 days, ${findings.join('; ')}. Correlate with in-person clinical measurements before modifying therapy intensity.`
    : `Over the last 7 days, available resting heart rate, SpO2, breathing rate, and daily pain trends remain stable with no notable upward drift.`;

  return {
    watchShared,
    demo: !!(dev && dev.demo) || v7.some(v => v.demo),
    flagged,
    summary,
    sourceLine: sourceBits.length ? 'Sources: ' + sourceBits.join(' · ') + '.' : 'Sources: 7-day patient telemetry.',
    metrics
  };
}

function watchDriftCardHTML(pid) {
  const b = computeWatchDriftBrief(pid);
  if (!b) return '';
  return `<section class="card pad stack gw-drift-card" data-watch-drift="1" aria-label="Advisory AI 7-Day Smartwatch Drift Brief">
    <div class="section-head" style="flex-wrap:wrap">
      <div style="min-width:0">
        <h2 class="h3">7-Day Smartwatch Drift Brief</h2>
        <p class="small muted">${esc(b.sourceLine)}</p>
      </div>
      ${badge(b.flagged ? 'Review suggested' : 'Stable 7-day trend', b.flagged ? 'b-amber' : 'b-green')}
    </div>
    <div class="row wrap" style="gap:6px">
      <span class="gw-drift-advisory">${ic('sparkles')}<span>Advisory only · Fixed clinical rules control alerts and exercise locks</span></span>
      ${b.demo ? '<span class="badge b-grey nodot">Demo</span>' : ''}
    </div>
    <p class="small">${esc(b.summary)}</p>
    <div class="gw-drift-grid">
      ${b.metrics.map(m => `<div class="gw-drift-tile">
        <span class="gw-drift-k">${esc(m.label)}</span>
        <span class="gw-drift-v num">${esc(m.value)}</span>
        <div><span class="badge ${m.tone} nodot">${esc(m.status)}</span></div>
      </div>`).join('')}
    </div>
    <details class="disclose">
      <summary>Explainable 7-day trend breakdown</summary>
      <ul class="gw-drift-list">
        ${b.metrics.map(m => `<li><b>${esc(m.label)}:</b> ${esc(m.detail)}</li>`).join('')}
      </ul>
      <p class="small muted" style="margin-top:8px">Advisory clinical decision support only. Fixed per-patient alert rules and exercise safety gates remain strictly deterministic and unchanged.</p>
    </details>
  </section>`;
}

/* Mount Advisory AI 7-Day Smartwatch Drift Brief into Physician & Therapist Patient views ONLY */
{
  const r0 = VIEWS.d_patient.render;
  VIEWS.d_patient.render = p => {
    const html = r0(p);
    if (!canSeeWatchDrift(S.user, p.id)) return html;
    const tab = p.tab || 'overview';
    if (tab !== 'overview' && tab !== 'vitals') return html;
    const card = watchDriftCardHTML(p.id);
    if (!card) return html;
    if (tab === 'vitals') {
      const m = '<section class="card pad stack"><div class="section-head"><h2 class="h3">Trends</h2>';
      return html.includes(m) ? html.replace(m, card + m) : html + card;
    }
    const m = '<div class="grid2" style="grid-template-columns:minmax(0,1.6fr)';
    return html.includes(m) ? html.replace(m, card + m) : html + card;
  };
}
{
  const r0 = VIEWS.t_patient.render;
  VIEWS.t_patient.render = p => {
    const html = r0(p);
    if (!canSeeWatchDrift(S.user, p.id)) return html;
    const tab = p.tab || 'overview';
    if (tab !== 'overview' && tab !== 'vitals') return html;
    const card = watchDriftCardHTML(p.id);
    if (!card) return html;
    if (tab === 'vitals') {
      const m = '<section class="card pad stack"><div class="section-head"><h2 class="h3">Trends</h2>';
      return html.includes(m) ? html.replace(m, card + m) : html + card;
    }
    const m = '<section class="card pad stack"><h2 class="h3">Recent history</h2>';
    return html.includes(m) ? html.replace(m, card + m) : html + card;
  };
}

/* Reset transient UI selection state on sign-out / demo reset */
{
  const l0 = A.logout;
  A.logout = (...args) => { S.geoFocus = ''; return l0(...args); };
}
{
  const r0 = A.resetDemo;
  A.resetDemo = (...args) => { S.geoFocus = ''; return r0(...args); };
}
