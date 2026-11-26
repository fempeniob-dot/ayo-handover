// Decoding Bluetooth health device measurements (standard GATT profiles, IEEE 11073-20601 number formats).
// Same logic as parseGatt / sfloat / float32 in site/index.html.
// Standard Bluetooth health profiles have no respiration-rate measurement.

export const PROFILES = {
  bp: { label: 'Blood pressure monitor', service: 0x1810, chars: [0x2A35] },
  hr: { label: 'Heart rate monitor', service: 0x180D, chars: [0x2A37] },
  spo2: { label: 'Pulse oximeter', service: 0x1822, chars: [0x2A5E, 0x2A5F] },
  temp: { label: 'Thermometer', service: 0x1809, chars: [0x2A1C] }
};

/** 16-bit SFLOAT: 4-bit signed exponent, 12-bit signed mantissa. Reserved values mean "no reading". */
export function sfloat(raw) {
  if ([0x07FF, 0x0800, 0x07FE, 0x0802, 0x0801].includes(raw)) return null;
  let m = raw & 0x0FFF, e = raw >> 12;
  if (m >= 0x0800) m -= 0x1000; if (e >= 0x8) e -= 0x10;
  return m * Math.pow(10, e);
}
/** 32-bit FLOAT: 8-bit signed exponent, 24-bit signed mantissa. */
export function float32(raw) {
  raw = raw >>> 0; const m0 = raw & 0x00FFFFFF;
  if ([0x007FFFFF, 0x00800000, 0x007FFFFE, 0x00800002, 0x00800001].includes(m0)) return null;
  let m = m0, e = raw >>> 24; if (m >= 0x800000) m -= 0x1000000; if (e >= 0x80) e -= 0x100;
  return m * Math.pow(10, e);
}
const r1d = v => v == null ? null : Math.round(v * 10) / 10;

/** Decodes one notification. `data` is a Buffer, Uint8Array or DataView. Returns the values found. */
export function parseGatt(uuid, data) {
  const dv = data instanceof DataView ? data : new DataView(data.buffer, data.byteOffset, data.byteLength);
  const u16 = o => dv.getUint16(o, true), f = dv.getUint8(0);
  if (uuid === 0x2A35) { // Blood Pressure Measurement
    const k = f & 1 ? 7.50062 : 1; let o = 1;
    const sys = sfloat(u16(o)), dia = sfloat(u16(o + 2)); o += 6; if (f & 2) o += 7;
    const pulse = f & 4 ? sfloat(u16(o)) : null;
    return { sys: sys == null ? null : Math.round(sys * k), dia: dia == null ? null : Math.round(dia * k), hr: pulse == null ? null : Math.round(pulse) };
  }
  if (uuid === 0x2A37) return { hr: f & 1 ? u16(1) : dv.getUint8(1) }; // Heart Rate Measurement
  if (uuid === 0x2A5E || uuid === 0x2A5F) { const s = sfloat(u16(1)), p = sfloat(u16(3)); return { spo2: s == null ? null : Math.round(s), hr: p == null ? null : Math.round(p) }; } // PLX
  if (uuid === 0x2A1C) { const v = float32(dv.getUint32(1, true)); return { tempC: v == null ? null : r1d(f & 1 ? (v - 32) * 5 / 9 : v) }; } // Temperature
  return {};
}
