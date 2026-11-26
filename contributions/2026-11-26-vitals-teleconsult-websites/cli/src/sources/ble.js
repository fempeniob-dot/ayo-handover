// Reads one measurement from a Bluetooth health device near this computer.
// Needs the optional package @abandonware/noble (npm install in cli/) and Bluetooth access on the computer.
import { PROFILES, parseGatt } from '../gatt.js';

const short = n => n.toString(16).padStart(4, '0');
// noble gives "2a35" or the full 128-bit form "00002a3500001000800000805f9b34fb"; the 16-bit id is characters 4-8 of the long form.
export const uuid16 = u => parseInt(u.replace(/-/g, '').length > 4 ? u.replace(/-/g, '').slice(4, 8) : u, 16);

export async function loadNoble() {
  try { return (await import('@abandonware/noble')).default; }
  catch { throw new Error('Bluetooth support is not installed. In the cli folder run: npm install @abandonware/noble (macOS, Windows or Linux with BlueZ).'); }
}

/** Waits for one reading from a device of the given kind (bp, hr, spo2, temp). Resolves { values, device }. */
export async function readOnce(kind, { timeoutMs = 120e3, onStatus = () => {}, noble } = {}) {
  const prof = PROFILES[kind]; if (!prof) throw new Error(`Unknown device type "${kind}". Use bp, hr, spo2 or temp.`);
  noble = noble || await loadNoble();
  return new Promise((resolve, reject) => {
    let done = false, periph = null;
    const finish = (err, val) => { if (done) return; done = true; clearTimeout(to); noble.stopScanning?.(); try { periph?.disconnect(); } catch { } err ? reject(err) : resolve(val); };
    const to = setTimeout(() => finish(new Error('No reading arrived. Turn the device on, take a reading, and try again.')), timeoutMs);
    const start = () => { onStatus(`Looking for a ${prof.label.toLowerCase()}…`); noble.startScanning([short(prof.service)], false); };
    noble.on('stateChange', s => { if (s === 'poweredOn') start(); else if (s === 'unauthorized' || s === 'unsupported') finish(new Error(`Bluetooth is ${s} on this computer.`)); });
    if (noble.state === 'poweredOn') start();
    noble.on('discover', async p => {
      if (periph) return; periph = p; noble.stopScanning();
      const name = p.advertisement?.localName || prof.label;
      try {
        onStatus(`Connecting to ${name}…`);
        await p.connectAsync();
        const { characteristics } = await p.discoverSomeServicesAndCharacteristicsAsync([short(prof.service)], prof.chars.map(short));
        const ch = characteristics.find(c => prof.chars.includes(uuid16(c.uuid)));
        if (!ch) throw new Error('This device does not offer the standard measurement.');
        const uuid = uuid16(ch.uuid);
        ch.on('data', buf => { const v = parseGatt(uuid, buf); const clean = Object.fromEntries(Object.entries(v).filter(([, x]) => x != null)); if (Object.keys(clean).length) finish(null, { values: clean, device: name }); });
        await ch.subscribeAsync();
        onStatus('Connected. Take a reading on the device now.');
      } catch (e) { finish(new Error(`Couldn't connect: ${e.message}`)); }
    });
  });
}
