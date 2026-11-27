// Huawei Health data export files (JSON).
// PROVISIONAL: the layout of Huawei's personal-data export hasn't been checked against a real file yet.
// This reader looks anywhere in the JSON for Health Kit-style sample points ({ dataTypeName, startTime, value: [{ fieldName, ... }] }),
// which is how Huawei's own APIs describe readings. Send a real export (with personal details removed) to confirm or adjust it.
import { pointToSample } from '../huawei-map.js';

export function readHuaweiExport(json) {
  const samples = [], seen = new WeakSet(); let points = 0;
  const walk = n => {
    if (!n || typeof n !== 'object' || seen.has(n)) return; seen.add(n);
    if (Array.isArray(n)) { n.forEach(walk); return; }
    if (typeof n.dataTypeName === 'string' && Array.isArray(n.value) && n.startTime != null) {
      points++; const s = pointToSample(n); if (s) samples.push(s); return;
    }
    Object.values(n).forEach(walk);
  };
  walk(json);
  const errors = points ? [] : ['No Huawei readings found in this file. If it is a Huawei Health export, send it (with personal details removed) so the reader can be adjusted.'];
  return { samples, errors };
}
